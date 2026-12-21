-- DB-15: cross-module FKs target primary keys without importing another module's tables.
ALTER TABLE monitor.alerts ADD CONSTRAINT alerts_project_id_fkey FOREIGN KEY (project_id) REFERENCES platform.projects(id);
--> statement-breakpoint
ALTER TABLE monitor.alerts ADD CONSTRAINT alerts_registry_entry_id_fkey FOREIGN KEY (registry_entry_id) REFERENCES deploy.registry_entries(id);
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON monitor.alerts, monitor.alert_windows TO chainops_app;
