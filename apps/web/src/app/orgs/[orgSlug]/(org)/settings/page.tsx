import type { Metadata } from "next";

export const metadata: Metadata = { title: "Organization settings" };

// Placeholder (ADR-003 rule 6). The owning module replaces it with a thin page that imports from features/.
export default function OrganizationSettingsPage() {
  return <h1>Organization settings</h1>;
}
