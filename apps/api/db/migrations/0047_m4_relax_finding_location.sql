ALTER TABLE "governance"."findings" ALTER COLUMN "file" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "governance"."findings" ALTER COLUMN "line" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "governance"."findings" ALTER COLUMN "contract" DROP NOT NULL;