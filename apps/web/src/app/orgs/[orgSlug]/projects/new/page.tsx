import { ProjectWizard } from "#m5/project-wizard";

export default async function NewProjectPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  return <ProjectWizard orgSlug={orgSlug} />;
}
