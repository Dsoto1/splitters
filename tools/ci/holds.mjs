// Holds: work that must not land yet, in one machine-readable file (docs/PROCESS.md, "Holds"; GPT's CI audit, CI05).
//
// docs/ci/holds.json:
//   { "holds": [ { "branch": "wip/x" | "sha": "abc1234", "dependents": ["wip/y", "def5678"], "reason": "…",
//                  "next": "what clears it", "owner": "lane A", "since": "YYYY-MM-DD" } ] }
//
// A held branch or sha, and every dependent, never enters a train: `train.mjs` (--ready, --ready --run and a train by
// hand), `trainTimer.mjs` (its looks and the trains it starts) and `autoland.mjs` (before it pushes main) all read it.
// And not only by name: a train also refuses a branch whose merge would bring a held commit in (a dependent nobody
// listed), and Autoland refuses a green train that holds one (a hold added while it was checked).
//
// Where it is read: main's copy, plus holds a notes branch (wip/notes-*) added since it left main (a hold is notes:
// it rides the next train like a QUEUE line, and counts at once). A hold main had and a notes branch merely still
// carries doesn't count from there: taking a hold off main clears it.
//
// It is a docs file on purpose: adding or clearing a hold runs no CI. A file that doesn't read (bad JSON, a hold with
// no branch or sha, or no reason) stops every train until it is fixed: a hold must never be dropped by a typo.
// Tested in tools/ci/test/holds.test.mjs.
import { execFileSync, spawnSync } from 'node:child_process';

export const HOLDS_FILE = 'docs/ci/holds.json';

const HEX = /^[0-9a-f]{7,40}$/;
const BRANCH = /^(?:origin\/)?((?:wip|check|claude)\/[A-Za-z0-9._/-]+)$/;

/** A hold's key: its branch, else its sha. */
export const holdKey = (h) => h.branch ?? h.sha;

/** { holds, errors }: the file's holds, each { branch?, sha?, dependents, reason, next, owner, since }. Empty text: none. */
export function parseHolds(text, where = HOLDS_FILE) {
  if (!String(text ?? '').trim()) return { holds: [], errors: [] };
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    return { holds: [], errors: [`${where} is not JSON (${e.message})`] };
  }
  const list = Array.isArray(data) ? data : data?.holds;
  if (!Array.isArray(list)) return { holds: [], errors: [`${where}: no "holds" list`] };
  const holds = [];
  const errors = [];
  list.forEach((h, i) => {
    const at = `${where}, hold ${i + 1}`;
    if (!h || typeof h !== 'object') return errors.push(`${at}: not an object`);
    const branch = h.branch ? BRANCH.exec(String(h.branch))?.[1] : undefined;
    const sha = h.sha ? String(h.sha).toLowerCase() : undefined;
    if (h.branch && !branch) errors.push(`${at}: branch ${h.branch} is not a wip/, check/ or claude/ branch`);
    if (sha && !HEX.test(sha)) errors.push(`${at}: sha ${h.sha} is not 7 to 40 hex digits`);
    if (!h.branch && !h.sha) errors.push(`${at}: names no branch and no sha`);
    if (!String(h.reason ?? '').trim()) errors.push(`${at}: no reason`);
    const dependents = Array.isArray(h.dependents) ? h.dependents.map(String) : h.dependents == null ? [] : null;
    if (!dependents) errors.push(`${at}: dependents is not a list`);
    const bad = (dependents ?? []).filter((d) => !BRANCH.test(d) && !HEX.test(d.toLowerCase()));
    if (bad.length) errors.push(`${at}: dependents ${bad.join(', ')} are neither branches nor shas`);
    holds.push({ ...(branch ? { branch } : {}), ...(sha ? { sha } : {}), dependents: (dependents ?? []).map((d) => BRANCH.exec(d)?.[1] ?? d.toLowerCase()), reason: String(h.reason ?? ''), next: String(h.next ?? ''), owner: String(h.owner ?? ''), since: String(h.since ?? '') });
  });
  return { holds, errors };
}

/**
 * The holds in force: main's, plus those a notes branch added (in its copy, not in its merge base's copy, and not
 * main's). `main`: main's file text; `notes`: [{ branch, text, baseText }].
 */
export function effectiveHolds(main, notes = []) {
  const m = parseHolds(main, `${HOLDS_FILE} on main`);
  const holds = [...m.holds];
  const errors = [...m.errors];
  const keys = new Set(holds.map(holdKey));
  for (const n of notes) {
    const mine = parseHolds(n.text, `${HOLDS_FILE} on ${n.branch}`);
    errors.push(...mine.errors);
    const base = new Set(parseHolds(n.baseText).holds.map(holdKey));
    for (const h of mine.holds) {
      if (base.has(holdKey(h)) || keys.has(holdKey(h))) continue;
      keys.add(holdKey(h));
      holds.push({ ...h, from: n.branch });
    }
  }
  return { holds, errors };
}

/** Does `id` (a branch or a sha prefix) name this work ({ branch, sha, tip })? */
function names(id, { branch, sha, tip }) {
  if (!id) return false;
  if (HEX.test(id)) return [sha, tip].some((s) => s && (String(s).startsWith(id) || (String(s).length >= 7 && id.startsWith(String(s)))));
  return id === branch;
}

/** The hold that keeps this work ({ branch, sha?, tip? }) out, as { hold, as: 'held' | 'dependent', why }, or null. */
export function holdOn(holds, work) {
  for (const hold of holds) {
    if (names(hold.branch, work) || names(hold.sha, work)) return { hold, as: 'held', why: `held: ${describeHold(hold)}` };
    const d = hold.dependents.find((id) => names(id, work));
    if (d) return { hold, as: 'dependent', why: `depends on held ${holdKey(hold)}: ${describeHold(hold)}` };
  }
  return null;
}

/** One line for a hold. */
export const describeHold = (h) => [h.reason, h.next && `next: ${h.next}`, h.owner && `owner: ${h.owner}`, h.since && `since ${h.since}`, h.from && `on ${h.from}`].filter(Boolean).join('; ');

/** Ready to land results (checkReady's) with the held ones turned NOT YET, naming the hold. */
export function applyHolds(results, holds) {
  return results.map((r) => {
    if (!r.ok || !r.entry?.branch) return r;
    const on = holdOn(holds, { branch: r.entry.branch, sha: r.entry.sha, tip: r.tip });
    return on ? { ...r, ok: false, why: on.why, held: on } : r;
  });
}

// --- git: reading the file, and the commits it holds ---

const git = (root, args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const gitOk = (root, args) => spawnSync('git', args, { cwd: root, stdio: 'ignore' }).status === 0;
const show = (root, ref) => {
  const r = spawnSync('git', ['show', ref], { cwd: root, encoding: 'utf8' });
  return r.status === 0 ? r.stdout : '';
};

/** The holds in force on origin (fetches main and the notes branches): { holds, errors }. */
export function readHolds(root) {
  gitOk(root, ['fetch', '--quiet', '--no-tags', 'origin', '+refs/heads/main:refs/remotes/origin/main', '+refs/heads/wip/notes-*:refs/remotes/origin/wip/notes-*']);
  const notes = git(root, ['for-each-ref', '--format=%(refname:strip=3)', 'refs/remotes/origin/wip/notes-*']).split('\n').filter(Boolean).map((branch) => {
    const base = spawnSync('git', ['merge-base', 'refs/remotes/origin/main', `refs/remotes/origin/${branch}`], { cwd: root, encoding: 'utf8' }).stdout.trim();
    return { branch, text: show(root, `refs/remotes/origin/${branch}:${HOLDS_FILE}`), baseText: base ? show(root, `${base}:${HOLDS_FILE}`) : '' };
  });
  return effectiveHolds(show(root, `refs/remotes/origin/main:${HOLDS_FILE}`), notes);
}

/**
 * The commits the holds keep out, not on main yet: [{ hold, id, sha }]. A sha is taken as written (when git knows
 * it); a branch is its tip on origin (fetched). Branches that are gone hold nothing more.
 */
export function heldCommits(root, holds) {
  const out = [];
  for (const hold of holds) {
    for (const id of [hold.branch, hold.sha, ...hold.dependents].filter(Boolean)) {
      let sha = null;
      if (HEX.test(id)) sha = gitOk(root, ['cat-file', '-e', `${id}^{commit}`]) ? git(root, ['rev-parse', `${id}^{commit}`]) : null;
      else if (gitOk(root, ['fetch', '--quiet', '--no-tags', 'origin', `+refs/heads/${id}:refs/remotes/origin/${id}`])) sha = git(root, ['rev-parse', `refs/remotes/origin/${id}`]);
      if (sha && !gitOk(root, ['merge-base', '--is-ancestor', sha, 'refs/remotes/origin/main'])) out.push({ hold, id, sha });
    }
  }
  return out;
}

/** The first held commit `ref` contains ({ hold, id, sha }), or null. */
export function carriedHold(cwd, ref, commits) {
  return commits.find((c) => gitOk(cwd, ['merge-base', '--is-ancestor', c.sha, ref])) ?? null;
}

/**
 * A held branch (or dependent) a train merged by name ("Train: merge <branch>" on its first-parent line since main):
 * { hold, id }, or null. Catches a hold placed on a branch after the train took an older commit of it.
 */
export function mergedHold(cwd, ref, holds) {
  const subjects = spawnSync('git', ['log', '--first-parent', '--merges', '--format=%s', `refs/remotes/origin/main..${ref}`], { cwd, encoding: 'utf8' }).stdout ?? '';
  for (const s of subjects.split('\n')) {
    const b = /^Train: merge (\S+)$/.exec(s)?.[1];
    if (!b) continue;
    const on = holdOn(holds, { branch: b });
    if (on) return { hold: on.hold, id: b };
  }
  return null;
}
