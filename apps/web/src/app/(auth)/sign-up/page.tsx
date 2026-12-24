import type { Metadata } from "next";
import { SignUpForm } from "#m5/auth";

export const metadata: Metadata = { title: "Sign up" };

export default async function SignUpPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ readonly returnTo?: string | string[] }>;
}) {
  return <SignUpForm returnTo={(await searchParams).returnTo} />;
}
