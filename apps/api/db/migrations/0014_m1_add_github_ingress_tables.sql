CREATE TABLE "pipeline"."repositories" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"project_id" uuid NOT NULL,
	"installation_id" uuid NOT NULL,
	"github_repo_id" bigint NOT NULL,
	"full_name" text NOT NULL,
	"default_branch" text NOT NULL,
	"status" text NOT NULL,
	"last_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "repositories_project_id_key" UNIQUE("project_id"),
	CONSTRAINT "repositories_status_check" CHECK ("pipeline"."repositories"."status" in ('connected', 'disconnected'))
);
--> statement-breakpoint
CREATE TABLE "pipeline"."webhook_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"delivery_id" text,
	"claimed_delivery_id" text,
	"event" text NOT NULL,
	"repository_id" uuid,
	"branch" text,
	"commit_sha" text,
	"result" text NOT NULL,
	"duplicate_count" integer DEFAULT 0 NOT NULL,
	"last_duplicate_at" timestamp with time zone,
	"run_id" uuid,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "webhook_deliveries_delivery_id_key" UNIQUE("delivery_id"),
	CONSTRAINT "webhook_deliveries_result_check" CHECK ("pipeline"."webhook_deliveries"."result" in
      ('accepted', 'not_trigger_branch', 'not_trigger_event', 'unknown_repository',
        'project_archived', 'project_deleted', 'runs_disabled', 'quota_exceeded', 'invalid_signature')),
	CONSTRAINT "webhook_deliveries_verified_id_check" CHECK (("pipeline"."webhook_deliveries"."result" = 'invalid_signature') = ("pipeline"."webhook_deliveries"."delivery_id" is null)),
	CONSTRAINT "webhook_deliveries_claimed_id_check" CHECK ("pipeline"."webhook_deliveries"."claimed_delivery_id" is null OR
      ("pipeline"."webhook_deliveries"."result" = 'invalid_signature' AND "pipeline"."webhook_deliveries"."claimed_delivery_id" ~ '^[0-9a-f-]{1,64}$')),
	CONSTRAINT "webhook_deliveries_invalid_metadata_check" CHECK ("pipeline"."webhook_deliveries"."result" <> 'invalid_signature' OR
      ("pipeline"."webhook_deliveries"."event" ~ '^[a-z_]{1,50}$' AND "pipeline"."webhook_deliveries"."repository_id" is null AND
       "pipeline"."webhook_deliveries"."branch" is null AND "pipeline"."webhook_deliveries"."commit_sha" is null AND "pipeline"."webhook_deliveries"."run_id" is null)),
	CONSTRAINT "webhook_deliveries_commit_sha_check" CHECK ("pipeline"."webhook_deliveries"."commit_sha" ~ '^[0-9a-f]{40}$'),
	CONSTRAINT "webhook_deliveries_duplicate_count_check" CHECK ("pipeline"."webhook_deliveries"."duplicate_count" >= 0)
);
--> statement-breakpoint
ALTER TABLE "pipeline"."repositories" ADD CONSTRAINT "repositories_installation_id_github_installations_id_fk" FOREIGN KEY ("installation_id") REFERENCES "pipeline"."github_installations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pipeline"."webhook_deliveries" ADD CONSTRAINT "webhook_deliveries_repository_id_repositories_id_fk" FOREIGN KEY ("repository_id") REFERENCES "pipeline"."repositories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pipeline"."webhook_deliveries" ADD CONSTRAINT "webhook_deliveries_run_id_pipeline_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "pipeline"."pipeline_runs"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "repositories_connected_github_repo_id_key" ON "pipeline"."repositories" USING btree ("github_repo_id") WHERE "pipeline"."repositories"."status" = 'connected';