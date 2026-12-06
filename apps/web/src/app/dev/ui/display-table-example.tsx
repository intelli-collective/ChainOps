"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Button } from "#ui/button";
import { DataTable, type TableColumn } from "#ui/data-table";
import { Pagination } from "#ui/pagination";
import { StatusBadge } from "#ui/status-badge";
import type { RunOutcome } from "@chainops/contracts";
import styles from "./ui-showcase.module.css";

type Run = { number: number; contract: string; outcome: RunOutcome; seconds: number };

const runs: readonly Run[] = [
  { number: 128, contract: "Escrow", outcome: "passed", seconds: 15 },
  { number: 129, contract: "Treasury", outcome: "test_failed", seconds: 48 },
  { number: 130, contract: "Voting", outcome: "cancelled", seconds: 0 },
  {
    number: 131,
    contract: "ContractWithAnIntentionallyLongName",
    outcome: "compile_failed",
    seconds: 12,
  },
  { number: 132, contract: "Vault", outcome: "passed", seconds: 35 },
];

const pageSize = 2;
const lastPage = Math.ceil(runs.length / pageSize) - 1;

export function DisplayTableExample() {
  const [direction, setDirection] = useState<"ascending" | "descending">("ascending");
  const [page, setPage] = useState(0);
  const [view, setView] = useState<"results" | "empty" | "loading">("results");
  const start = page * pageSize;
  const records = direction === "ascending" ? runs : runs.toReversed();
  const rows = view === "results" ? records.slice(start, start + pageSize) : [];
  const SortIcon = direction === "ascending" ? ArrowUp : ArrowDown;
  const columns: readonly [TableColumn<Run>, ...TableColumn<Run>[]] = [
    {
      id: "run",
      header: "Run",
      cell: (run) => `#${run.number}`,
      sortControl: (
        <button
          className={styles.sortControl}
          type="button"
          onClick={() => {
            setDirection(direction === "ascending" ? "descending" : "ascending");
            setPage(0);
          }}
        >
          Run <SortIcon size={14} aria-hidden="true" />
        </button>
      ),
    },
    { id: "contract", header: "Contract", cell: (run) => run.contract },
    {
      id: "outcome",
      header: "Outcome",
      cell: (run) => <StatusBadge domain="runOutcome" value={run.outcome} />,
    },
    { id: "duration", header: "Duration", align: "end", cell: (run) => `${run.seconds} s` },
  ];

  const actionProps =
    view === "results"
      ? {
          ...(page > 0 && { previous: () => setPage(page - 1) }),
          ...(page < lastPage && { next: () => setPage(page + 1) }),
          positionLabel: `Page ${page + 1}`,
          rangeLabel: `Showing ${start + 1}–${start + rows.length} of ${runs.length} runs`,
        }
      : {};

  return (
    <section
      className={styles.displayStack}
      aria-labelledby="display-table-heading"
      id="display-table"
    >
      <h2 id="display-table-heading">Pipeline runs</h2>
      <div className={styles.row} aria-label="Example data states" role="group">
        <Button
          variant="secondary"
          aria-pressed={view === "results"}
          onClick={() => setView("results")}
        >
          Results
        </Button>
        <Button
          variant="secondary"
          aria-pressed={view === "empty"}
          onClick={() => setView("empty")}
        >
          Empty
        </Button>
        <Button
          variant="secondary"
          aria-pressed={view === "loading"}
          onClick={() => setView("loading")}
        >
          Loading
        </Button>
      </div>
      <DataTable
        caption="Pipeline runs"
        columns={columns}
        rows={rows}
        getRowId={(row) => row.number}
        sort={{ columnId: "run", direction }}
        busy={view === "loading"}
        empty="No matching runs"
        loading="Loading runs…"
      />
      <Pagination label="Pipeline runs pagination" busy={view === "loading"} {...actionProps} />
    </section>
  );
}
