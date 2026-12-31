import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES } from '@tiletrigger/shared';
import { Hud, OUT_THIS_ROUND, waitLabelOf } from '../src/game/hud.ts';

/** A HUD with only what setStatus touches. */
function bare() {
  const el = () => ({ textContent: '', hidden: true, own: false, classList: { toggle(this: unknown, _c: string, on: boolean) { banner.own = on; }, remove() { banner.own = false; } } });
  const banner = el();
  const hud = Object.assign(Object.create(Hud.prototype) as object, { banner, timer: el(), countdown: el(), countdownInfo: el(), goUntil: 0, waitLabel: 'Respawning…', bannerOwn: false }) as unknown as Hud;
  const says = (alive: boolean, newcomer: boolean) => (hud.setStatus('playing', 60, alive, null, null, null, newcomer), [banner.textContent, banner.own]);
  return { hud, banner, says };
}

describe('the line for whoever waits', () => {
  it('in a mode of rounds: out after a fall, joining at the next round without one', () => {
    const { hud, says } = bare();
    hud.waitLabel = OUT_THIS_ROUND;
    expect(says(false, false)).toEqual(['Out until the next round', true]);
    expect(says(false, true)).toEqual(['You join at the next round', true]);
    expect(says(true, true)).toEqual(['', false]);
  });

  it('elsewhere the same words for both', () => {
    const { hud, says } = bare();
    hud.waitLabel = waitLabelOf(DEFAULT_RULES['core.zombies']);
    expect(says(false, true)).toEqual(['Down: back at the next wave', true]);
    hud.waitLabel = waitLabelOf(DEFAULT_RULES['core.tdm']);
    expect(says(false, true)).toEqual(['Respawning…', true]);
  });

  it('a new match starts without your line of the last one, and without its final board', () => {
    const { banner, says } = bare();
    says(false, false);
    expect(banner.own).toBe(true);
    const off: string[] = [];
    // (Whatever else reset() clears, taken as it comes.)
    const any: unknown = new Proxy(() => any, { get: (_t, k) => (k === Symbol.toPrimitive ? () => '' : any), set: () => true });
    const known = { banner, bannerOwn: true, scoreboard: { hidden: false, parentElement: { classList: { remove: (...c: string[]) => void off.push(...c) } } } } as Record<PropertyKey, unknown>;
    const all = new Proxy(known, { get: (t, k) => (k in t ? t[k] : any), set: (t, k, v) => ((t[k] = v), true) });
    Hud.prototype.reset.call(all as unknown as Hud);
    expect([banner.own, known.bannerOwn]).toEqual([false, false]);
    expect(off).toEqual(['sb-up', 'sb-final']);
  });

  it("the match's end is everybody's line, not your own", () => {
    const { hud, banner, says } = bare();
    says(false, false);
    hud.setStatus('intermission', 10, false, 'Tide', null, 'flag');
    expect([banner.textContent, banner.own]).toEqual(['Tide wins the match on flag time', false]);
  });

  it('a draw says so; a page that came in after the end, and knows no result, says only that it is over', () => {
    const { hud, banner } = bare();
    hud.setStatus('intermission', 10, true, null, null, 'draw');
    expect(banner.textContent).toBe('Match over: a draw');
    hud.setStatus('intermission', 10, true, null);
    expect(banner.textContent).toBe('Match over');
  });
});
