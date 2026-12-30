import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { MatchSummary } from '@tiletrigger/shared';
import { Conflict, ProfileStore, RECEIPTS_MAX } from '../src/profiles.ts';

/** The hub side of save integrity (docs/SAVE_INTEGRITY.md): match receipts (SV03), guest moves (SV05), start-fresh generations (SV06). */
const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const f of cleanup.splice(0).reverse()) f();
});
const temp = () => {
  const d = mkdtempSync(join(tmpdir(), 'tt-receipts-'));
  cleanup.push(() => rmSync(d, { recursive: true, force: true }));
  return d;
};
/** A store that writes what still waits (a match's write waits 2 s) before its folder goes: a late write into a removed folder fails the whole run. */
const store = (dir = temp()) => {
  const s = new ProfileStore(dir);
  cleanup.push(() => s.flush());
  return s;
};
const win = (map: string, id?: string): MatchSummary & { id?: string } => ({ mode: 'core.tdm', result: 'win', kills: 15, deaths: 3, shots: 60, hits: 28, headshots: 1, bestStreak: 5, seconds: 110, weaponKills: { 'core.rifle': 15 }, points: 150, map, ...(id ? { id } : {}) });

describe('match receipts (SV03)', () => {
  it('the same match id twice counts once; two matches with the same numbers but their own ids count twice', () => {
    const s = store();
    expect(s.takeMatch('a', win('one', 'match-0001'))).toMatchObject({ receipt: 'match-0001', career: { matches: 1 } });
    expect(s.takeMatch('a', win('one', 'match-0001'))).toMatchObject({ receipt: 'match-0001', duplicate: true, career: { matches: 1, points: 150 } });
    expect(s.takeMatch('a', win('one', 'match-0002')).career.matches).toBe(2);
    // Another account's ids are its own.
    expect(s.takeMatch('b', win('one', 'match-0001')).career.matches).toBe(1);
  });

  it('an older browser (no id) counts every delivery, as before', () => {
    const s = store();
    s.takeMatch('a', win('one'));
    expect(s.takeMatch('a', win('one'))).toEqual({ career: expect.objectContaining({ matches: 2 }) });
  });

  it('refuses a malformed id, and the receipts survive a restart', () => {
    const dir = temp();
    const s = store(dir);
    expect(() => s.takeMatch('a', win('one', 'bad id!'))).toThrow(/bad match id/);
    s.takeMatch('a', win('one', 'match-0001'));
    s.flush();
    expect(new ProfileStore(dir).takeMatch('a', win('one', 'match-0001')).duplicate).toBe(true);
  });

  it(`keeps the last ${RECEIPTS_MAX} ids: an older one counts again`, () => {
    const s = store();
    for (let i = 0; i <= RECEIPTS_MAX; i++) s.takeMatch('a', win('m', `match-${String(i).padStart(5, '0')}`));
    expect(s.takeMatch('a', win('m', `match-${String(RECEIPTS_MAX).padStart(5, '0')}`)).duplicate).toBe(true);
    expect(s.takeMatch('a', win('m', 'match-00000')).duplicate).toBeUndefined();
  });
});

describe("a guest career's move (SV05)", () => {
  const career = { matches: 1, wins: 1, kills: 15, deaths: 3, shots: 60, hits: 28, headshots: 1, bestStreak: 5, seconds: 110, weaponKills: { 'core.rifle': 15 }, points: 150, modes: {}, weaponRounds: {}, history: [] };
  it('the same move again is answered as done; a move meant for another account is refused; older browsers as before', () => {
    const s = store();
    expect(s.importCareer('a', { ...career, importId: 'move-0001', for: 'a' }).matches).toBe(1);
    expect(s.importCareer('a', { ...career, importId: 'move-0001', for: 'a' }).matches).toBe(1);
    expect(() => s.importCareer('a', { ...career, importId: 'move-0002', for: 'a' })).toThrow(/career already/);
    expect(() => s.importCareer('b', { ...career, importId: 'move-0001', for: 'a' })).toThrow(/another account/);
    expect(s.importCareer('c', career).matches).toBe(1);
    expect(() => s.importCareer('c', career)).toThrow(/career already/);
  });
});

describe('Start fresh generations (SV06)', () => {
  it('stamps each start fresh, strictly later; a match from before it (by its `since` and its end) is refused with 409', async () => {
    const s = store();
    let t = 1_000_000;
    s.now = () => t;
    s.takeMatch('a', win('one'));
    expect(s.get('a').careerResetAt).toBeUndefined();
    expect(s.startFresh('a')).toMatchObject({ careerResetAt: 1_000_000, career: { matches: 0 } });
    expect(s.startFresh('a').careerResetAt).toBe(1_000_001);
    expect(s.get('a').careerResetAt).toBe(1_000_001);
    const old = { ...win('old', 'match-0009'), since: 0, at: 900 };
    expect(() => s.takeMatch('a', old)).toThrow(Conflict);
    // Played after it on a page that hadn't heard (its end is later): counts. An older browser (no since): counts.
    t = 2_000_000;
    expect(s.takeMatch('a', { ...win('new', 'match-0010'), since: 0, at: 1_500 }).career.matches).toBe(1);
    expect(s.takeMatch('a', { ...win('old browser'), at: 900 }).career.matches).toBe(2);
    expect(s.takeMatch('a', { ...win('knew it', 'match-0011'), since: 1_000_001, at: 900 }).career.matches).toBe(3);
  });

  it("a reset account isn't a new one: no guest career moves onto it", () => {
    const s = store();
    s.startFresh('a');
    const career = { matches: 1, wins: 1, kills: 15, deaths: 3, shots: 60, hits: 28, headshots: 1, bestStreak: 5, seconds: 110, weaponKills: { 'core.rifle': 15 }, points: 150, modes: {}, weaponRounds: {}, history: [] };
    expect(() => s.importCareer('a', career)).toThrow(/started fresh/);
    expect(s.importCareer('b', career).matches).toBe(1);
  });
});

describe('Story resets on the hub (SV10)', () => {
  const won = { maps: ['jade_empire/jungle_steps'], sectors: [], convergences: [], characters: ['core.chimp_aztec'] };
  it("a profile save can't carry a reset: another account's reset time from a shared device erases nothing", () => {
    const s = store();
    s.update('b', { campaign: won });
    // What an older browser sent for B on a device where A had reset Story: nothing, with A's reset time.
    s.update('b', { campaign: { maps: [], sectors: [], convergences: [], characters: [], resetAt: Date.now() + 1000 } });
    expect(s.get('b').campaign).toEqual(won);
    // Its wins still count, under B's own time.
    s.update('b', { campaign: { ...won, maps: [...won.maps, 'jade_empire/vinefall_sanctum'], resetAt: Date.now() + 2000 } });
    expect(s.get('b').campaign.maps).toEqual(['jade_empire/jungle_steps', 'jade_empire/vinefall_sanctum']);
    expect(s.get('b').campaign.resetAt).toBeUndefined();
  });

  it('only Reset Story moves it on, and an older copy still loses to it', () => {
    const s = store();
    s.update('a', { campaign: won });
    const { resetAt } = s.resetCampaign('a');
    s.update('a', { campaign: won });
    expect(s.get('a').campaign).toEqual({ maps: [], sectors: [], convergences: [], characters: [], resetAt });
    // A copy of this generation adds its wins.
    s.update('a', { campaign: { ...won, resetAt } });
    expect(s.get('a').campaign.maps).toEqual(won.maps);
  });
});
