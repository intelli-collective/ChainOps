// API-only wiring of the membership routes (C-030, #150). Separate from PlatformAccessHttpModule
// because removing a member calls M3's hook: only the composition root may hand M5 the module
// that exports MONITORING_MEMBER_HOOKS (ADR-001 rule 9).
import { type DynamicModule, Module, type ModuleMetadata } from "@nestjs/common";
import { m5 } from "@chainops/contracts";
import { MembershipService } from "./application/membership.service.js";
import { OrgMembersService } from "./application/org-members.service.js";
import { ProjectMembersService } from "./application/project-members.service.js";
import { SelfApprovalService } from "./application/self-approval.service.js";
import { MembersController } from "./http/members.controller.js";
import { ProjectMembersController } from "./http/project-members.controller.js";
import { MembersRepository } from "./infra/members.repository.js";
import { MembershipRepository } from "./infra/membership.repository.js";
import { OrgMemberListRepository } from "./infra/org-member-list.repository.js";
import { ProjectMemberListRepository } from "./infra/project-member-list.repository.js";
import { OrganizationsRepository } from "./infra/organizations.repository.js";
import { ProjectsRepository } from "./infra/projects.repository.js";
import { PlatformAccessModule } from "./platform-access.module.js";
import { MembershipCommandsFacade } from "./public/membership-commands.facade.js";

@Module({})
export class PlatformMembershipHttpModule {
  static withDependencies(imports: NonNullable<ModuleMetadata["imports"]>): DynamicModule {
    return {
      module: PlatformMembershipHttpModule,
      imports: [PlatformAccessModule, ...imports],
      controllers: [MembersController, ProjectMembersController],
      providers: [
        OrganizationsRepository,
        ProjectsRepository,
        MembersRepository,
        MembershipRepository,
        OrgMemberListRepository,
        ProjectMemberListRepository,
        ProjectMembersService,
        SelfApprovalService,
        MembershipService,
        OrgMembersService,
        // C-030: every command is real except `setRunApprovers` (#151).
        { provide: m5.MEMBERSHIP_COMMANDS, useClass: MembershipCommandsFacade },
      ],
      exports: [m5.MEMBERSHIP_COMMANDS],
    };
  }
}
