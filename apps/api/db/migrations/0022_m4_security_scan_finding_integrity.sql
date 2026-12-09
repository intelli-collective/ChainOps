-- DB-14/15: M4 references provider primary keys. The application checks project scope.
ALTER TABLE "governance"."security_scans"
  ADD CONSTRAINT "security_scans_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "pipeline"."pipeline_runs"("id") ON DELETE RESTRICT,
  ADD CONSTRAINT "security_scans_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "platform"."projects"("id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "governance"."findings"
  ADD CONSTRAINT "findings_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "platform"."projects"("id") ON DELETE RESTRICT,
  ADD CONSTRAINT "findings_first_seen_run_id_fkey" FOREIGN KEY ("first_seen_run_id") REFERENCES "pipeline"."pipeline_runs"("id") ON DELETE RESTRICT,
  ADD CONSTRAINT "findings_last_seen_run_id_fkey" FOREIGN KEY ("last_seen_run_id") REFERENCES "pipeline"."pipeline_runs"("id") ON DELETE RESTRICT,
  ADD CONSTRAINT "findings_fixed_in_run_id_fkey" FOREIGN KEY ("fixed_in_run_id") REFERENCES "pipeline"."pipeline_runs"("id") ON DELETE RESTRICT,
  ADD CONSTRAINT "findings_acknowledged_by_user_id_fkey" FOREIGN KEY ("acknowledged_by_user_id") REFERENCES "platform"."users"("id") ON DELETE RESTRICT;
--> statement-breakpoint
REVOKE DELETE, TRUNCATE ON "governance"."security_scans", "governance"."findings" FROM chainops_app;
--> statement-breakpoint
CREATE FUNCTION "governance"."guard_security_scan_update"() RETURNS trigger
  LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status IN ('succeeded', 'failed') AND OLD IS DISTINCT FROM NEW THEN
    RAISE EXCEPTION 'A terminal security scan is immutable'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'security_scans_terminal_immutable';
  END IF;
  IF (OLD.id, OLD.run_id, OLD.project_id, OLD.commit_sha, OLD.branch, OLD.tool, OLD.started_at, OLD.created_at)
    IS DISTINCT FROM
    (NEW.id, NEW.run_id, NEW.project_id, NEW.commit_sha, NEW.branch, NEW.tool, NEW.started_at, NEW.created_at) THEN
    RAISE EXCEPTION 'Security scan binding is immutable'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'security_scans_binding_immutable';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "security_scans_guard_update"
  BEFORE UPDATE ON "governance"."security_scans"
  FOR EACH ROW EXECUTE FUNCTION "governance"."guard_security_scan_update"();
--> statement-breakpoint
CREATE FUNCTION "governance"."guard_finding_update"() RETURNS trigger
  LANGUAGE plpgsql AS $$
BEGIN
  IF (OLD.id, OLD.project_id, OLD.identity_hash, OLD.first_seen_run_id, OLD.created_at)
    IS DISTINCT FROM (NEW.id, NEW.project_id, NEW.identity_hash, NEW.first_seen_run_id, NEW.created_at) THEN
    RAISE EXCEPTION 'Finding identity and first-seen evidence are immutable'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'findings_binding_immutable';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "findings_guard_update"
  BEFORE UPDATE ON "governance"."findings"
  FOR EACH ROW EXECUTE FUNCTION "governance"."guard_finding_update"();
