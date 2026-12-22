import type { Metadata } from "next";
import { FailuresScreen } from "../../../../../../../features/m3-monitoring";

export const metadata: Metadata = { title: "Failed transactions" };

export default async function FailuresPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  return <FailuresScreen {...await params} />;
}
