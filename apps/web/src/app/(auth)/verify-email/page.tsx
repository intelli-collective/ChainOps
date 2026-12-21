import { VerifyEmailScreen } from "#m5/auth";

export default async function VerifyEmailPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ readonly token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  return <VerifyEmailScreen token={typeof token === "string" ? token : undefined} />;
}
