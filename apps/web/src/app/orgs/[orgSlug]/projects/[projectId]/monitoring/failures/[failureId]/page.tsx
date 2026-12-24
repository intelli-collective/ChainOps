import { FailureScreen } from "../../../../../../../../features/m3-monitoring";
export default async function FailurePage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string; failureId: string }>;
}) {
  return <FailureScreen {...await params} />;
}
