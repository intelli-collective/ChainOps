import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Menu, X } from "lucide-react";
import chrome from "./site-chrome.module.css";
import styles from "./public-pages.module.css";

export type PublicPageKey = "product" | "workflow" | "security" | "docs";

const NAV_ITEMS: ReadonlyArray<{
  readonly key: PublicPageKey;
  readonly label: string;
  readonly href: string;
}> = [
  { key: "product", label: "Product", href: "/" },
  { key: "workflow", label: "Workflow", href: "/workflow" },
  { key: "security", label: "Security", href: "/security" },
  { key: "docs", label: "Docs", href: "/docs" },
];

const REPO_URL = "https://github.com/intelli-collective/ChainOps";

/** Mark plus live-text wordmark. */
export function BrandLink({ className }: { readonly className?: string }) {
  return (
    <Link
      href="/"
      className={[chrome.brand, className].filter(Boolean).join(" ")}
      aria-label="ChainOps home"
    >
      <Image
        src="/landing/mark.webp"
        alt=""
        width={40}
        height={37}
        className={chrome.brandMark}
        priority
      />
      <span className={chrome.brandText}>
        Chain<span>Ops</span>
      </span>
    </Link>
  );
}

function NavLinks({ active }: { readonly active: PublicPageKey }) {
  return (
    <>
      {NAV_ITEMS.map((item) => (
        <Link
          key={item.key}
          href={item.href}
          aria-current={item.key === active ? "page" : undefined}
          className={chrome.navLink}
        >
          {item.label}
        </Link>
      ))}
    </>
  );
}

function AccountLinks() {
  return (
    <>
      <a href={REPO_URL} rel="noopener noreferrer" target="_blank" className={chrome.navLink}>
        GitHub
      </a>
      <Link href="/sign-in" className={chrome.navLink}>
        Sign in
      </Link>
      <Link href="/sign-up" className={chrome.cta}>
        Get Started
        <ArrowUpRight size={16} aria-hidden="true" />
      </Link>
    </>
  );
}

export function PublicShell({
  active,
  bleed = false,
  children,
}: {
  readonly active: PublicPageKey;
  /** Landing layout: sections set their own width and spacing. */
  readonly bleed?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <div className={styles.page}>
      <a href="#main-content" className={styles.skipLink}>
        Skip to content
      </a>
      <header className={chrome.header}>
        <div className={chrome.headerInner}>
          <BrandLink />
          <nav className={chrome.desktopNav} aria-label="Public navigation">
            <NavLinks active={active} />
          </nav>
          <div className={chrome.desktopActions}>
            <AccountLinks />
          </div>
          {/* Mobile menu: native disclosure, no JavaScript. */}
          <details className={chrome.mobileMenu}>
            <summary className={chrome.menuButton}>
              <Menu size={22} aria-hidden="true" className={chrome.iconOpen} />
              <X size={22} aria-hidden="true" className={chrome.iconClose} />
              <span className={chrome.srOnly}>Menu</span>
            </summary>
            <nav className={chrome.mobilePanel} aria-label="Mobile navigation">
              <NavLinks active={active} />
              <AccountLinks />
            </nav>
          </details>
        </div>
      </header>

      <main id="main-content" className={bleed ? styles.mainBleed : styles.main}>
        {children}
      </main>

      <footer className={chrome.footer}>
        <div className={chrome.footerInner}>
          <div className={chrome.footerBrand}>
            <BrandLink />
            <p>Open-source CI/CD for Solidity smart contracts.</p>
          </div>
          <nav aria-label="Product" className={chrome.footerCol}>
            <h2>Product</h2>
            <Link href="/workflow">Workflow</Link>
            <Link href="/security">Security</Link>
            <Link href="/docs">Docs</Link>
          </nav>
          <nav aria-label="Account" className={chrome.footerCol}>
            <h2>Account</h2>
            <Link href="/sign-in">Sign in</Link>
            <Link href="/sign-up">Create an account</Link>
          </nav>
          <nav aria-label="Project" className={chrome.footerCol}>
            <h2>Project</h2>
            <a href={REPO_URL} rel="noopener noreferrer" target="_blank">
              GitHub repository
            </a>
          </nav>
        </div>
        <p className={chrome.legal}>ChainOps is open source under the Apache-2.0 licence.</p>
      </footer>
    </div>
  );
}
