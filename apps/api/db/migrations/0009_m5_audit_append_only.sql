-- platform.audit_events is append-only (ADR-021 rules 1.1-1.2, DB-38, Shared-Tables T-10).
-- Guard 1: the app role keeps only SELECT and INSERT (default privileges gave it more).
REVOKE UPDATE, DELETE, TRUNCATE ON "platform"."audit_events" FROM chainops_app;
--> statement-breakpoint
-- Guard 2: a trigger refuses UPDATE, DELETE and TRUNCATE for every role, the owner included.
-- A later pseudonymization (ADR-021 rule 1.4) is a migrator procedure that handles it explicitly.
CREATE FUNCTION "platform"."audit_events_refuse_change"() RETURNS trigger
  LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'platform.audit_events is append-only: % refused', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION "platform"."audit_events_refuse_change"() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER "audit_events_refuse_update_delete"
  BEFORE UPDATE OR DELETE ON "platform"."audit_events"
  FOR EACH ROW EXECUTE FUNCTION "platform"."audit_events_refuse_change"();
--> statement-breakpoint
CREATE TRIGGER "audit_events_refuse_truncate"
  BEFORE TRUNCATE ON "platform"."audit_events"
  FOR EACH STATEMENT EXECUTE FUNCTION "platform"."audit_events_refuse_change"();
