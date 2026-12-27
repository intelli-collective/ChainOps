"use client";
import { LocalTime } from "#ui/local-time";

import { useState } from "react";
import { ErrorDisplay, problemOf } from "#api/error-display";
import { Button } from "#ui/button";
import { DataTable } from "#ui/data-table";
import { ErrorPanel, Loading } from "#ui/screen-states";
import { ManageDialog, RemoveDialog } from "./team-dialogs";
import { rowActions, ROLE_LABELS, summaryLine, type TeamMember } from "./team";
import { useManageAccess, useTeam } from "./use-team";
import styles from "./team.module.css";

type Selected = { readonly kind: "manage" | "remove"; readonly member: TeamMember };

/**
 * The project Team page (Figma 6290:43464, #168): who is on the project and with which role.
 * A Project Manager (and an Owner or Admin) changes roles and removes people; everyone else sees
 * the list read-only (ADR-027 r5). Pending project invitations are not drawn: project invites
 * come with their own ticket (OPEN, see the PR).
 */
export function TeamScreen({
  orgSlug,
  projectId,
}: {
  readonly orgSlug: string;
  readonly projectId: string;
}) {
  const team = useTeam(projectId);
  const access = useManageAccess(orgSlug, projectId);
  const [selected, setSelected] = useState<Selected>();
  const [notice, setNotice] = useState<string>();

  const close = () => setSelected(undefined);
  const done = (message: string) => {
    setNotice(message);
    close();
  };

  const failure = team.error ?? access.error;
  const retry = (
    <Button
      variant="secondary"
      onClick={() => {
        void team.refetch();
        void access.refetch();
      }}
    >
      Try again
    </Button>
  );

  let body;
  if (failure) {
    const problem = problemOf(failure);
    body = problem ? (
      <ErrorDisplay problem={problem} action={retry} />
    ) : (
      <ErrorPanel
        title="The team could not be loaded"
        message="Try again shortly."
        action={retry}
      />
    );
  } else if (!team.data || !access.data) {
    body = <Loading message="Loading the team…" />;
  } else {
    const { members, archived, projectName } = team.data;
    const manageAccess = access.data;
    body = (
      <>
        <DataTable
          caption="Project members"
          rows={members}
          getRowId={(row) => row.userId}
          empty="No members yet."
          columns={[
            {
              id: "name",
              header: "Name",
              cell: (row) => (row.self ? `${row.name} (you)` : row.name),
            },
            { id: "email", header: "Email", cell: (row) => row.email },
            {
              id: "role",
              header: "Project role",
              cell: (row) => <span className={styles.role}>{ROLE_LABELS[row.role]}</span>,
            },
            {
              id: "joined",
              header: "Joined",
              cell: (row) => <LocalTime value={row.joinedAt} display="date" />,
            },
            {
              id: "status",
              header: "Status / manage",
              cell: (row) => {
                const actions = rowActions(manageAccess, row);
                return (
                  <span className={styles.manage}>
                    <span className={styles.active}>● Active</span>
                    {actions.manage && (
                      <button
                        type="button"
                        className={styles.action}
                        aria-label={`Manage ${row.name}`}
                        onClick={() => {
                          setNotice(undefined);
                          setSelected({ kind: "manage", member: row });
                        }}
                      >
                        Manage
                      </button>
                    )}
                  </span>
                );
              },
            },
          ]}
        />
        {manageAccess.visibility === "disabled" && (
          <p className={styles.hint}>
            {manageAccess.reason ??
              (archived ? "This project is archived and read-only." : "You can't change members.")}
          </p>
        )}
        {manageAccess.visibility === "hidden" && (
          <p className={styles.hint}>Only a Project Manager can change roles or remove people.</p>
        )}
        <p className={styles.notice} role="status">
          {notice}
        </p>
        {selected?.kind === "manage" && (
          <ManageDialog
            orgSlug={orgSlug}
            projectId={projectId}
            member={selected.member}
            actions={rowActions(manageAccess, selected.member)}
            onRemove={() => setSelected({ kind: "remove", member: selected.member })}
            onClose={close}
            onDone={done}
          />
        )}
        {selected?.kind === "remove" && (
          <RemoveDialog
            orgSlug={orgSlug}
            projectId={projectId}
            projectName={projectName}
            member={selected.member}
            onClose={close}
            onDone={done}
          />
        )}
      </>
    );
  }

  return (
    <div className={styles.screen}>
      <h1>Project team</h1>
      <p className={styles.intro}>{team.data ? summaryLine(team.data) : "\u00a0"}</p>
      <div className={styles.layout}>
        <section className={styles.members} aria-labelledby="team-members-heading">
          <h2 id="team-members-heading">Members</h2>
          {body}
        </section>
        <aside className={styles.roles} aria-labelledby="team-roles-heading">
          <h2 id="team-roles-heading">Project roles</h2>
          {/* Copy from Figma 6290:43511. The "Role permissions →" link in the frame has no target
              in the docs yet (OPEN, see the PR), so it is not drawn. */}
          <p className={styles.rolesLead}>
            Every invited member receives their own project-scoped role. Org Admins manage access
            but cannot bypass release policies.
          </p>
          <div className={styles.rolesNote}>
            <p>Pending ≠ Active</p>
            <p>
              Invited users cannot access this project until they accept. Revoked or expired
              invitations do not grant access.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
