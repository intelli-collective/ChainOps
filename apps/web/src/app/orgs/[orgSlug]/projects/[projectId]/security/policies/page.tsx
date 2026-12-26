import { PolicyEditorScreen } from "#m4/policy-editor";

export default async function ReleasePolicyPage({
  params,
}: {
  params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  return <PolicyEditorScreen {...await params} />;
}
