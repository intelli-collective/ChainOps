import type { Metadata } from "next";
import { FailureScreen } from "../../../../../../../../features/m3-monitoring";

export const metadata: Metadata = { title: "Failed transaction" };
export default async function FailurePage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string; failureId: string }>;
}) {
  return <FailureScreen {...await params} />;
}
