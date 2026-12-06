import { PlaceholderPage } from "#shell/placeholder-page";

// Placeholder (ADR-003 rule 6). The owning module replaces it with a thin page that imports from features/.
export default function BuildCiPipelinePage() {
  return <PlaceholderPage title="Build (CI) Pipeline" />;
}
