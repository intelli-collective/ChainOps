CREATE TABLE "pipeline"."github_install_states" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"session_id" text NOT NULL,
	"state_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "github_install_states_state_hash_key" UNIQUE("state_hash")
);
--> statement-breakpoint
CREATE TABLE "pipeline"."github_installations" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"organization_id" uuid NOT NULL,
	"github_installation_id" bigint NOT NULL,
	"github_account_login" text NOT NULL,
	"repo_access" text NOT NULL,
	"status" text DEFAULT 'connected' NOT NULL,
	"connected_by_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"disconnected_at" timestamp with time zone,
	"unlinked_at" timestamp with time zone,
	CONSTRAINT "github_installations_repo_access_check" CHECK ("pipeline"."github_installations"."repo_access" in ('all', 'selected')),
	CONSTRAINT "github_installations_status_check" CHECK ("pipeline"."github_installations"."status" in ('connected', 'disconnected'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "github_installations_github_installation_id_active_key" ON "pipeline"."github_installations" USING btree ("github_installation_id") WHERE "pipeline"."github_installations"."unlinked_at" IS NULL;

--> statement-breakpoint
ALTER TABLE "pipeline"."github_installations" ADD CONSTRAINT "github_installations_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "platform"."organizations"("id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "pipeline"."github_installations" ADD CONSTRAINT "github_installations_connected_by_user_id_fkey" FOREIGN KEY ("connected_by_user_id") REFERENCES "platform"."users"("id") ON DELETE RESTRICT;
