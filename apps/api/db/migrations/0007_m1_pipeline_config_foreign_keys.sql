ALTER TABLE "pipeline"."pipeline_configs" ADD CONSTRAINT "pipeline_configs_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "platform"."projects"("id") ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE "pipeline"."pipeline_configs" ADD CONSTRAINT "pipeline_configs_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "platform"."users"("id") ON DELETE RESTRICT;
