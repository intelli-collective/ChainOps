// E-mail content for the `m5.send-email` job (ADR-019 rule 7.3: plain text plus escaped HTML).
// Pure functions: no I/O, no logging. The raw token appears only inside the returned link.
import type { SendEmailPayload } from "@chainops/contracts";

export type EmailKind = SendEmailPayload["emailKind"];

/** What the token store knows about the recipient, read inside the job's transaction. */
export interface EmailRecipient {
  readonly email: string;
  readonly name?: string;
  /** Invitation only: the organization or project the person is invited to. */
  readonly scopeName?: string;
}

export interface EmailMessage {
  readonly kind: EmailKind;
  readonly to: string;
  readonly subject: string;
  readonly text: string;
  readonly html: string;
  /** The action link; it carries the raw token. Never log it outside the local console transport. */
  readonly link: string;
}

/**
 * ASSUMPTION: the web pages `(auth)/reset-password`, `(auth)/verify-email` and
 * `(auth)/invitations/accept` read the token from the `token` query parameter. If the pages
 * use another parameter or the URL fragment, change only this table.
 */
const LINK_PATHS: Readonly<Record<EmailKind, string>> = {
  password_reset: "/reset-password",
  email_verification: "/verify-email",
  invitation: "/invitations/accept",
};

/** ADR-019 rule 6.4: links use CHAINOPS_PUBLIC_URL, never the request Host header. */
export function emailLink(publicUrl: string, kind: EmailKind, token: string): string {
  const url = new URL(LINK_PATHS[kind], publicUrl);
  url.searchParams.set("token", token);
  return url.toString();
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

interface Copy {
  readonly subject: string;
  readonly intro: string;
  readonly action: string;
  readonly outro: string;
}

function copyFor(kind: EmailKind, recipient: EmailRecipient): Copy {
  switch (kind) {
    case "password_reset":
      return {
        subject: "Reset your ChainOps password",
        intro: "Someone asked to reset the password of your ChainOps account.",
        action: "Reset password",
        outro:
          "The link works once and expires soon. If you did not ask for this, ignore this e-mail.",
      };
    case "email_verification":
      return {
        subject: "Verify your ChainOps e-mail address",
        intro: "Confirm that this e-mail address belongs to your ChainOps account.",
        action: "Verify e-mail address",
        outro:
          "The link works once and expires in 24 hours. If you did not create this account, " +
          "ignore this e-mail and do not open the link.",
      };
    case "invitation":
      return {
        subject: `You are invited to ${recipient.scopeName ?? "ChainOps"}`,
        intro: `You have been invited to join ${recipient.scopeName ?? "a ChainOps workspace"}.`,
        action: "Accept invitation",
        outro: "Sign in with this e-mail address to accept. The link expires with the invitation.",
      };
  }
}

export function renderEmail(
  kind: EmailKind,
  recipient: EmailRecipient,
  link: string,
): EmailMessage {
  const copy = copyFor(kind, recipient);
  const greeting = recipient.name ? `Hello ${recipient.name},` : "Hello,";
  const text = [greeting, "", copy.intro, "", `${copy.action}: ${link}`, "", copy.outro, ""].join(
    "\n",
  );
  const html = [
    `<p>${escapeHtml(greeting)}</p>`,
    `<p>${escapeHtml(copy.intro)}</p>`,
    `<p><a href="${escapeHtml(link)}">${escapeHtml(copy.action)}</a></p>`,
    `<p>${escapeHtml(copy.outro)}</p>`,
  ].join("\n");
  return { kind, to: recipient.email, subject: oneLine(copy.subject), text, html, link };
}

/** A header value never carries a line break (no header injection through a scope name). */
function oneLine(value: string): string {
  return value.replace(/[\r\n]+/g, " ");
}
