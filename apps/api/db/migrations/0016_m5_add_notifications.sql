CREATE TABLE "platform"."notifications" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"recipient_user_id" uuid NOT NULL,
	"organization_id" uuid NOT NULL,
	"project_id" uuid,
	"type" text NOT NULL,
	"resource_type" text NOT NULL,
	"resource_id" uuid NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"link" text NOT NULL,
	"source_event_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"read_at" timestamp with time zone,
	CONSTRAINT "notifications_source_event_id_recipient_user_id_key" UNIQUE("source_event_id","recipient_user_id"),
	CONSTRAINT "notifications_type_check" CHECK (type IN ('run.failed', 'run.awaiting_approval', 'run.approved', 'run.rejected', 'wallet.balance_low', 'deployment.confirmed', 'deployment.failed', 'alert.triggered')),
	CONSTRAINT "notifications_resource_type_check" CHECK (resource_type IN ('organization', 'project', 'member', 'invitation', 'github_installation', 'repository', 'pipeline_config', 'run', 'environment', 'wallet', 'deployment', 'registry_entry', 'watcher', 'alert_rule', 'alert', 'policy_version', 'finding'))
);
--> statement-breakpoint
ALTER TABLE "platform"."notifications" ADD CONSTRAINT "notifications_recipient_user_id_fkey" FOREIGN KEY ("recipient_user_id") REFERENCES "platform"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."notifications" ADD CONSTRAINT "notifications_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "platform"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."notifications" ADD CONSTRAINT "notifications_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "platform"."projects"("id") ON DELETE restrict ON UPDATE no action;