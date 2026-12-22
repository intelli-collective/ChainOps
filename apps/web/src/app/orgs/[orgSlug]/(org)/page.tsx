import type { Metadata } from "next";
import { OrgProjectsScreen } from "#m5/orgs";

export const metadata: Metadata = { title: "Projects" };

export default async function ProjectsPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  return <OrgProjectsScreen orgSlug={orgSlug} />;
}
