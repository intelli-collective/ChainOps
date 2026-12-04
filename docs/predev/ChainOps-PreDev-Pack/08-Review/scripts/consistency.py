"""Phase 5 consistency checks. Prints a Markdown report to stdout. Usage: python3 -I consistency.py <pack_dir>"""
import os, re, sys
P = sys.argv[1]
rd = lambda p: open(os.path.join(P, p), encoding="utf-8").read()
out = []
def sec(t): out.append(f"\n### {t}\n")
def res(ok, msg): out.append(f"- {'✅' if ok else '❌'} {msg}")

# 1. stale names (ADR-029 Verification + ADR-030)
sec("1. Stale names (ADR-029 Verification, ADR-030)")
STALE = [r"local-hardhat", r"apps/worker", r"packages/contracts/<", r"alternative RPC", r"contracts-owners-approved",
         r"origin/dev\b", r"PR to `dev`", r"to `dev`", r"is_watch_manually_added", r"watchManuallyAddedContracts",
         r"Default branch is `dev`", r"squash merge only", r"free-form"]
SKIP = ("01-Decisions/discovery/", "01-Decisions/Owner-Questions-Log.md", "01-Decisions/Decision-List.md",
        "01-Decisions/ADR/ADR-029", "01-Decisions/ADR/ADR-030", "NEXT-SESSION.md", "08-Review/",
        "01-Decisions/Gate-1-Decisions", "01-Decisions/Gate-2-Review.md", "01-Decisions/Requirement-Change-Requests.md", "00-Progress-Log.md")
for pat in STALE:
    hits = []
    for root, _, fs in os.walk(P):
        for f in fs:
            rel = os.path.relpath(os.path.join(root, f), P)
            if rel.startswith(SKIP) or not f.endswith((".md", ".ts", ".json", ".mjs")): continue
            for n, line in enumerate(open(os.path.join(root, f), encoding="utf-8"), 1):
                if re.search(pat, line) and not re.search(r"superseded|replaces|old |was |no `dev`|not `dev`|❌|obsolete|Supersedes|instead of| vs |\*\*no\*\*|no `apps/worker`|Rejected|not `local-hardhat`|never a free-form|none in MVP|No alternative RPC|after MVP", line, re.I):
                    hits.append(f"{rel}:{n}")
    res(not hits, f"`{pat}`: {len(hits)} live hit(s) {hits[:5] if hits else ''}")

# 2. enums: Shared-Enums headings vs contracts.d.ts unions
sec("2. Enum codes: Shared-Enums ↔ contracts.d.ts")
E, C = rd("03-Shared-Data/Shared-Enums-and-States.md"), rd("04-Contracts/contracts.d.ts")
enum_sets = {}
for m in re.finditer(r"^### \d+\. (\w+)[^\n]*\n(.*?)(?=^### |\Z)", E, re.S | re.M):
    codes = set(re.findall(r"^\| `([a-z0-9_.]+)` \|", m.group(2), re.M))
    if codes: enum_sets[m.group(1)] = codes
ts_sets = {}
for m in re.finditer(r"export type (\w+)\s*=\s*((?:\s*\|?\s*'[^']+'\s*)+);", C):
    ts_sets[m.group(1)] = set(re.findall(r"'([^']+)'", m.group(2)))
checked = 0
for name, codes in sorted(enum_sets.items()):
    if name in ts_sets:
        checked += 1
        a, b = codes, ts_sets[name]
        if name == "WebhookDeliveryResult": pass
        res(a == b, f"{name}: enums {len(a)} / ts {len(b)}" + ("" if a == b else f" — only enums {sorted(a-b)}, only ts {sorted(b-a)}"))
out.append(f"- Compared {checked} enums present in both files ({len(enum_sets)} in Shared-Enums, {len(ts_sets)} string unions in contracts.d.ts).")

# 3. shared tables: one owner each
sec("3. Shared tables have exactly one owner")
T = rd("03-Shared-Data/Shared-Tables.md")
tables = re.findall(r"^### (T-\d+) `([^`]+)`[^\n]*\nOwner: (M[1-5])", T, re.M)
heads = re.findall(r"^### (T-\d+) ", T, re.M)
res(len(tables) == len(heads), f"{len(heads)} table sections, {len(tables)} with a single `Owner: Mx` line")
names = [t[1] for t in tables]
res(len(names) == len(set(names)), "table names unique")
from collections import Counter
out.append("- Owners: " + ", ".join(f"{k} {v}" for k, v in sorted(Counter(t[2] for t in tables).items())))

# 4. queues: Jobs-and-Events vs contracts.d.ts
sec("4. Queue names: Jobs-and-Events ↔ contracts.d.ts")
J = rd("04-Contracts/Jobs-and-Events.md")
sec2 = J.split("## 2",1)[1].split("\n## 3",1)[0]
q_doc = set(re.findall(r"^\| `(m[1-5]\.[a-z0-9.-]+)` \|", sec2, re.M))
q_ts = set(re.findall(r"'(m[1-5]\.[a-z][a-z0-9-]+)'", C)) & {q for q in re.findall(r"'(m[1-5]\.[a-z0-9-]+)'", C) if "." in q and q.count(".") == 1}
missing = sorted(q for q in q_doc if q not in C)
res(not missing, f"{len(q_doc)} queues in Jobs-and-Events; not mentioned in contracts.d.ts: {missing}")

# 5. audit actions: Jobs-and-Events table vs contracts.d.ts
sec("5. Audit actions and notification types")
a_doc = set(re.findall(r"^\| \d+ \| `(m[1-5]\.[a-z_.]+)`(?: †)? \|", J, re.M))
miss_a = sorted(a for a in a_doc if f"'{a}'" not in C)
res(not miss_a, f"{len(a_doc)} audit actions in Jobs-and-Events; missing in contracts.d.ts: {miss_a}")
n_doc = set(re.findall(r"^\| `([a-z_]+\.[a-z_]+)` \| M[1-5] \|", J, re.M))
miss_n = sorted(n for n in n_doc if f"'{n}'" not in C)
res(not miss_n, f"{len(n_doc)} notification types; missing in contracts.d.ts: {miss_n}")

# 6. permission actions + error codes
sec("6. Permission actions and error codes")
PC, EC = rd("04-Contracts/Permission-Catalogue.md"), rd("04-Contracts/Error-Codes.md")
p_doc = set(re.findall(r"^\| \d+ \| `([a-zA-Z.]+)` \|", PC, re.M))
miss_p = sorted(p for p in p_doc if f"'{p}'" not in C)
res(not miss_p, f"{len(p_doc)} permission actions; missing in contracts.d.ts: {miss_p}")
codes_used = set(re.findall(r"`((?:M[1-5]_)?[A-Z][A-Z0-9_]{3,})`", PC))
codes_def = set(re.findall(r"^\| `([A-Z][A-Z0-9_]+)` \|", EC, re.M))
miss_e = sorted(c for c in codes_used if c not in codes_def and not c.startswith(("CHAINOPS_", "DATABASE_")))
res(not miss_e, f"{len(codes_used)} error/reason codes used in Permission-Catalogue; not defined in Error-Codes: {miss_e[:15]}")

# 7. contracts: every C-0xx in the summary has an entry
sec("7. Contract catalogue completeness")
CC = rd("04-Contracts/Contract-Catalogue.md")
summ = set(re.findall(r"^\| (C-0\d\d) \|", CC, re.M)); ent = set(re.findall(r"^### Contract (C-0\d\d)", CC, re.M))
res(summ == ent, f"summary {len(summ)} / entries {len(ent)}; diff {sorted(summ ^ ent)}")

print("\n".join(out))
