"use client";

import { useState } from "react";
import type { ProjectRole } from "@chainops/contracts";
import { Button } from "#ui/button";
import { Dialog } from "#ui/dialog";
import { Select } from "#ui/fields";
import { ActionError } from "../people/action-error";
import { type RowActions, type TeamMember, ROLE_LABELS } from "./team";
import { useRemoveProjectMember, useSetProjectRole } from "./use-team";
import styles from "./team.module.css";

/** Role menu for one project member (#168), with the way into the remove confirmation. */
export function ManageDialog({
  orgSlug,
  projectId,
  member,
  actions,
  onRemove,
  onClose,
  onDone,
}: {
  readonly orgSlug: string;
  readonly projectId: string;
  readonly member: TeamMember;
  readonly actions: RowActions;
  readonly onRemove: () => void;
  readonly onClose: () => void;
  readonly onDone: (notice: string) => void;
}) {
  const setRole = useSetProjectRole(orgSlug, projectId);
  const [role, setRoleDraft] = useState<ProjectRole>(member.role);
  const blocked = actions.blockedReason !== null;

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
              disabled={setRole.isPending || blocked}
              aria-describedby={blocked ? "team-blocked" : undefined}
              onClick={onRemove}
            >
              Remove from project
            </Button>
          )}
          <Button variant="secondary" disabled={setRole.isPending} onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={setRole.isPending || role === member.role || (blocked && role !== "pm")}
            aria-busy={setRole.isPending}
            onClick={() =>
              setRole.mutate(
                { userId: member.userId, role },
                { onSuccess: () => onDone(`${member.name} is now ${ROLE_LABELS[role]}.`) },
              )
            }
          >
            {setRole.isPending ? "Saving…" : "Save role"}
          </Button>
        </>
      }
    >
      <Select
        label="Project role"
        name="role"
        value={role}
        onChange={(event) => setRoleDraft(event.target.value as ProjectRole)}
      >
        <option value="developer">{ROLE_LABELS.developer}</option>
        <option value="pm">{ROLE_LABELS.pm}</option>
      </Select>
      {blocked && (
        <p id="team-blocked" className={styles.hint}>
          {actions.blockedReason}
        </p>
      )}
      {setRole.error && <ActionError error={setRole.error} />}
    </Dialog>
  );
}

export function RemoveDialog({
  orgSlug,
  projectId,
  projectName,
  member,
  onClose,
  onDone,
}: {
  readonly orgSlug: string;
  readonly projectId: string;
  readonly projectName: string;
  readonly member: TeamMember;
  readonly onClose: () => void;
  readonly onDone: (notice: string) => void;
}) {
  const remove = useRemoveProjectMember(orgSlug, projectId);
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Remove ${member.name}?`}
      description={`${member.name} loses access to ${projectName}.`}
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
                onSuccess: () => onDone(`${member.name} was removed from the project.`),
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
        <li>They stay in the organization; a Project Manager can add them again later</li>
      </ul>
      {remove.error && <ActionError error={remove.error} />}
    </Dialog>
  );
}
