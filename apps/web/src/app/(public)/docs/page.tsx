import type { Metadata } from "next";
import { DocsPageView } from "#m5/public";

export const metadata: Metadata = { title: "Docs" };

export default function DocsPage() {
  return <DocsPageView />;
}
