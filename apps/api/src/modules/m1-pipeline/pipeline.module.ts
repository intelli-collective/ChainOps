import { Module } from "@nestjs/common";
import { PipelineConfigService } from "./application/pipeline-config.service.js";
import { PipelineConfigRepository } from "./infra/pipeline-config.repository.js";

@Module({ providers: [PipelineConfigRepository, PipelineConfigService] })
export class PipelineModule {}
