#!/usr/bin/env node
// Sync each issue's `pool:*` label with the `pool` field in tickets.json (ADR-031).
// Touches only pool labels; titles, bodies, milestones and other labels stay as they are.
// Usage (repo root or anywhere):
//   node relabel-pools.mjs --dry-run          # show what would change
//   node relabel-pools.mjs                    # apply
//   node relabel-pools.mjs --repo owner/name  # default intelli-collective/ChainOps
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const DRY = args.includes('--dry-run');
const REPO = opt('--repo', 'intelli-collective/ChainOps');
const here = dirname(fileURLToPath(import.meta.url));
const tickets = JSON.parse(readFileSync(opt('--tickets', join(here, '..', 'tickets.json')), 'utf8'));
const gh = (...a) => execFileSync('gh', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const slug = (p) => `pool:${p.toLowerCase().replace(/ /g, '-')}`;

const want = Object.fromEntries(tickets.map((t) => [t.id, slug(t.pool)]));
const issues = JSON.parse(gh('issue', 'list', '--repo', REPO, '--state', 'all', '--limit', '2000', '--json', 'number,body,labels'));

// make sure every pool label exists (idempotent)
if (!DRY) for (const p of ['claude-a', 'claude-b', 'codex', 'free-tool'])
  gh('label', 'create', `pool:${p}`, '--repo', REPO, '--color', 'c5def5', '--description', 'AI account for this ticket (ADR-031)', '--force');

let changed = 0, same = 0, missing = 0;
for (const i of issues) {
  const m = /<!-- ticket:(T-[A-Z0-9-]+) -->/.exec(i.body || '');
  if (!m) continue;
  const target = want[m[1]];
  if (!target) { missing++; console.log(`#${i.number} ${m[1]}: not in tickets.json, skipped`); continue; }
  const have = i.labels.map((l) => l.name).filter((n) => n.startsWith('pool:'));
  const remove = have.filter((n) => n !== target);
  if (!remove.length && have.includes(target)) { same++; continue; }
  console.log(`${DRY ? '[dry] ' : ''}#${i.number} ${m[1]}: ${have.join(',') || '(none)'} -> ${target}`);
  if (!DRY) {
    const a = ['issue', 'edit', String(i.number), '--repo', REPO, '--add-label', target];
    for (const r of remove) a.push('--remove-label', r);
    gh(...a);
  }
  changed++;
}
console.log(`\n${DRY ? 'Would change' : 'Changed'} ${changed}, unchanged ${same}, unknown ${missing}.`);
