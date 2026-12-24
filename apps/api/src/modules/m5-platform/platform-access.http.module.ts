import { type DynamicModule, Module, type ModuleMetadata } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { ThrottlerModule } from "@nestjs/throttler";
import { AcceptInvitationService } from "./application/accept-invitation.service.js";
import { AuditLogService } from "./application/audit-log.service.js";
import { CreateProjectService } from "./application/create-project.service.js";
import { DashboardService } from "./application/dashboard.service.js";
import { EmailVerificationService } from "./application/email-verification.service.js";
import { InvitationsService } from "./application/invitations.service.js";
import { NotificationInboxService } from "./application/notification-inbox.service.js";
import { OrgsService } from "./application/orgs.service.js";
import { PasswordResetService } from "./application/password-reset.service.js";
import { SelfApprovalService } from "./application/self-approval.service.js";
import { SessionService } from "./application/session.service.js";
import { SignInService } from "./application/sign-in.service.js";
import { SignUpService } from "./application/sign-up.service.js";
import { AuditController } from "./http/audit.controller.js";
import { AcceptInvitationController } from "./http/accept-invitation.controller.js";
import { AUTH_THROTTLER, AuthThrottlerGuard, SIGN_IN_LIMIT } from "./http/auth-throttler.guard.js";
import { CsrfGuard } from "./http/csrf.guard.js";
import { DashboardController } from "./http/dashboard.controller.js";
import { EmailVerificationController } from "./http/email-verification.controller.js";
import { GovernanceController } from "./http/governance.controller.js";
import { IdempotencyInterceptor } from "./http/idempotency.interceptor.js";
import { InvitationsController } from "./http/invitations.controller.js";
import { NotificationsController } from "./http/notifications.controller.js";
import { OrgsController } from "./http/orgs.controller.js";
import { PasswordResetController } from "./http/password-reset.controller.js";
import { ProjectsController } from "./http/projects.controller.js";
import { SessionGuard } from "./http/session.guard.js";
import { SignInController } from "./http/sign-in.controller.js";
import { SignUpController } from "./http/sign-up.controller.js";
import { AuditEventsRepository } from "./infra/audit-events.repository.js";
import { EmailVerificationTokensRepository } from "./infra/email-verification-tokens.repository.js";
import { InvitationsRepository } from "./infra/invitations.repository.js";
import { MembershipRepository } from "./infra/membership.repository.js";
import { NotificationsRepository } from "./infra/notifications.repository.js";
import { OrganizationsRepository } from "./infra/organizations.repository.js";
import { PasswordResetTokensRepository } from "./infra/password-reset-tokens.repository.js";
import { ProjectsRepository } from "./infra/projects.repository.js";
import { SessionsRepository } from "./infra/sessions.repository.js";
import { UsersRepository } from "./infra/users.repository.js";
import { PlatformAccessModule } from "./platform-access.module.js";

/**
 * API-only wiring (the worker never loads this module). Global guards run in this order:
 * CSRF first (also on @Public routes, ADR-019 rule 3), then the session (ADR-019 rule 1).
 * The Idempotency-Key interceptor runs after both guards (ADR-007 rule 12).
 * Session, idempotency and sign-up classes stay inside M5: provided here, never exported
 * (ADR-002 rule 5).
 * The throttler is registered here with only the `auth` limit and used per route through
 * AuthThrottlerGuard (ADR-019 rule 5); in-memory storage, one api instance (ADR-007 rule 13).
 */
@Module({
  imports: [
    PlatformAccessModule,
    ThrottlerModule.forRoot({ throttlers: [{ name: AUTH_THROTTLER, ...SIGN_IN_LIMIT.auth }] }),
  ],
  controllers: [
    SignUpController,
    SignInController,
    EmailVerificationController,
    PasswordResetController,
    OrgsController,
    InvitationsController,
    AcceptInvitationController,
    NotificationsController,
    AuditController,
    GovernanceController,
  ],
  providers: [
    SessionsRepository,
    SessionService,
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: SessionGuard },
    { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
    UsersRepository,
    SignUpService,
    SignInService,
    EmailVerificationTokensRepository,
    EmailVerificationService,
    PasswordResetTokensRepository,
    PasswordResetService,
    OrganizationsRepository,
    ProjectsRepository,
    OrgsService,
    InvitationsRepository,
    InvitationsService,
    AcceptInvitationService,
    SelfApprovalService,
    NotificationsRepository,
    NotificationInboxService,
    AuditEventsRepository,
    AuditLogService,
    AuthThrottlerGuard,
  ],
})
export class PlatformAccessHttpModule {
  /**
   * Adds the project-creation wizard (C-031, #163), which needs M1's PROJECT_SETUP_SERVICE and
   * M4's POLICY_SERVICE. The composition root passes the modules that export them, as for
   * PipelineJobsModule; importing them here directly would tie M5 to their internal modules.
   */
  static withDependencies(imports: NonNullable<ModuleMetadata["imports"]>): DynamicModule {
    return {
      module: PlatformAccessHttpModule,
      imports,
      controllers: [ProjectsController, DashboardController],
      providers: [CreateProjectService, MembershipRepository, DashboardService],
    };
  }
}
