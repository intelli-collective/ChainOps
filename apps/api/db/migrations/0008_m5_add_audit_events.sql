CREATE TABLE "platform"."audit_events" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor_type" text NOT NULL,
	"actor_user_id" uuid,
	"actor_component" text,
	"on_behalf_of_user_id" uuid,
	"action" text NOT NULL,
	"resource_type" text NOT NULL,
	"resource_id" uuid NOT NULL,
	"organization_id" uuid NOT NULL,
	"project_id" uuid,
	"details" jsonb NOT NULL,
	"details_schema_version" integer NOT NULL,
	"correlation_id" text NOT NULL,
	"operation_key" text,
	CONSTRAINT "audit_events_action_operation_key_key" UNIQUE("action","operation_key"),
	CONSTRAINT "audit_events_actor_check" CHECK ((actor_type = 'user' AND actor_user_id IS NOT NULL AND actor_component IS NULL)
        OR (actor_type = 'system' AND actor_user_id IS NULL AND actor_component IS NOT NULL)),
	CONSTRAINT "audit_events_action_check" CHECK (action IN ('m1.github.connected', 'm1.github.disconnected', 'm1.pipeline_config.changed', 'm1.run.started_manually', 'm1.run.cancelled', 'm1.environment.created', 'm1.environment.changed', 'm1.wallet.key_replaced', 'm1.signer.transaction_signed', 'm1.signer.signing_refused', 'm2.deployment.requested', 'm2.deployment.submitted', 'm2.deployment.confirmed', 'm2.deployment.failed', 'm3.watcher.added', 'm3.watcher.removed', 'm3.alert_rule.changed', 'm3.alert.acknowledged', 'm3.alert.resolved', 'm3.alert.reopened', 'm4.policy.changed', 'm4.policy.human_approval_changed', 'm4.policy.pending_reevaluated', 'm4.run.approved', 'm4.run.rejected', 'm4.run.self_approval_used', 'm4.run.auto_approved', 'm4.run.approval_refused', 'm4.finding.acknowledged', 'm4.finding.unacknowledged', 'm5.project.self_approval_changed', 'm5.project.approver_list_changed', 'm5.project.created', 'm5.project.deleted', 'm5.project.archived', 'm5.project.restored', 'm5.org.ownership_transferred', 'm5.org.deleted', 'm5.invitation.sent', 'm5.invitation.resent', 'm5.invitation.revoked', 'm5.invitation.accepted', 'm5.member.role_changed', 'm5.member.removed', 'm5.member.left')),
	CONSTRAINT "audit_events_resource_type_check" CHECK (resource_type IN ('organization', 'project', 'member', 'invitation', 'github_installation', 'repository', 'pipeline_config', 'run', 'environment', 'wallet', 'deployment', 'registry_entry', 'watcher', 'alert_rule', 'alert', 'policy_version', 'finding')),
	CONSTRAINT "audit_events_details_check" CHECK (jsonb_typeof(details) = 'object'),
	CONSTRAINT "audit_events_details_schema_version_check" CHECK (details_schema_version >= 1)
);
--> statement-breakpoint
ALTER TABLE "platform"."audit_events" ADD CONSTRAINT "audit_events_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "platform"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."audit_events" ADD CONSTRAINT "audit_events_on_behalf_of_user_id_fkey" FOREIGN KEY ("on_behalf_of_user_id") REFERENCES "platform"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."audit_events" ADD CONSTRAINT "audit_events_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "platform"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform"."audit_events" ADD CONSTRAINT "audit_events_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "platform"."projects"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_events_project_id_occurred_at_idx" ON "platform"."audit_events" USING btree ("project_id","occurred_at" DESC NULLS LAST,"id" DESC NULLS LAST);