CREATE TABLE "platform"."organization_members" (
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" text NOT NULL,
	"added_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "organization_members_pkey" PRIMARY KEY("organization_id","user_id"),
	CONSTRAINT "organization_members_role_check" CHECK (role IN ('owner', 'admin', 'member'))
);
--> statement-breakpoint
CREATE TABLE "platform"."organizations" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"team_size" text NOT NULL,
	"created_by_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"deleted_by_user_id" uuid,
	CONSTRAINT "organizations_deleted_by_user_id_check" CHECK (deleted_by_user_id IS NULL OR deleted_at IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "platform"."project_members" (
	"project_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" text NOT NULL,
	"added_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "project_members_pkey" PRIMARY KEY("project_id","user_id"),
	CONSTRAINT "project_members_role_check" CHECK (role IN ('pm', 'developer'))
);
--> statement-breakpoint
CREATE TABLE "platform"."project_run_approvers" (
	"project_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"added_by_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "project_run_approvers_pkey" PRIMARY KEY("project_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "platform"."projects" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"organization_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"framework" text NOT NULL,
	"allow_self_approval" boolean DEFAULT false NOT NULL,
	"created_by_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	"archived_by_user_id" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by_user_id" uuid,
	CONSTRAINT "projects_framework_check" CHECK (framework IN ('hardhat')),
	CONSTRAINT "projects_archived_by_user_id_check" CHECK (archived_by_user_id IS NULL OR archived_at IS NOT NULL),
	CONSTRAINT "projects_deleted_by_user_id_check" CHECK (deleted_by_user_id IS NULL OR deleted_at IS NOT NULL),
	CONSTRAINT "projects_deleted_at_check" CHECK (deleted_at IS NULL OR archived_at IS NOT NULL)
);
--> statement-breakpoint
ALTER TABLE "platform"."organization_members" ADD CONSTRAINT "organization_members_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "platform"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."organization_members" ADD CONSTRAINT "organization_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "platform"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."organization_members" ADD CONSTRAINT "organization_members_added_by_user_id_fkey" FOREIGN KEY ("added_by_user_id") REFERENCES "platform"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."organizations" ADD CONSTRAINT "organizations_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "platform"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."organizations" ADD CONSTRAINT "organizations_deleted_by_user_id_fkey" FOREIGN KEY ("deleted_by_user_id") REFERENCES "platform"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."project_members" ADD CONSTRAINT "project_members_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "platform"."projects"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."project_members" ADD CONSTRAINT "project_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "platform"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."project_members" ADD CONSTRAINT "project_members_added_by_user_id_fkey" FOREIGN KEY ("added_by_user_id") REFERENCES "platform"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."project_run_approvers" ADD CONSTRAINT "project_run_approvers_project_id_user_id_fkey" FOREIGN KEY ("project_id","user_id") REFERENCES "platform"."project_members"("project_id","user_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."project_run_approvers" ADD CONSTRAINT "project_run_approvers_added_by_user_id_fkey" FOREIGN KEY ("added_by_user_id") REFERENCES "platform"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."projects" ADD CONSTRAINT "projects_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "platform"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."projects" ADD CONSTRAINT "projects_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "platform"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."projects" ADD CONSTRAINT "projects_archived_by_user_id_fkey" FOREIGN KEY ("archived_by_user_id") REFERENCES "platform"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."projects" ADD CONSTRAINT "projects_deleted_by_user_id_fkey" FOREIGN KEY ("deleted_by_user_id") REFERENCES "platform"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "organization_members_organization_id_key" ON "platform"."organization_members" USING btree ("organization_id") WHERE role = 'owner';--> statement-breakpoint
CREATE INDEX "organization_members_user_id_idx" ON "platform"."organization_members" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "organizations_slug_key" ON "platform"."organizations" USING btree ("slug") WHERE deleted_at IS NULL;--> statement-breakpoint
CREATE INDEX "project_members_user_id_idx" ON "platform"."project_members" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "projects_organization_id_name_key" ON "platform"."projects" USING btree ("organization_id","name") WHERE deleted_at IS NULL;