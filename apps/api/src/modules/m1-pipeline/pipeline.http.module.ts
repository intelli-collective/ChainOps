import { Module } from "@nestjs/common";
import { GithubSetupController } from "./http/github-setup.controller.js";
import { PipelineModule } from "./pipeline.module.js";

@Module({
  imports: [PipelineModule],
  controllers: [GithubSetupController],
})
export class PipelineHttpModule {}
