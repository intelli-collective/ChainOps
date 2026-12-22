import type { Metadata } from "next";
import { SignInForm } from "#m5/auth";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ readonly returnTo?: string | string[] }>;
}) {
  return <SignInForm returnTo={(await searchParams).returnTo} />;
}
