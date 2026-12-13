import { AuditScreen } from "#m5/audit";

export default async function AuditPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  const { orgSlug, projectId } = await params;
  return <AuditScreen orgSlug={orgSlug} projectId={projectId} />;
}
