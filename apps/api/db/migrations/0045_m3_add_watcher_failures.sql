CREATE TABLE "monitor"."watcher_failures" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"project_id" uuid NOT NULL,
	"watcher_id" uuid NOT NULL,
	"type" text NOT NULL,
	"status" text DEFAULT 'error' NOT NULL,
	"retry_count" bigint DEFAULT 0 NOT NULL,
	"first_failed_at" timestamp with time zone NOT NULL,
	"last_failed_at" timestamp with time zone NOT NULL,
	"next_retry_at" timestamp with time zone,
	"recovered_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "watcher_failures_status_check" CHECK ("monitor"."watcher_failures"."status" in ('error', 'retrying', 'recovered')),
	CONSTRAINT "watcher_failures_retry_count_check" CHECK ("monitor"."watcher_failures"."retry_count" >= 0),
	CONSTRAINT "watcher_failures_last_failed_check" CHECK ("monitor"."watcher_failures"."last_failed_at" >= "monitor"."watcher_failures"."first_failed_at"),
	CONSTRAINT "watcher_failures_recovered_check" CHECK (("monitor"."watcher_failures"."status" = 'recovered') = ("monitor"."watcher_failures"."recovered_at" is not null))
);
--> statement-breakpoint
ALTER TABLE "monitor"."watcher_failures" ADD CONSTRAINT "watcher_failures_watcher_id_watchers_id_fk" FOREIGN KEY ("watcher_id") REFERENCES "monitor"."watchers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "watcher_failures_one_open_per_type" ON "monitor"."watcher_failures" USING btree ("watcher_id","type") WHERE "monitor"."watcher_failures"."status" in ('error','retrying');--> statement-breakpoint
CREATE INDEX "watcher_failures_project_last_failed_idx" ON "monitor"."watcher_failures" USING btree ("project_id","last_failed_at" DESC NULLS LAST,"id" DESC NULLS LAST);