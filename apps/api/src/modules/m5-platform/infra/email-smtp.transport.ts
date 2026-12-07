// `smtp` transport (ADR-019 rule 7.1, Configuration-List §7) through nodemailer.
// ASSUMPTION: nodemailer is the SMTP client (no ADR names one; owner-approved for T-M5-020,
// lead to confirm). Replacing it touches only this file.
import { Logger, type LoggerService } from "@nestjs/common";
import nodemailer from "nodemailer";
import type SMTPTransport from "nodemailer/lib/smtp-transport/index.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import type { EmailSender } from "../application/email-sender.js";
import type { EmailMessage } from "../domain/email-templates.js";

export interface SmtpSettings {
  readonly host: string;
  readonly port: number;
  readonly security: "starttls" | "tls";
  readonly user?: string;
  readonly password?: string;
  readonly from: string;
}

export interface MailTransporter {
  sendMail(mail: {
    from: string;
    to: string;
    subject: string;
    text: string;
    html: string;
  }): Promise<unknown>;
}

export function smtpTransportOptions(settings: SmtpSettings): SMTPTransport.Options {
  return {
    host: settings.host,
    port: settings.port,
    // `tls`: TLS from the first byte (usually 465). `starttls`: upgrade is required, never
    // optional, so credentials never travel in clear text.
    secure: settings.security === "tls",
    requireTLS: settings.security === "starttls",
    auth:
      settings.user !== undefined
        ? { user: settings.user, pass: settings.password ?? "" }
        : undefined,
    // nodemailer's own logger would print the SMTP conversation, which carries the message.
    logger: false,
    debug: false,
    // Message content never names a file or URL for nodemailer to fetch.
    disableFileAccess: true,
    disableUrlAccess: true,
    // nodemailer waits up to 2 min to connect and 10 min on an idle socket by default; a stalled
    // server would hold a worker slot that long. Fail fast and let the job retry (K4).
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 60_000,
  };
}

export class SmtpEmailTransport implements EmailSender {
  private readonly transporter: MailTransporter;

  constructor(
    private readonly settings: SmtpSettings,
    transporter?: MailTransporter,
    private readonly logger: LoggerService = new Logger(SmtpEmailTransport.name),
  ) {
    this.transporter = transporter ?? nodemailer.createTransport(smtpTransportOptions(settings));
  }

  async send(message: EmailMessage): Promise<void> {
    try {
      await this.transporter.sendMail({
        from: this.settings.from,
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
      });
    } catch (error) {
      // A nodemailer error can quote the SMTP reply or the message. Only its code goes on:
      // no `cause`, so neither the job's failure record nor the log can carry the link.
      const code =
        typeof (error as { code?: unknown }).code === "string"
          ? (error as { code: string }).code
          : "UNKNOWN";
      this.logger.warn({
        event: "email.send_failed",
        module: "m5",
        kind: message.kind,
        smtpCode: code,
        msg: "SMTP delivery failed; the job will retry with a fresh token",
      });
      throw new UnavailableError("email");
    }
    this.logger.log({ event: "email.sent", module: "m5", kind: message.kind, msg: "E-mail sent" });
  }
}
