import { describe, expect, it } from 'vitest';
import type { GameEvent } from '@tiletrigger/shared';
import type { AudioSystem, PlayOptions } from '../src/audio/audio.ts';
import { SessionAudio } from '../src/game/sessionAudio.ts';

/**
 * BT04-P fix 1: a projectile whose shooter has left the match (or changed team) since it was fired, thrown or laid
 * lands for nobody, and its events name no shooter (`s` -1, as a bullet's `impact` does; docs/GAME_MODES.md, "A round
 * in flight is its shooter's"). The page hears it as anyone's: its sounds, no hit sound for whoever plays here.
 */
const heard = () => {
  const played: { id: string; opts: PlayOptions }[] = [];
  const audio = { play: (id: string, opts: PlayOptions = {}) => played.push({ id, opts: { ...opts } }) } as unknown as AudioSystem;
  // This page plays slot 0.
  return { played, sfx: new SessionAudio(audio, () => 0) };
};
const hitSounds = (played: { id: string }[]) => played.filter((p) => p.id.startsWith('ui.hit'));

const events = (s: number): GameEvent[] => [
  { e: 'knock', s, t: 2 },
  { e: 'land', s, w: 'core.blaster_x42', v: 0, from: [0, 1, 0], to: [0, 1, 10], hit: 2 },
  { e: 'land', s, w: 'core.blaster_x42', v: 0, from: [0, 1, 0], to: [0, 1, 10], hit: null, b: 1 },
  { e: 'bounce', s, w: 'core.frag', p: [0, 0, 5], n: 6 },
  { e: 'float', s, p: [0, 0, 5], t: [2], n: 90, h: 3 },
  { e: 'float', s, p: [0, 0, 5], t: [], n: 0, h: 0, pop: 1 },
  { e: 'explode', s, p: [0, 0, 5], r: 4, w: 'core.mine' },
];

describe("a projectile's events with no shooter (s -1)", () => {
  it('control: your own disc knocking someone is your hit sound', () => {
    const { played, sfx } = heard();
    sfx.event({ e: 'knock', s: 0, t: 2 }, () => [], 0);
    sfx.settle(0);
    expect(hitSounds(played).map((p) => p.id)).toEqual(['ui.hit']);
  });

  it('land, bounce, float, knock and explode with s -1 play their sounds, and no hit sound for the one playing here', () => {
    const { played, sfx } = heard();
    for (const ev of events(-1)) expect(() => sfx.event(ev, () => [], 0)).not.toThrow();
    sfx.settle(0);
    expect(played.length).toBeGreaterThan(0);
    expect(hitSounds(played)).toEqual([]);
    // (Captions name the sound's maker: -1 is nobody on this page, never "yours".)
    expect(played.filter((p) => p.opts.by !== undefined).every((p) => p.opts.by === -1)).toBe(true);
  });

  it('a kill with no killer after a blast of nobody\'s: no hit sound, no crash', () => {
    const { played, sfx } = heard();
    sfx.event({ e: 'explode', s: -1, p: [0, 0, 5], r: 4, w: 'core.mine' }, () => [], 0);
    expect(() => sfx.event({ e: 'kill', killer: null, victim: 2, weapon: 'core.mine' } as GameEvent, () => [], 0)).not.toThrow();
    sfx.settle(0);
    expect(hitSounds(played)).toEqual([]);
  });
});
