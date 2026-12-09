"use client";

import { useState } from "react";
import Link from "next/link";
import { Box, ChevronRight } from "lucide-react";
import { links, type ProjectId } from "@chainops/contracts";
import { ApiResponseError } from "#api/response-error";
import { ErrorDisplay, type ProblemDetails } from "#api/error-display";
import { Button } from "#ui/button";
import { Empty, ErrorPanel, Loading } from "#ui/screen-states";
import { StatusBadge } from "#ui/status-badge";
import {
  canCreateProject,
  filterProjects,
  frameworkLabel,
  type OrgProject,
  type ProjectFilter,
} from "./orgs";
import { useOrgProjects } from "./use-orgs";
import styles from "./orgs.module.css";

function ProjectCard({
  orgSlug,
  project,
}: {
  readonly orgSlug: string;
  readonly project: OrgProject;
}) {
  return (
    <li>
      <Link
        className={styles.project}
        href={links.projectOverview(orgSlug, project.id as ProjectId)}
      >
        <div className={styles.identity}>
          <Box size={48} aria-hidden="true" />
          <div className={styles.divider} aria-hidden="true" />
          <div className={styles.name}>
            <strong>{project.name}</strong>
            {project.description && <p>{project.description}</p>}
            <span>
              <StatusBadge domain="projectLifecycle" value={project.lifecycle} variant="pill" />
            </span>
          </div>
        </div>
        {/* ASSUMPTION: repository, network and last pipeline belong to M1/M2 and are not in the M5
            project list (#164 answer: framework only). Add those rows when their facades exist. */}
        <dl className={styles.meta}>
          <div className={styles.metaRow}>
            <dt>Framework</dt>
            <dd>{frameworkLabel(project.framework)}</dd>
          </div>
        </dl>
      </Link>
    </li>
  );
}

/** M5.3.F02: the organization's projects the caller may see (Figma 6290:39941, empty 6290:39971). */
export function OrgProjectsScreen({ orgSlug }: { readonly orgSlug: string }) {
  const { data, error, isPending, refetch } = useOrgProjects(orgSlug);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ProjectFilter>("all");

  if (isPending) return <Loading message="Loading projects…" />;
  if (error || !data) {
    const problem =
      error instanceof ApiResponseError ? (error.problem as ProblemDetails | undefined) : undefined;
    const retry = (
      <Button variant="secondary" onClick={() => void refetch()}>
        Try again
      </Button>
    );
    return problem ? (
      <ErrorDisplay problem={problem} action={retry} />
    ) : (
      <ErrorPanel
        title="Projects could not be loaded"
        message="Try again shortly."
        action={retry}
      />
    );
  }

  const create = canCreateProject(data.organization.role);
  const visible = filterProjects(data.projects, query, filter);
  const newProject = create && (
    <Link className={styles.primaryLink} href={links.newProject(orgSlug)}>
      + New project
    </Link>
  );

  return (
    <section className={styles.screen} aria-labelledby="projects-heading">
      <nav aria-label="Breadcrumb" className={styles.breadcrumbs}>
        <Link href={links.orgProjects(orgSlug)}>{data.organization.name}</Link>
        <ChevronRight size={16} aria-hidden="true" />
        <span aria-current="page">Projects</span>
      </nav>
      <div className={styles.heading}>
        <h1 id="projects-heading">Projects</h1>
        {data.projects.length > 0 && newProject}
      </div>
      {data.projects.length === 0 ? (
        <>
          <p className={styles.intro}>
            {create
              ? "Your organization is ready. Create your first smart contract project."
              : "Your organization is ready. Projects you can access will appear here."}
          </p>
          <Empty
            title="No projects yet"
            message={
              create
                ? "Create a project, connect a repository, and configure your build checks."
                : "Ask an organization Owner or Admin to create a project and add you to it."
            }
            graphic={<Box size={76} />}
            action={
              create ? (
                <Link className={styles.primaryLink} href={links.newProject(orgSlug)}>
                  Create first project →
                </Link>
              ) : undefined
            }
          />
        </>
      ) : (
        <>
          <p className={styles.intro}>
            Create and manage your smart contract projects, repositories and pipelines.
          </p>
          <div className={styles.tools}>
            <input
              className={styles.search}
              type="search"
              aria-label="Search projects"
              placeholder="Search projects…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <Button
              variant={filter === "all" ? "primary" : "secondary"}
              aria-pressed={filter === "all"}
              onClick={() => setFilter("all")}
            >
              All
            </Button>
            <Button
              variant={filter === "active" ? "primary" : "secondary"}
              aria-pressed={filter === "active"}
              onClick={() => setFilter("active")}
            >
              Active
            </Button>
          </div>
          {visible.length === 0 ? (
            <Empty title="No matching projects" message="Change the search or the status filter." />
          ) : (
            <ul className={styles.list}>
              {visible.map((project) => (
                <ProjectCard key={project.id} orgSlug={orgSlug} project={project} />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
