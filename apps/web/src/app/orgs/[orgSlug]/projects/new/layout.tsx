import type { ReactNode } from "react";
import { OrgShell } from "#shell/org-shell";

// The wizard sits outside the `(org)` group, so it needs the organization shell itself (Figma 5266:41447).
export default async function NewProjectLayout({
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
