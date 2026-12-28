// Cutting a version (tools/ci/cutVersion.mjs): the next number, the changelog's section, the owner's hold line.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bumpPackage, cutChangelog, cutThisWeek, nextVersion, planCut, releaseHeld, unreleasedLines } from '../cutVersion.mjs';

const doc = (...lines) => `${lines.join('\n')}\n`;
const log = doc('# Changelog', '', 'Intro.', '', '## Unreleased', '- **New:** thing.', '- **Other:** thing.', '', '## 0.10.0 (2026-11-17)', '', '- shipped');
const pkg = '{\n  "name": "@tiletrigger/client",\n  "version": "0.10.0",\n  "private": true\n}\n';

describe('the next version', () => {
  it('a minor by default, a patch when asked', () => {
    expect(nextVersion('0.10.0')).toBe('0.11.0');
    expect(nextVersion('0.10.3', 'minor')).toBe('0.11.0');
    expect(nextVersion('0.10.3', 'patch')).toBe('0.10.4');
  });
  it('refuses what it does not know', () => {
    expect(() => nextVersion('0.10')).toThrow(/not a version/);
    expect(() => nextVersion('0.10.0', 'major')).toThrow(/minor or patch/);
  });
});

describe('the changelog', () => {
  it('Unreleased becomes the dated section, and stays above it, empty', () => {
    expect(cutChangelog(log, '0.11.0', '2026-12-14')).toBe(doc('# Changelog', '', 'Intro.', '', '## Unreleased', '', '## 0.11.0 (2026-12-14)', '- **New:** thing.', '- **Other:** thing.', '', '## 0.10.0 (2026-11-17)', '', '- shipped'));
  });
  it('a blank line under the old heading is not doubled', () => {
    const spaced = log.replace('## Unreleased\n', '## Unreleased\n\n');
    expect(cutChangelog(spaced, '0.11.0', '2026-12-14')).toBe(cutChangelog(log, '0.11.0', '2026-12-14'));
  });
  it('cut twice: the second finds nothing', () => {
    const once = cutChangelog(log, '0.11.0', '2026-12-14');
    expect(unreleasedLines(once).some((l) => l.trim())).toBe(false);
    expect(() => cutChangelog(once, '0.12.0', '2026-12-21')).toThrow(/empty/);
  });
  it('refuses a version that has its section, a bad date, a missing heading', () => {
    expect(() => cutChangelog(log, '0.10.0', '2026-12-14')).toThrow(/already has a section/);
    expect(() => cutChangelog(log, '0.11.0', 'Monday')).toThrow(/not a date/);
    expect(() => cutChangelog('# Changelog\n', '0.11.0', '2026-12-14')).toThrow(/no "## Unreleased"/);
  });
});

describe('the plan', () => {
  it('the new texts, the version and the count of entries', () => {
    const p = planCut({ pkg, changelog: log, queue: '# Queue\n', date: '2026-12-14' });
    expect(p).toMatchObject({ version: '0.11.0', from: '0.10.0', entries: 2 });
    expect(p.pkg).toBe(pkg.replace('0.10.0', '0.11.0'));
    expect(p.changelog).toContain('## 0.11.0 (2026-12-14)\n- **New:** thing.');
    expect(planCut({ pkg, changelog: log, queue: '', bump: 'patch', date: '2026-12-14' }).version).toBe('0.10.1');
  });
  it("skips on the owner's hold line and on an empty Unreleased", () => {
    expect(planCut({ pkg, changelog: log, queue: '## Waiting on the owner\n- **Release: hold** (owner, 2026-12-14: after the playtest)\n', date: '2026-12-14' })).toEqual({ skip: 'docs/QUEUE.md says "Release: hold"' });
    const empty = cutChangelog(log, '0.11.0', '2026-12-14');
    expect(planCut({ pkg, changelog: empty, queue: '', date: '2026-12-21' }).skip).toMatch(/empty/);
  });
  it('the hold line counts only at the start of a line', () => {
    expect(releaseHeld('Release: hold')).toBe(true);
    expect(releaseHeld('- Release: hold until Friday')).toBe(true);
    expect(releaseHeld('a line "Release: hold" in QUEUE skips the week')).toBe(false);
    expect(releaseHeld('Release: holding pattern')).toBe(false);
    expect(releaseHeld('')).toBe(false);
  });
  it("a late timer doesn't cut the week's second version; a person may", () => {
    // Cut by hand on Monday at 14:17, landed at 15:30, one change since; GitHub starts the timer at 22:06.
    const cut = cutChangelog(log, '0.11.0', '2026-12-28').replace('## Unreleased\n', '## Unreleased\n\n- **New:** another.\n');
    const at = (date, byTimer) => planCut({ pkg: bumpPackage(pkg, '0.11.0'), changelog: cut, queue: '', date, byTimer });
    expect(at('2026-12-28', true)).toEqual({ skip: "this week's version is cut already: 0.11.0 (2026-12-28)" });
    expect(at('2026-12-28', false).version).toBe('0.12.0');
    // The next Monday's timer cuts, and so does one after a cut the timer itself made on a Tuesday.
    expect(at('2027-01-04', true).version).toBe('0.12.0');
    expect(cutThisWeek(cut.replace('2026-12-28', '2026-12-29'), '2027-01-04')).toBeNull();
    // A patch for an urgent fix between weeks is no week's version.
    expect(cutThisWeek(cut.replace('## 0.11.0 (', '## 0.11.1 ('), '2026-12-28')).toBeNull();
  });
  it("package.json keeps its formatting", () => {
    expect(bumpPackage(pkg, '1.0.0')).toBe(pkg.replace('0.10.0', '1.0.0'));
    expect(() => bumpPackage('{}', '1.0.0')).toThrow(/no "version"/);
  });
});

describe('the repository as it is', () => {
  const root = new URL('../../../', import.meta.url);
  it('a cut of the real files works, or says why not', () => {
    const p = planCut({
      pkg: readFileSync(new URL('packages/client/package.json', root), 'utf8'),
      changelog: readFileSync(new URL('CHANGELOG.md', root), 'utf8'),
      queue: readFileSync(new URL('docs/QUEUE.md', root), 'utf8'),
      date: '2026-12-14',
    });
    if (p.skip) expect(p.skip).toMatch(/hold|empty/);
    else {
      expect(p.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(JSON.parse(p.pkg).version).toBe(p.version);
      // What the release job reads for the notes (client-release.sh: the heading's second word is the version).
      expect(p.changelog).toMatch(new RegExp(`^## ${p.version.replace(/\./g, '\\.')} \\(2026-12-14\\)$`, 'm'));
    }
  });
});
