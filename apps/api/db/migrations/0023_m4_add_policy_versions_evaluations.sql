CREATE TABLE "governance"."policy_evaluations" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"run_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"policy_version_id" uuid NOT NULL,
	"scan_id" uuid,
	"decision" text NOT NULL,
	"reasons" jsonb NOT NULL,
	"trigger" text NOT NULL,
	"supersedes_evaluation_id" uuid,
	"evaluated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "policy_evaluations_project_id_run_id_id_key" UNIQUE("project_id","run_id","id"),
	CONSTRAINT "policy_evaluations_decision_check" CHECK ("governance"."policy_evaluations"."decision" IN ('allowed', 'review_required', 'blocked')),
	CONSTRAINT "policy_evaluations_trigger_check" CHECK ("governance"."policy_evaluations"."trigger" IN ('stage', 'reevaluation')),
	CONSTRAINT "policy_evaluations_reasons_check" CHECK (CASE WHEN jsonb_typeof("governance"."policy_evaluations"."reasons") = 'array' THEN
        NOT jsonb_path_exists("governance"."policy_evaluations"."reasons", 'strict $[*] ? (@.type() != "string")')
        ELSE false END),
	CONSTRAINT "policy_evaluations_supersession_check" CHECK (("governance"."policy_evaluations"."trigger" = 'reevaluation') = ("governance"."policy_evaluations"."supersedes_evaluation_id" IS NOT NULL)
        AND "governance"."policy_evaluations"."id" IS DISTINCT FROM "governance"."policy_evaluations"."supersedes_evaluation_id")
);
--> statement-breakpoint
CREATE TABLE "governance"."policy_versions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"project_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"rules" jsonb NOT NULL,
	"require_human_approval" boolean DEFAULT true NOT NULL,
	"reevaluate_pending_requested" boolean NOT NULL,
	"created_by_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "policy_versions_project_id_version_key" UNIQUE("project_id","version"),
	CONSTRAINT "policy_versions_project_id_id_key" UNIQUE("project_id","id"),
	CONSTRAINT "policy_versions_version_check" CHECK ("governance"."policy_versions"."version" > 0),
	CONSTRAINT "policy_versions_rules_check" CHECK (CASE WHEN jsonb_typeof("governance"."policy_versions"."rules") = 'object' THEN
        "governance"."policy_versions"."rules" ?& ARRAY['schemaVersion', 'blockOnSeverities', 'reviewOnSeverities', 'extraRules']
        AND "governance"."policy_versions"."rules" - ARRAY['schemaVersion', 'blockOnSeverities', 'reviewOnSeverities', 'extraRules'] = '{}'::jsonb
        AND "governance"."policy_versions"."rules" -> 'schemaVersion' = '1'::jsonb
        AND CASE WHEN jsonb_typeof(("governance"."policy_versions"."rules" -> 'blockOnSeverities')) = 'array'
    THEN jsonb_array_length(("governance"."policy_versions"."rules" -> 'blockOnSeverities')) = CASE WHEN ("governance"."policy_versions"."rules" -> 'blockOnSeverities') ? 'high' THEN 1 ELSE 0 END + CASE WHEN ("governance"."policy_versions"."rules" -> 'blockOnSeverities') ? 'medium' THEN 1 ELSE 0 END + CASE WHEN ("governance"."policy_versions"."rules" -> 'blockOnSeverities') ? 'low' THEN 1 ELSE 0 END + CASE WHEN ("governance"."policy_versions"."rules" -> 'blockOnSeverities') ? 'informational' THEN 1 ELSE 0 END + CASE WHEN ("governance"."policy_versions"."rules" -> 'blockOnSeverities') ? 'optimization' THEN 1 ELSE 0 END
    ELSE false END
        AND CASE WHEN jsonb_typeof(("governance"."policy_versions"."rules" -> 'reviewOnSeverities')) = 'array'
    THEN jsonb_array_length(("governance"."policy_versions"."rules" -> 'reviewOnSeverities')) = CASE WHEN ("governance"."policy_versions"."rules" -> 'reviewOnSeverities') ? 'high' THEN 1 ELSE 0 END + CASE WHEN ("governance"."policy_versions"."rules" -> 'reviewOnSeverities') ? 'medium' THEN 1 ELSE 0 END + CASE WHEN ("governance"."policy_versions"."rules" -> 'reviewOnSeverities') ? 'low' THEN 1 ELSE 0 END + CASE WHEN ("governance"."policy_versions"."rules" -> 'reviewOnSeverities') ? 'informational' THEN 1 ELSE 0 END + CASE WHEN ("governance"."policy_versions"."rules" -> 'reviewOnSeverities') ? 'optimization' THEN 1 ELSE 0 END
    ELSE false END
        AND "governance"."policy_versions"."rules" -> 'extraRules' = '[]'::jsonb
        ELSE false END)
);
--> statement-breakpoint
ALTER TABLE "governance"."policy_evaluations" ADD CONSTRAINT "policy_evaluations_scan_id_security_scans_id_fk" FOREIGN KEY ("scan_id") REFERENCES "governance"."security_scans"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "governance"."policy_evaluations" ADD CONSTRAINT "policy_evaluations_project_id_policy_version_id_fkey" FOREIGN KEY ("project_id","policy_version_id") REFERENCES "governance"."policy_versions"("project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "governance"."policy_evaluations" ADD CONSTRAINT "policy_evaluations_project_run_supersedes_fkey" FOREIGN KEY ("project_id","run_id","supersedes_evaluation_id") REFERENCES "governance"."policy_evaluations"("project_id","run_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "policy_evaluations_stage_run_id_key" ON "governance"."policy_evaluations" USING btree ("run_id") WHERE "governance"."policy_evaluations"."trigger" = 'stage';