-- Custom SQL migration file, put your code below! --
GRANT USAGE ON SCHEMA pgboss TO chainops_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA pgboss TO chainops_app;
--> statement-breakpoint
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA pgboss FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION pgboss.job_now() TO chainops_app;
--> statement-breakpoint
REVOKE INSERT, DELETE ON pgboss.queue FROM chainops_app;
--> statement-breakpoint
REVOKE INSERT, UPDATE, DELETE ON pgboss.version FROM chainops_app;
--> statement-breakpoint
GRANT UPDATE (cron_on, bam_on, flow_on, reindex_on, monitor_backoff_on)
  ON pgboss.version TO chainops_app;
