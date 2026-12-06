import type { ReactNode } from "react";
import type { ProjectId } from "@chainops/contracts";
import { SettingsNavigation } from "#shell/settings-navigation";

export default async function SettingsLayout({
  children,
  params,
}: {
  readonly children: ReactNode;
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  const { orgSlug, projectId } = await params;
  return (
    <>
      <SettingsNavigation context={{ orgSlug, projectId: projectId as ProjectId }} />
      {children}
    </>
  );
}
