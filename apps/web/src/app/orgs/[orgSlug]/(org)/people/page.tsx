import type { Metadata } from "next";
import { PeopleScreen } from "#m5/people";

export const metadata: Metadata = { title: "People" };

export default async function PeoplePage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  return <PeopleScreen orgSlug={orgSlug} />;
}
