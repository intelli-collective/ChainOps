#!/usr/bin/env node
// SUPERSEDED (12 Dec 2026): do not run. The issues were rewritten for the demo plan
// (redesign-2026-12/); this script still reads the old tickets.json.
//
// Creates the ChainOps tickets as GitHub issues from tickets.json.
// Repo path after the scaffold: docs/predev/07-Development-Plan/scripts/create-github-issues.mjs
//
// Needs: Node 22+ and the GitHub CLI (`gh`), signed in with an account that can write issues.
//   gh auth login
//   gh auth refresh -s project            # only if you use --project
//
// Usage (from the repository root):
//   node docs/predev/07-Development-Plan/scripts/create-github-issues.mjs --dry-run
//   node docs/predev/07-Development-Plan/scripts/create-github-issues.mjs
//   node .../create-github-issues.mjs --project 3 --owners .github/owners.json --only-sprint S0,S1
//
// Options:
//   --repo <owner/name>     default intelli-collective/ChainOps
//   --tickets <path>        default: tickets.json next to this script's folder
//   --dry-run               print what would happen, change nothing
//   --project <number>      also add every issue to this org Project (GitHub Projects v2)
//   --owners <path>         JSON {"M1":"github-login", ... "M5":"..."}: assigns suggested_assignee
//   --only-sprint S0,S1     create only these sprints (others can be created later)
//   --native-deps           also try GitHub's native "blocked by" issue relation (best effort)
//
// Safe to re-run: each issue carries a hidden marker <!-- ticket:T-… -->; existing tickets are skipped.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
const flag = (name) => args.includes(name);

const here = dirname(fileURLToPath(import.meta.url));
const REPO = opt('--repo', 'intelli-collective/ChainOps');
const ORG = REPO.split('/')[0];
const TICKETS = opt('--tickets', join(here, '..', 'tickets.json'));
const DRY = flag('--dry-run');
const PROJECT = opt('--project', null);
const OWNERS = opt('--owners', null) ? JSON.parse(readFileSync(opt('--owners'), 'utf8')) : null;
const ONLY = opt('--only-sprint', null)?.split(',');
const NATIVE = flag('--native-deps');

const gh = (...a) => execFileSync('gh', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const run = (desc, ...a) => { console.log(`${DRY ? '[dry] ' : ''}${desc}`); return DRY ? '' : gh(...a); };

const SPRINTS = {
  S0: { title: 'Sprint 0 — Scaffold', due: '2026-12-06T23:59:00Z', desc: '5–6 Dec. Repo cleanup, scaffold, contracts package, CI, first spikes.' },
  S1: { title: 'Sprint 1 — Foundations + stand-ins', due: '2026-12-10T23:59:00Z', desc: '7–10 Dec. Auth, org/project, permissions, audit, queue, sandbox, spikes, UI shell.' },
  S2: { title: 'Sprint 2 — Core flow v0.1.0', due: '2026-12-17T23:59:00Z', desc: '11–17 Dec. Core flow end to end on localhost (tag v0.1.0).' },
  S3: { title: 'Sprint 3 — Complete MVP (part 1) + hosting', due: '2026-12-24T23:59:00Z', desc: '18–24 Dec (PROPOSED). Remaining features, VPS spikes, hosted instance.' },
  S4: { title: 'Sprint 4 — Complete MVP (part 2)', due: '2026-12-31T23:59:00Z', desc: '25–31 Dec (PROPOSED). Rest of MVP, polish; tag v0.2.0.' },
};
const LABELS = [
  ['m1', '1f6feb', 'M1 Pipeline & Execution'], ['m2', '8957e5', 'M2 Deployment & Registry'],
  ['m3', 'bf8700', 'M3 Monitoring & Alerts'], ['m4', 'cf222e', 'M4 Security & Governance'],
  ['m5', '1a7f37', 'M5 Platform & Access'], ['platform', '57606a', 'Shared platform / infra'],
  ['type:feat', 'a2eeef', ''], ['type:fix', 'd73a4a', ''], ['type:test', 'c5def5', ''], ['type:chore', 'ededed', ''],
  ['type:ci', 'ededed', ''], ['type:build', 'ededed', ''], ['type:docs', '0075ca', ''], ['type:refactor', 'fbca04', ''],
  ['spike', 'f9d0c4', 'Time-boxed experiment'], ['core', 'b60205', 'Needed for v0.1.0 (17 Dec)'],
  ['blocked', '000000', 'Waiting on another ticket'], ['stand-in', 'd4c5f9', 'Codes against a fake until the provider merges'],
  ['size:S', 'c2e0c6', '≤ 2 h'], ['size:M', 'fef2c0', '≤ ½ day'], ['size:L', 'f9d0c4', '≤ 1 day'],
  ...Object.keys(SPRINTS).map((s) => [`sprint:${s.slice(1)}`, 'bfd4f2', SPRINTS[s].title]),
  ...['claude-a', 'claude-b', 'codex', 'free-tool'].map((p) => [`pool:${p}`, 'c5def5', 'AI account for this ticket (ADR-031)']),
  ['lead-review', 'd93f0b', 'Touches lead paths; lead approval required (ADR-030 r5)'],
];
const OWNER_ROLE = { m1: 'M1 owner (Trishan)', m2: 'M2 owner', m3: 'M3 owner', m4: 'M4 owner (Kaveesha)', m5: 'M5 owner', platform: 'team lead (M1 owner)' };

const tickets = JSON.parse(readFileSync(TICKETS, 'utf8'))
  .filter((t) => !ONLY || ONLY.includes(t.sprint))
  .sort((a, b) => a.wave - b.wave || a.id.localeCompare(b.id));

// 0. auth check
if (!DRY) gh('auth', 'status');

// 1. labels (idempotent)
for (const [name, color, description] of LABELS)
  run(`label ${name}`, 'label', 'create', name, '--repo', REPO, '--color', color, '--description', description, '--force');

// 2. milestones
const existingMs = DRY ? [] : JSON.parse(gh('api', `repos/${REPO}/milestones?state=all&per_page=100`));
const msTitle = {};
for (const [key, m] of Object.entries(SPRINTS)) {
  msTitle[key] = m.title;
  if (existingMs.some((x) => x.title === m.title)) continue;
  run(`milestone ${m.title}`, 'api', `repos/${REPO}/milestones`, '-f', `title=${m.title}`, '-f', `due_on=${m.due}`, '-f', `description=${m.desc}`);
}

// 3. existing tickets (by hidden marker)
const issueOf = {};
if (!DRY) {
  const all = JSON.parse(gh('issue', 'list', '--repo', REPO, '--state', 'all', '--limit', '2000', '--json', 'number,body'));
  for (const i of all) { const m = /<!-- ticket:(T-[A-Z0-9-]+) -->/.exec(i.body || ''); if (m) issueOf[m[1]] = i.number; }
}

const list = (xs, box = false) => (xs?.length ? xs.map((x) => `- ${box ? '[ ] ' : ''}${x}`).join('\n') : '_none_');
const ref = (id) => (issueOf[id] ? `#${issueOf[id]} (${id})` : id);

function body(t) {
  const deps = t.depends_on.length ? t.depends_on.map((d) => `- Blocked by ${ref(d)}`).join('\n') : '_none — can start at its wave_';
  return `<!-- ticket:${t.id} -->
**Ticket:** \`${t.id}\` · **Epic:** ${t.epic} · **Sprint:** ${t.sprint} · **Wave:** ${t.wave} · **Size:** ${t.size} · **Core (v0.1.0):** ${t.core ? 'yes' : 'no'}
**Module:** \`${t.module}\` → reviewer: **${OWNER_ROLE[t.module]}** (if the owner is the author: the backup reviewer) — ADR-030 rule 5
**Suggested assignee:** ${t.suggested_assignee}

### Goal
${t.goal}

### Scope
${list(t.scope)}

### Out of scope
${list(t.out_of_scope)}

### Acceptance
${list(t.acceptance, true)}

### Depends on
${deps}
${t.stand_in ? `\n**Stand-in until the provider merges:** ${t.stand_in}\n` : ''}
### Read first
${list(t.reads)}

### Expected files
${list(t.files)}

### Serves
${t.serves.join(', ') || '_n/a_'}
${t.notes ? `\n### Notes for the agent\n${t.notes}\n` : ''}
---
**How to work this ticket** (ADR-030, \`AGENTS.md\`): create the branch from this page (Development → Create a branch) from the latest \`main\` · Conventional Commits on every commit with \`Refs #<this issue>\` · no AI co-author lines · draft PR to \`main\` early, title \`${t.title}\`, body \`Closes #<this issue>\` · meet \`docs/predev/06-AI-Dev-Kit/Definition-of-Done.md\` · rebase and merge after the module owner approves.`;
}

// 4. create issues in wave order (dependencies exist first, so their numbers can be linked)
let created = 0;
for (const t of tickets) {
  if (issueOf[t.id]) { console.log(`skip ${t.id} (#${issueOf[t.id]})`); continue; }
  const labels = [t.module, t.type === 'spike' ? 'spike' : `type:${t.type}`, `size:${t.size}`, `sprint:${t.sprint.slice(1)}`];
  if (t.core) labels.push('core');
  if (t.stand_in) labels.push('stand-in');
  if (t.pool) labels.push(`pool:${t.pool.toLowerCase().replace(/ /g, '-')}`);
  const a = ['issue', 'create', '--repo', REPO, '--title', t.title, '--body', body(t), '--milestone', msTitle[t.sprint]];
  for (const l of labels) a.push('--label', l);
  const who = OWNERS?.[t.suggested_assignee];
  if (who) a.push('--assignee', who);
  const url = run(`issue ${t.id} ${t.title}`, ...a);
  if (!DRY) { issueOf[t.id] = Number(url.split('/').pop()); created++; }
  if (PROJECT && !DRY) run(`  project ${PROJECT}`, 'project', 'item-add', PROJECT, '--owner', ORG, '--url', url);
}

// 5. optional native "blocked by" relations (best effort; the body text above always lists them)
if (NATIVE && !DRY) {
  for (const t of tickets) for (const d of t.depends_on) {
    if (!issueOf[t.id] || !issueOf[d]) continue;
    try {
      const depId = gh('api', `repos/${REPO}/issues/${issueOf[d]}`, '--jq', '.id');
      gh('api', '-X', 'POST', `repos/${REPO}/issues/${issueOf[t.id]}/dependencies/blocked_by`, '-F', `issue_id=${depId}`);
    } catch (e) { console.warn(`  native dep ${t.id} ← ${d} not set (${String(e.stderr || e.message).split('\n')[0]})`); }
  }
}
console.log(`done: ${created} created, ${tickets.length - created} skipped or dry-run`);
