CREATE TABLE "monitor"."contract_events" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"watcher_id" uuid NOT NULL,
	"event_name" text,
	"event_signature" text,
	"tx_hash" text NOT NULL,
	"block_number" bigint NOT NULL,
	"block_hash" text NOT NULL,
	"log_index" bigint NOT NULL,
	"transaction_index" bigint NOT NULL,
	"block_time" timestamp with time zone NOT NULL,
	"raw_log" jsonb NOT NULL,
	"decoded_parameters" jsonb,
	"is_invalidated" boolean DEFAULT false NOT NULL,
	"invalidated_at" timestamp with time zone,
	"indexed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contract_events_watcher_tx_log_block_key" UNIQUE("watcher_id","tx_hash","log_index","block_hash"),
	CONSTRAINT "contract_events_tx_hash_check" CHECK ("monitor"."contract_events"."tx_hash" ~ '^0x[0-9a-f]{64}$'),
	CONSTRAINT "contract_events_block_hash_check" CHECK ("monitor"."contract_events"."block_hash" ~ '^0x[0-9a-f]{64}$'),
	CONSTRAINT "contract_events_block_number_check" CHECK ("monitor"."contract_events"."block_number" >= 0),
	CONSTRAINT "contract_events_log_index_check" CHECK ("monitor"."contract_events"."log_index" >= 0),
	CONSTRAINT "contract_events_transaction_index_check" CHECK ("monitor"."contract_events"."transaction_index" >= 0),
	CONSTRAINT "contract_events_invalidation_check" CHECK ("monitor"."contract_events"."is_invalidated" = ("monitor"."contract_events"."invalidated_at" is not null))
);
--> statement-breakpoint
CREATE TABLE "monitor"."watcher_subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"watcher_id" uuid NOT NULL,
	"event_signature" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "watcher_subscriptions_watcher_id_event_signature_key" UNIQUE("watcher_id","event_signature")
);
--> statement-breakpoint
CREATE TABLE "monitor"."watchers" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"project_id" uuid NOT NULL,
	"registry_entry_id" uuid NOT NULL,
	"environment_id" uuid NOT NULL,
	"chain_id" bigint NOT NULL,
	"contract_address" text NOT NULL,
	"state" text DEFAULT 'starting' NOT NULL,
	"pause_reason" text,
	"start_block" bigint NOT NULL,
	"last_indexed_block" bigint,
	"last_indexed_block_hash" text,
	"checkpoint_saved_at" timestamp with time zone,
	"confirmations" integer NOT NULL,
	"poll_interval_ms" integer NOT NULL,
	"lag_threshold_blocks" integer NOT NULL,
	"last_error_code" text,
	"state_changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "watchers_registry_entry_id_key" UNIQUE("registry_entry_id"),
	CONSTRAINT "watchers_state_check" CHECK ("monitor"."watchers"."state" in ('starting', 'active', 'lagging', 'paused', 'disconnected', 'error')),
	CONSTRAINT "watchers_pause_reason_check" CHECK ("monitor"."watchers"."pause_reason" in ('user', 'project_archived', 'superseded', 'local_network_reset')),
	CONSTRAINT "watchers_paused_reason_check" CHECK (("monitor"."watchers"."state" = 'paused') = ("monitor"."watchers"."pause_reason" is not null)),
	CONSTRAINT "watchers_contract_address_check" CHECK ("monitor"."watchers"."contract_address" ~ '^0x[0-9a-f]{40}$'),
	CONSTRAINT "watchers_chain_id_check" CHECK ("monitor"."watchers"."chain_id" > 0),
	CONSTRAINT "watchers_start_block_check" CHECK ("monitor"."watchers"."start_block" >= 0),
	CONSTRAINT "watchers_last_indexed_block_check" CHECK ("monitor"."watchers"."last_indexed_block" >= 0),
	CONSTRAINT "watchers_checkpoint_check" CHECK (("monitor"."watchers"."last_indexed_block" is null and "monitor"."watchers"."last_indexed_block_hash" is null and "monitor"."watchers"."checkpoint_saved_at" is null) or ("monitor"."watchers"."last_indexed_block" is not null and "monitor"."watchers"."last_indexed_block_hash" is not null and "monitor"."watchers"."checkpoint_saved_at" is not null)),
	CONSTRAINT "watchers_last_indexed_block_hash_check" CHECK ("monitor"."watchers"."last_indexed_block_hash" ~ '^0x[0-9a-f]{64}$'),
	CONSTRAINT "watchers_confirmations_check" CHECK ("monitor"."watchers"."confirmations" >= 1),
	CONSTRAINT "watchers_poll_interval_ms_check" CHECK ("monitor"."watchers"."poll_interval_ms" > 0),
	CONSTRAINT "watchers_lag_threshold_blocks_check" CHECK ("monitor"."watchers"."lag_threshold_blocks" > 0)
);
--> statement-breakpoint
ALTER TABLE "monitor"."contract_events" ADD CONSTRAINT "contract_events_watcher_id_fkey" FOREIGN KEY ("watcher_id") REFERENCES "monitor"."watchers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "monitor"."watcher_subscriptions" ADD CONSTRAINT "watcher_subscriptions_watcher_id_fkey" FOREIGN KEY ("watcher_id") REFERENCES "monitor"."watchers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "contract_events_one_valid_log" ON "monitor"."contract_events" USING btree ("watcher_id","tx_hash","log_index") WHERE not "monitor"."contract_events"."is_invalidated";--> statement-breakpoint
CREATE INDEX "contract_events_watcher_id_block_number_idx" ON "monitor"."contract_events" USING btree ("watcher_id","block_number" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "watchers_project_id_state_idx" ON "monitor"."watchers" USING btree ("project_id","state");