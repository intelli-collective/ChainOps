import { Module } from "@nestjs/common";
import { PipelineModule } from "./pipeline.module.js";

@Module({ imports: [PipelineModule] })
export class PipelineJobsModule {}
