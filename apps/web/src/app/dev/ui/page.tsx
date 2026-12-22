import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = {
  title: { absolute: "ChainOps UI foundation" },
  robots: { index: false, follow: false },
};

export default async function UiPage() {
  if (process.env.NODE_ENV === "development") {
    const { UiShowcase } = await import("#dev/ui-showcase");
    return <UiShowcase />;
  }

  notFound();
}
