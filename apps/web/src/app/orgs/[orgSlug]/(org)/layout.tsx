import type { ReactNode } from "react";
import { OrgShell } from "#shell/org-shell";

export default async function OrganizationLayout({
  children,
  params,
}: {
  readonly children: ReactNode;
  readonly params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  return (
    <OrgShell key={orgSlug} orgSlug={orgSlug}>
      {children}
    </OrgShell>
  );
}
