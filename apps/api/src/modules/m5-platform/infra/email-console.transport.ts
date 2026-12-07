// `console` transport (ADR-019 rule 7.1): on the local profile the worker writes the link to
// its log, so a developer can follow it. That log line is the e-mail itself, the one place a
// token may appear in a log, and only on local.
import { Logger, type LoggerService } from "@nestjs/common";
import type { InstallProfile } from "../../../platform/config/config.schema.js";
import type { EmailSender } from "../application/email-sender.js";
import type { EmailMessage } from "../domain/email-templates.js";

export class ConsoleEmailTransport implements EmailSender {
  constructor(
    private readonly profile: InstallProfile,
    private readonly logger: LoggerService = new Logger(ConsoleEmailTransport.name),
  ) {}

  send(message: EmailMessage): Promise<void> {
    if (this.profile === "local") {
      this.logger.log({
        event: "email.console",
        module: "m5",
        kind: message.kind,
        to: message.to,
        link: message.link,
        msg: `E-mail not sent (console transport). ${message.subject}: ${message.link}`,
      });
      return Promise.resolve();
    }
    // ASSUMPTION: hosted may run `console` while no provider is chosen (ADR-019 rule 7.5;
    // invitations then use the copyable link). Hosted logs are shared (LOG-05), so the link is
    // not written there and the e-mail is dropped. If hosted should fail the job instead,
    // throw NonRetryableJobError here.
    this.logger.warn({
      event: "email.not_delivered",
      module: "m5",
      kind: message.kind,
      msg: "E-mail not delivered: console transport on the hosted profile",
    });
    return Promise.resolve();
  }
}
