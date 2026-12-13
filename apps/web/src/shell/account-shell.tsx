"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { links } from "@chainops/contracts";
import { useMyOrganizations } from "#m5/orgs";
import { Header } from "#shell/header";
import styles from "./shell.module.css";

/**
 * Chrome for account-level pages that belong to no organization or project (`/notifications`).
 * It has the header and the bell but no sidebar, because the navigation tree needs an organization.
 * ASSUMPTION: ADR-003 rule 6 sets the route `/notifications` and no shell for it; if the lead
 * wants the inbox inside an organization shell, only this wrapper and its layout change.
 */
export function AccountShell({ children }: { readonly children: ReactNode }) {
  // A fixed place to go back to: "Back" in history does nothing when the page was opened directly.
  const organization = useMyOrganizations().data?.[0];
  return (
    <div className={styles.shell}>
      <a className={styles.skipLink} href="#account-content">
        Skip to content
      </a>
      <div className={styles.accountWorkspace}>
        <div className={styles.accountBar}>
          {organization ? (
            <Link className={styles.backButton} href={links.orgProjects(organization.slug)}>
              <ArrowLeft size={16} aria-hidden="true" /> Back to {organization.name}
            </Link>
          ) : (
            <span />
          )}
          <Header development={false} preview={false} onPreview={() => undefined} />
        </div>
        <main id="account-content" tabIndex={-1} className={styles.main}>
          {children}
        </main>
      </div>
    </div>
  );
}
