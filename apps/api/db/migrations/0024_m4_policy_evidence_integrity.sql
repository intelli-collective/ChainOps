-- DB-14/15: M4 owns restrictive FKs to provider primary keys.
ALTER TABLE "governance"."policy_versions"
  ADD CONSTRAINT "policy_versions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "platform"."projects"("id") ON DELETE RESTRICT,
  ADD CONSTRAINT "policy_versions_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "platform"."users"("id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "governance"."policy_evaluations"
  ADD CONSTRAINT "policy_evaluations_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "pipeline"."pipeline_runs"("id") ON DELETE RESTRICT,
  ADD CONSTRAINT "policy_evaluations_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "platform"."projects"("id") ON DELETE RESTRICT;
--> statement-breakpoint
-- Both tables are insert-only evidence. Schema defaults already grant SELECT and INSERT.
REVOKE UPDATE, DELETE, TRUNCATE ON "governance"."policy_versions", "governance"."policy_evaluations" FROM chainops_app, PUBLIC;
