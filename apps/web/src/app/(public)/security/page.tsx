import type { Metadata } from "next";
import { SecurityPageView } from "#m5/public";

export const metadata: Metadata = { title: "Security" };

export default function SecurityPage() {
  return <SecurityPageView />;
}
