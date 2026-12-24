import type { Metadata } from "next";

export const metadata: Metadata = { title: "Account" };

// Placeholder (ADR-003 rule 6). The owning module replaces it with a thin page that imports from features/.
export default function AccountPage() {
  return <h1>Account</h1>;
}
