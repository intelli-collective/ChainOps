CREATE TABLE "pipeline"."github_app_credentials" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"singleton_key" text DEFAULT 'default' NOT NULL,
	"app_id" integer NOT NULL,
	"app_slug" text NOT NULL,
	"client_id" text NOT NULL,
	"client_secret_enc" text NOT NULL,
	"webhook_secret_enc" text NOT NULL,
	"private_key_enc" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "github_app_credentials_singleton_key_key" UNIQUE("singleton_key")
);
--> statement-breakpoint
CREATE TABLE "pipeline"."github_setup_sessions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"singleton_key" text DEFAULT 'default' NOT NULL,
	"state_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "github_setup_sessions_singleton_key_key" UNIQUE("singleton_key"),
	CONSTRAINT "github_setup_sessions_state_hash_key" UNIQUE("state_hash")
);
