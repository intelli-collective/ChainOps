-- DB-14/15: consumer-owned cross-module references, restricted to provider primary keys.
ALTER TABLE "monitor"."watchers" ADD CONSTRAINT "watchers_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "platform"."projects"("id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "monitor"."watchers" ADD CONSTRAINT "watchers_registry_entry_id_fkey" FOREIGN KEY ("registry_entry_id") REFERENCES "deploy"."registry_entries"("id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "monitor"."watchers" ADD CONSTRAINT "watchers_environment_id_fkey" FOREIGN KEY ("environment_id") REFERENCES "pipeline"."environments"("id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "monitor"."watchers" ADD CONSTRAINT "watchers_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "platform"."users"("id") ON DELETE RESTRICT;
