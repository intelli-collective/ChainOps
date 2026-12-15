"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { links } from "@chainops/contracts";
import { ApiResponseError } from "#api/response-error";
import { ErrorDisplay, retryAfterSeconds, type ProblemDetails } from "#api/error-display";
import { useMyOrganizations } from "#m5/orgs";
import { Button } from "#ui/button";
import { CopyButton } from "#ui/copy-button";
import { DataTable } from "#ui/data-table";
import { Select, TextInput } from "#ui/fields";
import { Denied, ErrorPanel, Loading } from "#ui/screen-states";
import { mapProblemFields } from "../../../components/forms/problem-fields";
import {
  canManageInvitations,
  expiryLabel,
  INVITATION_ROLES,
  linkAfterRevoke,
  looksLikeEmail,
  roleLabel,
  type Invitation,
  type InvitationRole,
  type IssuedInvitation,
} from "./people";
import {
  useCreateInvitation,
  useInvitations,
  useResendInvitation,
  useRevokeInvitation,
} from "./use-invitations";
import styles from "./people.module.css";

const FIELDS = ["email", "role"] as const;
type Field = (typeof FIELDS)[number];

function problemOf(error: unknown): ProblemDetails | undefined {
  return error instanceof ApiResponseError
    ? (error.problem as ProblemDetails | undefined)
    : undefined;
}

/** A failed action that is not about a form field: show it by code (API-23), or a plain line. */
function ActionError({ error }: { readonly error: unknown }) {
  const problem = problemOf(error);
  return (
    <div role="alert">
      {problem ? (
        <ErrorDisplay
          problem={problem}
          retryAfter={retryAfterSeconds(
            error instanceof ApiResponseError ? error.response.headers.get("Retry-After") : null,
          )}
        />
      ) : (
        <p className={styles.summary}>Something went wrong. Try again.</p>
      )}
    </div>
  );
}

/**
 * The copyable link (ADR-027 r2.3). It is returned once, so it lives only in this component's
 * state: a reload or a second invitation replaces it, and the list never carries it.
 */
function LinkPanel({
  issued,
  onDismiss,
}: {
  readonly issued: IssuedInvitation;
  readonly onDismiss: () => void;
}) {
  return (
    <section className={styles.link} aria-label="Invitation link">
      <p className={styles.linkTitle}>Invitation link for {issued.invitation.email}</p>
      <div className={styles.linkRow}>
        <input
          className={styles.linkInput}
          readOnly
          value={issued.link}
          aria-label="Invitation link"
          onFocus={(event) => event.currentTarget.select()}
        />
        <CopyButton value={issued.link} label="Copy invitation link" />
        <Button variant="secondary" onClick={onDismiss}>
          Done
        </Button>
      </div>
      <p className={styles.hint}>
        Copy it now: it is shown only once. The person must sign in with {issued.invitation.email}{" "}
        to accept. It is also sent by e-mail when e-mail is set up.
      </p>
    </section>
  );
}

/** Figma 6290:39997 "Invite a new member", organization role only (project invitations: later). */
function InviteForm({
  orgSlug,
  onIssued,
}: {
  readonly orgSlug: string;
  readonly onIssued: (issued: IssuedInvitation) => void;
}) {
  const create = useCreateInvitation(orgSlug);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InvitationRole>("member");
  const [local, setLocal] = useState<Partial<Record<Field, string>>>({});

  const problem = problemOf(create.error);
  const feedback = problem ? mapProblemFields(problem, FIELDS) : undefined;
  const serverFields = feedback?.kind === "validation" ? feedback.fields : undefined;
  const errorsFor = (field: Field): string[] => [
    ...(local[field] ? [local[field]] : []),
    ...(serverFields?.get(field) ?? []),
  ];

  function submit(event: FormEvent) {
    event.preventDefault();
    if (create.isPending) return;
    const trimmed = email.trim();
    if (!looksLikeEmail(trimmed)) {
      setLocal({ email: "Enter a valid e-mail address." });
      return;
    }
    setLocal({});
    create.mutate(
      { email: trimmed, role },
      {
        onSuccess: (issued) => {
          setEmail("");
          onIssued(issued);
        },
      },
    );
  }

  return (
    <form className={styles.invite} onSubmit={submit} noValidate>
      <h2>Invite people · role required</h2>
      <div className={styles.inviteFields}>
        <TextInput
          label="Email address"
          name="email"
          type="email"
          autoComplete="off"
          placeholder="name@company.com"
          maxLength={254}
          required
          value={email}
          errors={errorsFor("email")}
          onChange={(event) => {
            setLocal((previous) => ({ ...previous, email: undefined }));
            setEmail(event.target.value);
          }}
        />
        {/* Fixed on purpose: project invitations come with their own ticket (#167 scope). */}
        <Select label="Invite to" name="scope" required value="organization" disabled>
          <option value="organization">Organization only</option>
        </Select>
        <Select
          label="Organization role"
          name="role"
          required
          value={role}
          errors={errorsFor("role")}
          onChange={(event) => setRole(event.target.value as InvitationRole)}
        >
          {INVITATION_ROLES.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
        <Button type="submit" disabled={create.isPending} aria-busy={create.isPending}>
          {create.isPending ? "Sending…" : "Send invite"}
        </Button>
      </div>
      <p className={styles.hint}>
        Invite someone to the organization as a Member or an Admin. They accept with the link,
        signed in with this e-mail address. Inviting the same address again replaces the pending
        invitation.
      </p>
      {create.error && !serverFields && <ActionError error={create.error} />}
      {feedback?.kind === "validation" && feedback.summary.length > 0 && (
        <div role="alert" className={styles.summary}>
          {feedback.summary.map((message, index) => (
            <p key={index}>{message}</p>
          ))}
        </div>
      )}
    </form>
  );
}

function PendingInvitations({
  orgSlug,
  invitations,
  onIssued,
  onRevoked,
}: {
  readonly orgSlug: string;
  readonly invitations: readonly Invitation[];
  readonly onIssued: (issued: IssuedInvitation) => void;
  readonly onRevoked: (invitationId: string) => void;
}) {
  const resend = useResendInvitation(orgSlug);
  const revoke = useRevokeInvitation(orgSlug);
  const busy = resend.isPending || revoke.isPending;
  const [notice, setNotice] = useState<string>();

  return (
    <section className={styles.pending} aria-labelledby="pending-heading">
      <h2 id="pending-heading">Pending invitations ({invitations.length})</h2>
      <DataTable
        caption="Pending invitations"
        rows={invitations}
        getRowId={(row) => row.id}
        empty="No pending invitations."
        columns={[
          { id: "email", header: "Email", cell: (row) => row.email },
          {
            id: "role",
            header: "Org role",
            cell: (row) => <span className={styles.role}>{roleLabel(row.role)}</span>,
          },
          { id: "by", header: "Invited by", cell: (row) => row.invitedByName ?? "—" },
          { id: "expires", header: "Expires", cell: (row) => expiryLabel(row) },
          {
            id: "manage",
            header: "Status / manage",
            cell: (row) => (
              <span className={styles.manage}>
                <span
                  className={row.status === "expired" ? styles.expired : styles.waiting}
                  aria-label={row.status === "expired" ? "Expired" : "Pending"}
                >
                  {row.status === "expired" ? "● Expired" : "◌ Pending"}
                </span>
                <button
                  type="button"
                  className={styles.action}
                  disabled={busy}
                  aria-label={`Resend invitation to ${row.email}`}
                  onClick={() => {
                    setNotice(undefined);
                    resend.mutate(row.id, { onSuccess: onIssued });
                  }}
                >
                  Resend
                </button>
                <button
                  type="button"
                  className={styles.action}
                  disabled={busy}
                  aria-label={`Revoke invitation to ${row.email}`}
                  onClick={() => {
                    setNotice(undefined);
                    revoke.mutate(row.id, {
                      onSuccess: () => {
                        setNotice(`Invitation to ${row.email} was revoked.`);
                        onRevoked(row.id);
                      },
                    });
                  }}
                >
                  Revoke
                </button>
              </span>
            ),
          },
        ]}
      />
      <p className={styles.notice} role="status">
        {notice}
      </p>
      {(resend.error || revoke.error) && <ActionError error={resend.error ?? revoke.error} />}
    </section>
  );
}

/** M5.5.F02: invite people to the organization, resend and revoke (Figma 6290:39997). */
export function PeopleScreen({ orgSlug }: { readonly orgSlug: string }) {
  const organizations = useMyOrganizations();
  const role = organizations.data?.find((organization) => organization.slug === orgSlug)?.role;
  const allowed = role !== undefined && canManageInvitations(role);
  const invitations = useInvitations(orgSlug, allowed);
  const [issued, setIssued] = useState<IssuedInvitation>();

  const heading = (
    <>
      <nav aria-label="Breadcrumb" className={styles.breadcrumbs}>
        <Link href={links.orgProjects(orgSlug)}>Organization</Link>
        <ChevronRight size={16} aria-hidden="true" />
        <span>People</span>
      </nav>
      <h1>People</h1>
      <p className={styles.intro}>Invite people to your organization and manage who is waiting.</p>
    </>
  );

  if (organizations.isPending) return <Loading message="Loading people…" />;
  if (organizations.error || !organizations.data) {
    return (
      <ErrorPanel
        title="People could not be loaded"
        message="Try again shortly."
        action={
          <Button variant="secondary" onClick={() => void organizations.refetch()}>
            Try again
          </Button>
        }
      />
    );
  }
  if (role === undefined) {
    // The same answer the API gives: not found, or not yours (API-06).
    return (
      <Denied title="Organization not found" message="It does not exist, or you are not in it." />
    );
  }
  if (!allowed) {
    return (
      <div className={styles.screen}>
        {heading}
        <Denied
          title="Only Owners and Admins can invite people"
          message="Ask an Owner or Admin of this organization to send the invitation."
        />
      </div>
    );
  }

  return (
    <div className={styles.screen}>
      {heading}
      <InviteForm orgSlug={orgSlug} onIssued={setIssued} />
      {issued && <LinkPanel issued={issued} onDismiss={() => setIssued(undefined)} />}
      {invitations.isPending ? (
        <Loading message="Loading invitations…" />
      ) : invitations.error || !invitations.data ? (
        <ErrorPanel
          title="Invitations could not be loaded"
          message="Try again shortly."
          action={
            <Button variant="secondary" onClick={() => void invitations.refetch()}>
              Try again
            </Button>
          }
        />
      ) : (
        <PendingInvitations
          orgSlug={orgSlug}
          invitations={invitations.data}
          onIssued={setIssued}
          onRevoked={(id) => setIssued((current) => linkAfterRevoke(current, id))}
        />
      )}
    </div>
  );
}
