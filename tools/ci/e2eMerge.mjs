// Trains resolve the e2e lists' conflicts too (owner, 2026-11-30): nearly every feature branch adds an e2e flow, so two
// green branches clash in e2e/flowMap.mjs (FLOWS, the path rules), e2e/run.mjs (the flow function, the `flows` table)
// and e2e/timings.json, though neither changed what the other added. tools/ci/train.mjs calls resolveE2eConflict on
// each of E2E_FILES when every conflicted file is one of these or of docMerge's DOC_FILES, then checkE2e on the result.
//
// The rules (base = the merge base, ours = the candidate, theirs = the branch being merged):
// - e2e/timings.json: the candidate's table (CI's timings job refreshes it), plus the branch's entries for flows the
//   candidate has no time for. A flow with no time at all is still scheduled (e2e/shards.mjs UNKNOWN_FLOW_S).
// - e2e/flowMap.mjs and e2e/run.mjs, per conflicting hunk: only when both sides only added. A hunk whose base is empty
//   (both added lines at the same place) becomes the candidate's lines, then the branch's. A hunk where base and both
//   sides have the same number of lines is taken line by line: a line one side kept is the other side's; a line both
//   changed must be one where both only inserted items (a flow added to a one-line list: split at `,` `]` `}` `)`,
//   each insertion the candidate's items, then the branch's). Anything else (a line edited or removed) leaves the file
//   unresolved and the train stops as before.
// - checkE2e then: `node --check` on both, flowMap.mjs imports, FLOWS and run.mjs's `flows` table have no flow twice,
//   and every flow the table names is in FLOWS. A failure stops the train.
// Tested in tools/ci/test/e2eMerge.test.mjs.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const TIMINGS_FILE = 'e2e/timings.json';
export const E2E_CODE_FILES = ['e2e/flowMap.mjs', 'e2e/run.mjs'];
/** The e2e files a train may resolve by itself. */
export const E2E_FILES = [TIMINGS_FILE, ...E2E_CODE_FILES];

const M = 13; // conflict marker size (as docMerge)
const OPEN = '<'.repeat(M);
const BASE = '|'.repeat(M);
const MID = '='.repeat(M);
const CLOSE = '>'.repeat(M);

/** diff3 output of three texts (null: merge-file failed), with status (0: clean). */
function mergeFile(ours, base, theirs) {
  const dir = mkdtempSync(join(tmpdir(), 'e2emerge-'));
  try {
    const f = (n, t) => (writeFileSync(join(dir, n), t), join(dir, n));
    const r = spawnSync('git', ['merge-file', '-p', '--diff3', `--marker-size=${M}`, '-L', 'candidate', '-L', 'base', '-L', 'branch', f('ours', ours), f('base', base), f('theirs', theirs)], { encoding: 'utf8', maxBuffer: 256 << 20 });
    if (r.status === null || r.status < 0 || r.status > 127) return null;
    return { clean: r.status === 0, text: r.stdout };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** The parts of a diff3 merge result: strings (merged lines) and hunks { ours, base, theirs }; null when malformed. */
function hunksOf(text) {
  const lines = text.split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].startsWith(OPEN)) {
      out.push(lines[i]);
      continue;
    }
    const part = { ours: [], base: [], theirs: [] };
    let where = 'ours';
    let closed = false;
    for (i++; i < lines.length; i++) {
      const l = lines[i];
      if (l.startsWith(BASE) && where === 'ours') where = 'base';
      else if (l.startsWith(MID) && where === 'base') where = 'theirs';
      else if (l.startsWith(CLOSE) && where === 'theirs') {
        closed = true;
        break;
      } else if (l.startsWith(OPEN)) return null;
      else part[where].push(l);
    }
    if (!closed) return null;
    out.push(part);
  }
  return out;
}

/** A line cut into items: a cut before every `,` `]` `}` `)` and the spaces before a closer, so a list item keeps its comma and nothing else. */
export const tokens = (line) => line.split(/(?=[,\]})])|(?=\s+[\]})])/);

/**
 * One line both sides changed, merged when both only inserted items (each insertion: the candidate's, then the
 * branch's; the same insertion on both sides once). Null when either side changed or removed an item.
 */
export function mergeLine(ours, base, theirs) {
  const enc = (l) => tokens(l).map((t) => JSON.stringify(t)).join('\n') + '\n';
  const r = mergeFile(enc(ours), enc(base), enc(theirs));
  if (!r) return null;
  const parts = r.clean ? r.text.split('\n') : hunksOf(r.text);
  if (!parts) return null;
  const out = [];
  for (const p of parts) {
    if (typeof p === 'string') out.push(p);
    else if (p.base.length) return null;
    else out.push(...p.ours, ...p.theirs);
  }
  try {
    return out.filter((t) => t !== '').map((t) => JSON.parse(t)).join('');
  } catch {
    return null;
  }
}

/** One conflicting hunk of e2e code resolved by the rules above, or null. */
export function resolveCodeHunk({ ours, base, theirs }) {
  if (!base.length) return [...ours, ...theirs];
  if (ours.length !== base.length || theirs.length !== base.length) return null;
  const out = [];
  for (let i = 0; i < base.length; i++) {
    const [o, b, t] = [ours[i], base[i], theirs[i]];
    if (o === t || t === b) out.push(o);
    else if (o === b) out.push(t);
    else {
      const m = mergeLine(o, b, t);
      if (m === null) return null;
      out.push(m);
    }
  }
  return out;
}

/** Three versions of e2e code merged by the rules, or null when a hunk isn't additions only. */
export function mergeE2eCode({ ours, base, theirs }) {
  const r = mergeFile(ours, base, theirs);
  if (!r) return null;
  if (r.clean) return r.text;
  const parts = hunksOf(r.text);
  if (!parts) return null;
  const out = [];
  for (const p of parts) {
    if (typeof p === 'string') {
      out.push(p);
      continue;
    }
    const h = resolveCodeHunk(p);
    if (!h) return null;
    out.push(...h);
  }
  return out.join('\n');
}

/** The candidate's timings table plus the branch's times for flows it doesn't have (the candidate's text if it can't parse). */
export function mergeTimings({ ours, theirs }) {
  try {
    const a = JSON.parse(ours);
    const b = JSON.parse(theirs);
    const extra = Object.entries(b.flows ?? {}).filter(([f]) => !(f in (a.flows ?? {})));
    if (!extra.length) return ours;
    a.flows = { ...a.flows, ...Object.fromEntries(extra) };
    return JSON.stringify(a, null, 2) + (ours.endsWith('\n') ? '\n' : '');
  } catch {
    return ours;
  }
}

const show = (cwd, spec) => {
  const r = spawnSync('git', ['show', spec], { cwd, encoding: 'utf8', maxBuffer: 256 << 20 });
  return r.status === 0 ? r.stdout : null;
};

/**
 * In a worktree stopped mid-merge, resolve `file` (one of E2E_FILES) from its index stages and stage it. True when
 * resolved; false (nothing changed) when a side is missing or a hunk isn't additions only.
 */
export function resolveE2eConflict(cwd, file) {
  if (!E2E_FILES.includes(file)) return false;
  const ours = show(cwd, `:2:${file}`);
  const theirs = show(cwd, `:3:${file}`);
  if (ours === null || theirs === null) return false;
  const merged = file === TIMINGS_FILE ? mergeTimings({ ours, theirs }) : mergeE2eCode({ ours, base: show(cwd, `:1:${file}`) ?? '', theirs });
  if (merged === null) return false;
  writeFileSync(join(cwd, file), merged);
  execFileSync('git', ['add', '--', file], { cwd, stdio: 'ignore' });
  return true;
}

/** Names that occur more than once. */
const twice = (names) => [...new Set(names.filter((n, i) => names.indexOf(n) !== i))];

/** The flow names run.mjs's `const flows = { … }` table gives by name (its spreads aside), or null when not found. */
export function runFlowKeys(runText) {
  const line = runText.split('\n').find((l) => /^\s*const flows = \{.*\};\s*$/.test(l));
  if (!line) return null;
  const body = line.replace(/^\s*const flows = \{/, '').replace(/\};\s*$/, '');
  // Top-level entries only: skip what's inside brackets (the spreads' callbacks).
  const keys = [];
  let depth = 0;
  let entry = '';
  for (const ch of body + ',') {
    if ('([{'.includes(ch)) depth++;
    else if (')]}'.includes(ch)) depth--;
    if (ch === ',' && depth === 0) {
      const m = /^\s*([A-Za-z_$][\w$]*|'[^']*')\s*:/.exec(entry);
      if (m) keys.push(m[1].replace(/'/g, ''));
      entry = '';
    } else entry += ch;
  }
  return keys;
}

/**
 * The resolved e2e files in `cwd` checked: both parse, flowMap.mjs loads, no flow twice in FLOWS or in run.mjs's
 * table, every flow the table names is in FLOWS. Returns the problems ([] when fine).
 */
export function checkE2e(cwd) {
  const problems = [];
  for (const f of E2E_CODE_FILES) {
    const r = spawnSync(process.execPath, ['--check', join(cwd, f)], { encoding: 'utf8' });
    if (r.status !== 0) problems.push(`${f} does not parse: ${(r.stderr || '').trim().split('\n').slice(0, 4).join(' ')}`);
  }
  if (problems.length) return problems;
  const load = spawnSync(process.execPath, ['--input-type=module', '-e', `const m = await import(${JSON.stringify(pathToFileURL(join(cwd, 'e2e/flowMap.mjs')).href)}); console.log(JSON.stringify(m.FLOWS ?? null));`], { encoding: 'utf8', cwd });
  if (load.status !== 0) return [`e2e/flowMap.mjs does not load: ${(load.stderr || '').trim().split('\n').slice(0, 4).join(' ')}`];
  const flows = JSON.parse(load.stdout.trim().split('\n').pop());
  if (!Array.isArray(flows)) return ['e2e/flowMap.mjs has no FLOWS list'];
  const dupFlows = twice(flows);
  if (dupFlows.length) problems.push(`e2e/flowMap.mjs FLOWS has ${dupFlows.join(', ')} twice`);
  const keys = runFlowKeys(readFileSync(join(cwd, 'e2e/run.mjs'), 'utf8'));
  if (!keys) problems.push("e2e/run.mjs: its `const flows = { … }` table isn't found on one line");
  else {
    const dupKeys = twice(keys);
    if (dupKeys.length) problems.push(`e2e/run.mjs's flows table has ${dupKeys.join(', ')} twice`);
    const missing = keys.filter((k) => !flows.includes(k));
    if (missing.length) problems.push(`e2e/run.mjs's flows table names ${missing.join(', ')}, not in flowMap.mjs FLOWS`);
  }
  return problems;
}
