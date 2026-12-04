// @provider platform (lead, packages/contracts)
// @consumers tests only
/// <reference types="node" />
// AC-T-P-005-01: every name matches the Rule-0 source docs exactly (ADR-029 rule 0). The docs are
// read at test time, so a later edit on either side fails this test until both agree.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as contracts from "./index.js";

const doc = (path: string) =>
  readFileSync(new URL(`../../../docs/predev/${path}`, import.meta.url), "utf8");
const dts = doc("04-Contracts/contracts.d.ts");
const sharedEnums = doc("03-Shared-Data/Shared-Enums-and-States.md");
const errorCodesMd = doc("04-Contracts/Error-Codes.md");
const jobsMd = doc("04-Contracts/Jobs-and-Events.md");

/** Members of `export type Name = 'a' | 'b' | Other;` in contracts.d.ts (comments removed). */
function union(name: string): { literals: string[]; refs: string[] } {
  const start = dts.indexOf(`export type ${name} =`);
  if (start < 0) throw new Error(`type ${name} not in contracts.d.ts`);
  const body = dts
    .slice(start + `export type ${name} =`.length, dts.indexOf(";", start))
    .replace(/\/\/[^\n]*/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "");
  return {
    literals: [...body.matchAll(/'([^']*)'/g)].map((m) => m[1] ?? ""),
    refs: [...body.matchAll(/\|\s*([A-Z]\w+)/g)].map((m) => m[1] ?? ""),
  };
}

/** Quoted keys of `export interface Name { 'key': ... }` in contracts.d.ts. */
function interfaceKeys(name: string): string[] {
  const start = dts.indexOf(`export interface ${name} {`);
  const body = dts.slice(start, dts.indexOf("\n}", start));
  return [...body.matchAll(/^\s+'([^']+)':/gm)].map((m) => m[1] ?? "");
}

const typeNameOf = (constName: string) =>
  constName
    .replace(/_VALUES$/, "")
    .toLowerCase()
    .replace(/(^|_)([a-z0-9])/g, (_m, _s, c: string) => c.toUpperCase());

const valueLists = Object.entries(contracts as Record<string, unknown>).filter(
  (e): e is [string, readonly (string | number)[]] =>
    e[0].endsWith("_VALUES") && Array.isArray(e[1]),
);
const SPECIAL = new Set([
  "QUEUE_NAME_VALUES",
  "CHAIN_ID_VALUES",
  "NOTIFICATION_TYPE_VALUES",
  "AUDIT_ACTION_VALUES",
  "PREFLIGHT_REASON_VALUES",
]);

describe("Rule-0 names (contracts.d.ts, Shared-Enums, Error-Codes, Jobs-and-Events)", () => {
  it.each(valueLists.filter(([n]) => !SPECIAL.has(n)).map(([n, v]) => [typeNameOf(n), v] as const))(
    "[AC-T-P-005-01] %s matches contracts.d.ts in content and order",
    (typeName, values) => {
      expect([...values]).toEqual(union(typeName).literals);
    },
  );

  it("[AC-T-P-005-01] every stored enum in the Shared-Enums index is exported", () => {
    const index = sharedEnums.slice(
      sharedEnums.indexOf("## Enum index"),
      sharedEnums.indexOf("## A. M5"),
    );
    const names = [...index.matchAll(/^\| \d+ \| (\w+)/gm)].map((m) => m[1] ?? "");
    expect(names).toHaveLength(50);
    const exported = new Set(valueLists.map(([n]) => typeNameOf(n)));
    expect(names.filter((n) => !exported.has(n))).toEqual([]);
  });

  it("[AC-T-P-005-01] every enum code appears in its Shared-Enums section", () => {
    for (const [constName, values] of valueLists) {
      const heading = new RegExp(`^### \\d+\\. ${typeNameOf(constName)}\\b`, "m").exec(sharedEnums);
      if (!heading) continue; // not a Shared-Enums enum (e.g. ErrorCode, QueueName)
      const rest = sharedEnums.slice(heading.index + heading[0].length);
      const section = rest.slice(0, rest.search(/^##+ /m));
      for (const v of values)
        expect(section, `${constName} ${String(v)}`).toContain(`\`${String(v)}\``);
    }
  });

  it("[AC-T-P-005-01] PreflightReason = every GateDenialReason + its own codes", () => {
    const u = union("PreflightReason");
    expect(u.refs).toEqual(["GateDenialReason"]);
    expect([...contracts.PREFLIGHT_REASON_VALUES]).toEqual([
      ...contracts.GATE_DENIAL_REASON_VALUES,
      ...u.literals,
    ]);
  });

  it("[AC-T-P-005-01] ChainId is 31337 | 11155111", () => {
    expect(dts).toContain("export type ChainId = 31337 | 11155111;");
    expect([...contracts.CHAIN_ID_VALUES]).toEqual([31337, 11155111]);
  });

  it("[AC-T-P-005-01] NotificationType = keys of NotificationDataByType (8)", () => {
    expect([...contracts.NOTIFICATION_TYPE_VALUES]).toEqual(
      interfaceKeys("NotificationDataByType"),
    );
    expect(contracts.NOTIFICATION_TYPE_VALUES).toHaveLength(8);
    expect(Object.keys(contracts.NOTIFICATION_DATA_SCHEMAS)).toEqual([
      ...contracts.NOTIFICATION_TYPE_VALUES,
    ]);
  });

  it("[AC-T-P-005-01] AuditAction = keys of AuditDetailsByAction = Shared-Enums #9 (45)", () => {
    expect([...contracts.AUDIT_ACTION_VALUES]).toEqual(interfaceKeys("AuditDetailsByAction"));
    const s9 = sharedEnums.slice(
      sharedEnums.indexOf("### 9. AuditAction"),
      sharedEnums.indexOf("### 10."),
    );
    const codes = [...s9.matchAll(/`(m[1-5]\.[a-z_.]+)`/g)].map((m) => m[1]);
    expect(new Set(codes)).toEqual(new Set(contracts.AUDIT_ACTION_VALUES));
    expect(contracts.AUDIT_ACTION_VALUES).toHaveLength(45);
  });

  it("[AC-T-P-005-01] ErrorCode has 94 codes and the catalogue matches Error-Codes.md §2", () => {
    expect(contracts.ERROR_CODE_VALUES).toHaveLength(94);
    const rows = [
      ...errorCodesMd.matchAll(
        /^\| `((?:PLATFORM|M[1-5])_[A-Z_]+)` \| ([^|]*)\| ([^|]*)\| ([^|]*)\|/gm,
      ),
    ];
    expect(rows.map((r) => r[1])).toEqual([...contracts.ERROR_CODE_VALUES]);
    for (const [, code, http, owner, category] of rows) {
      const entry = contracts.ERROR_CATALOGUE[code as contracts.ErrorCode];
      const status = /^\d{3}$/.test(http?.trim() ?? "") ? Number(http?.trim()) : null;
      expect(entry.httpStatus, code).toBe(status);
      expect(entry.owner, code).toBe(owner?.trim().toLowerCase());
      const cat = category?.trim();
      expect(entry.category, code).toBe(cat === "(thrown)" ? "thrown" : cat === "—" ? null : cat);
    }
  });

  it("[AC-T-P-005-01] the 21 queues match QueuePayloads and Jobs-and-Events §2", () => {
    expect([...contracts.QUEUE_NAME_VALUES]).toEqual(interfaceKeys("QueuePayloads"));
    const section2 = jobsMd.slice(jobsMd.indexOf("## 2. Queue catalogue"), jobsMd.indexOf("## 3."));
    const tableQueues = [...section2.matchAll(/^\| `(m[1-5]\.[a-z-]+)` \|/gm)].map((m) => m[1]);
    expect(tableQueues).toEqual([...contracts.QUEUE_NAME_VALUES]);
    expect(Object.keys(contracts.QUEUE_PAYLOAD_SCHEMAS)).toEqual([...contracts.QUEUE_NAME_VALUES]);
    for (const q of contracts.QUEUE_NAME_VALUES) expect(q).toMatch(/^m[1-5]\.[a-z]+(-[a-z]+)*$/);
  });
});
