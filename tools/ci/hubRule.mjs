// The hub rule, checked by the tools (CLAUDE.md, "Hub changes", owner 2026-12-15; docs/PROCESS.md, "The hub rule").
//
// Landing on main can deploy the hub, so a branch that changes packages/server/ or infra/ carries a "deploys hub" hold
// in docs/ci/holds.json until the owner's backup and that day's go. Until 2026-12-19 only the leads checked the file
// list: train 091309 landed wip/bot-weapon-bands (packages/server/src/tools/gun-report.ts) with no hold and no go.
//
// So a branch whose change against main touches those folders needs one of two records in docs/ci/holds.json:
//   - a hold on it ("holds": tools/ci/holds.mjs). It may be checked; it never enters a train and never lands.
//   - the owner's go for it ("hubGo"), written when the hold is taken off:
//       { "hubGo": [ { "branch": "wip/x", "sha": "abc1234",
//                      "from": "2026-12-17T15:30:00Z", "until": "2026-12-18T00:00:00Z",
//                      "backup": "the owner's backup, 15:27 UTC", "go": "owner: \"Land hub train today\"" } ] }
//     All six are needed. The go counts from `from` up to, not including, `until` (UTC, to the second): the window the
//     owner authorized, written out, never longer than 24 hours and never guessed from a date. Before `from` it is not
//     valid yet; at `until` it has expired. It covers the branch's hub files as they were at `sha` (later commits that
//     leave packages/server and infra alone, a merge of main say, are fine; a later hub change needs a new go).
//   Revoking a go: put a hold on the branch or the sha (a hold always wins, and counts at once from a notes branch), or
//   add "revoked": "why" to the entry (in any copy of the file: it cancels that branch-and-sha's go in every copy), or
//   take the entry out of every copy.
//
// When it is asked (GPT's review, MASTER.md "CI05 · A": "Recheck at landing, including manual and automatic paths"):
//   - before a check: canCheck.mjs says WAIT with neither record (a held branch may be checked);
//   - as a train is built: train.mjs refuses the branch (the timer leaves it out; --ready and the timer's list show it
//     NOT YET);
//   - at landing, again, with the clock of that moment: train.mjs --land, Autoland, and --lock (a single check branch,
//     or the checkout a hand landing starts from). A go that ran out between the train's push and its landing stops the
//     landing; main is not moved and the lock stays with its holder.
//
// Where the goes are read: main's copy of the file and every wip/notes-* branch's (a go is notes, like a hold, and
// counts at once). An entry that doesn't read stops trains like a hold that doesn't read.
// Tested in tools/ci/test/hubRule.test.mjs.
import { spawnSync } from 'node:child_process';
import { HOLDS_FILE, holdOn } from './holds.mjs';

/** The folders whose change can deploy the hub. */
export const HUB_DIRS = ['packages/server', 'infra'];
export const isHubPath = (p) => HUB_DIRS.some((d) => String(p).replace(/^\.\//, '').startsWith(`${d}/`));

/** A go's window is at most this long: "that day's go". */
export const MAX_GO_MS = 24 * 3600 * 1000;

const HEX = /^[0-9a-f]{7,40}$/;
const BRANCH = /^(?:origin\/)?((?:wip|check|claude)\/[A-Za-z0-9._/-]+)$/;
const STAMP = /^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?Z$/;
/** A UTC time as written in a go (`2026-12-17T15:30Z`, seconds optional), in ms, or null. */
const stamp = (s) => {
  if (typeof s !== 'string' || !STAMP.test(s)) return null;
  const t = Date.parse(s.length === 17 ? `${s.slice(0, 16)}:00Z` : s);
  // Date.parse rolls a 31 November over: the text must be the time it parses to.
  return Number.isNaN(t) || new Date(t).toISOString().slice(0, 19) !== (s.length === 17 ? `${s.slice(0, 16)}:00` : s.slice(0, 19)) ? null : t;
};
const utc = (ms) => new Date(ms).toISOString().replace('.000Z', 'Z');

/** { gos, errors }: the file's "hubGo" entries, each { branch, sha, from, until (ms), backup, go, revoked? }. */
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
    const from = stamp(g.from);
    const until = stamp(g.until);
    const bad = [];
    if (!branch) bad.push(`branch ${g.branch ?? '(none)'} is not a wip/, check/ or claude/ branch`);
    if (!HEX.test(sha)) bad.push(`sha ${g.sha ?? '(none)'} is not 7 to 40 hex digits`);
    if (from === null) bad.push(`from ${g.from ?? '(none)'} is not a UTC time (YYYY-MM-DDTHH:MM[:SS]Z)`);
    if (until === null) bad.push(`until ${g.until ?? '(none)'} is not a UTC time (YYYY-MM-DDTHH:MM[:SS]Z)`);
    if (from !== null && until !== null && until <= from) bad.push(`until ${g.until} is not after from ${g.from}`);
    if (from !== null && until !== null && until - from > MAX_GO_MS) bad.push(`the window ${g.from} to ${g.until} is longer than 24 hours (a go is for that day)`);
    if (!String(g.backup ?? '').trim()) bad.push('no backup (which backup the owner made, and when)');
    if (!String(g.go ?? '').trim()) bad.push('no go (the owner\'s words)');
    if (g.revoked != null && !String(g.revoked).trim()) bad.push('revoked is empty (say why, or leave it out)');
    if (bad.length) return errors.push(...bad.map((b) => `${at}: ${b}`));
    gos.push({ branch, sha, from, until, backup: String(g.backup).trim(), go: String(g.go).trim(), ...(g.revoked != null ? { revoked: String(g.revoked).trim() } : {}) });
  });
  return { gos, errors };
}

/** Where `now` falls in a go's window: 'early' (before from), 'ok' (from ≤ now < until) or 'expired'. */
export function goWindow(go, now = new Date()) {
  const t = now.getTime();
  return t < go.from ? 'early' : t < go.until ? 'ok' : 'expired';
}

/** Do two goes name the same work (a branch at a commit; shas as prefixes)? */
const sameWork = (a, b) => a.branch === b.branch && (a.sha.startsWith(b.sha) || b.sha.startsWith(a.sha));

/**
 * May this branch go on? `names`: what it is called (wip/x, check/x); `sha`: its tip; `files`: the hub paths its
 * change against main touches; `holds`: the holds in force; `gos`: the goes (every copy's, revoked ones included);
 * `covers(go)`: null when the branch's hub files are as they were at the go's sha, else why not; `landing`: asked as
 * main is about to move, where a hold refuses (before a check, a held branch may go on: it only gets checked).
 * Returns { ok, hub, why, held?, go? }.
 */
export function hubVerdict({ names = [], sha = null, files = [], holds = [], gos = [], covers = () => null, now = new Date(), landing = false }) {
  if (!files.length) return { ok: true, hub: false, why: 'no packages/server or infra change' };
  const name = names[0] ?? (sha ? sha.slice(0, 9) : 'this branch');
  const what = `${name} changes the hub (${files.slice(0, 3).join(', ')}${files.length > 3 ? `, … ${files.length} files` : ''})`;
  const rule = '(CLAUDE.md, "Hub changes"; docs/PROCESS.md, "The hub rule")';
  // A hold always wins over a go: that is also how a go is taken back.
  const held = names.map((branch) => holdOn(holds, { branch, sha })).find(Boolean) ?? (sha ? holdOn(holds, { sha }) : null);
  if (held) return { ok: !landing, hub: true, held, why: `${what}; ${held.why}${landing ? `: a held branch does not land ${rule}` : ''}` };
  const mine = gos.filter((g) => names.includes(g.branch));
  const failed = [];
  for (const go of mine.filter((g) => !g.revoked)) {
    const at = `the go for ${go.branch} at ${go.sha.slice(0, 9)}`;
    const revoked = mine.find((g) => g.revoked && sameWork(g, go));
    const when = goWindow(go, now);
    if (revoked) failed.push(`${at} was revoked (${revoked.revoked})`);
    else if (when === 'early') failed.push(`${at} is not valid yet: it starts ${utc(go.from)}, and it is ${utc(now.getTime())}`);
    else if (when === 'expired') failed.push(`${at} has expired: it ran until ${utc(go.until)}, and it is ${utc(now.getTime())}`);
    else {
      const not = covers(go);
      if (!not) return { ok: true, hub: true, go, why: `${what}; the owner's go covers it at ${go.sha.slice(0, 9)} until ${utc(go.until)} (${go.go}; backup: ${go.backup})` };
      failed.push(`${at} doesn't cover it: ${not}`);
    }
  }
  for (const g of mine.filter((x) => x.revoked && !failed.some((f) => f.includes(`at ${x.sha.slice(0, 9)} was revoked`)))) failed.push(`the go for ${g.branch} at ${g.sha.slice(0, 9)} was revoked (${g.revoked})`);
  return {
    ok: false,
    hub: true,
    why: `${what} with ${failed.length ? `no go in force (${failed.join('; ')})` : `no hold and no go in ${HOLDS_FILE}`}: `
      + `landing can deploy the hub, so it carries a "deploys hub" hold until the owner's backup and that day's go, then a "hubGo" entry for that window ${rule}`,
  };
}

// --- git ---

const run = (root, args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' });
const ok = (root, args) => run(root, args).status === 0;
const lines = (root, args) => {
  const r = run(root, args);
  return r.status === 0 ? r.stdout.split('\n').filter(Boolean) : null;
};
const MAIN = 'refs/remotes/origin/main';

/** The hub paths `ref` changes against origin/main (since their merge base), or null when git can't tell. */
export function hubFiles(root, ref, main = MAIN) {
  const base = run(root, ['merge-base', main, ref]);
  if (base.status !== 0 || !base.stdout.trim()) return null;
  return lines(root, ['diff', '--name-only', '--no-renames', base.stdout.trim(), ref, '--', ...HUB_DIRS]);
}

/** The goes on origin: main's copy and every notes branch's ({ gos, errors }), each with `source`. Reads the refs as fetched. */
export function readHubGos(root) {
  const refs = [MAIN, ...(lines(root, ['for-each-ref', '--format=%(refname)', 'refs/remotes/origin/wip/notes-*']) ?? [])];
  const gos = [];
  const errors = [];
  for (const ref of refs) {
    const r = run(root, ['show', `${ref}:${HOLDS_FILE}`]);
    if (r.status !== 0) continue;
    const source = ref.replace('refs/remotes/origin/', '');
    const p = parseHubGos(r.stdout, `${HOLDS_FILE} on ${source}`);
    errors.push(...p.errors);
    gos.push(...p.gos.map((g) => ({ ...g, source })));
  }
  return { gos, errors };
}

/** Fetch what the rule reads: main, the notes branches and `branches` (those that exist). */
export function fetchForHubRule(root, branches = []) {
  run(root, ['fetch', '--quiet', '--no-tags', 'origin', '+refs/heads/main:refs/remotes/origin/main', '+refs/heads/wip/notes-*:refs/remotes/origin/wip/notes-*']);
  for (const b of branches) run(root, ['fetch', '--quiet', '--no-tags', 'origin', `+refs/heads/${b}:refs/remotes/origin/${b}`]);
}

/** Why a go doesn't cover `tip` (its sha unknown, not under the tip, or hub files changed since), or null: it does. */
export function goCovers(root, go, tip) {
  if (!ok(root, ['cat-file', '-e', `${go.sha}^{commit}`])) return `${go.sha.slice(0, 9)} is a commit git doesn't know`;
  if (!ok(root, ['merge-base', '--is-ancestor', go.sha, tip])) return `the branch doesn't hold ${go.sha.slice(0, 9)}`;
  const since = lines(root, ['diff', '--name-only', '--no-renames', go.sha, tip, '--', ...HUB_DIRS]);
  if (since === null) return 'git couldn\'t compare it';
  return since.length ? `the hub changed since (${since.slice(0, 3).join(', ')}${since.length > 3 ? ', …' : ''}), and a go is for the commit it names` : null;
}

/**
 * The verdict for a ref of `root` (a branch on origin, or HEAD) known by `names`. `holds`: readHolds()'s list.
 * `gos`: readHubGos()'s. When git can't compare the ref with main it is refused: the rule never passes on a guess.
 */
export function hubCheck(root, { ref, names, holds, gos, now = new Date(), landing = false }) {
  const files = hubFiles(root, ref);
  if (files === null) return { ok: false, hub: true, why: `${names[0] ?? ref}: can't compare it with origin/main (no merge base), so the hub rule can't be checked` };
  const sha = run(root, ['rev-parse', `${ref}^{commit}`]).stdout.trim() || null;
  return hubVerdict({ names, sha, files, holds, gos, covers: (go) => goCovers(root, go, ref), now, landing });
}

/**
 * The rule as main is about to move to `ref` (a train's tip, or a single check branch's): asked again, with `now`.
 * A train's hub files are accounted for merge by merge ("Train: merge <branch>" on its first-parent line since main):
 * each merged branch that brought hub files needs its own go in force, covering the commit the train merged. Hub files
 * no merge accounts for (a single branch landing alone, a commit made on the train) are `branch`'s own, by its names.
 * Returns { ok, hub, why }: `why` names every branch that stops the landing.
 */
export function hubLanding(root, { ref, branch = null, holds, gos, now = new Date() }) {
  const files = hubFiles(root, ref);
  const label = branch ?? ref;
  if (files === null) return { ok: false, hub: true, why: `${label}: can't compare it with origin/main (no merge base), so the hub rule can't be checked` };
  if (!files.length) return { ok: true, hub: false, why: 'no packages/server or infra change' };
  const merges = (lines(root, ['log', '--first-parent', '--merges', '--reverse', '--format=%H%x09%P%x09%s', `${MAIN}..${ref}`]) ?? []).map((l) => l.split('\t')).map(([sha, parents, subject]) => ({ sha, tip: parents.split(' ')[1], branch: /^Train: merge (\S+)$/.exec(subject ?? '')?.[1] })).filter((m) => m.branch && m.tip);
  const accounted = new Set();
  const verdicts = [];
  for (const m of merges) {
    const brought = lines(root, ['diff', '--name-only', '--no-renames', `${m.sha}^1`, m.sha, '--', ...HUB_DIRS]) ?? files;
    if (!brought.length) continue;
    for (const f of brought) accounted.add(f);
    verdicts.push(hubVerdict({ names: [m.branch], sha: m.tip, files: brought, holds, gos, covers: (go) => goCovers(root, go, m.tip), now, landing: true }));
  }
  const rest = files.filter((f) => !accounted.has(f));
  if (rest.length) {
    const names = branch ? [...new Set([branch, branch.replace(/^check\//, 'wip/')])] : [];
    const sha = run(root, ['rev-parse', `${ref}^{commit}`]).stdout.trim() || null;
    verdicts.push(hubVerdict({ names, sha, files: rest, holds, gos, covers: (go) => goCovers(root, go, ref), now, landing: true }));
  }
  const bad = verdicts.filter((v) => !v.ok);
  return bad.length ? { ok: false, hub: true, why: bad.map((v) => v.why).join(' | ') } : { ok: true, hub: true, why: verdicts.map((v) => v.why).join(' | ') };
}

/** The hub paths main gained on its first-parent line since `since` (a Date): [{ sha, subject }], for a hand landing's unlock. */
export function hubOnMainSince(root, since) {
  return (lines(root, ['log', '--first-parent', `--since=${since.toISOString()}`, '--format=%h%x09%s', MAIN, '--', ...HUB_DIRS]) ?? []).map((l) => ({ sha: l.split('\t')[0], subject: l.split('\t')[1] ?? '' }));
}
