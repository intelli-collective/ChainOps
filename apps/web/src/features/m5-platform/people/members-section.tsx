"use client";
import { LocalTime } from "#ui/local-time";

import { useState, type ReactNode } from "react";
import type { OrgRole } from "@chainops/contracts";
import { ErrorDisplay } from "#api/error-display";
import { Button } from "#ui/button";
import { DataTable } from "#ui/data-table";
import { Select, TextInput } from "#ui/fields";
import { Pagination } from "#ui/pagination";
import { ErrorPanel, Loading } from "#ui/screen-states";
import { problemOf } from "#api/error-display";
import { LeaveDialog, ManageDialog, RemoveDialog } from "./member-dialogs";
import {
  memberCount,
  ORG_ROLE_LABELS,
  projectsLabel,
  rowActions,
  type Member,
  type RoleCounts,
} from "./members";
import { useMembers } from "./use-members";
import styles from "./people.module.css";

const ROLE_CARDS: readonly { role: OrgRole; text: string }[] = [
  { role: "owner", text: "Full control of the organization. Created it; can transfer ownership." },
  {
    role: "admin",
    text: "Manages members, organization settings, projects and the GitHub connection.",
  },
  {
    role: "member",
    text: "Belongs to the organization and works on the projects they are added to.",
  },
];

function RoleCards({ counts }: { readonly counts: RoleCounts }) {
  return (
    <ul className={styles.cards} aria-label="Roles">
      {ROLE_CARDS.map(({ role, text }) => (
        <li key={role}>
          <h2>{ORG_ROLE_LABELS[role]}</h2>
          <p>{text}</p>
          <span>{memberCount(counts[role])}</span>
        </li>
      ))}
      <li>
        <h2>Project roles</h2>
        <p>Project Manager or Developer, given per project.</p>
        <span>PM · Developer</span>
      </li>
    </ul>
  );
}

type Selected =
  { readonly kind: "manage" | "remove"; readonly member: Member } | { readonly kind: "leave" };

/**
 * The organization's members (Figma 6290:39997): every member sees the list; Owners and Admins
 * change roles and remove; anyone but the Owner can leave. `children` (the invite form) sits
 * between the role cards and the table.
 */
export function MembersSection({
  orgSlug,
  orgName,
  viewer,
  pendingCount,
  children,
}: {
  readonly orgSlug: string;
  readonly orgName: string;
  readonly viewer: OrgRole;
  /** Pending invitations, shown in the heading to those who may see them. */
  readonly pendingCount?: number;
  readonly children?: ReactNode;
}) {
  const [q, setQ] = useState("");
  const [role, setRole] = useState<OrgRole | "">("");
  // The cursors of the pages before this one, so "Previous" needs no new API.
  const [cursors, setCursors] = useState<readonly string[]>([]);
  const members = useMembers(orgSlug, { q: q.trim(), role, cursor: cursors.at(-1) ?? null }, true);
  const [selected, setSelected] = useState<Selected>();
  const [notice, setNotice] = useState<string>();

  const close = () => setSelected(undefined);
  const done = (message: string) => {
    setNotice(message);
    close();
  };
  const open = (next: Selected) => {
    setNotice(undefined);
    setSelected(next);
  };

  const counts = members.data?.roleCounts;
  const total = counts ? counts.owner + counts.admin + counts.member : undefined;
  const next = members.data?.nextCursor;
  const problem = problemOf(members.error);
  const retry = (
    <Button variant="secondary" onClick={() => void members.refetch()}>
      Try again
    </Button>
  );

  return (
    <>
      {counts && <RoleCards counts={counts} />}
      {children}
      <section className={styles.pending} aria-labelledby="members-heading">
        <h2 id="members-heading">
          Organization members{total === undefined ? "" : ` (${total})`}
          {pendingCount
            ? ` · ${pendingCount} pending ${pendingCount === 1 ? "invitation" : "invitations"}`
            : ""}
        </h2>
        <div className={styles.filters}>
          <TextInput
            label="Search members by name or email"
            name="q"
            type="search"
            maxLength={100}
            value={q}
            onChange={(event) => {
              setQ(event.target.value);
              setCursors([]);
            }}
          />
          <Select
            label="Role"
            name="roleFilter"
            value={role}
            onChange={(event) => {
              setRole(event.target.value as OrgRole | "");
              setCursors([]);
            }}
          >
            <option value="">All roles</option>
            <option value="owner">Owner</option>
            <option value="admin">Admin</option>
            <option value="member">Member</option>
          </Select>
        </div>
        {members.isPending ? (
          <Loading message="Loading members…" />
        ) : problem ? (
          // A refusal (removed meanwhile, say) is shown by its code, not as a load failure (API-23).
          <ErrorDisplay problem={problem} action={retry} />
        ) : members.error || !members.data ? (
          <ErrorPanel
            title="Members could not be loaded"
            message="Try again shortly."
            action={retry}
          />
        ) : (
          <>
            <DataTable
              caption="Organization members"
              rows={members.data.items}
              getRowId={(row) => row.userId}
              busy={members.isPlaceholderData}
              empty="No members match."
              columns={[
                {
                  id: "name",
                  header: "Name",
                  cell: (row) => (row.self ? `${row.name} (you)` : row.name),
                },
                { id: "email", header: "Email", cell: (row) => row.email },
                {
                  id: "role",
                  header: "Org role",
                  cell: (row) => <span className={styles.role}>{ORG_ROLE_LABELS[row.role]}</span>,
                },
                {
                  id: "projects",
                  // A Member is told only about the projects they are in themselves.
                  header: viewer === "member" ? "Shared projects" : "Projects",
                  cell: (row) => projectsLabel(row.projects),
                },
                {
                  id: "joined",
                  header: "Joined",
                  cell: (row) => <LocalTime value={row.joinedAt} display="date" />,
                },
                {
                  id: "manage",
                  header: "Status / manage",
                  cell: (row) => {
                    const actions = rowActions(viewer, row);
                    return (
                      <span className={styles.manage}>
                        <span className={styles.active}>● Active</span>
                        {actions.manage && (
                          <button
                            type="button"
                            className={styles.action}
                            aria-label={`Manage ${row.name}`}
                            onClick={() => open({ kind: "manage", member: row })}
                          >
                            Manage
                          </button>
                        )}
                        {actions.leave && (
                          <button
                            type="button"
                            className={styles.action}
                            disabled={actions.leave === "blocked"}
                            aria-describedby={
                              actions.leave === "blocked" ? "leave-blocked" : undefined
                            }
                            onClick={() => open({ kind: "leave" })}
                          >
                            Leave
                          </button>
                        )}
                        {actions.leave === "blocked" && (
                          <span id="leave-blocked" className={styles.hint}>
                            {actions.blockedReason}
                          </span>
                        )}
                      </span>
                    );
                  },
                },
              ]}
            />
            {(cursors.length > 0 || next) && (
              <Pagination
                label="Members pages"
                positionLabel={`Page ${cursors.length + 1}`}
                busy={members.isPlaceholderData}
                previous={cursors.length ? () => setCursors(cursors.slice(0, -1)) : undefined}
                next={next ? () => setCursors([...cursors, next]) : undefined}
              />
            )}
          </>
        )}
        <p className={styles.notice} role="status">
          {notice}
        </p>
      </section>
      {selected?.kind === "manage" && (
        <ManageDialog
          orgSlug={orgSlug}
          member={selected.member}
          actions={rowActions(viewer, selected.member)}
          onRemove={() => setSelected({ kind: "remove", member: selected.member })}
          onClose={close}
          onDone={done}
        />
      )}
      {selected?.kind === "remove" && (
        <RemoveDialog
          orgSlug={orgSlug}
          orgName={orgName}
          member={selected.member}
          onClose={close}
          onDone={done}
        />
      )}
      {selected?.kind === "leave" && (
        <LeaveDialog orgSlug={orgSlug} orgName={orgName} onClose={close} />
      )}
    </>
  );
}
