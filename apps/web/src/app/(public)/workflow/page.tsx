import type { Metadata } from "next";
import { WorkflowPageView } from "#m5/public";

export const metadata: Metadata = { title: "Workflow" };

export default function WorkflowPage() {
  return <WorkflowPageView />;
}
