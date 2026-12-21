import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { careerXp, type MatchSummary } from '@tiletrigger/shared';
import { ProfileStore } from '../src/profiles.ts';

/**
 * Profiles saved by the hub before the save-integrity change (docs/SAVE_INTEGRITY.md): a copy of a real-shaped file
 * (fixtures/profiles-main-3a2b25e9.json: an account from before careers, a legacy career without points, a Phase 3
 * career with split screen's guests, Story and settings, an account that started fresh and reset Story) reads as
 * before, takes the new fields on its next change, and keeps everything else, guests included (lane B's format).
 */
const FIXTURE = join(import.meta.dirname, 'fixtures', 'profiles-main-3a2b25e9.json');
const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const f of cleanup.splice(0)) f();
});
function copy(): string {
  const d = mkdtempSync(join(tmpdir(), 'tt-migrate-'));
  cleanup.push(() => rmSync(d, { recursive: true, force: true }));
  copyFileSync(FIXTURE, join(d, 'profiles.json'));
  return d;
}
const raw = (dir: string) => JSON.parse(readFileSync(join(dir, 'profiles.json'), 'utf8')) as Record<string, Record<string, unknown>>;
const win = (id: string): MatchSummary & { id: string; since: number } => ({ mode: 'core.tdm', result: 'win', kills: 15, deaths: 3, shots: 60, hits: 28, headshots: 1, bestStreak: 5, seconds: 110, weaponKills: { 'core.rifle': 15 }, points: 150, id, since: 0, at: Math.floor(Date.now() / 1000) });

describe('profiles saved before the save-integrity change', () => {
  it('read as before: careers, XP, Story, settings and guests', () => {
    const before = raw(copy());
    const s = new ProfileStore(copy());
    expect(s.get('acct-early')).toMatchObject({ username: 'Early_1', career: { matches: 0 }, guests: [] });
    expect(s.get('acct-early').careerResetAt).toBeUndefined();
    expect(careerXp(s.get('acct-legacy').career)).toBe(200 + 3 * 25 + 2 * 50);
    const couch = s.get('acct-couch');
    expect(couch.guests).toEqual(before['acct-couch']!.guests);
    expect(couch).toMatchObject({ favClass: 'engineer', optics: { 'core.m4': 'holo' }, keys: { fire: 'Mouse0,' }, prefs: { captions: 'dir' }, campaign: { maps: ['jade_empire/jungle_steps'] } });
    expect(couch.career.history).toHaveLength(2);
    expect(s.get('acct-reset').campaign.resetAt).toBe(1765790000000);
  });

  it('take a match with a receipt, a start fresh and saves, keeping every other field as it was', () => {
    const dir = copy();
    const before = raw(dir);
    const s = new ProfileStore(dir);
    expect(s.takeMatch('acct-couch', win('match-0001')).career.matches).toBe(3);
    expect(s.takeMatch('acct-couch', win('match-0001')).duplicate).toBe(true);
    // The legacy career keeps its kills' score and adds the match's points once (SV08).
    expect(careerXp(s.takeMatch('acct-legacy', win('match-0002')).career)).toBe(275 + 100 + 150 + 75);
    s.startFresh('acct-reset');
    // Another account's Story reset can't come in through a save (SV10).
    s.update('acct-couch', { campaign: { maps: [], sectors: [], convergences: [], characters: [], resetAt: 1765790000000 } });
    s.flush();
    const after = raw(dir);
    for (const k of ['guests', 'optics', 'keys', 'prefs', 'vouched', 'emblem', 'favClass', 'username', 'region']) expect(after['acct-couch']![k]).toEqual(before['acct-couch']![k]);
    expect(after['acct-couch']!.campaign).toEqual(before['acct-couch']!.campaign);
    expect(after['acct-couch']!.receipts).toEqual(['match-0001']);
    expect(after['acct-early']).toEqual(before['acct-early']);
    expect(typeof after['acct-reset']!.careerResetAt).toBe('number');
    // And the file reads back the same after a restart.
    const again = new ProfileStore(dir);
    expect(again.get('acct-couch').guests).toEqual(before['acct-couch']!.guests);
    expect(again.takeMatch('acct-couch', win('match-0001')).duplicate).toBe(true);
  });
});
