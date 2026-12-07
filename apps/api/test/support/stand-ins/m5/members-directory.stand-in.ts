// Stand-in for M5's C-003 members directory (TST-10, TST-11; ADR-028 rule 5.3).
// In memory only. Seeded from the shared fixtures (TST-06): the ChainOps Team users and the
// ChainVault project members.
import type { CallContext, m5, ProjectId, ProjectRole, Tx, UserId } from "@chainops/contracts";
import { fx, type FixtureUser } from "../../fixtures/index.js";

type MembersDirectory = m5.MembersDirectory;
type UserSummary = m5.UserSummary;

export interface MembersDirectorySeed {
  /** Every known user, members or not; removed users still resolve (C-003). */
  readonly users?: ReadonlyArray<FixtureUser>;
  /** Current project members and their project roles. */
  readonly projects?: ReadonlyArray<{
    readonly id: ProjectId;
    readonly members: ReadonlyArray<{ readonly userId: UserId; readonly role: ProjectRole }>;
  }>;
}

/** ASSUMPTION: "normalized" = trimmed and lower-cased. If M5 normalizes more, change it here. */
const normalizeEmail = (email: string): string => email.trim().toLowerCase();

export class MembersDirectoryStandIn implements MembersDirectory {
  private readonly users: Map<UserId, UserSummary>;
  private readonly members: Map<ProjectId, Map<UserId, ProjectRole>>;

  constructor(seed: MembersDirectorySeed = {}) {
    const users = seed.users ?? Object.values(fx.user);
    const projects = seed.projects ?? [fx.project.chainVault];
    this.users = new Map(
      users.map((u) => [u.id, { userId: u.id, displayName: u.displayName, email: u.email }]),
    );
    this.members = new Map(
      projects.map((p) => [p.id, new Map(p.members.map((m) => [m.userId, m.role]))]),
    );
  }

  findProjectMemberByEmail(
    _ctx: CallContext,
    projectId: ProjectId,
    email: string,
  ): Promise<UserId | null> {
    const wanted = normalizeEmail(email);
    for (const userId of this.members.get(projectId)?.keys() ?? []) {
      const user = this.users.get(userId);
      if (user && normalizeEmail(user.email) === wanted) return Promise.resolve(userId);
    }
    return Promise.resolve(null);
  }

  findProjectMemberByEmailInTx(
    _tx: Tx,
    ctx: CallContext,
    projectId: ProjectId,
    email: string,
  ): Promise<UserId | null> {
    return this.findProjectMemberByEmail(ctx, projectId, email);
  }

  filterCurrentProjectMembers(
    _ctx: CallContext,
    projectId: ProjectId,
    userIds: ReadonlyArray<UserId>,
  ): Promise<ReadonlyArray<UserId>> {
    const members = this.members.get(projectId);
    return Promise.resolve(userIds.filter((id) => members?.has(id) ?? false));
  }

  getUserSummaries(
    _ctx: CallContext,
    userIds: ReadonlyArray<UserId>,
  ): Promise<ReadonlyMap<UserId, UserSummary>> {
    const result = new Map<UserId, UserSummary>();
    for (const id of userIds) {
      const user = this.users.get(id);
      if (user) result.set(id, user);
    }
    return Promise.resolve(result);
  }

  /** Test helper and shared state for the membership stand-in: the user's project role, if any. */
  roleOf(projectId: ProjectId, userId: UserId): ProjectRole | undefined {
    return this.members.get(projectId)?.get(userId);
  }

  /** Test helper: the current members of a project with their roles. */
  membersOf(projectId: ProjectId): ReadonlyMap<UserId, ProjectRole> {
    return new Map(this.members.get(projectId) ?? []);
  }

  /** Test helper: add or change a member. */
  setMember(projectId: ProjectId, userId: UserId, role: ProjectRole): this {
    const members = this.members.get(projectId) ?? new Map<UserId, ProjectRole>();
    members.set(userId, role);
    this.members.set(projectId, members);
    return this;
  }

  /** Test helper: end a membership. The user still resolves in `getUserSummaries`. */
  removeMember(projectId: ProjectId, userId: UserId): boolean {
    return this.members.get(projectId)?.delete(userId) ?? false;
  }
}
