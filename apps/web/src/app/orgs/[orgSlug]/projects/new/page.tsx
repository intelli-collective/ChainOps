import type { Metadata } from "next";
import { ProjectWizard } from "#m5/project-wizard";

export const metadata: Metadata = { title: "New project" };

export default async function NewProjectPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  return <ProjectWizard orgSlug={orgSlug} />;
}
