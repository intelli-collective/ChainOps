import { FailuresScreen } from "../../../../../../../features/m3-monitoring";

export default async function FailuresPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  return <FailuresScreen {...await params} />;
}
