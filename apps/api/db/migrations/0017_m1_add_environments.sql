CREATE TABLE "pipeline"."environments" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"project_id" uuid NOT NULL,
	"name" text NOT NULL,
	"network" text NOT NULL,
	"chain_id" bigint NOT NULL,
	"rpc_url_ciphertext" text,
	"explorer_url" text,
	"confirmations" integer NOT NULL,
	"deploy_rule_summary" text NOT NULL,
	"is_watcher_auto_start" boolean DEFAULT true NOT NULL,
	"connection_status" text DEFAULT 'not_checked' NOT NULL,
	"connection_checked_at" timestamp with time zone,
	"created_by_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "environments_project_id_name_key" UNIQUE("project_id","name"),
	CONSTRAINT "environments_network_chain_id_check" CHECK ((("pipeline"."environments"."network" = 'local_hardhat' AND "pipeline"."environments"."chain_id" = 31337) OR ("pipeline"."environments"."network" = 'sepolia' AND "pipeline"."environments"."chain_id" = 11155111))),
	CONSTRAINT "environments_connection_status_check" CHECK ("pipeline"."environments"."connection_status" in ('not_checked', 'reachable', 'unreachable', 'wrong_chain'))
);

--> statement-breakpoint
ALTER TABLE "pipeline"."environments" ADD CONSTRAINT "environments_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "platform"."projects"("id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "pipeline"."environments" ADD CONSTRAINT "environments_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "platform"."users"("id") ON DELETE RESTRICT;
