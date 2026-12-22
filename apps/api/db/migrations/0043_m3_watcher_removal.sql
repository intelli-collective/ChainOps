ALTER TABLE "monitor"."watchers" ADD COLUMN "removed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "monitor"."watchers" ADD COLUMN "removed_by_user_id" uuid;--> statement-breakpoint
ALTER TABLE "monitor"."watchers" ADD CONSTRAINT "watchers_removed_check" CHECK (("monitor"."watchers"."removed_at" is null) = ("monitor"."watchers"."removed_by_user_id" is null));