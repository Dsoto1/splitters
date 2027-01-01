#!/usr/bin/env node
// Cut a version (owner, 2026-12-11; CLAUDE.md, "Weekly versions" and "Releases"): the weekly rule had no tool, and no
// version was cut between 0.10.0 (2026-11-17) and this. The Cut version workflow (.github/workflows/cut-version.yml)
// runs this once a week and from Run workflow; a session may run it by hand the same way.
//
//   node tools/ci/cutVersion.mjs                    the next minor: bumps packages/client/package.json and turns
//                                                   CHANGELOG's Unreleased into "## X.Y.Z (date)"
//   node tools/ci/cutVersion.mjs --bump patch       a patch (an urgent fix between weeks)
//   node tools/ci/cutVersion.mjs --date 2026-12-14  the section's date (default: today, UTC)
//   node tools/ci/cutVersion.mjs --dry-run          say what it would do, write nothing
//
// It writes nothing and says why when there is nothing to cut: Unreleased is empty, or docs/QUEUE.md has a line
// "Release: hold" (the owner's switch to skip a week; any text may follow it), or the timer started it (GITHUB_EVENT_NAME
// "schedule") and this week's version is cut already: GitHub starts timers up to eight hours late, and a session that
// cut at the set time had landed its version by then. It never tags, pushes or releases:
// the edit lands like any change (a check branch, a train), and CI releases vX.Y.Z when main reaches it
// (tools/ci/client-release.sh). The menu shows the version, so its picture (e2e/baselines/menu.png) is made again
// by whoever cuts (the workflow does: `pnpm e2e:baselines`, keeping only menu.png).
// In CI it also writes `version=`, `skip=` and `lines=` to GITHUB_OUTPUT. Tested in tools/ci/test/cutVersion.test.mjs.
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../../', import.meta.url);

/** The version after `version`: 'minor' (X.Y+1.0) or 'patch' (X.Y.Z+1). Throws on anything else. */
export function nextVersion(version, bump = 'minor') {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(version).trim());
  if (!m) throw new Error(`not a version: ${version}`);
  const [major, minor, patch] = m.slice(1).map(Number);
  if (bump === 'minor') return `${major}.${minor + 1}.0`;
  if (bump === 'patch') return `${major}.${minor}.${patch + 1}`;
  throw new Error(`--bump takes minor or patch, not ${bump}`);
}

/** The lines of CHANGELOG's "## Unreleased" section (from under its heading to the next "## "), or null if none. */
export function unreleasedLines(changelog) {
  const lines = String(changelog).split('\n');
  const at = lines.findIndex((l) => /^## Unreleased\s*$/.test(l));
  if (at < 0) return null;
  const end = lines.findIndex((l, i) => i > at && /^## /.test(l));
  return lines.slice(at + 1, end < 0 ? lines.length : end);
}

/**
 * The changelog with Unreleased turned into the version's section: "## Unreleased" stays, empty, above
 * "## <version> (<date>)" and the lines that were under it. Throws when there is no Unreleased heading, it has no
 * entries, or the version already has a section.
 */
export function cutChangelog(changelog, version, date) {
  const body = unreleasedLines(changelog);
  if (body === null) throw new Error('CHANGELOG.md has no "## Unreleased" heading');
  if (!body.some((l) => l.trim())) throw new Error('Unreleased is empty: nothing to cut');
  if (new RegExp(`^## ${version.replace(/\./g, '\\.')}(\\s|$)`, 'm').test(changelog)) throw new Error(`CHANGELOG.md already has a section for ${version}`);
  if (!/^\d{4}-\d\d-\d\d$/.test(date)) throw new Error(`not a date (YYYY-MM-DD): ${date}`);
  const lines = String(changelog).split('\n');
  const at = lines.findIndex((l) => /^## Unreleased\s*$/.test(l));
  // A blank line between the empty Unreleased and the new heading, whether or not one followed the old heading.
  const rest = lines.slice(at + 1);
  while (rest.length && !rest[0].trim()) rest.shift();
  return [...lines.slice(0, at + 1), '', `## ${version} (${date})`, ...rest].join('\n');
}

/** Is the owner's "Release: hold" line in QUEUE (at a line's start, after list or bold marks)? */
export function releaseHeld(queue) {
  return /^[\s>*_-]*Release:\s*hold\b/im.test(String(queue ?? ''));
}

/** Days a version is this week's (under a week's seven: a late timer may cut on Tuesday, the next one on time on Monday). */
const THIS_WEEK = 5;

/** The newest minor version in the changelog if it was cut within the days before `date`: "0.13.0 (2026-12-28)", else null. */
export function cutThisWeek(changelog, date) {
  const m = /^## (\d+\.\d+\.0) \((\d{4}-\d\d-\d\d)\)$/m.exec(String(changelog));
  if (!m) return null;
  const days = (Date.parse(date) - Date.parse(m[2])) / 86_400_000;
  return days >= 0 && days < THIS_WEEK ? `${m[1]} (${m[2]})` : null;
}

/** package.json's text with its version replaced (the file's own formatting kept). Throws if it has none. */
export function bumpPackage(text, version) {
  let done = false;
  const out = String(text).replace(/^(\s*"version"\s*:\s*")[^"]*(")/m, (_, a, b) => ((done = true), `${a}${version}${b}`));
  if (!done) throw new Error('package.json has no "version"');
  return out;
}

/**
 * What a cut would do, from the three files' text (`byTimer`: the weekly timer asks, not a person): { skip } (nothing to cut, and why) or
 * { version, from, entries, changelog, pkg } (the new texts).
 */
export function planCut({ pkg, changelog, queue, bump = 'minor', date, byTimer = false }) {
  if (releaseHeld(queue)) return { skip: 'docs/QUEUE.md says "Release: hold"' };
  const cut = byTimer && cutThisWeek(changelog, date);
  if (cut) return { skip: `this week's version is cut already: ${cut}` };
  const body = unreleasedLines(changelog);
  if (body === null) throw new Error('CHANGELOG.md has no "## Unreleased" heading');
  const entries = body.filter((l) => /^- /.test(l)).length;
  if (!body.some((l) => l.trim())) return { skip: 'Unreleased is empty: nothing to release' };
  const from = JSON.parse(pkg).version;
  const version = nextVersion(from, bump);
  return { version, from, entries, changelog: cutChangelog(changelog, version, date), pkg: bumpPackage(pkg, version) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const argv = process.argv.slice(2);
  const opt = (name, def) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : def;
  };
  const files = { pkg: new URL('packages/client/package.json', ROOT), changelog: new URL('CHANGELOG.md', ROOT), queue: new URL('docs/QUEUE.md', ROOT) };
  const read = (u, must = true) => {
    try {
      return readFileSync(u, 'utf8');
    } catch (e) {
      if (must) throw e;
      return '';
    }
  };
  const output = (pairs) => {
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, Object.entries(pairs).map(([k, v]) => `${k}=${v}\n`).join(''));
  };
  try {
    const plan = planCut({
      pkg: read(files.pkg),
      changelog: read(files.changelog),
      queue: read(files.queue, false),
      bump: opt('--bump', 'minor'),
      date: opt('--date', new Date().toISOString().slice(0, 10)),
      byTimer: process.env.GITHUB_EVENT_NAME === 'schedule',
    });
    if (plan.skip) {
      console.log(`cut-version: nothing cut. ${plan.skip}.`);
      output({ skip: plan.skip });
    } else {
      const dry = argv.includes('--dry-run');
      if (!dry) {
        writeFileSync(files.pkg, plan.pkg);
        writeFileSync(files.changelog, plan.changelog);
      }
      console.log(`cut-version: ${plan.from} → ${plan.version} (${plan.entries} changelog entries)${dry ? ' (dry run: nothing written)' : ''}.`);
      output({ version: plan.version, lines: plan.entries });
    }
  } catch (e) {
    console.error(`cut-version: ${e.message}`);
    process.exit(1);
  }
}
