import { Controller, HttpCode, Post, Req, Res, type RawBodyRequest } from "@nestjs/common";
import type { CorrelationId } from "@chainops/contracts";
import type { IncomingMessage, ServerResponse } from "node:http";
import { correlationIdFor } from "../../../platform/context/correlation-id.js";
import { CsrfExempt } from "../../../platform/http/csrf-exempt.decorator.js";
import { Public } from "../../../platform/http/public.decorator.js";
import { InvalidSignatureRateLimitedError } from "../application/invalid-signature-limiter.js";
import { WebhookService } from "../application/webhook.service.js";

interface WebhookRequest extends IncomingMessage {
  readonly ip?: string;
  readonly body?: unknown;
}

function header(request: IncomingMessage, key: string): string | undefined {
  const value = request.headers[key];
  return typeof value === "string" ? value : undefined;
}

@Controller("github")
export class WebhookController {
  constructor(private readonly webhook: WebhookService) {}

  @Public("github-webhook")
  @CsrfExempt("github-webhook")
  // No route throttler: ADR-007 r13 gives this route no general limit. Only failed signatures
  // are limited per IP, inside WebhookService (ADR-018 r2.4).
  @Post("webhook")
  @HttpCode(200)
  async receive(
    @Req() request: RawBodyRequest<WebhookRequest>,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<{ ok: true }> {
    try {
      await this.webhook.receive({
        rawBody: Buffer.isBuffer(request.body) ? request.rawBody : undefined,
        signature: header(request, "x-hub-signature-256"),
        delivery: header(request, "x-github-delivery"),
        event: header(request, "x-github-event"),
        correlationId: correlationIdFor(request) as CorrelationId,
        sourceIp: request.ip,
      });
    } catch (error) {
      // ADR-007 r13: a 429 carries the plain Retry-After header.
      if (error instanceof InvalidSignatureRateLimitedError && !response.headersSent) {
        response.setHeader("retry-after", String(error.retryAfterSeconds));
      }
      throw error;
    }
    return { ok: true };
  }
}
