-- #207: integrity for governance.finding_observations (M4-private). Schemas touched: governance
-- (observations, a trigger on security_scans) and platform (foreign key to projects). The scan foreign
-- key is in the generated migration.
-- Default privileges gave the app role more than it needs: observations are insert-only (DB-14).
ALTER TABLE "governance"."finding_observations"
  ADD CONSTRAINT "finding_observations_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "platform"."projects"("id") ON DELETE RESTRICT;
--> statement-breakpoint
REVOKE UPDATE, DELETE, TRUNCATE ON "governance"."finding_observations" FROM chainops_app, PUBLIC;
--> statement-breakpoint
-- An observation can only be added to a scan of the same project that is still running. The writer
-- locks the scan row (FOR UPDATE) in the same transaction, so a finished scan never gains rows.
CREATE FUNCTION "governance"."guard_finding_observation_insert"() RETURNS trigger
  LANGUAGE plpgsql AS $$
DECLARE
  scan_project uuid;
  scan_status text;
BEGIN
  SELECT project_id, status INTO scan_project, scan_status
    FROM "governance"."security_scans" WHERE id = NEW.scan_id;
  -- An unknown scan is left to the foreign key, which reports it.
  IF NOT FOUND THEN
    RETURN NEW;
  END IF;
  IF scan_project IS DISTINCT FROM NEW.project_id THEN
    RAISE EXCEPTION 'Finding observation must belong to the scan project'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'finding_observations_scan_project';
  END IF;
  IF scan_status IS DISTINCT FROM 'running' THEN
    RAISE EXCEPTION 'Finding observations can only be added to a running scan'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'finding_observations_scan_running';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "finding_observations_guard_insert"
  BEFORE INSERT ON "governance"."finding_observations"
  FOR EACH ROW EXECUTE FUNCTION "governance"."guard_finding_observation_insert"();
--> statement-breakpoint
-- A scan can only become succeeded when its stored counts equal its observations by severity.
-- A failed scan (and a scan that is still running) keeps zero observations.
CREATE FUNCTION "governance"."guard_scan_counts_match_observations"() RETURNS trigger
  LANGUAGE plpgsql AS $$
DECLARE
  actual jsonb;
BEGIN
  SELECT jsonb_build_object(
      'high', count(*) FILTER (WHERE severity = 'high'),
      'medium', count(*) FILTER (WHERE severity = 'medium'),
      'low', count(*) FILTER (WHERE severity = 'low'),
      'informational', count(*) FILTER (WHERE severity = 'informational'),
      'optimization', count(*) FILTER (WHERE severity = 'optimization'))
    INTO actual FROM "governance"."finding_observations" WHERE scan_id = NEW.id;
  IF NEW.status = 'succeeded' AND NEW.finding_counts IS DISTINCT FROM actual THEN
    RAISE EXCEPTION 'Scan counts must equal its observations'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'security_scans_counts_match_observations';
  END IF;
  IF NEW.status = 'failed' AND actual IS DISTINCT FROM
    '{"high":0,"medium":0,"low":0,"informational":0,"optimization":0}'::jsonb THEN
    RAISE EXCEPTION 'A failed scan cannot keep observations'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'security_scans_failed_without_observations';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "security_scans_guard_counts"
  BEFORE UPDATE ON "governance"."security_scans"
  FOR EACH ROW WHEN (NEW.status IN ('succeeded', 'failed'))
  EXECUTE FUNCTION "governance"."guard_scan_counts_match_observations"();
