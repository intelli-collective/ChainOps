CREATE TABLE "pipeline"."artifacts" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"run_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"contract_name" text NOT NULL,
	"source_file" text NOT NULL,
	"kind" text NOT NULL,
	"storage_key" text NOT NULL,
	"sha256" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"compiler_version" text NOT NULL,
	"compiler_settings" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "artifacts_run_id_source_file_contract_name_key" UNIQUE("run_id","source_file","contract_name"),
	CONSTRAINT "artifacts_kind_check" CHECK ("pipeline"."artifacts"."kind" in ('deployable', 'test_only')),
	CONSTRAINT "artifacts_sha256_check" CHECK ("pipeline"."artifacts"."sha256" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
CREATE TABLE "pipeline"."pipeline_runs" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"project_id" uuid NOT NULL,
	"run_number" integer NOT NULL,
	"trigger" text NOT NULL,
	"rerun_of_run_id" uuid,
	"triggered_by_user_id" uuid,
	"github_pusher_login" text,
	"commit_sha" text,
	"branch" text NOT NULL,
	"config_version_id" uuid NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"outcome" text,
	"outcome_reason" text,
	"tests_passed" integer,
	"tests_failed" integer,
	"tool_versions" jsonb,
	"build_variable_names" text[] DEFAULT ARRAY[]::text[] NOT NULL,
	"correlation_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"started_at" timestamp with time zone,
	"outcome_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"cancel_requested_by_user_id" uuid,
	"cancel_requested_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pipeline_runs_project_id_run_number_key" UNIQUE("project_id","run_number"),
	CONSTRAINT "pipeline_runs_project_id_id_key" UNIQUE("project_id","id"),
	CONSTRAINT "pipeline_runs_run_number_check" CHECK ("pipeline"."pipeline_runs"."run_number" > 0),
	CONSTRAINT "pipeline_runs_trigger_check" CHECK ("pipeline"."pipeline_runs"."trigger" in ('push', 'manual', 'rerun')),
	CONSTRAINT "pipeline_runs_commit_sha_check" CHECK ("pipeline"."pipeline_runs"."commit_sha" ~ '^[0-9a-f]{40}$'),
	CONSTRAINT "pipeline_runs_status_check" CHECK ("pipeline"."pipeline_runs"."status" in ('queued', 'running', 'finished')),
	CONSTRAINT "pipeline_runs_outcome_check" CHECK ("pipeline"."pipeline_runs"."outcome" in ('passed', 'policy_blocked', 'compile_failed', 'test_failed', 'cancelled', 'execution_error')),
	CONSTRAINT "pipeline_runs_status_outcome_check" CHECK (("pipeline"."pipeline_runs"."status" <> 'queued' OR "pipeline"."pipeline_runs"."outcome" IS NULL) AND ("pipeline"."pipeline_runs"."status" <> 'finished' OR "pipeline"."pipeline_runs"."outcome" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "pipeline"."pipeline_stages" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"run_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"name" text NOT NULL,
	"position" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"duration_ms" integer,
	"log_storage_key" text,
	"is_log_truncated" boolean DEFAULT false NOT NULL,
	"summary" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pipeline_stages_run_id_name_key" UNIQUE("run_id","name"),
	CONSTRAINT "pipeline_stages_name_position_check" CHECK (("pipeline"."pipeline_stages"."name", "pipeline"."pipeline_stages"."position") in
    (('checkout', 1), ('build', 2), ('test', 3), ('slither', 4), ('policy', 5), ('cleanup', 6))),
	CONSTRAINT "pipeline_stages_status_check" CHECK ("pipeline"."pipeline_stages"."status" in ('pending', 'running', 'passed', 'failed', 'skipped', 'cancelled'))
);
--> statement-breakpoint
ALTER TABLE "pipeline"."artifacts" ADD CONSTRAINT "artifacts_project_id_run_id_fkey" FOREIGN KEY ("project_id","run_id") REFERENCES "pipeline"."pipeline_runs"("project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pipeline"."pipeline_runs" ADD CONSTRAINT "pipeline_runs_config_version_id_pipeline_configs_id_fk" FOREIGN KEY ("config_version_id") REFERENCES "pipeline"."pipeline_configs"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pipeline"."pipeline_runs" ADD CONSTRAINT "pipeline_runs_project_id_rerun_of_run_id_fkey" FOREIGN KEY ("project_id","rerun_of_run_id") REFERENCES "pipeline"."pipeline_runs"("project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pipeline"."pipeline_stages" ADD CONSTRAINT "pipeline_stages_project_id_run_id_fkey" FOREIGN KEY ("project_id","run_id") REFERENCES "pipeline"."pipeline_runs"("project_id","id") ON DELETE restrict ON UPDATE no action;