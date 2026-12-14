CREATE TABLE "governance"."run_approvals" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"run_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"decision" text NOT NULL,
	"source" text NOT NULL,
	"reviewer_user_id" uuid,
	"is_self_approval" boolean NOT NULL,
	"note" text,
	"reason" text,
	"policy_version_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "run_approvals_decision_check" CHECK ("governance"."run_approvals"."decision" IN ('approved', 'rejected')),
	CONSTRAINT "run_approvals_source_check" CHECK ("governance"."run_approvals"."source" IN ('human', 'system')),
	CONSTRAINT "run_approvals_reviewer_check" CHECK (
      ("governance"."run_approvals"."source" = 'system') = ("governance"."run_approvals"."reviewer_user_id" IS NULL)
      AND ("governance"."run_approvals"."source" <> 'system' OR ("governance"."run_approvals"."decision" = 'approved' AND NOT "governance"."run_approvals"."is_self_approval"))
    ),
	CONSTRAINT "run_approvals_reason_check" CHECK (
      "governance"."run_approvals"."decision" <> 'rejected' OR ("governance"."run_approvals"."reason" IS NOT NULL AND btrim("governance"."run_approvals"."reason", U&'\0009\000A\000B\000C\000D\0020\0085\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000') <> '')
    )
);
--> statement-breakpoint
CREATE TABLE "governance"."run_governance" (
	"run_id" uuid PRIMARY KEY NOT NULL,
	"project_id" uuid NOT NULL,
	"approval_status" text NOT NULL,
	"approval_source" text,
	"current_policy_evaluation_id" uuid NOT NULL,
	"closed_by_reevaluation_at" timestamp with time zone,
	"closed_by_evaluation_id" uuid,
	"decided_at" timestamp with time zone,
	"row_version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "run_governance_project_run_key" UNIQUE("project_id","run_id"),
	CONSTRAINT "run_governance_status_check" CHECK ("governance"."run_governance"."approval_status" IN ('pending_approval', 'approved', 'rejected')),
	CONSTRAINT "run_governance_source_check" CHECK ("governance"."run_governance"."approval_source" IN ('human', 'system')),
	CONSTRAINT "run_governance_decision_check" CHECK (
      ("governance"."run_governance"."approval_status" = 'pending_approval') = ("governance"."run_governance"."approval_source" IS NULL)
      AND ("governance"."run_governance"."approval_status" = 'pending_approval') = ("governance"."run_governance"."decided_at" IS NULL)
      AND ("governance"."run_governance"."approval_status" <> 'rejected' OR "governance"."run_governance"."approval_source" = 'human')
    ),
	CONSTRAINT "run_governance_closure_check" CHECK (
      ("governance"."run_governance"."closed_by_reevaluation_at" IS NULL) = ("governance"."run_governance"."closed_by_evaluation_id" IS NULL)
      AND ("governance"."run_governance"."closed_by_evaluation_id" IS NULL OR (
        "governance"."run_governance"."approval_status" = 'pending_approval'
        AND "governance"."run_governance"."closed_by_evaluation_id" = "governance"."run_governance"."current_policy_evaluation_id"
      ))
    ),
	CONSTRAINT "run_governance_row_version_check" CHECK ("governance"."run_governance"."row_version" > 0)
);
--> statement-breakpoint
ALTER TABLE "governance"."run_approvals" ADD CONSTRAINT "run_approvals_governance_fkey" FOREIGN KEY ("project_id","run_id") REFERENCES "governance"."run_governance"("project_id","run_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "governance"."run_approvals" ADD CONSTRAINT "run_approvals_policy_version_fkey" FOREIGN KEY ("project_id","policy_version_id") REFERENCES "governance"."policy_versions"("project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "governance"."run_governance" ADD CONSTRAINT "run_governance_current_evaluation_fkey" FOREIGN KEY ("project_id","run_id","current_policy_evaluation_id") REFERENCES "governance"."policy_evaluations"("project_id","run_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "governance"."run_governance" ADD CONSTRAINT "run_governance_closing_evaluation_fkey" FOREIGN KEY ("project_id","run_id","closed_by_evaluation_id") REFERENCES "governance"."policy_evaluations"("project_id","run_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "run_approvals_project_run_idx" ON "governance"."run_approvals" USING btree ("project_id","run_id");--> statement-breakpoint
CREATE UNIQUE INDEX "run_approvals_human_run_key" ON "governance"."run_approvals" USING btree ("run_id") WHERE "governance"."run_approvals"."source" = 'human';--> statement-breakpoint
CREATE UNIQUE INDEX "run_approvals_system_run_key" ON "governance"."run_approvals" USING btree ("run_id") WHERE "governance"."run_approvals"."source" = 'system';