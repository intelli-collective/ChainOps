"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { links, type OrgRole } from "@chainops/contracts";
import { useMyOrganizations } from "#m5/orgs";
import { Button } from "#ui/button";
import { Dialog } from "#ui/dialog";
import { Select } from "#ui/fields";
import { afterSignInPath } from "../auth/auth";
import { orgKeys } from "../orgs/use-orgs";
import { ActionError } from "./action-error";
import type { Member, RowActions } from "./members";
import { useLeaveOrganization, useRemoveMember, useSetMemberRole } from "./use-members";
import styles from "./people.module.css";

/** Role menu for one member (#150), with the way into the remove confirmation. */
export function ManageDialog({
  orgSlug,
  member,
  actions,
  onRemove,
  onClose,
  onDone,
}: {
  readonly orgSlug: string;
  readonly member: Member;
  readonly actions: RowActions;
  readonly onRemove: () => void;
  readonly onClose: () => void;
  readonly onDone: (notice: string) => void;
}) {
  const setRole = useSetMemberRole(orgSlug);
  const current: OrgRole = member.role;
  const [role, setRoleDraft] = useState<"admin" | "member">(
    current === "admin" ? "admin" : "member",
  );

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Manage ${member.name}`}
      description={member.email}
      dismissible={!setRole.isPending}
      footer={
        <>
          {actions.remove && (
            <Button
              variant="caution"
              disabled={setRole.isPending || actions.blockedReason !== null}
              aria-describedby={actions.blockedReason ? "remove-blocked" : undefined}
              onClick={onRemove}
            >
              Remove from organization
            </Button>
          )}
          <Button variant="secondary" disabled={setRole.isPending} onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={setRole.isPending || role === current}
            aria-busy={setRole.isPending}
            onClick={() =>
              setRole.mutate(
                { userId: member.userId, role },
                {
                  onSuccess: () =>
                    onDone(`${member.name} is now ${role === "admin" ? "an Admin" : "a Member"}.`),
                },
              )
            }
          >
            {setRole.isPending ? "Saving…" : "Save role"}
          </Button>
        </>
      }
    >
      <Select
        label="Organization role"
        name="role"
        value={role}
        onChange={(event) => setRoleDraft(event.target.value as "admin" | "member")}
      >
        <option value="member">Member</option>
        <option value="admin">Admin</option>
      </Select>
      {actions.remove && actions.blockedReason && (
        <p id="remove-blocked" className={styles.hint}>
          {actions.blockedReason}
        </p>
      )}
      {setRole.error && <ActionError error={setRole.error} />}
    </Dialog>
  );
}

/** Figma 6801:23040. */
export function RemoveDialog({
  orgSlug,
  orgName,
  member,
  onClose,
  onDone,
}: {
  readonly orgSlug: string;
  readonly orgName: string;
  readonly member: Member;
  readonly onClose: () => void;
  readonly onDone: (notice: string) => void;
}) {
  const remove = useRemoveMember(orgSlug);
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Remove ${member.name}?`}
      description={`${member.name} loses access to ${orgName} and all of its projects.`}
      dismissible={!remove.isPending}
      footer={
        <>
          <Button variant="secondary" disabled={remove.isPending} onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="caution"
            disabled={remove.isPending}
            aria-busy={remove.isPending}
            onClick={() =>
              remove.mutate(member.userId, {
                onSuccess: () => onDone(`${member.name} was removed.`),
              })
            }
          >
            {remove.isPending ? "Removing…" : "Remove member"}
          </Button>
        </>
      }
    >
      <ul className={styles.facts}>
        <li>Their past runs, approvals and audit records are kept</li>
        <li>You can invite them again later</li>
      </ul>
      {remove.error && <ActionError error={remove.error} />}
    </Dialog>
  );
}

/** Figma 6801:23078. */
export function LeaveDialog({
  orgSlug,
  orgName,
  onClose,
}: {
  readonly orgSlug: string;
  readonly orgName: string;
  readonly onClose: () => void;
}) {
  const leave = useLeaveOrganization(orgSlug);
  const router = useRouter();
  const client = useQueryClient();
  const organizations = useMyOrganizations();

  function left() {
    const remaining = (organizations.data ?? [])
      .map((organization) => organization.slug)
      .filter((slug) => slug !== orgSlug);
    router.push(afterSignInPath(remaining, links.orgProjects));
    client.removeQueries({ queryKey: ["m5", "orgs", orgSlug] });
    void client.invalidateQueries({ queryKey: orgKeys.mine });
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Leave ${orgName}?`}
      description="You lose access to the organization and all of its projects."
      dismissible={!leave.isPending}
      footer={
        <>
          <Button variant="secondary" disabled={leave.isPending} onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="caution"
            disabled={leave.isPending || leave.isSuccess}
            aria-busy={leave.isPending}
            onClick={() => leave.mutate(undefined, { onSuccess: left })}
          >
            {leave.isPending ? "Leaving…" : "Leave organization"}
          </Button>
        </>
      }
    >
      <ul className={styles.facts}>
        <li>Your past records stay in the audit trail</li>
        <li>An Owner or Admin can invite you again</li>
      </ul>
      {leave.error && <ActionError error={leave.error} />}
    </Dialog>
  );
}
