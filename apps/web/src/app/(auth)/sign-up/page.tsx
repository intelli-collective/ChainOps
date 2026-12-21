import { SignUpForm } from "#m5/auth";

export default async function SignUpPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ readonly returnTo?: string | string[] }>;
}) {
  return <SignUpForm returnTo={(await searchParams).returnTo} />;
}
