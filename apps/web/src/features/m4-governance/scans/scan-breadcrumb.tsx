import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import styles from "./scans.module.css";

export type Crumb = { label: string; href?: string };

/** The Figma page navigation: a square back button, then the breadcrumb (Figma 6290:44661). */
export function ScanBreadcrumb({
  backHref,
  backLabel,
  trail,
}: {
  backHref: string;
  backLabel: string;
  trail: readonly Crumb[];
}) {
  return (
    <nav className={styles.pageNav} aria-label="Breadcrumb">
      <Link className={styles.back} href={backHref} aria-label={backLabel}>
        <Image src="/pipeline/back.svg" width={30} height={30} alt="" />
      </Link>
      <span className={styles.breadcrumbs}>
        {trail.map((crumb, index) => (
          <span key={`${index}-${crumb.label}`} className={styles.crumb}>
            {index > 0 && <ChevronRight size={16} aria-hidden="true" />}
            {crumb.href ? (
              <Link href={crumb.href}>{crumb.label}</Link>
            ) : (
              <span aria-current="page">{crumb.label}</span>
            )}
          </span>
        ))}
      </span>
    </nav>
  );
}
