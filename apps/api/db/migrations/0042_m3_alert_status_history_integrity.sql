-- DB-15: cross-module FKs target primary keys without importing another module's tables.
ALTER TABLE monitor.alert_status_history ADD CONSTRAINT alert_status_history_project_id_fkey FOREIGN KEY (project_id) REFERENCES platform.projects(id);
--> statement-breakpoint
ALTER TABLE monitor.alert_status_history ADD CONSTRAINT alert_status_history_actor_user_id_fkey FOREIGN KEY (actor_user_id) REFERENCES platform.users(id);
--> statement-breakpoint
-- History is append-only: default privileges (0001) gave the app role more than SELECT, INSERT.
REVOKE UPDATE, DELETE, TRUNCATE ON monitor.alert_status_history FROM chainops_app;
