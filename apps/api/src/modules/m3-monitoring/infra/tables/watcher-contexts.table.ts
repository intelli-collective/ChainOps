// M3-private recovery context. Keeps the job's tenant/artifact references across worker restarts.
import type { ArtifactId, OrganizationId, WatcherId } from "@chainops/contracts";
import { foreignKey, pgSchema, uuid, text } from "drizzle-orm/pg-core";
import { watchers } from "./watchers.table.js";

export const watcherContexts = pgSchema("monitor").table(
  "watcher_contexts",
  {
    watcherId: uuid().$type<WatcherId>().primaryKey(),
    organizationId: uuid().$type<OrganizationId>().notNull(),
    artifactId: uuid().$type<ArtifactId>().notNull(),
    // Immutable artifact display name, resolved through C-017 when the handoff is accepted.
    contractName: text().notNull(),
  },
  (table) => [
    foreignKey({ columns: [table.watcherId], foreignColumns: [watchers.id] }).onDelete("restrict"),
  ],
);
