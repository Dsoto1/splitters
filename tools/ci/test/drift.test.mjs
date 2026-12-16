// Production drift (tools/ci/drift.mjs): the decision for every case the scheduled Drift workflow meets, on fixtures
// (no network): channel selection, the 90-minute rule, one issue at most, timer off, unknown, unreachable, caught up.
import { describe, expect, it } from 'vitest';
import { BEHIND_LIMIT_MIN, LABEL, PERSIST_LIMIT_MIN, driftVerdict, pendingSince, readHealth } from '../drift.mjs';

const now = new Date('2026-12-16T12:00:00Z');
const ago = (min) => new Date(now.getTime() - min * 60000).toISOString();
const P = 'p'.repeat(40).replace(/p/g, '1'); // production's commit
const M = '2'.repeat(40); // main-latest
const R = '3'.repeat(40); // the newest release
const mainLatest = { sha: M, version: '0.12.0' };
const release = { tag: 'v0.11.0', sha: R, publishedAt: ago(600) };
const health = (over = {}) => readHealth({ ok: true, games: 0, relay: null, commit: P, hubCommit: P, version: '0.11.0', autoUpdate: 'on', channel: 'main', lastUpdate: { result: 'ok', at: ago(200), commit: P }, ...over });
const verdict = (over = {}) => driftVerdict({ health: health(), mainLatest, release, pendingSince: ago(30), now, state: {}, openIssue: null, ...over });

describe('reading /lobby/health', () => {
  it('takes the fields it knows; anything missing or odd is unknown', () => {
    expect(health()).toMatchObject({ commit: P, autoUpdate: 'on', channel: 'main', lastUpdate: { result: 'ok' } });
    // An old hub (before this change): only { ok, games, relay }.
    expect(readHealth({ ok: true, games: 3, relay: 'cloudflare' })).toEqual({ commit: 'unknown', hubCommit: 'unknown', version: 'unknown', autoUpdate: 'unknown', channel: 'unknown', lastUpdate: { result: 'unknown', at: null, commit: null }, lastCheck: null });
    expect(readHealth({ commit: 'HEAD; rm', autoUpdate: 'yes', channel: 'beta' })).toMatchObject({ commit: 'unknown', autoUpdate: 'unknown', channel: 'unknown' });
    expect(readHealth(null).commit).toBe('unknown');
  });
});

describe('since when production has been behind', () => {
  const asset = (sha, min) => ({ name: `tiletrigger-client-${sha}.json`, created_at: ago(min) });
  const assets = [asset('a'.repeat(40), 300), asset('b'.repeat(40), 200), asset(M, 20), { name: 'build.json', created_at: ago(1) }];
  it('the first build published after production\'s commit', () => {
    expect(pendingSince({ newer: ['b'.repeat(40), M], assets })).toBe(ago(200));
  });
  it('the oldest build kept, when the newer ones were pruned (a lower bound)', () => {
    expect(pendingSince({ newer: ['c'.repeat(40)], assets })).toBe(ago(300));
  });
  it('nothing newer, or no builds at all: not behind / not known', () => {
    expect(pendingSince({ newer: [], assets })).toBeNull();
    expect(pendingSince({ newer: [M], assets: [] })).toBeNull();
  });
});

describe('the verdict', () => {
  it('current: production runs main-latest', () => {
    const v = verdict({ health: health({ commit: M }), pendingSince: null });
    expect(v).toMatchObject({ status: 'current', action: 'none' });
    expect(v.lines.join('\n')).toMatch(/main-latest/);
  });

  it(`behind under ${BEHIND_LIMIT_MIN} min with the timer on: a summary line, no issue`, () => {
    const v = verdict({ pendingSince: ago(BEHIND_LIMIT_MIN - 1) });
    expect(v).toMatchObject({ status: 'behind', action: 'none' });
    expect(v.lines.join('\n')).toMatch(/1 h 29 min/);
  });

  it(`behind over ${BEHIND_LIMIT_MIN} min with the timer on: one issue, with the facts`, () => {
    const v = verdict({ pendingSince: ago(BEHIND_LIMIT_MIN + 5) });
    expect(v).toMatchObject({ status: 'late', action: 'open' });
    expect(v.title).toMatch(/behind/i);
    expect(v.body).toContain(P.slice(0, 12));
    expect(v.body).toContain(M.slice(0, 12));
    expect(v.body).toMatch(/1 h 35 min/);
    expect(v.body).toMatch(/last update: ok/i);
  });

  it('an issue already open: updated, never a second one', () => {
    const v = verdict({ pendingSince: ago(400), openIssue: { number: 42 } });
    expect(v).toMatchObject({ status: 'late', action: 'update', issue: 42 });
  });

  it('caught up with an issue open: comment and close', () => {
    const v = verdict({ health: health({ commit: M }), pendingSince: null, openIssue: { number: 42 } });
    expect(v).toMatchObject({ status: 'current', action: 'close', issue: 42 });
    expect(v.comment).toMatch(/caught up/i);
  });

  it('timer off: an informational line only, even far behind; an open issue is closed', () => {
    const off = health({ autoUpdate: 'off' });
    expect(verdict({ health: off, pendingSince: ago(5000) })).toMatchObject({ status: 'disabled', action: 'none' });
    expect(verdict({ health: off, pendingSince: ago(5000) }).lines.join('\n')).toMatch(/timer is off/i);
    expect(verdict({ health: off, pendingSince: ago(5000), openIssue: { number: 7 } })).toMatchObject({ action: 'close', issue: 7 });
  });

  it('channel stable follows the newest release, not main-latest', () => {
    const stable = (over) => health({ channel: 'stable', ...over });
    expect(verdict({ health: stable({ commit: R }), pendingSince: null })).toMatchObject({ status: 'current', target: 'release' });
    // Production on the release while main moved on: fine on stable, however long ago main moved.
    expect(verdict({ health: stable({ commit: R }), pendingSince: ago(5000) }).action).toBe('none');
    // Behind the release, past the limit: the release's own publish time is the clock.
    const v = verdict({ health: stable({ commit: P }), pendingSince: ago(5000), release: { ...release, publishedAt: ago(120) } });
    expect(v).toMatchObject({ status: 'late', target: 'release', action: 'open' });
    expect(v.body).toContain('v0.11.0');
    expect(verdict({ health: stable({ commit: P }), release: { ...release, publishedAt: ago(30) } })).toMatchObject({ status: 'behind', action: 'none' });
  });

  it('production ahead of its channel (a check build installed by hand): no alert', () => {
    expect(verdict({ pendingSince: null, ahead: true })).toMatchObject({ status: 'ahead', action: 'none' });
  });

  it('unknown fields (an old hub, an unknown timer or channel): a line, no issue until it persists', () => {
    const old = readHealth({ ok: true, games: 0, relay: null });
    const first = verdict({ health: old });
    expect(first).toMatchObject({ status: 'unknown', action: 'none' });
    expect(first.state.troubleSince).toBe(now.toISOString());
    expect(first.lines.join('\n')).toMatch(/unknown/i);
    expect(verdict({ health: health({ channel: 'other' }) }).status).toBe('unknown');
    expect(verdict({ health: health({ autoUpdate: '?' }) }).status).toBe('unknown');
    // Still unknown, under the limit: same start time kept, no issue.
    const later = verdict({ health: old, state: { troubleSince: ago(PERSIST_LIMIT_MIN - 1) } });
    expect(later).toMatchObject({ action: 'none', state: { troubleSince: ago(PERSIST_LIMIT_MIN - 1) } });
    // Persisted: the one issue.
    expect(verdict({ health: old, state: { troubleSince: ago(PERSIST_LIMIT_MIN + 1) } })).toMatchObject({ action: 'open' });
    expect(verdict({ health: old, state: { troubleSince: ago(PERSIST_LIMIT_MIN + 1) }, openIssue: { number: 9 } })).toMatchObject({ action: 'update', issue: 9 });
  });

  it('unreachable: a line, no issue until it persists; an open issue stays as it is meanwhile', () => {
    const down = { error: 'fetch failed: ECONNREFUSED' };
    const first = verdict({ health: down });
    expect(first).toMatchObject({ status: 'unreachable', action: 'none' });
    expect(first.lines.join('\n')).toMatch(/ECONNREFUSED/);
    expect(verdict({ health: down, openIssue: { number: 3 } })).toMatchObject({ action: 'none' });
    const long = verdict({ health: down, state: { troubleSince: ago(PERSIST_LIMIT_MIN + 30) } });
    expect(long).toMatchObject({ action: 'open' });
    expect(long.body).toMatch(/could not be read/i);
  });

  it('a readable, known answer clears the trouble clock', () => {
    expect(verdict({ state: { troubleSince: ago(100) } }).state.troubleSince).toBeNull();
  });

  it('behind with no age known yet: a line, no issue', () => {
    expect(verdict({ pendingSince: null })).toMatchObject({ status: 'behind', action: 'none' });
  });

  it('a failed last update shows in the summary', () => {
    const v = verdict({ health: health({ lastUpdate: { result: 'failed', at: ago(50), commit: M } }), pendingSince: ago(100) });
    expect(v.lines.join('\n')).toMatch(/failed/);
    expect(v.body).toMatch(/failed/);
  });

  it('every issue the check opens carries the one fixed label', () => {
    expect(LABEL).toBe('production-drift');
    expect(verdict({ pendingSince: ago(500) }).labels).toEqual([LABEL]);
  });
});
