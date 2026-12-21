// A push after a red run: the flows carried over from it (tools/ci/carry.mjs).
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { carriedFlows, passedIn } from '../carry.mjs';

describe('what passed in the earlier run', () => {
  it('reads the shards\' timings and what that run carried over; nothing else', () => {
    const dir = mkdtempSync(join(tmpdir(), 'carry-'));
    writeFileSync(join(dir, 'timings-1.json'), JSON.stringify({ flows: { offline: 120, story: 40 }, perMap: 55 }));
    writeFileSync(join(dir, 'timings-12.json'), JSON.stringify({ flows: { teams: 90, broken: 0, odd: 'x' } }));
    writeFileSync(join(dir, 'carried.json'), JSON.stringify({ base: 'abc', carried: ['lobby', 7] }));
    // The merged table (every flow there is) and other files are not results.
    writeFileSync(join(dir, 'timings.json'), JSON.stringify({ flows: { vault: 100 } }));
    writeFileSync(join(dir, 'timings-3.json'), 'not json');
    writeFileSync(join(dir, 'flaky.log'), 'x');
    expect([...passedIn(dir)].sort()).toEqual(['lobby', 'offline', 'story', 'teams']);
  });

  it('a missing folder is nothing passed', () => {
    expect(passedIn(join(tmpdir(), 'no-such-carry-folder')).size).toBe(0);
    expect(passedIn('').size).toBe(0);
  });
});

describe('the flows carried over', () => {
  const sel = { flows: ['offline', 'teams', 'story', 'lobby', 'maps'], maps: [] };
  const passed = new Set(['offline', 'teams', 'story', 'maps', 'gone']);

  it('passed before and untouched since', () => {
    expect(carriedFlows(sel, { full: false, flows: ['story'] }, passed)).toEqual(['offline', 'teams', 'maps']);
    expect(carriedFlows(sel, { full: false, flows: [] }, new Set())).toEqual([]);
  });

  it('none when the change since runs everything', () => {
    expect(carriedFlows(sel, { full: true, flows: sel.flows }, passed)).toEqual([]);
  });

  it('a tour of named maps always runs', () => {
    expect(carriedFlows({ ...sel, maps: ['sandgate'] }, { full: false, flows: [] }, passed)).toEqual(['offline', 'teams', 'story']);
  });
});
