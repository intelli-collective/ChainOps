CREATE TABLE "pipeline"."granted_repositories" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"installation_id" uuid NOT NULL,
	"github_repo_id" bigint NOT NULL,
	"full_name" text NOT NULL,
	"default_branch" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "granted_repositories_installation_id_github_repo_id_key" UNIQUE("installation_id","github_repo_id")
);
--> statement-breakpoint
ALTER TABLE "pipeline"."granted_repositories" ADD CONSTRAINT "granted_repositories_installation_id_github_installations_id_fk" FOREIGN KEY ("installation_id") REFERENCES "pipeline"."github_installations"("id") ON DELETE cascade ON UPDATE no action;