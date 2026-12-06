import { Controller, Get, Req, Res } from "@nestjs/common";
import { ApiOkResponse } from "@nestjs/swagger";
import { z } from "zod";
import { Public } from "../http/public.decorator.js";
import { unavailableProblem } from "./problem.js";
import { ReadinessService } from "./readiness.service.js";

/**
 * 200 body of both probes, for the OpenAPI document and the typed client.
 * ASSUMPTION: kept here, not in packages/contracts, because only the probes and their callers use
 * it and contracts.d.ts has no health type. Move it if the lead wants every response there.
 */
export const probeOk = z.object({ status: z.literal("ok") });

interface ProbeResponse {
  status(code: number): unknown;
  setHeader(name: string, value: string): unknown;
}

/** Public health routes of the api: /api/v1/health/live and /ready (ADR-009 rules 12-13). */
@Controller("health")
export class HealthController {
  constructor(private readonly readiness: ReadinessService) {}

  @Public("HLT-01: process liveness for Docker and outside uptime monitors")
  @Get("live")
  @ApiOkResponse({ standardSchema: probeOk })
  live() {
    return { status: "ok" } as const;
  }

  @Public("HLT-02: cached readiness for Docker and the reverse proxy")
  @Get("ready")
  @ApiOkResponse({ standardSchema: probeOk })
  async ready(
    @Req() request: { id?: unknown },
    @Res({ passthrough: true }) response: ProbeResponse,
  ) {
    if (await this.readiness.isReady()) return { status: "ok" } as const;
    response.status(503);
    response.setHeader("content-type", "application/problem+json; charset=utf-8");
    response.setHeader("retry-after", String(Math.ceil(this.readiness.maxAgeMs / 1000)));
    return unavailableProblem(typeof request.id === "string" ? request.id : undefined);
  }
}
