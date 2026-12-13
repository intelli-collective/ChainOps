// M1-private (#156, ADR-024 rule 6.1 as amended): repositories GitHub listed for an installation
// that no project uses yet. The row ID is the `RepositoryId` the project wizard sends (C-031);
// linking moves it to pipeline.repositories (T-14) with the same ID and deletes the row here.
import type { GitHubInstallationId, RepositoryId } from "@chainops/contracts";
import { sql } from "drizzle-orm";
import { bigint, pgSchema, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { githubInstallations } from "./github-installations.table.js";

const pipeline = pgSchema("pipeline");

export const grantedRepositories = pipeline.table(
  "granted_repositories",
  {
    id: uuid()
      .$type<RepositoryId>()
      .primaryKey()
      .default(sql`uuidv7()`),
    installationId: uuid()
      .$type<GitHubInstallationId>()
      .notNull()
      .references(() => githubInstallations.id, { onDelete: "cascade" }),
    githubRepoId: bigint({ mode: "bigint" }).notNull(),
    fullName: text().notNull(),
    defaultBranch: text().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("granted_repositories_installation_id_github_repo_id_key").on(
      table.installationId,
      table.githubRepoId,
    ),
  ],
);
