// /api/v1/setup routes for first-run GitHub App registration (ADR-016 r6, OQ-16).
// @Public() per Permission-Catalogue §5: protected by one-time CHAINOPS_SETUP_TOKEN and single-use state.
import { Body, Controller, Get, HttpCode, Post } from "@nestjs/common";
import { toProblem } from "../../../platform/errors/result.js";
import { Public } from "../../../platform/http/public.decorator.js";
import {
  GithubSetupService,
  type SetupCompleteResult,
  type SetupStartResult,
  type SetupStatus,
} from "../application/github-setup.service.js";
import {
  type SetupCompleteBody,
  setupCompleteBody,
  type SetupStartBody,
  setupStartBody,
} from "./github-setup.schema.js";

@Controller("setup")
export class GithubSetupController {
  constructor(private readonly setup: GithubSetupService) {}

  @Public("GitHub App setup status check (ADR-016 r6.1)")
  @Get("status")
  getStatus(): Promise<SetupStatus> {
    return this.setup.getStatus();
  }

  @Public("GitHub App setup protected by one-time CHAINOPS_SETUP_TOKEN (ADR-016 r6.1)")
  @Post("start")
  @HttpCode(200)
  async start(@Body({ schema: setupStartBody }) body: SetupStartBody): Promise<SetupStartResult> {
    const result = await this.setup.startSetup(body.setupToken);
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }

  @Public("GitHub App manifest completion protected by single-use state (ADR-016 r6.2)")
  @Post("complete")
  @HttpCode(201)
  async complete(
    @Body({ schema: setupCompleteBody }) body: SetupCompleteBody,
  ): Promise<SetupCompleteResult> {
    const result = await this.setup.completeSetup(body);
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }
}
