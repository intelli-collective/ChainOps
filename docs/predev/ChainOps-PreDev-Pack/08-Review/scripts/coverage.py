"""Phase 5 coverage: every FR/NFR/SYS (380) + BR-001..024 -> where it is covered in the pack.
Writes 08-Review/Coverage.md. Usage: python3 -I coverage.py <pack_dir>"""
import os, re, sys, json
from collections import defaultdict

P = sys.argv[1]
RANGES = {"M1": 83, "M2": 59, "M3": 70, "M4": 49, "M5": 93}
ids = [f"FR-{m}-{i:03d}" for m, n in RANGES.items() for i in range(1, n + 1)]
ids += [f"NFR-{i:03d}" for i in range(1, 21)] + [f"SYS-{i:03d}" for i in range(1, 7)]
brs = [f"BR-{i:03d}" for i in range(1, 25)]
assert len(ids) == 380

def cat(rel):
    if rel.startswith("01-Decisions/ADR/"): return "ADR"
    if rel.startswith("01-Decisions/discovery/"): return "discovery"
    if rel.startswith("01-Decisions/"): return "decisions"
    if rel.startswith("02-Platform/"): return "platform"
    if rel.startswith("03-Shared-Data/"): return "shared-data"
    if rel.startswith("04-Contracts/"): return "contracts"
    if rel.startswith("05-Security/"): return "security"
    if rel.startswith("06-AI-Dev-Kit/"): return "ai-kit"
    if "Deferred-Decisions" in rel: return "backlog"
    if rel.startswith("07-Development-Plan/"): return "plan"
    return "other"

hits = defaultdict(lambda: defaultdict(set))  # id -> cat -> files
# ranges like FR-M1-017–020 or FR-M1-001…FR-M1-007 also count
rng = re.compile(r"FR-(M[1-5])-(\d{3})\s*(?:–|-|…|\.\.\.)\s*(?:FR-M[1-5]-)?(\d{2,3})")
single = re.compile(r"\b(FR-M[1-5]-\d{3}|NFR-\d{3}|SYS-\d{3}|BR-\d{3})\b")
ticket_serves = defaultdict(list)
for root, _, files in os.walk(P):
    for f in files:
        if not f.endswith((".md", ".ts", ".json", ".mmd")): continue
        full = os.path.join(root, f); rel = os.path.relpath(full, P)
        if rel.startswith("08-Review/") or rel == "NEXT-SESSION.md": continue
        s = open(full, encoding="utf-8").read()
        c = cat(rel)
        for m in single.finditer(s): hits[m.group(1)][c].add(rel)
        for m in rng.finditer(s):
            mod, a, b = m.group(1), int(m.group(2)), int(m.group(3))
            if b < a or b - a > 120: continue
            for i in range(a, b + 1): hits[f"FR-{mod}-{i:03d}"][c + "(range)"].add(rel)
        if f == "tickets.json":
            for t in json.loads(s):
                for x in t.get("serves", []):
                    for m in single.finditer(x): ticket_serves[m.group(1)].append(t["id"])
                    for m in rng.finditer(x):
                        mod, a, b = m.group(1), int(m.group(2)), int(m.group(3))
                        if a <= b <= a + 120:
                            for i in range(a, b + 1): ticket_serves[f"FR-{mod}-{i:03d}"].append(t["id"])


# Trace through Phase 1 items: discovery "### IMP-…"/"### LATER-…" sections list the IDs they serve.
imp_serves = defaultdict(set)
for f in os.listdir(os.path.join(P, "01-Decisions/discovery")):
    s = open(os.path.join(P, "01-Decisions/discovery", f), encoding="utf-8").read()
    for m in re.finditer(r"^### ((?:IMP|LATER)-[A-Z0-9]+-\d{3})[^\n]*\n(.*?)(?=^### |\Z)", s, re.S | re.M):
        body = m.group(2)[:1500]
        for x in single.finditer(body): imp_serves[x.group(1)].add(m.group(1))
        for x in rng.finditer(body):
            mod, a, b = x.group(1), int(x.group(2)), int(x.group(3))
            if a <= b <= a + 120:
                for i in range(a, b + 1): imp_serves[f"FR-{mod}-{i:03d}"].add(m.group(1))
adr_imps, back_lat = defaultdict(set), set()
for root, _, fs in os.walk(P):
    for f in fs:
        rel = os.path.relpath(os.path.join(root, f), P)
        if not f.endswith(".md"): continue
        s = open(os.path.join(root, f), encoding="utf-8").read()
        if rel.startswith("01-Decisions/ADR/"):
            for x in re.findall(r"IMP-[A-Z0-9]+-\d{3}", s): adr_imps[x].add(f[:7])
        if "Deferred-Decisions" in rel:
            back_lat.update(re.findall(r"LATER-M[1-5]-\d{3}", s))

NOW = {"ADR", "shared-data", "contracts", "security", "platform", "ADR(range)", "shared-data(range)", "contracts(range)", "security(range)", "platform(range)"}
def status(i):
    c = set(hits[i])
    now = bool(c & NOW); plan = bool(ticket_serves.get(i)); back = bool({"backlog", "backlog(range)"} & c)
    if now and plan: return "NOW+ticket"
    if now: return "NOW"
    if plan: return "ticket"
    if back: return "backlog"
    via = imp_serves.get(i, set())
    if any(adr_imps.get(x) for x in via): return "NOW (via IMP→ADR)"
    if any(x in back_lat for x in via): return "backlog (via LATER)"
    if c: return "discovery-only"
    return "UNCOVERED"

rows, counts = [], defaultdict(int)
for i in ids + brs:
    st = status(i); counts[st] += 1
    where = sorted({f for cc in hits[i].values() for f in cc if not f.startswith("01-Decisions/discovery")})[:4]
    tk = sorted(set(ticket_serves.get(i, [])))[:4]
    if st.startswith("NOW (via"): where = sorted({f"{x}→{'/'.join(sorted(adr_imps[x]))}" for x in imp_serves[i] if adr_imps.get(x)})[:3] + where
    rows.append((i, st, ", ".join(tk) or "—", "; ".join(where) or "—"))

out = ["# Coverage — requirements → pack (Phase 5)", "",
       "Generated by script from the pack text (ID search, including ranges such as `FR-M1-017–020`). Statuses:",
       "**NOW+ticket** = decided in an ADR/shared-data/contract/security/platform doc **and** built by a ticket · **NOW** = decided, no ticket names it yet · **ticket** = a ticket's `serves` names it · **backlog** = only a Deferred-Decisions entry · **discovery-only** = only in Phase 1 discovery files · **UNCOVERED** = nowhere.", "",
       "## Totals", "", "| Status | Count |", "|---|---|"]
for k in ["NOW+ticket", "NOW", "NOW (via IMP→ADR)", "ticket", "backlog", "backlog (via LATER)", "discovery-only", "UNCOVERED"]:
    out.append(f"| {k} | {counts[k]} |")
out += ["", f"Total IDs checked: {len(ids)} requirement records + {len(brs)} business rules = {len(ids)+len(brs)}.", "",
        "## Per ID", "", "| ID | Status | Tickets (first 4) | Pack files outside discovery (first 4) |", "|---|---|---|---|"]
out += [f"| {a} | {b} | {c} | {d} |" for a, b, c, d in rows]
os.makedirs(os.path.join(P, "08-Review"), exist_ok=True)
open(os.path.join(P, "08-Review", "Coverage.md"), "w").write("\n".join(out) + "\n")
print(dict(counts))
print("UNCOVERED:", [r[0] for r in rows if r[1] == "UNCOVERED"])
print("discovery-only:", [r[0] for r in rows if r[1] == "discovery-only"])
print("NOW without ticket:", len([r for r in rows if r[1] == "NOW"]))
