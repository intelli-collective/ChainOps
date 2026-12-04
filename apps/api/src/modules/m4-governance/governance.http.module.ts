import { Module } from "@nestjs/common";
import { GovernanceModule } from "./governance.module.js";

@Module({ imports: [GovernanceModule] })
export class GovernanceHttpModule {}
