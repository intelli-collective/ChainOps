CREATE TABLE "deploy"."deployments" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"project_id" uuid NOT NULL,
	"run_id" uuid NOT NULL,
	"artifact_id" uuid NOT NULL,
	"artifact_sha256" text NOT NULL,
	"environment_id" uuid NOT NULL,
	"network" text NOT NULL,
	"chain_id" bigint NOT NULL,
	"wallet_id" uuid NOT NULL,
	"wallet_address" text NOT NULL,
	"wallet_generation" integer NOT NULL,
	"contract_name" text NOT NULL,
	"constructor_args" jsonb NOT NULL,
	"value_wei" numeric(78, 0) NOT NULL,
	"gas_limit" bigint NOT NULL,
	"max_fee_per_gas_wei" numeric(78, 0) NOT NULL,
	"max_priority_fee_per_gas_wei" numeric(78, 0) NOT NULL,
	"max_cost_wei" numeric(78, 0) NOT NULL,
	"requested_by_user_id" uuid NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"stage" text,
	"failure_reason" text,
	"failure_detail_code" text,
	"error_message" text,
	"nonce" bigint,
	"raw_signed_tx" text,
	"tx_hash" text,
	"signed_at" timestamp with time zone,
	"submitted_at" timestamp with time zone,
	"confirmed_at" timestamp with time zone,
	"failed_at" timestamp with time zone,
	"unknown_at" timestamp with time zone,
	"registry_sync_status" text,
	"registry_sync_error" text,
	"correlation_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "deployments_artifact_sha256_check" CHECK ("deploy"."deployments"."artifact_sha256" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "deployments_network_check" CHECK ("deploy"."deployments"."network" in ('local_hardhat', 'sepolia')),
	CONSTRAINT "deployments_wallet_address_check" CHECK ("deploy"."deployments"."wallet_address" ~ '^0x[0-9a-f]{40}$'),
	CONSTRAINT "deployments_status_check" CHECK ("deploy"."deployments"."status" in ('pending', 'confirmed', 'failed', 'unknown')),
	CONSTRAINT "deployments_stage_check" CHECK (("deploy"."deployments"."status" = 'pending' AND "deploy"."deployments"."stage" in ('queued', 'submitted', 'confirming')) OR ("deploy"."deployments"."status" <> 'pending' AND "deploy"."deployments"."stage" is null)),
	CONSTRAINT "deployments_failure_reason_check" CHECK (("deploy"."deployments"."status" = 'failed' AND "deploy"."deployments"."failure_reason" in ('reverted', 'blocked_before_signing', 'signing_failed', 'dropped_or_replaced')) OR ("deploy"."deployments"."status" <> 'failed' AND "deploy"."deployments"."failure_reason" is null)),
	CONSTRAINT "deployments_tx_hash_check" CHECK ("deploy"."deployments"."tx_hash" is null OR "deploy"."deployments"."tx_hash" ~ '^0x[0-9a-f]{64}$'),
	CONSTRAINT "deployments_registry_sync_status_check" CHECK ("deploy"."deployments"."registry_sync_status" is null OR "deploy"."deployments"."registry_sync_status" in ('sync_pending', 'registered', 'sync_failed'))
);
--> statement-breakpoint
CREATE TABLE "deploy"."registry_entries" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"project_id" uuid NOT NULL,
	"deployment_id" uuid NOT NULL,
	"run_id" uuid NOT NULL,
	"artifact_id" uuid NOT NULL,
	"environment_id" uuid NOT NULL,
	"network" text NOT NULL,
	"chain_id" bigint NOT NULL,
	"contract_name" text NOT NULL,
	"version" integer NOT NULL,
	"address" text NOT NULL,
	"tx_hash" text NOT NULL,
	"deploy_block_number" bigint NOT NULL,
	"deploy_block_hash" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"superseded_by_entry_id" uuid,
	"superseded_at" timestamp with time zone,
	"reset_detected_at" timestamp with time zone,
	"registered_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "registry_entries_deployment_id_key" UNIQUE("deployment_id"),
	CONSTRAINT "registry_entries_family_version_key" UNIQUE("project_id","environment_id","contract_name","version"),
	CONSTRAINT "registry_entries_network_check" CHECK ("deploy"."registry_entries"."network" in ('local_hardhat', 'sepolia')),
	CONSTRAINT "registry_entries_version_check" CHECK ("deploy"."registry_entries"."version" >= 1),
	CONSTRAINT "registry_entries_address_check" CHECK ("deploy"."registry_entries"."address" ~ '^0x[0-9a-f]{40}$'),
	CONSTRAINT "registry_entries_tx_hash_check" CHECK ("deploy"."registry_entries"."tx_hash" ~ '^0x[0-9a-f]{64}$'),
	CONSTRAINT "registry_entries_deploy_block_hash_check" CHECK ("deploy"."registry_entries"."deploy_block_hash" ~ '^0x[0-9a-f]{64}$'),
	CONSTRAINT "registry_entries_status_check" CHECK ("deploy"."registry_entries"."status" in ('active', 'superseded', 'local_network_reset'))
);
--> statement-breakpoint
CREATE TABLE "deploy"."transactions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"deployment_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"environment_id" uuid NOT NULL,
	"chain_id" bigint NOT NULL,
	"tx_hash" text NOT NULL,
	"signer_address" text NOT NULL,
	"nonce" bigint NOT NULL,
	"block_number" bigint,
	"block_hash" text,
	"confirmations" bigint,
	"receipt_status" text,
	"gas_used" bigint,
	"effective_gas_price_wei" numeric(78, 0),
	"fee_wei" numeric(78, 0),
	"receipt" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"receipt_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "transactions_deployment_id_key" UNIQUE("deployment_id"),
	CONSTRAINT "transactions_environment_id_tx_hash_key" UNIQUE("environment_id","tx_hash"),
	CONSTRAINT "transactions_tx_hash_check" CHECK ("deploy"."transactions"."tx_hash" ~ '^0x[0-9a-f]{64}$'),
	CONSTRAINT "transactions_signer_address_check" CHECK ("deploy"."transactions"."signer_address" ~ '^0x[0-9a-f]{40}$'),
	CONSTRAINT "transactions_block_hash_check" CHECK ("deploy"."transactions"."block_hash" is null OR "deploy"."transactions"."block_hash" ~ '^0x[0-9a-f]{64}$'),
	CONSTRAINT "transactions_receipt_status_check" CHECK ("deploy"."transactions"."receipt_status" is null OR "deploy"."transactions"."receipt_status" in ('success', 'reverted'))
);
--> statement-breakpoint
ALTER TABLE "deploy"."registry_entries" ADD CONSTRAINT "registry_entries_superseded_by_entry_id_registry_entries_id_fk" FOREIGN KEY ("superseded_by_entry_id") REFERENCES "deploy"."registry_entries"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deploy"."registry_entries" ADD CONSTRAINT "registry_entries_deployment_id_fkey" FOREIGN KEY ("deployment_id") REFERENCES "deploy"."deployments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deploy"."transactions" ADD CONSTRAINT "transactions_deployment_id_fkey" FOREIGN KEY ("deployment_id") REFERENCES "deploy"."deployments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "deployments_one_unresolved_per_wallet" ON "deploy"."deployments" USING btree ("chain_id","wallet_address") WHERE "deploy"."deployments"."status" in ('pending', 'unknown');--> statement-breakpoint
CREATE UNIQUE INDEX "registry_entries_one_active_per_family" ON "deploy"."registry_entries" USING btree ("project_id","environment_id","contract_name") WHERE "deploy"."registry_entries"."status" = 'active';
--> statement-breakpoint
ALTER TABLE "deploy"."deployments" ADD CONSTRAINT "deployments_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "platform"."projects"("id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "deploy"."deployments" ADD CONSTRAINT "deployments_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "pipeline"."pipeline_runs"("id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "deploy"."deployments" ADD CONSTRAINT "deployments_artifact_id_fkey" FOREIGN KEY ("artifact_id") REFERENCES "pipeline"."artifacts"("id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "deploy"."deployments" ADD CONSTRAINT "deployments_environment_id_fkey" FOREIGN KEY ("environment_id") REFERENCES "pipeline"."environments"("id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "deploy"."deployments" ADD CONSTRAINT "deployments_wallet_id_fkey" FOREIGN KEY ("wallet_id") REFERENCES "pipeline"."deployer_wallets"("id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "deploy"."deployments" ADD CONSTRAINT "deployments_requested_by_user_id_fkey" FOREIGN KEY ("requested_by_user_id") REFERENCES "platform"."users"("id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "deploy"."transactions" ADD CONSTRAINT "transactions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "platform"."projects"("id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "deploy"."transactions" ADD CONSTRAINT "transactions_environment_id_fkey" FOREIGN KEY ("environment_id") REFERENCES "pipeline"."environments"("id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "deploy"."registry_entries" ADD CONSTRAINT "registry_entries_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "platform"."projects"("id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "deploy"."registry_entries" ADD CONSTRAINT "registry_entries_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "pipeline"."pipeline_runs"("id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "deploy"."registry_entries" ADD CONSTRAINT "registry_entries_artifact_id_fkey" FOREIGN KEY ("artifact_id") REFERENCES "pipeline"."artifacts"("id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "deploy"."registry_entries" ADD CONSTRAINT "registry_entries_environment_id_fkey" FOREIGN KEY ("environment_id") REFERENCES "pipeline"."environments"("id") ON DELETE RESTRICT;