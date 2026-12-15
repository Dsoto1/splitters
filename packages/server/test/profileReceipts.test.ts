import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { MatchSummary } from '@tiletrigger/shared';
import { ProfileStore, RECEIPTS_MAX } from '../src/profiles.ts';

/** Match receipts (docs/SAVE_INTEGRITY.md, SV03): a match sent again after a lost reply counts once. */
const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const f of cleanup.splice(0)) f();
});
const temp = () => {
  const d = mkdtempSync(join(tmpdir(), 'tt-receipts-'));
  cleanup.push(() => rmSync(d, { recursive: true, force: true }));
  return d;
};
const win = (map: string, id?: string): MatchSummary & { id?: string } => ({ mode: 'core.tdm', result: 'win', kills: 15, deaths: 3, shots: 60, hits: 28, headshots: 1, bestStreak: 5, seconds: 110, weaponKills: { 'core.rifle': 15 }, points: 150, map, ...(id ? { id } : {}) });

describe('match receipts (SV03)', () => {
  it('the same match id twice counts once; two matches with the same numbers but their own ids count twice', () => {
    const s = new ProfileStore(temp());
    expect(s.takeMatch('a', win('one', 'match-0001'))).toMatchObject({ receipt: 'match-0001', career: { matches: 1 } });
    expect(s.takeMatch('a', win('one', 'match-0001'))).toMatchObject({ receipt: 'match-0001', duplicate: true, career: { matches: 1, points: 150 } });
    expect(s.takeMatch('a', win('one', 'match-0002')).career.matches).toBe(2);
    // Another account's ids are its own.
    expect(s.takeMatch('b', win('one', 'match-0001')).career.matches).toBe(1);
  });

  it('an older browser (no id) counts every delivery, as before', () => {
    const s = new ProfileStore(temp());
    s.takeMatch('a', win('one'));
    expect(s.takeMatch('a', win('one'))).toEqual({ career: expect.objectContaining({ matches: 2 }) });
  });

  it('refuses a malformed id, and the receipts survive a restart', () => {
    const dir = temp();
    const s = new ProfileStore(dir);
    expect(() => s.takeMatch('a', win('one', 'bad id!'))).toThrow(/bad match id/);
    s.takeMatch('a', win('one', 'match-0001'));
    s.flush();
    expect(new ProfileStore(dir).takeMatch('a', win('one', 'match-0001')).duplicate).toBe(true);
  });

  it(`keeps the last ${RECEIPTS_MAX} ids: an older one counts again`, () => {
    const s = new ProfileStore(temp());
    for (let i = 0; i <= RECEIPTS_MAX; i++) s.takeMatch('a', win('m', `match-${String(i).padStart(5, '0')}`));
    expect(s.takeMatch('a', win('m', `match-${String(RECEIPTS_MAX).padStart(5, '0')}`)).duplicate).toBe(true);
    expect(s.takeMatch('a', win('m', 'match-00000')).duplicate).toBeUndefined();
  });
});

describe("a guest career's move (SV05)", () => {
  const career = { matches: 1, wins: 1, kills: 15, deaths: 3, shots: 60, hits: 28, headshots: 1, bestStreak: 5, seconds: 110, weaponKills: { 'core.rifle': 15 }, points: 150, modes: {}, weaponRounds: {}, history: [] };
  it('the same move again is answered as done; a move meant for another account is refused; older browsers as before', () => {
    const s = new ProfileStore(temp());
    expect(s.importCareer('a', { ...career, importId: 'move-0001', for: 'a' }).matches).toBe(1);
    expect(s.importCareer('a', { ...career, importId: 'move-0001', for: 'a' }).matches).toBe(1);
    expect(() => s.importCareer('a', { ...career, importId: 'move-0002', for: 'a' })).toThrow(/career already/);
    expect(() => s.importCareer('b', { ...career, importId: 'move-0001', for: 'a' })).toThrow(/another account/);
    expect(s.importCareer('c', career).matches).toBe(1);
    expect(() => s.importCareer('c', career)).toThrow(/career already/);
  });
});
