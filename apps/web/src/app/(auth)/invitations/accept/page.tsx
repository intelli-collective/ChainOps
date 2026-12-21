import { AcceptInvitationScreen } from "#m5/invitations";

export default async function AcceptInvitationPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ readonly token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  return <AcceptInvitationScreen token={typeof token === "string" ? token : undefined} />;
}
