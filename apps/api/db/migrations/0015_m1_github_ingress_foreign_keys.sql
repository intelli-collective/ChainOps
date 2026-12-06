ALTER TABLE "pipeline"."repositories" ADD CONSTRAINT "repositories_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "platform"."projects"("id") ON DELETE RESTRICT;
--> statement-breakpoint
CREATE FUNCTION "pipeline"."guard_repository_binding_update"() RETURNS trigger
  LANGUAGE plpgsql AS $$
BEGIN
  IF (OLD.project_id, OLD.github_repo_id)
    IS DISTINCT FROM (NEW.project_id, NEW.github_repo_id) THEN
    RAISE EXCEPTION 'Repository project binding is immutable'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'repositories_binding_immutable';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "repositories_guard_binding_update"
  BEFORE UPDATE ON "pipeline"."repositories"
  FOR EACH ROW EXECUTE FUNCTION "pipeline"."guard_repository_binding_update"();
