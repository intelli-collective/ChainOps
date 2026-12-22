import type { Metadata } from "next";
import { PlaceholderPage } from "#shell/placeholder-page";

export const metadata: Metadata = { title: "Danger zone" };

// Placeholder (ADR-003 rule 6). The owning module replaces it with a thin page that imports from features/.
export default function SettingsDangerZonePage() {
  return <PlaceholderPage title="Settings: Danger zone" />;
}
