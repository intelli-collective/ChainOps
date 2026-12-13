CREATE TABLE "monitor"."watcher_contexts" (
	"watcher_id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"artifact_id" uuid NOT NULL,
	"contract_name" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "monitor"."watcher_contexts" ADD CONSTRAINT "watcher_contexts_watcher_id_watchers_id_fk" FOREIGN KEY ("watcher_id") REFERENCES "monitor"."watchers"("id") ON DELETE restrict ON UPDATE no action;