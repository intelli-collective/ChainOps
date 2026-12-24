import type { Metadata } from "next";
import { PlaceholderPage } from "#shell/placeholder-page";

export const metadata: Metadata = { title: "Security scans" };

// Placeholder (ADR-003 rule 6). The owning module replaces it with a thin page that imports from features/.
export default function SecurityScansPage() {
  return <PlaceholderPage title="Security Scans" />;
}
