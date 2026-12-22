import type { Metadata } from "next";
import { VerifyEmailScreen } from "#m5/auth";

export const metadata: Metadata = { title: "Verify email" };

export default async function VerifyEmailPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ readonly token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  return <VerifyEmailScreen token={typeof token === "string" ? token : undefined} />;
}
