CREATE TABLE "pipeline"."deployer_wallets" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"environment_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"address" text NOT NULL,
	"generation" integer NOT NULL,
	"key_source" text DEFAULT 'generated' NOT NULL,
	"private_key_ciphertext" text,
	"status" text DEFAULT 'active' NOT NULL,
	"key_destroyed_at" timestamp with time zone,
	"balance_low_flagged_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"replaced_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "deployer_wallets_environment_generation_key" UNIQUE("environment_id","generation"),
	CONSTRAINT "deployer_wallets_status_check" CHECK ("pipeline"."deployer_wallets"."status" in ('active', 'retired')),
	CONSTRAINT "deployer_wallets_key_source_check" CHECK ("pipeline"."deployer_wallets"."key_source" in ('builtin', 'generated'))
);
--> statement-breakpoint
ALTER TABLE "pipeline"."deployer_wallets" ADD CONSTRAINT "deployer_wallets_environment_id_fkey" FOREIGN KEY ("environment_id") REFERENCES "pipeline"."environments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "deployer_wallets_one_active_per_environment" ON "pipeline"."deployer_wallets" USING btree ("environment_id") WHERE "pipeline"."deployer_wallets"."status" = 'active';--> statement-breakpoint
ALTER TABLE "pipeline"."deployer_wallets" ADD CONSTRAINT "deployer_wallets_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "platform"."projects"("id") ON DELETE RESTRICT;