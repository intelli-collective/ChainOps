import type { Metadata } from "next";
import { SetupScreen } from "#m1/github";

export const metadata: Metadata = { title: { absolute: "Set up ChainOps" } };

type Search = Readonly<Record<string, string | readonly string[] | undefined>>;

export default async function GithubAppSetupPage({
  searchParams,
}: {
  readonly searchParams: Promise<Search>;
}) {
  const search = await searchParams;
  const one = (name: string) => {
    const value = search[name];
    return typeof value === "string" ? value : undefined;
  };
  return (
    <SetupScreen
      query={{
        code: one("code"),
        state: one("state"),
        installationId: one("installation_id"),
        setupAction: one("setup_action"),
        error: one("error"),
      }}
    />
  );
}
