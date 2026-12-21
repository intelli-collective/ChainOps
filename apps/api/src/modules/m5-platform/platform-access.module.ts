import { Module } from "@nestjs/common";
import { m5 } from "@chainops/contracts";
import { AuditService } from "./application/audit.service.js";
import { CallContextService } from "./application/call-context.service.js";
import { IdempotencyService } from "./application/idempotency.service.js";
import { SelfApprovalService } from "./application/self-approval.service.js";
import { EMAIL_TOKEN_STORES } from "./application/email-token-store.js";
import { MembersDirectoryService } from "./application/members-directory.service.js";
import { NotificationService } from "./application/notification.service.js";
import { PermissionService } from "./application/permission.service.js";
import { ProjectLifecycleService } from "./application/project-lifecycle.service.js";
import { tempStandInProviders } from "./application/temp-stand-in.providers.js";
import { AuditEventsRepository } from "./infra/audit-events.repository.js";
import { IdempotencyKeysRepository } from "./infra/idempotency-keys.repository.js";
import { EmailVerificationTokenStore } from "./infra/email-verification-token.store.js";
import { EmailVerificationTokensRepository } from "./infra/email-verification-tokens.repository.js";
import { InvitationEmailTokenStore } from "./infra/invitation-email-token.store.js";
import { InvitationsRepository } from "./infra/invitations.repository.js";
import { MembersRepository } from "./infra/members.repository.js";
import { NotificationsRepository } from "./infra/notifications.repository.js";
import { OrganizationsRepository } from "./infra/organizations.repository.js";
import { PermissionFactsRepository } from "./infra/permission-facts.repository.js";
import { ProjectsRepository } from "./infra/projects.repository.js";
import { UsersRepository } from "./infra/users.repository.js";
import { AuditFacade } from "./public/audit.facade.js";
import { CallContextFactoryFacade } from "./public/call-context-factory.facade.js";
import { IdempotencyFacade } from "./public/idempotency.facade.js";
import { MembersDirectoryFacade } from "./public/members-directory.facade.js";
import { NotificationFacade } from "./public/notification.facade.js";
import { PermissionFacade } from "./public/permission.facade.js";
import { MembershipCommandsFacade } from "./public/membership-commands.facade.js";
import { ProjectLifecycleFacade } from "./public/project-lifecycle.facade.js";

// TEMP-STAND-IN (#114): every real-service ticket replaces its token's binding here.
@Module({
  // Repositories are private to M5 (ADR-002 rule 5): provided here, never exported.
  providers: [
    ...tempStandInProviders,
    OrganizationsRepository,
    ProjectsRepository,
    PermissionFactsRepository,
    PermissionService,
    // C-001 (#131): the real permission service.
    { provide: m5.PERMISSION_SERVICE, useClass: PermissionFacade },
    ProjectLifecycleService,
    SelfApprovalService,
    // C-030 (#414): `setSelfApproval` is real; the other membership commands still fail closed.
    { provide: m5.MEMBERSHIP_COMMANDS, useClass: MembershipCommandsFacade },
    // C-002 (#143): the real project lifecycle guard.
    { provide: m5.PROJECT_LIFECYCLE_SERVICE, useClass: ProjectLifecycleFacade },
    AuditEventsRepository,
    AuditService,
    // C-004 (#132): the real audit service.
    { provide: m5.AUDIT_SERVICE, useClass: AuditFacade },
    NotificationsRepository,
    NotificationService,
    // C-005 (#133): the real notification service.
    { provide: m5.NOTIFICATION_SERVICE, useClass: NotificationFacade },
    IdempotencyKeysRepository,
    IdempotencyService,
    // C-039: the transaction-aware idempotency store over T-12.
    { provide: m5.IDEMPOTENCY_STORE, useClass: IdempotencyFacade },
    MembersRepository,
    MembersDirectoryService,
    // C-003 (#134): the real members directory (also C-033 pusher matching).
    { provide: m5.MEMBERS_DIRECTORY, useClass: MembersDirectoryFacade },
    CallContextService,
    // C-003 (#134): the real call context factory.
    { provide: m5.CALL_CONTEXT_FACTORY, useClass: CallContextFactoryFacade },
    // `m5.send-email` token stores (#148). Each token-table ticket adds its store here:
    // invitation (#167) and email_verification (#165); password_reset (T-M5-022) still to come.
    InvitationsRepository,
    InvitationEmailTokenStore,
    UsersRepository,
    EmailVerificationTokensRepository,
    EmailVerificationTokenStore,
    {
      provide: EMAIL_TOKEN_STORES,
      useFactory: (
        invitation: InvitationEmailTokenStore,
        verification: EmailVerificationTokenStore,
      ) => [invitation, verification],
      inject: [InvitationEmailTokenStore, EmailVerificationTokenStore],
    },
  ],
  exports: [
    m5.PERMISSION_SERVICE,
    m5.PROJECT_LIFECYCLE_SERVICE,
    m5.MEMBERS_DIRECTORY,
    m5.CALL_CONTEXT_FACTORY,
    m5.AUDIT_SERVICE,
    m5.NOTIFICATION_SERVICE,
    m5.IDEMPOTENCY_STORE,
    // Not a facade: only M5's own idempotency interceptor injects it. Other modules use the token.
    IdempotencyService,
    m5.PROJECT_LIFECYCLE_COMMANDS,
    m5.MEMBERSHIP_COMMANDS,
    // Not a facade: only M5's own PlatformAccessJobsModule injects it, to register the
    // `m5.deliver-notification` handler in the worker. Other modules use the token above.
    NotificationService,
    // Not a facade either: read only by the `m5.send-email` job in PlatformAccessJobsModule.
    EMAIL_TOKEN_STORES,
  ],
})
export class PlatformAccessModule {}
