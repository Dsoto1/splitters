// The hub rule, checked by the tools (CLAUDE.md, "Hub changes", owner 2026-12-15; docs/PROCESS.md, "The hub rule").
//
// Landing on main can deploy the hub, so a branch that changes packages/server/ or infra/ carries a "deploys hub" hold
// in docs/ci/holds.json until the owner's backup and that day's go. Until 2026-12-19 only the leads checked the file
// list: train 091309 landed wip/bot-weapon-bands (packages/server/src/tools/gun-report.ts) with no hold and no go.
//
// So a branch whose change against main touches those folders needs one of two records in docs/ci/holds.json:
//   - a hold on it ("holds": tools/ci/holds.mjs). It may be checked; it never enters a train.
//   - the owner's go for it ("hubGo"), written when the hold is taken off:
//       { "hubGo": [ { "branch": "wip/x", "sha": "abc1234", "date": "2026-12-17",
//                      "go": "owner: \"Land hub train today\", after the 15:27 UTC backup" } ] }
//     It covers the branch's hub files as they were at `sha` (later commits that leave packages/server and infra alone,
//     a merge of main say, are fine; a later hub change needs a new go), on `date` and the UTC day either side of it
//     (the owner's day isn't UTC's, and a train can run past midnight): the go is "for that day".
// With neither, `train.mjs` refuses the branch (the timer leaves it out; --ready shows it NOT YET) and `canCheck.mjs`
// says WAIT. A hold still wins over a go: holds.mjs keeps a held branch out before this is asked.
//
// Where the goes are read: main's copy of the file and every wip/notes-* branch's (a go is notes, like a hold, and
// counts at once). An entry that doesn't read (no branch, sha, date or go) stops trains like a hold that doesn't read.
// Tested in tools/ci/test/hubRule.test.mjs.
import { spawnSync } from 'node:child_process';
import { HOLDS_FILE, holdOn } from './holds.mjs';

/** The folders whose change can deploy the hub. */
export const HUB_DIRS = ['packages/server', 'infra'];
export const isHubPath = (p) => HUB_DIRS.some((d) => String(p).replace(/^\.\//, '').startsWith(`${d}/`));

const HEX = /^[0-9a-f]{7,40}$/;
const BRANCH = /^(?:origin\/)?((?:wip|check|claude)\/[A-Za-z0-9._/-]+)$/;
const DAY = 86400000;
const dayOf = (s) => (/^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) ? Date.parse(`${s}T00:00:00Z`) : null);

/** { gos, errors }: the file's "hubGo" entries, each { branch, sha, date, go }. No list (or an empty file): none. */
export function parseHubGos(text, where = HOLDS_FILE) {
  if (!String(text ?? '').trim()) return { gos: [], errors: [] };
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    return { gos: [], errors: [`${where} is not JSON (${e.message})`] };
  }
  const list = data?.hubGo;
  if (list == null) return { gos: [], errors: [] };
  if (!Array.isArray(list)) return { gos: [], errors: [`${where}: "hubGo" is not a list`] };
  const gos = [];
  const errors = [];
  list.forEach((g, i) => {
    const at = `${where}, hubGo ${i + 1}`;
    if (!g || typeof g !== 'object') return errors.push(`${at}: not an object`);
    const branch = BRANCH.exec(String(g.branch ?? ''))?.[1];
    const sha = String(g.sha ?? '').toLowerCase();
    const bad = [];
    if (!branch) bad.push(`branch ${g.branch ?? '(none)'} is not a wip/, check/ or claude/ branch`);
    if (!HEX.test(sha)) bad.push(`sha ${g.sha ?? '(none)'} is not 7 to 40 hex digits`);
    if (dayOf(String(g.date ?? '')) === null) bad.push(`date ${g.date ?? '(none)'} is not YYYY-MM-DD`);
    if (!String(g.go ?? '').trim()) bad.push('no go (the owner\'s words and the backup)');
    if (bad.length) return errors.push(...bad.map((b) => `${at}: ${b}`));
    gos.push({ branch, sha, date: String(g.date), go: String(g.go).trim() });
  });
  return { gos, errors };
}

/** Is `now` the go's day, or the UTC day before or after it? */
export function goInDate(go, now = new Date()) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.abs(today - dayOf(go.date)) <= DAY;
}

/**
 * May this branch go on? `names`: what it is called (wip/x, check/x); `sha`: its tip; `files`: the hub paths its
 * change against main touches; `holds`: the holds in force; `gos`: the goes; `covers(go)`: null when the branch's hub
 * files are as they were at the go's sha, else why not. Returns { ok, hub, why, held?, go? }.
 */
export function hubVerdict({ names = [], sha = null, files = [], holds = [], gos = [], covers = () => null, now = new Date() }) {
  if (!files.length) return { ok: true, hub: false, why: 'no packages/server or infra change' };
  const name = names[0] ?? (sha ? sha.slice(0, 9) : 'this branch');
  const what = `${name} changes the hub (${files.slice(0, 3).join(', ')}${files.length > 3 ? `, … ${files.length} files` : ''})`;
  const held = names.map((branch) => holdOn(holds, { branch, sha })).find(Boolean) ?? (sha ? holdOn(holds, { sha }) : null);
  if (held) return { ok: true, hub: true, held, why: `${what}; ${held.why}` };
  const mine = gos.filter((g) => names.includes(g.branch));
  const failed = [];
  for (const go of mine) {
    if (!goInDate(go, now)) failed.push(`the go recorded for ${go.branch} was for ${go.date}, and a go is for that day`);
    else {
      const not = covers(go);
      if (!not) return { ok: true, hub: true, go, why: `${what}; the owner's go of ${go.date} covers it at ${go.sha.slice(0, 9)} (${go.go})` };
      failed.push(`the go of ${go.date} names ${go.sha.slice(0, 9)}, ${not}`);
    }
  }
  return {
    ok: false,
    hub: true,
    why: `${what} with ${failed.length ? `no go that covers it (${failed.join('; ')})` : `no hold and no go in ${HOLDS_FILE}`}: `
      + `landing can deploy the hub, so it carries a "deploys hub" hold until the owner's backup and that day's go, then a "hubGo" entry (CLAUDE.md, "Hub changes"; docs/PROCESS.md, "The hub rule")`,
  };
}

// --- git ---

const run = (root, args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' });
const ok = (root, args) => run(root, args).status === 0;
const lines = (root, args) => {
  const r = run(root, args);
  return r.status === 0 ? r.stdout.split('\n').filter(Boolean) : null;
};

/** The hub paths `ref` changes against origin/main (since their merge base), or null when git can't tell. */
export function hubFiles(root, ref, main = 'refs/remotes/origin/main') {
  const base = run(root, ['merge-base', main, ref]);
  if (base.status !== 0 || !base.stdout.trim()) return null;
  return lines(root, ['diff', '--name-only', '--no-renames', base.stdout.trim(), ref, '--', ...HUB_DIRS]);
}

/** The goes on origin: main's copy and every notes branch's ({ gos, errors }). Reads the refs as fetched. */
export function readHubGos(root) {
  const refs = ['refs/remotes/origin/main', ...(lines(root, ['for-each-ref', '--format=%(refname)', 'refs/remotes/origin/wip/notes-*']) ?? [])];
  const gos = [];
  const errors = [];
  for (const ref of refs) {
    const r = run(root, ['show', `${ref}:${HOLDS_FILE}`]);
    if (r.status !== 0) continue;
    const from = ref.replace('refs/remotes/origin/', '');
    const p = parseHubGos(r.stdout, `${HOLDS_FILE} on ${from}`);
    errors.push(...p.errors);
    for (const g of p.gos) if (!gos.some((x) => x.branch === g.branch && x.sha === g.sha && x.date === g.date)) gos.push({ ...g, from });
  }
  return { gos, errors };
}

/** Why a go doesn't cover `tip` (its sha unknown, not under the tip, or hub files changed since), or null: it does. */
export function goCovers(root, go, tip) {
  if (!ok(root, ['cat-file', '-e', `${go.sha}^{commit}`])) return 'a commit git doesn\'t know';
  if (!ok(root, ['merge-base', '--is-ancestor', go.sha, tip])) return 'which the branch doesn\'t hold';
  const since = lines(root, ['diff', '--name-only', '--no-renames', go.sha, tip, '--', ...HUB_DIRS]);
  if (since === null) return 'and git couldn\'t compare it';
  return since.length ? `and the hub changed since (${since.slice(0, 3).join(', ')}${since.length > 3 ? ', …' : ''}): the go must name the commit it is for` : null;
}

/**
 * The verdict for a ref of `root` (a branch on origin, or HEAD) known by `names`. `holds`: readHolds()'s list.
 * `gos`: readHubGos()'s. When git can't compare the ref with main it is refused: the rule never passes on a guess.
 */
export function hubCheck(root, { ref, names, holds, gos, now = new Date() }) {
  const files = hubFiles(root, ref);
  if (files === null) return { ok: false, hub: true, why: `${names[0] ?? ref}: can't compare it with origin/main (no merge base), so the hub rule can't be checked` };
  const sha = run(root, ['rev-parse', `${ref}^{commit}`]).stdout.trim() || null;
  return hubVerdict({ names, sha, files, holds, gos, covers: (go) => goCovers(root, go, ref), now });
}
