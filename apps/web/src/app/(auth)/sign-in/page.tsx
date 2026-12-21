import { SignInForm } from "#m5/auth";

export default async function SignInPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ readonly returnTo?: string | string[] }>;
}) {
  return <SignInForm returnTo={(await searchParams).returnTo} />;
}
