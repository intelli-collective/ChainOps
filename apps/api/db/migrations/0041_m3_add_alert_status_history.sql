CREATE TABLE "monitor"."alert_status_history" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"alert_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"from_state" text NOT NULL,
	"to_state" text NOT NULL,
	"note" text,
	"actor_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "alert_status_history_states_check" CHECK ("monitor"."alert_status_history"."from_state" in ('open','acknowledged','resolved') and "monitor"."alert_status_history"."to_state" in ('open','acknowledged','resolved') and "monitor"."alert_status_history"."from_state" <> "monitor"."alert_status_history"."to_state"),
	CONSTRAINT "alert_status_history_note_check" CHECK ("monitor"."alert_status_history"."note" is null or char_length("monitor"."alert_status_history"."note") between 1 and 1000)
);
--> statement-breakpoint
ALTER TABLE "monitor"."alert_status_history" ADD CONSTRAINT "alert_status_history_alert_id_alerts_id_fk" FOREIGN KEY ("alert_id") REFERENCES "monitor"."alerts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "alert_status_history_alert_idx" ON "monitor"."alert_status_history" USING btree ("alert_id","created_at" DESC NULLS LAST,"id" DESC NULLS LAST);