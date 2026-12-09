import { OrgProjectsScreen } from "#m5/orgs";

export default async function ProjectsPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  return <OrgProjectsScreen orgSlug={orgSlug} />;
}
