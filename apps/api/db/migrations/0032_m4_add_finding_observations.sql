CREATE TABLE "governance"."finding_observations" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"scan_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"ordinal" integer NOT NULL,
	"detector" text NOT NULL,
	"severity" text NOT NULL,
	"confidence" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"file" text,
	"line" integer,
	"contract" text,
	"function_signature" text,
	"origin" text NOT NULL,
	"fingerprint_version" integer NOT NULL,
	"fingerprint" text NOT NULL,
	"evidence" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "finding_observations_scan_id_ordinal_key" UNIQUE("scan_id","ordinal"),
	CONSTRAINT "finding_observations_ordinal_check" CHECK ("governance"."finding_observations"."ordinal" >= 1),
	CONSTRAINT "finding_observations_detector_check" CHECK ("governance"."finding_observations"."detector" ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$'),
	CONSTRAINT "finding_observations_severity_check" CHECK ("governance"."finding_observations"."severity" IN ('high', 'medium', 'low', 'informational', 'optimization')),
	CONSTRAINT "finding_observations_confidence_check" CHECK ("governance"."finding_observations"."confidence" IN ('high', 'medium', 'low')),
	CONSTRAINT "finding_observations_origin_check" CHECK ("governance"."finding_observations"."origin" IN ('project', 'dependency', 'mixed', 'unknown')),
	CONSTRAINT "finding_observations_text_check" CHECK (btrim("governance"."finding_observations"."title", U&'\0009\000A\000B\000C\000D\0020\0085\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000') <> '' AND char_length("governance"."finding_observations"."title") <= 256
        AND btrim("governance"."finding_observations"."description", U&'\0009\000A\000B\000C\000D\0020\0085\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000') <> '' AND char_length("governance"."finding_observations"."description") <= 500),
	CONSTRAINT "finding_observations_location_check" CHECK (("governance"."finding_observations"."file" IS NULL OR (btrim("governance"."finding_observations"."file", U&'\0009\000A\000B\000C\000D\0020\0085\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000') <> '' AND char_length("governance"."finding_observations"."file") <= 1024))
        AND ("governance"."finding_observations"."line" IS NULL OR ("governance"."finding_observations"."line" >= 1 AND "governance"."finding_observations"."file" IS NOT NULL))
        AND ("governance"."finding_observations"."contract" IS NULL OR (btrim("governance"."finding_observations"."contract", U&'\0009\000A\000B\000C\000D\0020\0085\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000') <> '' AND char_length("governance"."finding_observations"."contract") <= 256))
        AND ("governance"."finding_observations"."function_signature" IS NULL OR (btrim("governance"."finding_observations"."function_signature", U&'\0009\000A\000B\000C\000D\0020\0085\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000') <> '' AND char_length("governance"."finding_observations"."function_signature") <= 256))),
	CONSTRAINT "finding_observations_fingerprint_check" CHECK ("governance"."finding_observations"."fingerprint_version" >= 1 AND "governance"."finding_observations"."fingerprint" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "finding_observations_evidence_check" CHECK (jsonb_typeof("governance"."finding_observations"."evidence") = 'array' AND octet_length("governance"."finding_observations"."evidence"::text) <= 1048576)
);
--> statement-breakpoint
ALTER TABLE "governance"."finding_observations" ADD CONSTRAINT "finding_observations_scan_id_security_scans_id_fk" FOREIGN KEY ("scan_id") REFERENCES "governance"."security_scans"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "finding_observations_scan_id_severity_ordinal_idx" ON "governance"."finding_observations" USING btree ("scan_id","severity","ordinal");