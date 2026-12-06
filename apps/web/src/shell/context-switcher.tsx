"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { links, type ProjectId } from "@chainops/contracts";
import type { ProjectContext } from "#shell/navigation";
import type { ShellOrganization } from "#shell/stand-in-context";
import { useShellContext } from "#shell/use-shell-context";
import { Button } from "#ui/button";
import styles from "./shell.module.css";

export function ContextSwitcher({
  context,
  organizations,
  onNavigate,
}: {
  readonly context: ProjectContext;
  readonly organizations: readonly ShellOrganization[];
  readonly onNavigate: () => void;
}) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const resolved = useShellContext(context, organizations);
  const [orgSlug, setOrgSlug] = useState(context.orgSlug);
  const [query, setQuery] = useState("");
  const selected = organizations.find((org) => org.slug === orgSlug);
  const close = () => dialog.current?.close();
  if (!organizations.length)
    return (
      <div className={styles.context}>
        <span>{context.orgSlug}</span>
        <strong>{context.projectId}</strong>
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
        <span>{resolved.organization?.name ?? context.orgSlug}</span>
        <strong>{resolved.project?.name ?? context.projectId}</strong>
        <ChevronDown size={16} aria-hidden="true" />
        <small>Development fixtures</small>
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
          <p>Non-production display fixtures. No membership or permissions are granted.</p>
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
          <ul>
            {organizations
              .filter(
                (org) =>
                  org.name.toLowerCase().includes(query.toLowerCase()) ||
                  org.projects.some((project) =>
                    project.name.toLowerCase().includes(query.toLowerCase()),
                  ),
              )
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
          <h3>Projects in {selected?.name ?? "selected organization"}</h3>
          <ul>
            {selected?.projects
              .filter(
                (project) =>
                  project.name.toLowerCase().includes(query.toLowerCase()) ||
                  selected.name.toLowerCase().includes(query.toLowerCase()),
              )
              .map((project) => (
                <li key={project.id}>
                  <Link
                    className={styles.choice}
                    href={links.projectOverview(selected.slug, project.id as ProjectId)}
                    aria-current={
                      selected.slug === context.orgSlug && project.id === context.projectId
                        ? "page"
                        : undefined
                    }
                    onClick={() => {
                      close();
                      onNavigate();
                    }}
                  >
                    {project.name}
                  </Link>
                </li>
              ))}
          </ul>
          {!selected && <p>Select an organization to see its fixture projects.</p>}
          <Button variant="secondary" onClick={close}>
            Close switcher
          </Button>
        </div>
      </dialog>
    </>
  );
}
