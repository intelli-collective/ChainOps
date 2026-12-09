"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { links, type ProjectId } from "@chainops/contracts";
import { canCreateProject, useOrgProjects } from "#m5/orgs";
import type { ShellUrlContext } from "#shell/shell-context";
import { useShellContext } from "#shell/use-shell-context";
import { Button } from "#ui/button";
import styles from "./shell.module.css";

export function ContextSwitcher({
  context,
  onNavigate,
}: {
  readonly context: ShellUrlContext;
  readonly onNavigate: () => void;
}) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const resolved = useShellContext(context);
  const organizations = resolved.organizations.data;
  const [orgSlug, setOrgSlug] = useState(context.orgSlug);
  const [query, setQuery] = useState("");
  const selected = organizations?.find((org) => org.slug === orgSlug);
  const selectedProjects = useOrgProjects(orgSlug);
  const needle = query.toLowerCase();
  const close = () => dialog.current?.close();
  const navigate = () => {
    close();
    onNavigate();
  };
  if (resolved.organizations.isError)
    return (
      <div className={styles.context}>
        <span>{context.orgSlug}</span>
        {context.projectId && <strong>{context.projectId}</strong>}
        <small>Switching unavailable</small>
      </div>
    );
  return (
    <>
      <button
        ref={trigger}
        className={styles.contextButton}
        aria-haspopup="dialog"
        onClick={() => {
          setOrgSlug(context.orgSlug);
          setQuery("");
          dialog.current?.showModal();
        }}
      >
        <span>Select your Organization</span>
        <strong>{resolved.organization?.name ?? context.orgSlug}</strong>
        {context.projectId && <span>{resolved.project?.name ?? context.projectId}</span>}
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      <dialog
        ref={dialog}
        className={styles.switcher}
        aria-labelledby={titleId}
        onClose={() => trigger.current?.focus()}
        onClick={(event) => {
          if (event.target === dialog.current) close();
        }}
      >
        <div className={styles.switcherBody}>
          <h2 id={titleId}>Switch organization / project</h2>
          <label>
            Find organization or project
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              type="search"
            />
          </label>
          <h3>Organizations</h3>
          {resolved.organizations.isPending && <p role="status">Loading organizations…</p>}
          <ul>
            {organizations
              ?.filter((org) => org.name.toLowerCase().includes(needle))
              .map((org) => (
                <li key={org.slug}>
                  <button
                    type="button"
                    className={styles.choice}
                    aria-pressed={org.slug === orgSlug}
                    onClick={() => setOrgSlug(org.slug)}
                  >
                    {org.name}
                  </button>
                </li>
              ))}
          </ul>
          <div>
            <Link className={styles.choice} href={links.newOrganization()} onClick={navigate}>
              Create organization
            </Link>
          </div>
          <h3>Projects in {selected?.name ?? "selected organization"}</h3>
          {selectedProjects.isPending && <p role="status">Loading projects…</p>}
          {selectedProjects.isError && <p role="alert">Projects could not be loaded.</p>}
          <ul>
            {selectedProjects.data?.projects
              .filter(
                (project) =>
                  project.name.toLowerCase().includes(needle) ||
                  selectedProjects.data.organization.name.toLowerCase().includes(needle),
              )
              .map((project) => (
                <li key={project.id}>
                  <Link
                    className={styles.choice}
                    href={links.projectOverview(orgSlug, project.id as ProjectId)}
                    aria-current={
                      orgSlug === context.orgSlug && project.id === context.projectId
                        ? "page"
                        : undefined
                    }
                    onClick={navigate}
                  >
                    {project.name}
                  </Link>
                </li>
              ))}
          </ul>
          {selectedProjects.data?.projects.length === 0 && <p>No projects in this organization.</p>}
          {selected && (
            <div>
              <Link className={styles.choice} href={links.orgProjects(orgSlug)} onClick={navigate}>
                All projects
              </Link>
              {canCreateProject(selected.role) && (
                <Link className={styles.choice} href={links.newProject(orgSlug)} onClick={navigate}>
                  Create project
                </Link>
              )}
            </div>
          )}
          <Button variant="secondary" onClick={close}>
            Close switcher
          </Button>
        </div>
      </dialog>
    </>
  );
}
