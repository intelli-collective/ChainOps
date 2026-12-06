import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "#ui/button";
import styles from "./table.module.css";

type PaginationProps = {
  label: string;
  previous?: () => void;
  next?: () => void;
  busy?: boolean;
  positionLabel?: string;
  rangeLabel?: string;
};

export function Pagination({
  label,
  previous,
  next,
  busy,
  positionLabel,
  rangeLabel,
}: PaginationProps) {
  return (
    <nav className={styles.pagination} aria-label={label}>
      <span role="status">{rangeLabel}</span>
      <div className={styles.actions}>
        <Button
          variant="secondary"
          className={styles.pageButton}
          aria-label="Previous page"
          onClick={previous}
          disabled={busy || !previous}
        >
          <ChevronLeft size={20} aria-hidden="true" />
        </Button>
        {positionLabel && <span>{positionLabel}</span>}
        <Button
          variant="secondary"
          className={styles.pageButton}
          aria-label="Next page"
          onClick={next}
          disabled={busy || !next}
        >
          <ChevronRight size={20} aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
