import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UiShowcase } from "#dev/ui-showcase";

export const metadata: Metadata = {
  title: "ChainOps UI foundation",
  robots: { index: false, follow: false },
};

export default function UiPage() {
  if (process.env["NODE_ENV"] !== "development") notFound();
  return <UiShowcase />;
}
