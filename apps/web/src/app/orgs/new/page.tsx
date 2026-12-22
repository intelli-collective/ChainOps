import type { Metadata } from "next";
import { CreateOrganizationForm } from "#m5/orgs";

export const metadata: Metadata = { title: "New organization" };

export default function NewOrganizationPage() {
  return <CreateOrganizationForm />;
}
