CREATE TABLE "pipeline"."pipeline_configs" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"project_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"root_directory" text NOT NULL,
	"node_version" text DEFAULT '24' NOT NULL,
	"install_command" text NOT NULL,
	"build_command" text NOT NULL,
	"test_command" text NOT NULL,
	"trigger_branch" text DEFAULT 'main' NOT NULL,
	"created_by_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pipeline_configs_project_id_version_key" UNIQUE("project_id","version"),
	CONSTRAINT "pipeline_configs_node_version_check" CHECK ("pipeline"."pipeline_configs"."node_version" in ('22', '24', '26')),
	CONSTRAINT "pipeline_configs_trigger_branch_check" CHECK ("pipeline"."pipeline_configs"."trigger_branch" = 'main')
);
