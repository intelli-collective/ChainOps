// m5.send-email against the real permission service and PostgreSQL (TST-04, TST-08, #148).
// ASSUMPTION: the token tables come with T-M5-021, T-M5-022 and the invitations ticket, so the
// store here is in memory; those tickets repeat the delivered-twice check on their real table.
import type {
  CorrelationId,
  JobId,
  SendEmailPayload,
  SystemComponent,
  Uuid,
  m1,
} from "@chainops/contracts";
import { ConfigService } from "@nestjs/config";
import { describe, expect, it } from "vitest";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedTenancy } from "../../../../test/support/m5/permission-real.js";
import { assertDeliveredTwice } from "../../../../test/support/queue/assert-delivered-twice.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import { NonRetryableJobError } from "../../../platform/errors/platform.error.js";
import type { EmailMessage } from "../domain/email-templates.js";
import { OrganizationsRepository } from "../infra/organizations.repository.js";
import { PermissionFactsRepository } from "../infra/permission-facts.repository.js";
import { ProjectsRepository } from "../infra/projects.repository.js";
import { SendEmailHandler } from "../jobs/send-email.handler.js";
import { PermissionFacade } from "../public/permission.facade.js";
import type { EmailTokenStore, EmailTokenSubject } from "./email-token-store.js";
import { PermissionService } from "./permission.service.js";
import { hashEmailToken, SendEmailService } from "./send-email.service.js";

const payload = (component: SystemComponent = "m5.email"): SendEmailPayload => ({
  v: 1,
  correlationId: "019ae000-0000-7000-8000-000000000c48" as CorrelationId,
  actor: { kind: "system", component },
  orgId: fx.org.chainOpsTeam.id,
  emailKind: "password_reset",
  subjectId: fx.user.developer.id,
  requestId: "019ae000-0000-7000-8000-000000000e48" as Uuid,
});

class MemoryTokenStore implements EmailTokenStore {
  readonly kind = "password_reset" as const;
  readonly rows: { tokenHash: string; voided: boolean }[] = [];
  prepareInTx(): Promise<EmailTokenSubject> {
    return Promise.resolve({
      recipient: { email: "developer@example.test" },
      expiresAt: new Date(Date.now() + 30 * 60_000),
    });
  }
  issueInTx(_tx: Tx, _subjectId: string, tokenHash: string): Promise<void> {
    for (const row of this.rows) row.voided = true;
    this.rows.push({ tokenHash, voided: false });
    return Promise.resolve();
  }
  live(): string[] {
    return this.rows.filter((row) => !row.voided).map((row) => row.tokenHash);
  }
}

function withHandler(
  body: (
    handle: (job: m1.JobContext<"m5.send-email">) => Promise<void>,
    store: MemoryTokenStore,
    sent: EmailMessage[],
  ) => Promise<void>,
) {
  return withRollbackTx(async (tx) => {
    await seedTenancy(tx);
    const database = {
      db: tx,
      withTransaction: <T>(operation: (inner: Tx) => Promise<T>) => operation(tx),
    } as unknown as DatabaseService;
    const permissions = new PermissionService(
      database,
      new OrganizationsRepository(),
      new ProjectsRepository(),
      new PermissionFactsRepository(),
      new ConfigService({ CHAINOPS_EMAIL_VERIFICATION: "off" }),
    );
    const store = new MemoryTokenStore();
    const sent: EmailMessage[] = [];
    const service = new SendEmailService(
      new PermissionFacade(permissions),
      database,
      [store],
      { send: (message) => Promise.resolve(void sent.push(message)) },
      new ConfigService({ CHAINOPS_PUBLIC_URL: "https://chainops.example.test" }),
    );
    let registered: ((job: m1.JobContext<"m5.send-email">) => Promise<void>) | undefined;
    const queue = {
      register: (_name: string, handle: typeof registered) => {
        registered = handle;
      },
    } as unknown as m1.QueueService;
    new SendEmailHandler(queue, service).onModuleInit();
    if (!registered) throw new Error("m5.send-email was not registered");
    await body(registered, store, sent);
  });
}

const job = (data: SendEmailPayload): m1.JobContext<"m5.send-email"> => ({
  id: "019ae000-0000-7000-8000-000000000a48" as JobId,
  queue: "m5.send-email",
  data,
  retryCount: 0,
});

describe("m5.send-email handler (real permission service)", () => {
  it("[T-M5-020-AC1] delivered twice → one live token, the newest one", async () => {
    await withHandler(async (handle, store, sent) => {
      await assertDeliveredTwice(handle, job(payload()), () =>
        Promise.resolve(store.live().length),
      );
      expect(sent).toHaveLength(2);
      const newest = new URL((sent[1] as EmailMessage).link).searchParams.get("token") ?? "";
      expect(store.live()).toEqual([hashEmailToken(newest)]);
    });
  });

  it("[JOB-10] another system component cannot send e-mail (K17)", async () => {
    await withHandler(async (handle, store, sent) => {
      const error = await handle(job(payload("m5.notification-delivery"))).catch(
        (caught: unknown) => caught,
      );
      expect(error).toBeInstanceOf(NonRetryableJobError);
      expect((error as NonRetryableJobError).code).toBe("M5_FORBIDDEN");
      expect(store.rows).toHaveLength(0);
      expect(sent).toHaveLength(0);
    });
  });
});
