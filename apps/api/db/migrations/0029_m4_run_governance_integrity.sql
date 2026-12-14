-- DB-14/15: only provider primary keys are referenced across schemas.
ALTER TABLE "governance"."run_governance"
  ADD CONSTRAINT "run_governance_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "pipeline"."pipeline_runs"("id") ON DELETE RESTRICT,
  ADD CONSTRAINT "run_governance_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "platform"."projects"("id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "governance"."run_approvals"
  ADD CONSTRAINT "run_approvals_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "pipeline"."pipeline_runs"("id") ON DELETE RESTRICT,
  ADD CONSTRAINT "run_approvals_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "platform"."projects"("id") ON DELETE RESTRICT,
  ADD CONSTRAINT "run_approvals_reviewer_user_id_fkey" FOREIGN KEY ("reviewer_user_id") REFERENCES "platform"."users"("id") ON DELETE RESTRICT;
--> statement-breakpoint
REVOKE UPDATE, DELETE, TRUNCATE ON "governance"."run_approvals" FROM chainops_app, PUBLIC;
REVOKE DELETE, TRUNCATE ON "governance"."run_governance" FROM chainops_app, PUBLIC;
