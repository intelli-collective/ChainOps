// Picks the transport from CHAINOPS_EMAIL_TRANSPORT (Configuration-List §7). The worker config
// schema already requires FROM, HOST, USER and PASSWORD when the transport is `smtp`.
import type { ConfigService } from "@nestjs/config";
import type { InstallProfile } from "../../../platform/config/config.schema.js";
import type { EmailSender } from "../application/email-sender.js";
import { ConsoleEmailTransport } from "./email-console.transport.js";
import { SmtpEmailTransport } from "./email-smtp.transport.js";

export function createEmailSender(config: ConfigService): EmailSender {
  const transport = config.getOrThrow<"console" | "smtp">("CHAINOPS_EMAIL_TRANSPORT");
  if (transport === "console") {
    return new ConsoleEmailTransport(config.getOrThrow<InstallProfile>("CHAINOPS_INSTALL_PROFILE"));
  }
  return new SmtpEmailTransport({
    host: config.getOrThrow<string>("CHAINOPS_SMTP_HOST"),
    port: config.getOrThrow<number>("CHAINOPS_SMTP_PORT"),
    security: config.getOrThrow<"starttls" | "tls">("CHAINOPS_SMTP_SECURITY"),
    user: config.get<string>("CHAINOPS_SMTP_USER"),
    password: config.get<string>("CHAINOPS_SMTP_PASSWORD"),
    from: config.getOrThrow<string>("CHAINOPS_EMAIL_FROM"),
  });
}
