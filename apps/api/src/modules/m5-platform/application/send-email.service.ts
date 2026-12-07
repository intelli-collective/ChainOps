// The `m5.send-email` job's logic (Jobs-and-Events §2, ADR-019 rule 7.2). The payload carries IDs
// only; the job itself creates the token, stores only its SHA-256 hash and puts the raw token in
// the e-mail. Every delivery, including a retry, makes a fresh token and voids the previous one,
// so a link from a failed or duplicate attempt never works.
import { createHash, randomBytes } from "node:crypto";
import { Inject, Injectable, Logger, type LoggerService, Optional } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { m5, type SendEmailPayload } from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { NonRetryableJobError } from "../../../platform/errors/platform.error.js";
import { emailLink, renderEmail } from "../domain/email-templates.js";
import { EMAIL_SENDER, type EmailSender } from "./email-sender.js";
import { EMAIL_TOKEN_STORES, type EmailTokenStore } from "./email-token-store.js";

export type SendEmailOutcome = "sent" | "skipped";

/** Same format as session token hashes (ADR-019 rule 1.1): SHA-256, hex. */
export function hashEmailToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

@Injectable()
export class SendEmailService {
  constructor(
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    private readonly database: DatabaseService,
    @Inject(EMAIL_TOKEN_STORES) private readonly stores: readonly EmailTokenStore[],
    @Inject(EMAIL_SENDER) private readonly sender: EmailSender,
    private readonly config: ConfigService,
    @Optional()
    private readonly logger: LoggerService = new Logger(SendEmailService.name),
  ) {}

  async send(payload: SendEmailPayload): Promise<SendEmailOutcome> {
    // JOB-10: re-authorize first; only the `m5.email` component may send (Permission-Catalogue).
    await this.permissions.forJob(payload, "system.email.send");
    const store = this.stores.find((candidate) => candidate.kind === payload.emailKind);
    if (!store) {
      // The kind's token table is not built yet (T-M5-021, T-M5-022, invitations): a bug or a
      // missing binding, which retrying cannot fix.
      throw new NonRetryableJobError(
        "PLATFORM_INTERNAL_ERROR",
        `no e-mail token store for ${payload.emailKind}`,
      );
    }

    const token = randomBytes(32).toString("base64url");
    const subject = await this.database.withTransaction(async (tx) => {
      const found = await store.prepareInTx(tx, payload.subjectId, new Date());
      if (found)
        await store.issueInTx(tx, payload.subjectId, hashEmailToken(token), found.expiresAt);
      return found;
    });
    const meta = {
      module: "m5",
      kind: payload.emailKind,
      subjectId: payload.subjectId,
      requestId: payload.requestId,
    };
    if (!subject) {
      this.logger.log({ event: "email.skipped", ...meta, msg: "Nothing to send for this subject" });
      return "skipped";
    }

    // BE-12: the network call runs after the token commits. If it fails, the job retries and the
    // next attempt voids this token before it could ever be used.
    const link = emailLink(
      this.config.getOrThrow<string>("CHAINOPS_PUBLIC_URL"),
      payload.emailKind,
      token,
    );
    await this.sender.send(renderEmail(payload.emailKind, subject.recipient, link));
    this.logger.log({ event: "email.job_done", ...meta, msg: "E-mail handed to the transport" });
    return "sent";
  }
}
