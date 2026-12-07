import { createServer, type AddressInfo } from "node:net";
import type { ConfigService } from "@nestjs/config";
import type { LoggerService } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { emailLink, renderEmail } from "../domain/email-templates.js";
import { ConsoleEmailTransport } from "./email-console.transport.js";
import { createEmailSender } from "./email-sender.factory.js";
import {
  type MailTransporter,
  SmtpEmailTransport,
  smtpTransportOptions,
} from "./email-smtp.transport.js";

const TOKEN = "test-token-not-real_0123456789";
const message = renderEmail(
  "password_reset",
  { email: "ada@example.test", name: "Ada" },
  emailLink("https://chainops.example.test", "password_reset", TOKEN),
);

function captureLogger() {
  const lines: unknown[] = [];
  const record = (...args: unknown[]) => {
    lines.push(args);
  };
  const logger = { log: record, warn: record, error: record, debug: record, verbose: record };
  return { logger: logger as LoggerService, logged: () => JSON.stringify(lines) };
}

const settings = {
  host: "smtp.example.test",
  port: 587,
  security: "starttls" as const,
  user: "<SMTP_USER>",
  password: "<SMTP_PASSWORD>",
  from: "ChainOps <no-reply@example.test>",
};

describe("ConsoleEmailTransport", () => {
  it("[ADR-019 r7.1] local: writes the link to the worker log", async () => {
    const { logger, logged } = captureLogger();
    await new ConsoleEmailTransport("local", logger).send(message);
    expect(logged()).toContain(message.link);
  });

  it("[T-M5-020-AC2] hosted: drops the e-mail and logs no token", async () => {
    const { logger, logged } = captureLogger();
    await new ConsoleEmailTransport("hosted", logger).send(message);
    expect(logged()).toContain("email.not_delivered");
    expect(logged()).not.toContain(TOKEN);
  });
});

describe("SmtpEmailTransport", () => {
  it("[ADR-019 r7.1] sends from CHAINOPS_EMAIL_FROM with text and HTML parts", async () => {
    const sendMail = vi.fn<MailTransporter["sendMail"]>().mockResolvedValue({});
    const { logger } = captureLogger();
    await new SmtpEmailTransport(settings, { sendMail }, logger).send(message);
    expect(sendMail).toHaveBeenCalledWith({
      from: settings.from,
      to: "ada@example.test",
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
  });

  it("[T-M5-020-AC2] success: the log line carries no token", async () => {
    const { logger, logged } = captureLogger();
    await new SmtpEmailTransport(settings, { sendMail: () => Promise.resolve({}) }, logger).send(
      message,
    );
    expect(logged()).toContain("email.sent");
    expect(logged()).not.toContain(TOKEN);
  });

  it("[T-M5-020-AC2] failure: UnavailableError without cause, no token in log or error", async () => {
    const { logger, logged } = captureLogger();
    // A transport error that quotes the message, as an SMTP reply can.
    const failing = Object.assign(new Error(`550 rejected: ${message.text}`), { code: "EMESSAGE" });
    const transport = new SmtpEmailTransport(
      settings,
      { sendMail: () => Promise.reject(failing) },
      logger,
    );
    const error = await transport.send(message).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(UnavailableError);
    expect((error as UnavailableError).dependency).toBe("email");
    expect((error as Error).cause).toBeUndefined();
    expect(JSON.stringify(error) + String(error)).not.toContain(TOKEN);
    expect(logged()).toContain("EMESSAGE");
    expect(logged()).not.toContain(TOKEN);
  });

  it("[T-M5-020-AC2] real nodemailer, refused connection: no token in log or error", async () => {
    // A port that was free a moment ago: the connection is refused at once.
    const server = createServer();
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as AddressInfo;
    await new Promise<void>((resolve) => server.close(() => resolve()));

    const { logger, logged } = captureLogger();
    const transport = new SmtpEmailTransport(
      { ...settings, host: "127.0.0.1", port },
      undefined,
      logger,
    );
    const error = await transport.send(message).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(UnavailableError);
    expect(JSON.stringify(error) + String(error)).not.toContain(TOKEN);
    expect(logged()).not.toContain(TOKEN);
  });

  it("[K4] a stalled SMTP server fails within a minute, not nodemailer's 10 minutes", () => {
    expect(smtpTransportOptions(settings)).toMatchObject({
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 60_000,
    });
  });

  it("[ADR-019 r7.1] starttls requires the upgrade; tls is TLS from the first byte", () => {
    expect(smtpTransportOptions(settings)).toMatchObject({
      secure: false,
      requireTLS: true,
      logger: false,
      debug: false,
    });
    expect(smtpTransportOptions({ ...settings, security: "tls", port: 465 })).toMatchObject({
      secure: true,
      requireTLS: false,
    });
  });
});

describe("createEmailSender", () => {
  const config = (values: Record<string, unknown>) =>
    ({
      get: (name: string) => values[name],
      getOrThrow: (name: string) => {
        if (values[name] === undefined) throw new Error(`missing ${name}`);
        return values[name];
      },
    }) as unknown as ConfigService;

  it("[ADR-019 r7.1] console → ConsoleEmailTransport", () => {
    const sender = createEmailSender(
      config({ CHAINOPS_EMAIL_TRANSPORT: "console", CHAINOPS_INSTALL_PROFILE: "local" }),
    );
    expect(sender).toBeInstanceOf(ConsoleEmailTransport);
  });

  it("[ADR-019 r7.1] smtp → SmtpEmailTransport from the CHAINOPS_SMTP_* settings", () => {
    const sender = createEmailSender(
      config({
        CHAINOPS_EMAIL_TRANSPORT: "smtp",
        CHAINOPS_SMTP_HOST: settings.host,
        CHAINOPS_SMTP_PORT: settings.port,
        CHAINOPS_SMTP_SECURITY: settings.security,
        CHAINOPS_SMTP_USER: settings.user,
        CHAINOPS_SMTP_PASSWORD: settings.password,
        CHAINOPS_EMAIL_FROM: settings.from,
      }),
    );
    expect(sender).toBeInstanceOf(SmtpEmailTransport);
  });
});
