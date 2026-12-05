import { pgSchema } from "drizzle-orm/pg-core";

// The five module schemas (ADR-004 rule 10). They are declared here so that the snapshot knows
// them: otherwise a module's first table migration repeats CREATE SCHEMA and cannot be applied.
// Module table files still declare their own pgSchema object (ADR-004 rule 2).
export const platformSchema = pgSchema("platform");
export const pipelineSchema = pgSchema("pipeline");
export const governanceSchema = pgSchema("governance");
export const deploySchema = pgSchema("deploy");
export const monitorSchema = pgSchema("monitor");
