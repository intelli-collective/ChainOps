CREATE TABLE "monitor"."contract_transactions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"watcher_id" uuid NOT NULL,
	"tx_hash" text NOT NULL,
	"block_number" bigint NOT NULL,
	"block_hash" text NOT NULL,
	"block_time" timestamp with time zone NOT NULL,
	"from_address" text NOT NULL,
	"value_wei" numeric(78, 0) NOT NULL,
	"function_selector" text,
	"function_name" text,
	"status" text NOT NULL,
	"is_invalidated" boolean DEFAULT false NOT NULL,
	"invalidated_at" timestamp with time zone,
	"indexed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contract_transactions_watcher_tx_block_key" UNIQUE("watcher_id","tx_hash","block_hash"),
	CONSTRAINT "contract_transactions_tx_hash_check" CHECK ("monitor"."contract_transactions"."tx_hash" ~ '^0x[0-9a-f]{64}$'),
	CONSTRAINT "contract_transactions_block_hash_check" CHECK ("monitor"."contract_transactions"."block_hash" ~ '^0x[0-9a-f]{64}$'),
	CONSTRAINT "contract_transactions_block_number_check" CHECK ("monitor"."contract_transactions"."block_number" >= 0),
	CONSTRAINT "contract_transactions_from_address_check" CHECK ("monitor"."contract_transactions"."from_address" ~ '^0x[0-9a-f]{40}$'),
	CONSTRAINT "contract_transactions_value_wei_check" CHECK ("monitor"."contract_transactions"."value_wei" >= 0),
	CONSTRAINT "contract_transactions_status_check" CHECK ("monitor"."contract_transactions"."status" in ('success', 'reverted')),
	CONSTRAINT "contract_transactions_invalidation_check" CHECK ("monitor"."contract_transactions"."is_invalidated" = ("monitor"."contract_transactions"."invalidated_at" is not null))
);
--> statement-breakpoint
ALTER TABLE "monitor"."alert_rules" ALTER COLUMN "event_signature" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "monitor"."alerts" ALTER COLUMN "event_signature" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "monitor"."alert_rules" ADD COLUMN "type" text DEFAULT 'event' NOT NULL;--> statement-breakpoint
ALTER TABLE "monitor"."alerts" ADD COLUMN "type" text DEFAULT 'event' NOT NULL;--> statement-breakpoint
ALTER TABLE "monitor"."contract_transactions" ADD CONSTRAINT "contract_transactions_watcher_id_fkey" FOREIGN KEY ("watcher_id") REFERENCES "monitor"."watchers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "contract_transactions_one_valid_tx" ON "monitor"."contract_transactions" USING btree ("watcher_id","tx_hash") WHERE not "monitor"."contract_transactions"."is_invalidated";--> statement-breakpoint
CREATE INDEX "contract_transactions_watcher_id_block_number_idx" ON "monitor"."contract_transactions" USING btree ("watcher_id","block_number" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "contract_transactions_watcher_status_block_time_idx" ON "monitor"."contract_transactions" USING btree ("watcher_id","status","block_time");--> statement-breakpoint
ALTER TABLE "monitor"."alert_rules" ADD CONSTRAINT "alert_rules_type_check" CHECK ("monitor"."alert_rules"."type" in ('event', 'transaction'));--> statement-breakpoint
ALTER TABLE "monitor"."alert_rules" ADD CONSTRAINT "alert_rules_event_signature_check" CHECK (("monitor"."alert_rules"."type" = 'event') = ("monitor"."alert_rules"."event_signature" is not null));--> statement-breakpoint
ALTER TABLE "monitor"."alerts" ADD CONSTRAINT "alerts_type_check" CHECK ("monitor"."alerts"."type" in ('event','transaction'));--> statement-breakpoint
ALTER TABLE "monitor"."alerts" ADD CONSTRAINT "alerts_event_signature_check" CHECK (("monitor"."alerts"."type" = 'event') = ("monitor"."alerts"."event_signature" is not null));