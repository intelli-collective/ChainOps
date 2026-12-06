import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { DataTable } from "#ui/data-table";
import { Pagination } from "#ui/pagination";
import { CopyButton } from "#ui/copy-button";
import { KeyValuePanel } from "#ui/key-value-panel";
import { Denied, Empty, ErrorPanel, Loading } from "#ui/screen-states";

const columns = [
  {
    id: "name",
    header: "Name",
    sortControl: h("button", { type: "button" }, "Name"),
    cell: (row) => h("a", { href: "/account" }, row.name),
  },
  { id: "count", header: "Count", cell: (row) => row.count, align: "end" },
];

const table = {
  caption: "Deployments",
  getRowId: (row) => row.id,
  columns,
};

test("[#104] renders named native table markup, typed cells and the active sort header", () => {
  const html = render(
    h(DataTable, {
      ...table,
      rows: [{ id: "r1", name: "<Escrow>", count: 0 }],
      sort: { columnId: "name", direction: "ascending" },
    }),
  );
  assert.match(html, /role="region" aria-label="Deployments" tabindex="0"/);
  assert.match(html, /<caption[^>]*>Deployments<\/caption>/);
  assert.match(html, /<th scope="col" aria-sort="ascending"><button type="button">Name/);
  assert.equal((html.match(/aria-sort=/g) ?? []).length, 1);
  assert.match(html, /<td><a href="\/account">&lt;Escrow&gt;<\/a><\/td>/);
  assert.match(html, /<td data-align="end">0<\/td>/);
});

test("[#104] shows empty or loading content in one cell and preserves existing rows while busy", () => {
  const empty = render(h(DataTable, { ...table, rows: [], empty: "Nothing deployed" }));
  const busy = render(h(DataTable, { ...table, rows: [], busy: true, loading: "Fetching runs" }));
  assert.match(empty, /colSpan="2"[^>]*>Nothing deployed/i);
  assert.doesNotMatch(empty, /aria-busy/);
  assert.match(busy, /aria-busy="true"/);
  assert.match(busy, /colSpan="2"[^>]*>Fetching runs/i);
  assert.match(
    render(
      h(DataTable, {
        ...table,
        busy: true,
        rows: [{ id: "r1", name: "Escrow", count: 2 }],
      }),
    ),
    />Escrow<\/a>/,
  );
});

test("[#104] renders only available cursor actions and labels the current range", () => {
  const mark = (props) => render(h(Pagination, { label: "Runs pagination", ...props }));
  const first = mark({ next: () => {}, positionLabel: "Page 1", rangeLabel: "Showing 1–3" });
  assert.match(first, /<nav[^>]* aria-label="Runs pagination"/);
  assert.match(first, /aria-label="Previous page" disabled/);
  assert.doesNotMatch(first, /aria-label="Next page" disabled/);
  assert.match(first, /role="status">Showing 1–3/);
  assert.match(first, />Page 1</);
  assert.match(mark({ previous: () => {} }), /aria-label="Next page" disabled/);
  for (const props of [{}, { busy: true, previous: () => {}, next: () => {} }]) {
    assert.equal((mark(props).match(/ disabled=""/g) ?? []).length, 2);
  }
});

test("[#104] renders each screen state with the caller's text and optional action", () => {
  assert.match(render(h(Loading, { message: "Getting results" })), /role="status">Getting results/);
  const props = {
    title: "Nothing here",
    message: "<No results>",
    action: h("a", { href: "/account" }, "Back"),
  };
  for (const State of [Empty, ErrorPanel, Denied]) {
    const html = render(h(State, props));
    assert.match(html, /<h2[^>]*>.*Nothing here<\/h2>/);
    assert.match(html, /&lt;No results&gt;/);
    assert.match(html, /href="\/account">Back/);
    assert.doesNotMatch(render(h(State, { title: "Title" })), /<a\b/);
  }
  assert.match(
    render(h(ErrorPanel, { title: "Error", correlationId: "REF-1" })),
    /Reference <code>REF-1<\/code>/,
  );
  assert.doesNotMatch(render(h(Denied, { title: "Forbidden" })), /role="alert"/);
});

test("[#104] details retain zero, use a missing label and offer only explicit copy actions", () => {
  const html = render(
    h(KeyValuePanel, {
      title: "Transaction",
      items: [
        { id: "zero", label: "Gas", value: 0 },
        { id: "missing", label: "Block", value: null },
        { id: "hash", label: "Hash", value: "0xa…b", copyValue: "0xabbbb" },
      ],
    }),
  );
  assert.match(html, /<dl[^>]*>.*<dt>Gas<\/dt><dd>0<\/dd>/);
  assert.match(html, /<dt>Block<\/dt><dd>.*Not available/);
  assert.match(html, /<dt>Hash<\/dt><dd>0xa…b/);
  assert.match(html, /aria-label="Copy Hash"/);
  assert.doesNotMatch(html, /Copy Gas|Copy Block|0xabbbb/);
});

test("[#104] copy control has a named native button and a quiet feedback region before activation", () => {
  const html = render(h(CopyButton, { label: "Copy transaction", value: "exact value" }));
  assert.match(html, /<button aria-label="Copy transaction" type="button"/);
  assert.match(html, /role="status"><\/span>/);
  assert.doesNotMatch(html, /Copied|exact value/);
});
