"""Validate 07-Development-Plan/tickets.json: schema, ids, deps, waves, cycles, titles."""
import json, re, sys
from collections import Counter, defaultdict

path = sys.argv[1]
T = json.load(open(path))
KEYS = ["id","title","module","type","epic","sprint","wave","core","size","suggested_assignee",
        "depends_on","stand_in","serves","reads","goal","scope","out_of_scope","acceptance","files","notes","pool"]
TYPES = {"feat","fix","test","chore","ci","build","docs","refactor","spike"}
MODS = {"m1","m2","m3","m4","m5","platform"}
SCOPES = {"m1","m2","m3","m4","m5","platform","contracts","web","db","infra","docs","deps","spike"}
TITLE = re.compile(r"^(feat|fix|refactor|test|docs|chore|ci|build|perf|style|revert)\(([a-z0-9]+)\)!?: [^A-Z].{2,}$")
errs, warns = [], []
ids = [t.get("id") for t in T]
dup = [k for k, v in Counter(ids).items() if v > 1]
if dup: errs.append(f"duplicate ids: {dup}")
by = {t["id"]: t for t in T}
SPR = {"S0":0,"S1":1,"S2":2,"S3":3,"S4":4}
for t in T:
    i = t.get("id")
    miss = [k for k in KEYS if k not in t]; extra = [k for k in t if k not in KEYS]
    if miss: errs.append(f"{i}: missing {miss}")
    if extra: warns.append(f"{i}: extra keys {extra}")
    m = TITLE.match(t.get("title",""))
    if not m: errs.append(f"{i}: bad title {t.get('title')!r}")
    elif m.group(2) not in SCOPES: errs.append(f"{i}: bad scope {m.group(2)}")
    if len(t.get("title","")) > 72: errs.append(f"{i}: title > 72")
    if t.get("module") not in MODS: errs.append(f"{i}: module {t.get('module')}")
    if t.get("type") not in TYPES: errs.append(f"{i}: type {t.get('type')}")
    if t.get("sprint") not in SPR: errs.append(f"{i}: sprint {t.get('sprint')}")
    if t.get("size") not in {"S","M","L"}: errs.append(f"{i}: size {t.get('size')}")
    for d in t.get("depends_on", []):
        if d not in by: errs.append(f"{i}: unknown dep {d}"); continue
        if by[d]["wave"] >= t["wave"]: errs.append(f"{i}: dep {d} wave {by[d]['wave']} >= {t['wave']}")
        if SPR.get(by[d]["sprint"],9) > SPR.get(t["sprint"],9): errs.append(f"{i}: dep {d} in later sprint")
        if t.get("core") and not by[d].get("core"): errs.append(f"{i}: core ticket depends on non-core {d}")
    for k in ("scope","acceptance","reads","serves"):
        if not t.get(k): warns.append(f"{i}: empty {k}")
# cycles
state = {}
def dfs(n, stack):
    state[n] = 1
    for d in by[n].get("depends_on", []):
        if d not in by: continue
        if state.get(d) == 1: errs.append(f"cycle: {stack+[d]}"); continue
        if not state.get(d): dfs(d, stack+[d])
    state[n] = 2
for n in by:
    if not state.get(n): dfs(n, [n])
# critical path length by waves
print("tickets:", len(T), "| core:", sum(1 for t in T if t.get("core")))
print("by sprint:", dict(sorted(Counter(t["sprint"] for t in T).items())))
print("by module:", dict(sorted(Counter(t["module"] for t in T).items())))
print("by size:", dict(Counter(t["size"] for t in T)))
print("by assignee x sprint:")
c = defaultdict(Counter)
for t in T: c[t["suggested_assignee"]][t["sprint"]] += 1
for a in sorted(c): print("  ", a, dict(sorted(c[a].items())))
print("max wave:", max(t["wave"] for t in T))
print("ERRORS", len(errs)); [print("  E", e) for e in errs[:60]]
print("WARNINGS", len(warns)); [print("  W", w) for w in warns[:20]]
sys.exit(1 if errs else 0)
