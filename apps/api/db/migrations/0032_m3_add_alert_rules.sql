CREATE TABLE "monitor"."alert_rule_recipients" (
	"rule_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	CONSTRAINT "alert_rule_recipients_rule_id_user_id_pk" PRIMARY KEY("rule_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "monitor"."alert_rules" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"project_id" uuid NOT NULL,
	"registry_entry_id" uuid NOT NULL,
	"artifact_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"severity" text NOT NULL,
	"contract_name" text NOT NULL,
	"contract_address" text NOT NULL,
	"event_signature" text NOT NULL,
	"threshold" bigint NOT NULL,
	"window_minutes" integer NOT NULL,
	"enabled" boolean NOT NULL,
	"default_recipients" boolean NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_by_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "alert_rules_severity_check" CHECK ("monitor"."alert_rules"."severity" in ('critical', 'warning', 'info')),
	CONSTRAINT "alert_rules_threshold_check" CHECK ("monitor"."alert_rules"."threshold" >= 0),
	CONSTRAINT "alert_rules_window_minutes_check" CHECK ("monitor"."alert_rules"."window_minutes" > 0),
	CONSTRAINT "alert_rules_version_check" CHECK ("monitor"."alert_rules"."version" > 0),
	CONSTRAINT "alert_rules_name_check" CHECK (length(trim("monitor"."alert_rules"."name")) between 1 and 100)
);
--> statement-breakpoint
ALTER TABLE "monitor"."alert_rule_recipients" ADD CONSTRAINT "alert_rule_recipients_rule_id_alert_rules_id_fk" FOREIGN KEY ("rule_id") REFERENCES "monitor"."alert_rules"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "alert_rules_project_id_id_idx" ON "monitor"."alert_rules" USING btree ("project_id","id");