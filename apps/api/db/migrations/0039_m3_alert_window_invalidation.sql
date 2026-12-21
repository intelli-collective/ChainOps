ALTER TABLE "monitor"."alerts" DROP CONSTRAINT "alerts_occurrences_check";--> statement-breakpoint
ALTER TABLE "monitor"."alert_windows" ADD COLUMN "invalidated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "monitor"."alerts" ADD CONSTRAINT "alerts_occurrences_check" CHECK ("monitor"."alerts"."occurrences" >= 0);