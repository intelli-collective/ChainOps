-- DB-15: cross-module FKs target primary keys without importing another module's tables.
ALTER TABLE monitor.alert_rules ADD CONSTRAINT alert_rules_project_id_fkey FOREIGN KEY (project_id) REFERENCES platform.projects(id);
--> statement-breakpoint
ALTER TABLE monitor.alert_rules ADD CONSTRAINT alert_rules_registry_entry_id_fkey FOREIGN KEY (registry_entry_id) REFERENCES deploy.registry_entries(id);
--> statement-breakpoint
ALTER TABLE monitor.alert_rules ADD CONSTRAINT alert_rules_artifact_id_fkey FOREIGN KEY (artifact_id) REFERENCES pipeline.artifacts(id);
--> statement-breakpoint
ALTER TABLE monitor.alert_rules ADD CONSTRAINT alert_rules_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES platform.users(id);
--> statement-breakpoint
ALTER TABLE monitor.alert_rule_recipients ADD CONSTRAINT alert_rule_recipients_user_id_fkey FOREIGN KEY (user_id) REFERENCES platform.users(id);
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON monitor.alert_rules, monitor.alert_rule_recipients TO chainops_app;
