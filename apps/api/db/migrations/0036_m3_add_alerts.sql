CREATE TABLE "monitor"."alert_windows" (
	"rule_id" uuid NOT NULL,
	"rule_version" integer NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"window_end" timestamp with time zone NOT NULL,
	"alert_id" uuid NOT NULL,
	"observed_count" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "alert_windows_rule_id_rule_version_window_start_pk" PRIMARY KEY("rule_id","rule_version","window_start"),
	CONSTRAINT "alert_windows_bounds_check" CHECK ("monitor"."alert_windows"."window_end" > "monitor"."alert_windows"."window_start"),
	CONSTRAINT "alert_windows_count_check" CHECK ("monitor"."alert_windows"."observed_count" > 0),
	CONSTRAINT "alert_windows_version_check" CHECK ("monitor"."alert_windows"."rule_version" > 0)
);
--> statement-breakpoint
CREATE TABLE "monitor"."alerts" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"project_id" uuid NOT NULL,
	"rule_id" uuid NOT NULL,
	"rule_version" integer NOT NULL,
	"registry_entry_id" uuid NOT NULL,
	"rule_name" text NOT NULL,
	"contract_name" text NOT NULL,
	"contract_address" text NOT NULL,
	"event_signature" text NOT NULL,
	"severity" text NOT NULL,
	"state" text DEFAULT 'open' NOT NULL,
	"occurrences" bigint DEFAULT 1 NOT NULL,
	"first_triggered_at" timestamp with time zone NOT NULL,
	"last_triggered_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "alerts_state_check" CHECK ("monitor"."alerts"."state" in ('open','acknowledged','resolved')),
	CONSTRAINT "alerts_severity_check" CHECK ("monitor"."alerts"."severity" in ('critical','warning','info')),
	CONSTRAINT "alerts_occurrences_check" CHECK ("monitor"."alerts"."occurrences" > 0),
	CONSTRAINT "alerts_rule_version_check" CHECK ("monitor"."alerts"."rule_version" > 0),
	CONSTRAINT "alerts_address_check" CHECK ("monitor"."alerts"."contract_address" ~ '^0x[0-9a-f]{40}$'),
	CONSTRAINT "alerts_trigger_times_check" CHECK ("monitor"."alerts"."last_triggered_at" >= "monitor"."alerts"."first_triggered_at")
);
--> statement-breakpoint
ALTER TABLE "monitor"."alert_windows" ADD CONSTRAINT "alert_windows_rule_id_alert_rules_id_fk" FOREIGN KEY ("rule_id") REFERENCES "monitor"."alert_rules"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "monitor"."alert_windows" ADD CONSTRAINT "alert_windows_alert_id_alerts_id_fk" FOREIGN KEY ("alert_id") REFERENCES "monitor"."alerts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "monitor"."alerts" ADD CONSTRAINT "alerts_rule_id_alert_rules_id_fk" FOREIGN KEY ("rule_id") REFERENCES "monitor"."alert_rules"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "alerts_one_unresolved_rule_target" ON "monitor"."alerts" USING btree ("rule_id","rule_version","registry_entry_id") WHERE "monitor"."alerts"."state" in ('open','acknowledged');--> statement-breakpoint
CREATE INDEX "alerts_project_last_triggered_idx" ON "monitor"."alerts" USING btree ("project_id","last_triggered_at" DESC NULLS LAST,"id" DESC NULLS LAST);