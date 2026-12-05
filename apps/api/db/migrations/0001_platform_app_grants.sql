GRANT USAGE ON SCHEMA platform, pipeline, governance, deploy, monitor TO chainops_app;
--> statement-breakpoint
ALTER DEFAULT PRIVILEGES IN SCHEMA platform, pipeline, governance, deploy, monitor
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO chainops_app;
