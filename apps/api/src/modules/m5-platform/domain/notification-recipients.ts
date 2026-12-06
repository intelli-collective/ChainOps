// Recipient rules for the 8 notification types (ADR-028 rules 5.2, 6, 7; Jobs-and-Events §4).
// Pure functions: the delivery handler loads the project's CURRENT members, this decides who
// gets an inbox row. Anyone who is not a current member is never returned (ADR-028 rule 5.2).
import type { NotificationType, UserId } from "@chainops/contracts";

/** The producer's hints (C-005). A hint is a candidate, never a recipient by itself. */
export interface RecipientHintsInput {
  readonly actorUserId?: UserId;
  readonly authorUserId?: UserId | null;
  readonly deployerUserId?: UserId;
  readonly namedRecipientUserIds?: ReadonlyArray<UserId>;
}

/** What M5 knows about the project at delivery time. Read live, never cached (BE-22). */
export interface RecipientFacts {
  readonly projectManagerIds: ReadonlyArray<UserId>;
  readonly developerIds: ReadonlyArray<UserId>;
  /** Developers on the run-approver list (ADR-020 rule 3.2). */
  readonly approverDeveloperIds: ReadonlyArray<UserId>;
  /** `projects.allow_self_approval` (N1, ADR-028 rule 7.2). */
  readonly allowSelfApproval: boolean;
}

/** The users who get a row for `type`, de-duplicated, current project members only. */
export function resolveRecipients(
  type: NotificationType,
  hints: RecipientHintsInput,
  facts: RecipientFacts,
): ReadonlyArray<UserId> {
  const members = new Set<UserId>([...facts.projectManagerIds, ...facts.developerIds]);
  const ifMember = (userId: UserId | null | undefined): UserId[] =>
    userId !== undefined && userId !== null && members.has(userId) ? [userId] : [];

  const candidates = ((): ReadonlyArray<UserId> => {
    switch (type) {
      case "run.failed":
      case "run.approved":
      case "run.rejected":
        // The run's author: the matched pusher or the manual starter; nobody if removed or unmatched.
        return ifMember(hints.authorUserId);
      case "run.awaiting_approval": {
        const waiting = [...facts.projectManagerIds, ...facts.approverDeveloperIds];
        // N1 (PROPOSED): the starter could not approve their own run unless self-approval is on.
        return facts.allowSelfApproval || !hints.authorUserId
          ? waiting
          : waiting.filter((userId) => userId !== hints.authorUserId);
      }
      case "wallet.balance_low":
        return facts.projectManagerIds;
      case "deployment.confirmed":
      case "deployment.failed":
        return [...ifMember(hints.deployerUserId), ...facts.projectManagerIds];
      case "alert.triggered": {
        const named = (hints.namedRecipientUserIds ?? []).filter((userId) => members.has(userId));
        // ASSUMPTION: "rule-named members, else PMs + Developers" (ADR-028 rule 7) treats a list
        // with no current member as no list, so an alert is never dropped silently.
        return named.length > 0 ? named : [...facts.projectManagerIds, ...facts.developerIds];
      }
    }
  })();

  // Defence in depth: whatever a rule produced, a non-member never gets a row.
  return [...new Set(candidates.filter((userId) => members.has(userId)))];
}
