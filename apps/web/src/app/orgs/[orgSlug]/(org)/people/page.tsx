import { PeopleScreen } from "#m5/people";

export default async function PeoplePage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  return <PeopleScreen orgSlug={orgSlug} />;
}
