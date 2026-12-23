import { describe, expect, it } from 'vitest';
import { Hud, OUT_THIS_ROUND, waitLabelOf } from '../src/game/hud.ts';

/** A HUD with only what setStatus touches. */
function bare() {
  const el = () => ({ textContent: '', hidden: true, own: false, classList: { toggle(this: unknown, _c: string, on: boolean) { banner.own = on; } } });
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
    hud.waitLabel = waitLabelOf('core.zombies');
    expect(says(false, true)).toEqual(['Down: back at the next wave', true]);
    hud.waitLabel = waitLabelOf('core.tdm');
    expect(says(false, true)).toEqual(['Respawning…', true]);
  });

  it("the match's end is everybody's line, not your own", () => {
    const { hud, banner, says } = bare();
    says(false, false);
    hud.setStatus('intermission', 10, false, 'Tide', null, 'flag');
    expect([banner.textContent, banner.own]).toEqual(['Tide wins the match on flag time', false]);
  });
});
