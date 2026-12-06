import type {
  ConnectionStatus,
  GitHubInstallationId,
  ProjectId,
  RepositoryId,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  pgSchema,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { githubInstallations } from "./github-installations.table.js";

const pipeline = pgSchema("pipeline");

// T-14 keeps the external repository ID stable across renames.
export const repositories = pipeline.table(
  "repositories",
  {
    id: uuid()
      .$type<RepositoryId>()
      .primaryKey()
      .default(sql`uuidv7()`),
    projectId: uuid().$type<ProjectId>().notNull(),
    installationId: uuid()
      .$type<GitHubInstallationId>()
      .notNull()
      .references(() => githubInstallations.id, { onDelete: "restrict" }),
    githubRepoId: bigint({ mode: "bigint" }).notNull(),
    fullName: text().notNull(),
    defaultBranch: text().notNull(),
    status: text().$type<ConnectionStatus>().notNull(),
    lastError: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("repositories_project_id_key").on(table.projectId),
    uniqueIndex("repositories_connected_github_repo_id_key")
      .on(table.githubRepoId)
      .where(sql`${table.status} = 'connected'`),
    check("repositories_status_check", sql`${table.status} in ('connected', 'disconnected')`),
  ],
);
