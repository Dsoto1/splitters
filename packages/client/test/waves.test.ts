// Zombies' two choices are tried behind `?holdout=1` (frontend/waves.ts): without it the menu is as it was, and a setup that names
// one opens as Zombies.
import { readFileSync } from 'node:fs';
import { loadMap, type MatchSetup } from '@tiletrigger/shared';
import { describe, expect, it } from 'vitest';
import { MODES, lineOf } from '../src/frontend/design/modeBrowser.ts';
import { NO_WAVES, endWords, offeredSetup, waveRows, wavesOffered, wavesWords } from '../src/frontend/waves.ts';
import { pageDom } from './pageDom.ts';

pageDom();
const mapOf = (key: string) => {
  const r = loadMap(JSON.parse(readFileSync(new URL(`../../../maps/${key}.json`, import.meta.url), 'utf8')));
  if (!r.ok) throw new Error(`${key} did not load`);
  return r.map;
};
/** One with no enemies of its own, and one where they stand from the start. */
const [PLAIN, OWN] = [mapOf('sandgate'), mapOf('blackout')];

const setup = (over: Partial<MatchSetup> = {}): MatchSetup => ({ map: 'sandgate', mode: 'core.zombies', bots: 3, skill: 'normal', scoreLimit: 0, minutes: 10, ...over });
type Pick = { options: string[]; value: string; set: (v: string) => void };
const ui = { choice: ((options: [string, string][], value: string, set: (v: string) => void) => ({ options: options.map(([v]) => v), value, set })) as never };
const rows = (s: MatchSetup, offered = true, map = PLAIN) => waveRows(s, map, ui, (f) => f(s), offered).map((r) => ({ label: r.label, tip: r.tip, ...(r.control as unknown as Pick) }));

describe("Zombies' two choices", () => {
  it('without the switch nothing of them shows, and a setup that names one opens as Zombies', () => {
    expect([wavesOffered(''), wavesOffered('?test=1&holdout=0'), wavesOffered()]).toEqual([false, false, false]);
    for (const s of [setup(), setup({ enemies: 'soldiers' }), setup({ fall: 'turn' })]) {
      expect(rows(s, false)).toEqual([]);
      expect(offeredSetup(s, false)).toEqual(setup());
    }
    // (Every other setup is the very one it was.)
    const s = setup({ mode: 'core.tdm' });
    expect(offeredSetup(s, false)).toBe(s);
    expect(offeredSetup(null, false)).toBeNull();
    for (const m of MODES) expect(lineOf(m, false)).toBe(m.line);
  });

  it('with it: who comes and what a fall does; Turned asks only the second, and keeps the first for when it is off again', () => {
    expect(wavesOffered('?holdout=1')).toBe(true);
    const s = setup();
    expect(rows(s).map((r) => [r.label, r.options, r.value])).toEqual([['Enemies', ['zombies', 'soldiers', 'mixed'], 'zombies'], ['When you fall', ['wave', 'turn'], 'wave']]);
    rows(s)[0]!.set('soldiers');
    expect(s.enemies).toBe('soldiers');
    expect(offeredSetup(s, true)).toBe(s);
    rows(s)[1]!.set('turn');
    expect(rows(s).map((r) => [r.label, r.value])).toEqual([['When you fall', 'turn']]);
    expect(wavesWords(s).name).toBe('Turned');
    expect(endWords(s, 'Zombies')).toMatch(/after four minutes/);
    expect(endWords(setup(), 'Zombies')).toBe('Zombies ends through the mission, not a score or a clock.');
    rows(s)[0]!.set('wave');
    expect([s.fall, rows(s)[0]!.value]).toEqual([undefined, 'soldiers']);
    expect(rows(setup({ mode: 'core.coop' }))).toEqual([]);
    expect(MODES.filter((m) => lineOf(m, true) !== m.line).map((m) => m.mode)).toEqual(['core.zombies']);
  });

  it('a map with enemies of its own offers neither: one sentence says why, and a setup that names one plays as Zombies there', () => {
    const s = setup({ enemies: 'soldiers' });
    const on = waveRows(s, OWN, ui, (f) => f(s), true);
    expect(on.map((r) => [r.label, r.control.textContent])).toEqual([['Enemies', NO_WAVES]]);
    expect(rows(s, false, OWN)).toEqual([]);
    expect(rows(setup({ mode: 'core.coop' }), true, OWN)).toEqual([]);
    for (const over of [{ enemies: 'soldiers' }, { enemies: 'mixed' }, { fall: 'turn' }] as const) {
      expect(offeredSetup(setup(over), true, OWN)).toEqual(setup());
      expect(offeredSetup(setup(over), true, PLAIN)).toEqual(setup(over));
    }
  });
});
