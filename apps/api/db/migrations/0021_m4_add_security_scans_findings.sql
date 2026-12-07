CREATE TABLE "governance"."findings" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"project_id" uuid NOT NULL,
	"identity_hash" text NOT NULL,
	"detector" text NOT NULL,
	"severity" text NOT NULL,
	"confidence" text NOT NULL,
	"title" text NOT NULL,
	"file" text NOT NULL,
	"line" integer NOT NULL,
	"contract" text NOT NULL,
	"presence" text NOT NULL,
	"first_seen_run_id" uuid NOT NULL,
	"last_seen_run_id" uuid NOT NULL,
	"fixed_in_run_id" uuid,
	"acknowledged_at" timestamp with time zone,
	"acknowledged_by_user_id" uuid,
	"acknowledgement_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "findings_project_id_identity_hash_key" UNIQUE("project_id","identity_hash"),
	CONSTRAINT "findings_identity_hash_check" CHECK (btrim("governance"."findings"."identity_hash", U&'\0009\000A\000B\000C\000D\0020\0085\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000') <> ''),
	CONSTRAINT "findings_detector_check" CHECK (btrim("governance"."findings"."detector", U&'\0009\000A\000B\000C\000D\0020\0085\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000') <> ''),
	CONSTRAINT "findings_title_check" CHECK (btrim("governance"."findings"."title", U&'\0009\000A\000B\000C\000D\0020\0085\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000') <> ''),
	CONSTRAINT "findings_file_check" CHECK (btrim("governance"."findings"."file", U&'\0009\000A\000B\000C\000D\0020\0085\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000') <> ''),
	CONSTRAINT "findings_contract_check" CHECK (btrim("governance"."findings"."contract", U&'\0009\000A\000B\000C\000D\0020\0085\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000') <> ''),
	CONSTRAINT "findings_severity_check" CHECK ("governance"."findings"."severity" IN ('high', 'medium', 'low', 'informational', 'optimization')),
	CONSTRAINT "findings_confidence_check" CHECK ("governance"."findings"."confidence" IN ('high', 'medium', 'low')),
	CONSTRAINT "findings_line_check" CHECK ("governance"."findings"."line" > 0),
	CONSTRAINT "findings_presence_check" CHECK ("governance"."findings"."presence" IN ('new', 'still_present', 'fixed')),
	CONSTRAINT "findings_presence_fixed_in_run_id_check" CHECK (("governance"."findings"."presence" = 'fixed') = ("governance"."findings"."fixed_in_run_id" IS NOT NULL)),
	CONSTRAINT "findings_acknowledgement_check" CHECK ((
        "governance"."findings"."acknowledged_at" IS NULL AND "governance"."findings"."acknowledged_by_user_id" IS NULL
        AND "governance"."findings"."acknowledgement_note" IS NULL
      ) OR (
        "governance"."findings"."acknowledged_at" IS NOT NULL AND "governance"."findings"."acknowledged_by_user_id" IS NOT NULL
        AND "governance"."findings"."presence" <> 'fixed'
      ))
);
--> statement-breakpoint
CREATE TABLE "governance"."security_scans" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"run_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"commit_sha" text NOT NULL,
	"branch" text NOT NULL,
	"tool" text DEFAULT 'slither' NOT NULL,
	"tool_version" text,
	"status" text DEFAULT 'running' NOT NULL,
	"failure_reason" text,
	"finding_counts" jsonb DEFAULT '{"high":0,"medium":0,"low":0,"informational":0,"optimization":0}'::jsonb NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "security_scans_run_id_key" UNIQUE("run_id"),
	CONSTRAINT "security_scans_commit_sha_check" CHECK ("governance"."security_scans"."commit_sha" ~ '^[0-9a-f]{40}$'),
	CONSTRAINT "security_scans_branch_check" CHECK (btrim("governance"."security_scans"."branch", U&'\0009\000A\000B\000C\000D\0020\0085\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000') <> ''),
	CONSTRAINT "security_scans_tool_version_check" CHECK ("governance"."security_scans"."tool_version" IS NULL OR btrim("governance"."security_scans"."tool_version", U&'\0009\000A\000B\000C\000D\0020\0085\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000') <> ''),
	CONSTRAINT "security_scans_tool_check" CHECK ("governance"."security_scans"."tool" IN ('slither')),
	CONSTRAINT "security_scans_status_check" CHECK ("governance"."security_scans"."status" IN ('running', 'succeeded', 'failed')),
	CONSTRAINT "security_scans_failure_reason_check" CHECK ("governance"."security_scans"."failure_reason" IN ('timeout', 'tool_error', 'unreadable_output')),
	CONSTRAINT "security_scans_status_failure_reason_check" CHECK (("governance"."security_scans"."status" = 'failed') = ("governance"."security_scans"."failure_reason" IS NOT NULL)),
	CONSTRAINT "security_scans_status_finished_at_check" CHECK (CASE WHEN "governance"."security_scans"."status" = 'running' THEN "governance"."security_scans"."finished_at" IS NULL
        ELSE "governance"."security_scans"."finished_at" IS NOT NULL AND "governance"."security_scans"."finished_at" >= "governance"."security_scans"."started_at" END),
	CONSTRAINT "security_scans_finding_counts_check" CHECK (CASE WHEN jsonb_typeof("governance"."security_scans"."finding_counts") = 'object' THEN
        "governance"."security_scans"."finding_counts" ?& ARRAY['high', 'medium', 'low', 'informational', 'optimization']
        AND "governance"."security_scans"."finding_counts" - ARRAY['high', 'medium', 'low', 'informational', 'optimization'] = '{}'::jsonb
        AND NOT jsonb_path_exists(
          "governance"."security_scans"."finding_counts",
          'strict $.* ? (@.type() != "number" || @ < 0 || @ > 9007199254740991 || @ != @.floor())'
        )
        AND ("governance"."security_scans"."status" = 'succeeded' OR "governance"."security_scans"."finding_counts" = '{"high":0,"medium":0,"low":0,"informational":0,"optimization":0}'::jsonb)
        ELSE false END)
);
--> statement-breakpoint
CREATE INDEX "findings_project_id_presence_severity_idx" ON "governance"."findings" USING btree ("project_id","presence","severity");--> statement-breakpoint
CREATE INDEX "security_scans_project_id_started_at_id_idx" ON "governance"."security_scans" USING btree ("project_id","started_at" DESC NULLS LAST,"id" DESC NULLS LAST);