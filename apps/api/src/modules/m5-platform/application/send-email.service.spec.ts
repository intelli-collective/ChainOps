import type { ConfigService } from "@nestjs/config";
import type { LoggerService } from "@nestjs/common";
import type {
  CorrelationId,
  OrganizationId,
  SendEmailPayload,
  UserId,
  Uuid,
  m5,
} from "@chainops/contracts";
import { QUEUE_PAYLOAD_SCHEMAS } from "@chainops/contracts";
import { describe, expect, it, vi } from "vitest";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import {
  ForbiddenError,
  NonRetryableJobError,
  UnavailableError,
} from "../../../platform/errors/platform.error.js";
import type { EmailKind, EmailMessage } from "../domain/email-templates.js";
import type { EmailSender } from "./email-sender.js";
import type { EmailTokenStore, EmailTokenSubject } from "./email-token-store.js";
import { hashEmailToken, SendEmailService } from "./send-email.service.js";

const PUBLIC_URL = "https://chainops.example.test";
const USER_ID = "019ae000-0000-7000-8000-000000000148" as UserId;

const payload: SendEmailPayload = {
  v: 1,
  correlationId: "019ae000-0000-7000-8000-0000000001c1" as CorrelationId,
  actor: { kind: "system", component: "m5.email" },
  orgId: "019ae000-0000-7000-8000-0000000001a1" as OrganizationId,
  emailKind: "password_reset",
  subjectId: USER_ID,
  requestId: "019ae000-0000-7000-8000-0000000001b1" as Uuid,
};

interface StoredToken {
  readonly subjectId: string;
  readonly tokenHash: string;
  readonly expiresAt: Date;
  voided: boolean;
}

/** In-memory stand-in for a token table (password_reset_tokens etc. come in later tickets). */
class MemoryTokenStore implements EmailTokenStore {
  readonly rows: StoredToken[] = [];
  subject: EmailTokenSubject | null = {
    recipient: { email: "ada@example.test", name: "Ada" },
    expiresAt: new Date("2026-12-07T12:30:00Z"),
  };

  constructor(readonly kind: EmailKind = "password_reset") {}

  prepareInTx(): Promise<EmailTokenSubject | null> {
    return Promise.resolve(this.subject);
  }

  issueInTx(_tx: Tx, subjectId: string, tokenHash: string, expiresAt: Date): Promise<void> {
    for (const row of this.rows) if (row.subjectId === subjectId) row.voided = true;
    this.rows.push({ subjectId, tokenHash, expiresAt, voided: false });
    return Promise.resolve();
  }

  /** What the confirm endpoint will do: hash the link's token, accept only a live row. */
  accepts(token: string): boolean {
    const hash = hashEmailToken(token);
    return this.rows.some((row) => row.tokenHash === hash && !row.voided);
  }
}

function tokenOf(message: EmailMessage): string {
  return new URL(message.link).searchParams.get("token") ?? "";
}

function setup(options: { stores?: EmailTokenStore[]; forbid?: boolean } = {}) {
  const store = new MemoryTokenStore();
  const stores = options.stores ?? [store];
  const sent: EmailMessage[] = [];
  const events: string[] = [];
  const send = vi.fn<EmailSender["send"]>((message) => {
    events.push("send");
    sent.push(message);
    return Promise.resolve();
  });
  const sender: EmailSender = { send };
  const forJob = vi.fn(() =>
    options.forbid
      ? Promise.reject(new NonRetryableJobError("M5_FORBIDDEN", "SYSTEM_ACTION_NOT_ALLOWED"))
      : Promise.resolve({}),
  );
  const permissions = { forJob } as unknown as m5.PermissionService;
  const database = {
    withTransaction: async <T>(operation: (tx: Tx) => Promise<T>) => {
      const value = await operation({} as Tx);
      events.push("commit");
      return value;
    },
  } as unknown as DatabaseService;
  const config = { getOrThrow: () => PUBLIC_URL } as unknown as ConfigService;
  const lines: unknown[] = [];
  const record = (...args: unknown[]) => {
    lines.push(args);
  };
  const logger = { log: record, warn: record, error: record } as unknown as LoggerService;
  const service = new SendEmailService(permissions, database, stores, sender, config, logger);
  return { service, store, send, sent, events, forJob, logged: () => JSON.stringify(lines) };
}

describe("SendEmailService (m5.send-email)", () => {
  it("[ADR-019 r7.2] creates the token in the job and stores only its SHA-256 hash", async () => {
    const { service, store, sent } = setup();
    await expect(service.send(payload)).resolves.toBe("sent");

    const token = tokenOf(sent[0] as EmailMessage);
    expect(Buffer.from(token, "base64url")).toHaveLength(32);
    expect(store.rows).toHaveLength(1);
    expect(store.rows[0]?.tokenHash).toBe(hashEmailToken(token));
    expect(store.rows[0]?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(store.rows)).not.toContain(token);
    expect(store.rows[0]?.expiresAt).toEqual(store.subject?.expiresAt);
    expect(sent[0]?.link.startsWith(`${PUBLIC_URL}/reset-password?token=`)).toBe(true);
    expect(sent[0]?.to).toBe("ada@example.test");
  });

  it("[T-M5-020-AC1] delivered twice: a fresh token each time, only the newest works", async () => {
    const { service, store, sent } = setup();
    await service.send(payload);
    await service.send(payload);

    const [first, second] = sent.map(tokenOf);
    expect(first).not.toBe(second);
    expect(store.accepts(first as string)).toBe(false);
    expect(store.accepts(second as string)).toBe(true);
    expect(store.rows.filter((row) => !row.voided)).toHaveLength(1);
  });

  it("[T-M5-020-AC1] retry after a failed send voids the undelivered token", async () => {
    const { service, store, send, sent } = setup();
    send.mockImplementationOnce((message) => {
      sent.push(message);
      return Promise.reject(new UnavailableError("email"));
    });

    await expect(service.send(payload)).rejects.toBeInstanceOf(UnavailableError);
    await expect(service.send(payload)).resolves.toBe("sent");

    const [failed, retried] = sent.map(tokenOf);
    expect(store.accepts(failed as string)).toBe(false);
    expect(store.accepts(retried as string)).toBe(true);
  });

  it("[T-M5-020-AC2] the job's own log lines carry no token or link", async () => {
    const { service, sent, logged } = setup();
    await service.send(payload);
    await service.send(payload);
    const text = logged();
    expect(text).toContain("email.job_done");
    for (const message of sent) {
      expect(text).not.toContain(tokenOf(message));
      expect(text).not.toContain(message.link);
    }
  });

  it("[ADR-019 r7.2] the job payload schema accepts IDs only and refuses a token", () => {
    const schema = QUEUE_PAYLOAD_SCHEMAS["m5.send-email"];
    expect(schema.safeParse(payload).success).toBe(true);
    expect(schema.safeParse({ ...payload, token: "test-token-not-real" }).success).toBe(false);
    expect(schema.safeParse({ ...payload, link: "https://chainops.example.test/x" }).success).toBe(
      false,
    );
  });

  it("[BE-12] the e-mail is sent only after the token's transaction commits", async () => {
    const { service, events } = setup();
    await service.send(payload);
    expect(events).toEqual(["commit", "send"]);
  });

  it("[JOB-10] re-authorizes system.email.send first; a refusal stores and sends nothing", async () => {
    const { service, store, send, forJob } = setup({ forbid: true });
    await expect(service.send(payload)).rejects.toBeInstanceOf(NonRetryableJobError);
    expect(forJob).toHaveBeenCalledWith(payload, "system.email.send");
    expect(store.rows).toHaveLength(0);
    expect(send).not.toHaveBeenCalled();
  });

  it("[ADR-019 r7.2] a kind with no token store fails without retry and sends nothing", async () => {
    const { service, send } = setup({ stores: [new MemoryTokenStore("invitation")] });
    const error = await service.send(payload).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(NonRetryableJobError);
    expect(error).not.toBeInstanceOf(ForbiddenError);
    expect(send).not.toHaveBeenCalled();
  });

  it("[ADR-019 r7.2] a subject with nothing to send (gone, verified, revoked) is skipped", async () => {
    const { service, store, send } = setup();
    store.subject = null;
    await expect(service.send(payload)).resolves.toBe("skipped");
    expect(store.rows).toHaveLength(0);
    expect(send).not.toHaveBeenCalled();
  });

  it("[ADR-019 r7.2] picks the store of the payload's kind", async () => {
    const reset = new MemoryTokenStore("password_reset");
    const verification = new MemoryTokenStore("email_verification");
    const { service, sent } = setup({ stores: [reset, verification] });
    await service.send({ ...payload, emailKind: "email_verification" });
    expect(verification.rows).toHaveLength(1);
    expect(reset.rows).toHaveLength(0);
    expect(sent[0]?.link.startsWith(`${PUBLIC_URL}/verify-email?token=`)).toBe(true);
  });
});
