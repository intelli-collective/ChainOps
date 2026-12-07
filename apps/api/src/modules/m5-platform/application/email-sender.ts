// One `EmailSender` with two transports (ADR-019 rule 7.1, Configuration-List §7). Only the
// worker builds one: e-mail goes out from the `m5.send-email` job, never from a request.
import type { EmailMessage } from "../domain/email-templates.js";

export interface EmailSender {
  /** Delivers one message. Throws UnavailableError("email") when the transport fails. */
  send(message: EmailMessage): Promise<void>;
}

export const EMAIL_SENDER = Symbol("m5.EmailSender");
