import { describe, expect, it } from "vitest";
import { emailLink, escapeHtml, renderEmail } from "./email-templates.js";

const PUBLIC_URL = "https://chainops.example.test";
const TOKEN = "test-token-not-real_0123456789";

describe("email templates", () => {
  it("[ADR-019 r6.4] links use CHAINOPS_PUBLIC_URL and the kind's page", () => {
    expect(emailLink(PUBLIC_URL, "password_reset", TOKEN)).toBe(
      `${PUBLIC_URL}/reset-password?token=${TOKEN}`,
    );
    expect(emailLink(PUBLIC_URL, "email_verification", TOKEN)).toBe(
      `${PUBLIC_URL}/verify-email?token=${TOKEN}`,
    );
    expect(emailLink(PUBLIC_URL, "invitation", TOKEN)).toBe(
      `${PUBLIC_URL}/invitations/accept?token=${TOKEN}`,
    );
  });

  it("[ADR-019 r6.4] a local http URL keeps its scheme, host and port", () => {
    expect(emailLink("http://localhost:3000", "password_reset", TOKEN)).toBe(
      `http://localhost:3000/reset-password?token=${TOKEN}`,
    );
  });

  it("[ADR-019 r7.3] every kind renders plain text and HTML that both carry the link", () => {
    for (const kind of ["password_reset", "email_verification", "invitation"] as const) {
      const link = emailLink(PUBLIC_URL, kind, TOKEN);
      const message = renderEmail(kind, { email: "ada@example.test", name: "Ada" }, link);
      expect(message.to).toBe("ada@example.test");
      expect(message.subject.length).toBeGreaterThan(0);
      expect(message.text).toContain(link);
      expect(message.html).toContain(escapeHtml(link));
      expect(message.link).toBe(link);
    }
  });

  it("[ADR-019 r7.3] names from the database are escaped in HTML", () => {
    const message = renderEmail(
      "invitation",
      { email: "a@example.test", name: '<script>"x"</script>', scopeName: "Acme & <b>Co</b>" },
      emailLink(PUBLIC_URL, "invitation", TOKEN),
    );
    expect(message.html).not.toContain("<script>");
    expect(message.html).not.toContain("<b>");
    expect(message.html).toContain("&lt;script&gt;&quot;x&quot;&lt;/script&gt;");
    expect(message.html).toContain("Acme &amp; &lt;b&gt;Co&lt;/b&gt;");
  });

  it("[ADR-019 r7.3] a scope name cannot add a line break to the subject header", () => {
    const message = renderEmail(
      "invitation",
      { email: "a@example.test", scopeName: "Acme\r\nBcc: someone@example.test" },
      emailLink(PUBLIC_URL, "invitation", TOKEN),
    );
    expect(message.subject).not.toMatch(/[\r\n]/);
  });

  it("escapeHtml escapes the five HTML characters", () => {
    expect(escapeHtml(`&<>"'`)).toBe("&amp;&lt;&gt;&quot;&#39;");
  });

  it("[#165] the verification e-mail tells a stranger not to open the link", () => {
    const message = renderEmail(
      "email_verification",
      { email: "ada@example.test" },
      emailLink(PUBLIC_URL, "email_verification", TOKEN),
    );
    for (const body of [message.text, message.html]) {
      expect(body).toContain("If you did not create this account, ignore this e-mail");
    }
  });
});
