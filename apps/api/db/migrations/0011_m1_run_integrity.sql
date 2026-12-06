ALTER TABLE "pipeline"."pipeline_runs" ADD CONSTRAINT "pipeline_runs_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "platform"."projects"("id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "pipeline"."pipeline_runs" ADD CONSTRAINT "pipeline_runs_triggered_by_user_id_fkey" FOREIGN KEY ("triggered_by_user_id") REFERENCES "platform"."users"("id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "pipeline"."pipeline_runs" ADD CONSTRAINT "pipeline_runs_cancel_requested_by_user_id_fkey" FOREIGN KEY ("cancel_requested_by_user_id") REFERENCES "platform"."users"("id") ON DELETE RESTRICT;
--> statement-breakpoint
-- The composite run foreign keys also guarantee that these projects exist.
CREATE FUNCTION "pipeline"."guard_pipeline_run_update"() RETURNS trigger
  LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.outcome IS NOT NULL
    AND (NEW.outcome, NEW.outcome_reason, NEW.outcome_at)
      IS DISTINCT FROM (OLD.outcome, OLD.outcome_reason, OLD.outcome_at) THEN
    RAISE EXCEPTION 'A recorded run outcome is immutable'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'pipeline_runs_outcome_once';
  END IF;
  IF OLD.status = 'finished' AND OLD IS DISTINCT FROM NEW THEN
    RAISE EXCEPTION 'A finished run is immutable'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'pipeline_runs_finished_immutable';
  END IF;
  IF (OLD.project_id, OLD.run_number, OLD.config_version_id)
    IS DISTINCT FROM (NEW.project_id, NEW.run_number, NEW.config_version_id) THEN
    RAISE EXCEPTION 'Run numbering and configuration binding are immutable'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'pipeline_runs_binding_immutable';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "pipeline_runs_guard_update"
  BEFORE UPDATE ON "pipeline"."pipeline_runs"
  FOR EACH ROW EXECUTE FUNCTION "pipeline"."guard_pipeline_run_update"();
