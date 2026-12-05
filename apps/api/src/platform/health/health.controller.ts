import { Controller, Get, Req, Res } from "@nestjs/common";
import { Public } from "../http/public.decorator.js";
import { unavailableProblem } from "./problem.js";
import { ReadinessService } from "./readiness.service.js";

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
  live() {
    return { status: "ok" } as const;
  }

  @Public("HLT-02: cached readiness for Docker and the reverse proxy")
  @Get("ready")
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
