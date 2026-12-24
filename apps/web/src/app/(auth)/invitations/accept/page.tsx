import type { Metadata } from "next";
import { AcceptInvitationScreen } from "#m5/invitations";

export const metadata: Metadata = { title: "Accept invitation" };

export default async function AcceptInvitationPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ readonly token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  return <AcceptInvitationScreen token={typeof token === "string" ? token : undefined} />;
}
