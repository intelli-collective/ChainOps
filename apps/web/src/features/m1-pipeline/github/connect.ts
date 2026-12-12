// Opens GitHub to connect an organization. Used by Integrations and by the account choice.
import { browser } from "./browser";
import type { PendingInstall } from "./github";
import { startInstall } from "./github-api";

type Target = Omit<PendingInstall, "state">;

/** Remembers the organization under the URL's one-time state, then leaves for GitHub. */
export function openGitHub(url: string, target: Target): void {
  const state = new URL(url).searchParams.get("state") ?? "";
  browser.rememberInstall({ ...target, state });
  browser.leaveTo(url);
}

export async function connectGitHub(target: Target): Promise<void> {
  openGitHub(await startInstall(target.orgId), target);
}
