import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CORE_PROPS, KIT_PROPS, loadMap, TICK_RATE, type MapEntity, type MapWeather, type Vec3 } from '@tiletrigger/shared';
import { SOUNDS, type PlayOptions } from '../src/audio/audio.ts';
import { BIRDS, CLOCK, clocksOf, FLAG, flagsOf, MAP_SOUND_IDS, MapSounds, treetopsOf } from '../src/game/mapSounds.ts';

/** docs/AUDIO.md, "Clocks, flags and birds": what a map's own things sound like. */
const prop = (model: string, x: number, y: number, z: number, o: object = {}) => ({ id: `p_${x}_${z}`, kind: 'prop', model, position: [x, y, z], yaw: 0, scale: 1, ...o }) as unknown as MapEntity;
const EAR: Vec3 = { x: 0, y: 1.6, z: 0 };
const FAIR: MapWeather = { fall: 'none', amount: 0, wind: 0.1, fog: 0 };

function player() {
  const played: { id: string; opts: PlayOptions }[] = [];
  const loops: { id: string; at?: Vec3; gain: number; on: boolean }[] = [];
  return {
    played,
    loops,
    play: (id: string, opts: PlayOptions = {}) => void played.push({ id, opts }),
    loop: (id: string, o: { at?: Vec3; gain?: number } = {}) => {
      const l = { id, at: o.at, gain: o.gain ?? 1, on: true };
      loops.push(l);
      return { set: (n: { gain?: number }) => void (l.gain = n.gain ?? l.gain), stop: () => void (l.on = false), id, get stopped() { return !l.on; } };
    },
  };
}
const campus = (entities: MapEntity[]) => ({ ambience: 'campus' as const, entities });

describe('a tower clock', () => {
  const tower = [prop('kit.sign.clock_face', 10, 15, 0), prop('kit.sign.clock_face', 14, 15, 4, { scale: 0.7 }), prop('kit.sign.clock_face', 6, 15, 4)];
  it('is one clock for all its faces; a small one on a wall indoors is none', () => {
    expect(clocksOf([...tower, prop('kit.sign.clock_face', 90, 3, 0, { scale: 0.34 })])).toEqual([{ x: 10, y: 15, z: 8 / 3 }]);
    expect(clocksOf([...tower, prop('kit.sign.clock_face', 90, 12, 0)])).toHaveLength(2);
  });

  it("chimes as its time comes round in the match, the same four notes for everyone, and never on joining or when the clock jumps", () => {
    const a = player();
    const b = player();
    const one = new MapSounds(a, campus(tower));
    const two = new MapSounds(b, campus(tower));
    const at = (s: number) => Math.round(s * TICK_RATE);
    const run = (m: MapSounds, from: number, to: number, step: number) => {
      for (let s = from; s <= to; s += step) m.update(at(s), EAR, FAIR, false, 0, s * 1000);
    };
    // One was there from the start, two joins at 100 s and draws at another rate.
    run(one, 0, CLOCK.every * 2 + 5, 1 / 16);
    run(two, 100, CLOCK.every * 2 + 5, 1 / 7);
    const notes = (p: ReturnType<typeof player>) => p.played.filter((x) => x.id === CLOCK.sound).map((x) => [x.opts.rate, x.opts.delay]);
    expect(notes(a)).toHaveLength(8);
    expect(notes(b)).toEqual(notes(a));
    expect(one.counts.chimes).toBe(2);
    // (The two quarters are not the same tune.)
    expect(notes(a).slice(0, 4)).not.toEqual(notes(a).slice(4));
    expect(a.played[0]!.opts.at).toEqual({ x: 10, y: 15, z: 8 / 3 });
    // A new match starts its clock again, a jump back or far on: no chime.
    a.played.length = 0;
    one.update(at(3), EAR, FAIR, false, 0, 900_000);
    one.update(at(CLOCK.every * 4 + 1), EAR, FAIR, false, 0, 900_100);
    one.update(null, EAR, FAIR, false, 0, 900_200);
    expect(a.played.filter((x) => x.id === CLOCK.sound)).toEqual([]);
  });

  it("keeps quiet as a match begins: what is drawn lies a little before the first tick, and passing it isn't a quarter", () => {
    const a = player();
    const one = new MapSounds(a, campus(tower));
    for (const tick of [-6, -3.5, -0.2, 0, 1.5, 4]) one.update(tick, EAR, FAIR, false, 0, 1000 + tick * 16);
    expect([a.played.filter((x) => x.id === CLOCK.sound), one.counts.chimes]).toEqual([[], 0]);
    // The first quarter comes in its time.
    one.update(CLOCK.every * TICK_RATE + 1, EAR, FAIR, false, 0, CLOCK.every * 1000);
    expect(one.counts.chimes).toBe(1);
  });

  it('is no louder under the tower than from across the green', () => {
    // (The far range halves with each doubling from 6 m on: audio/ears.ts.)
    const heard = (metres: number) => {
      const a = player();
      const m = new MapSounds(a, campus([prop('kit.sign.clock_face', metres, 1.6, 0)]));
      m.update(CLOCK.every * TICK_RATE - 1, EAR, FAIR, false, 0, 0);
      m.update(CLOCK.every * TICK_RATE, EAR, FAIR, false, 0, 16);
      return a.played[0]!.opts.gain! * Math.min(1, 6 / metres);
    };
    for (const near of [8, 15, 30]) expect(heard(near)).toBeCloseTo(heard(CLOCK.near), 6);
    expect(heard(100)).toBeLessThan(heard(CLOCK.near));
  });

  it('is fainter and dull indoors', () => {
    const a = player();
    const m = new MapSounds(a, campus(tower));
    m.update(CLOCK.every * TICK_RATE - 1, EAR, FAIR, false, 1, 0);
    m.update(CLOCK.every * TICK_RATE, EAR, FAIR, false, 1, 16);
    expect(a.played).toHaveLength(4);
    for (const p of a.played) {
      expect(p.opts.gain).toBeLessThan(0.4);
      expect(p.opts.muffle).toBe(true);
    }
  });
});

describe('a flag', () => {
  it('has its wind whichever pole we draw it on: every piece named for a flag flies one, or hangs still on purpose', () => {
    // (Hung in a row under a hall's ceiling, indoors.)
    const still = ['kit.board.flags'];
    const flags = [...new Set([...CORE_PROPS, ...KIT_PROPS].filter((p) => /flag/i.test(`${p.id} ${p.displayName}`) && !/net/i.test(p.displayName)).map((p) => p.id))].filter((id) => !still.includes(id));
    expect(flags).toContain('kit.oddments.flag');
    expect(flags.filter((id) => !flagsOf([prop(id, 0, 0, 0)]).length)).toEqual([]);
  });

  it("flaps at the top of its pole while an ear is near, the two nearest at once, harder in the wind", () => {
    const poles = [prop('kit.monument.flagpole', 6, 1, 0, { scale: 0.5 }), prop('kit.monument.flagpole', 12, 0, 0), prop('kit.monument.flagpole', 20, 0, 0), prop('kit.monument.flagpole', 200, 0, 0)];
    expect(flagsOf(poles)[0]).toEqual({ x: 6, y: 1 + 12.6 / 2, z: 0 });
    const a = player();
    const m = new MapSounds(a, campus(poles));
    m.update(0, EAR, FAIR, false, 0, 0);
    expect(a.loops.map((l) => l.at!.x)).toEqual([6, 12]);
    const calm = a.loops[0]!.gain;
    m.update(0, EAR, { ...FAIR, wind: 0.9 }, false, 0, 100);
    expect(a.loops[0]!.gain).toBeGreaterThan(calm);
    // Split screen: the other player stands by the far one.
    m.update(0, [EAR, { x: 200, y: 1.6, z: 5 }], FAIR, false, 0, 200);
    expect(a.loops.filter((l) => l.on).map((l) => l.at!.x).sort((x, y) => x - y)).toEqual([6, 200]);
    m.update(0, { x: 0, y: 1.6, z: 300 }, FAIR, false, 0, 300);
    expect(a.loops.every((l) => !l.on)).toBe(true);
  });
});

describe('birds', () => {
  const trees = [20, 30, 40].map((x) => prop('env.broadleaf.oak', x, 0, 0));
  /** Lets `seconds` pass at 20 frames a second from `from` (s). */
  const pass = (m: MapSounds, from: number, seconds: number, w: MapWeather = FAIR, night = false) => {
    for (let k = 0; k < seconds * 20; k++) m.update(null, EAR, w, night, 0, (from + k / 20) * 1000);
  };
  const random = (seed = 7) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  it('call now and then from the treetops near by, one bird at a time, a minute with a handful of calls', () => {
    const a = player();
    const m = new MapSounds(a, campus(trees), random());
    pass(m, 0, 600);
    const tops = treetopsOf(trees);
    expect(tops[0]!.y).toBeGreaterThan(4);
    expect(a.played.length).toBeGreaterThan(40);
    expect(a.played.length).toBeLessThan(130);
    for (const p of a.played) {
      expect(BIRDS.sounds).toContain(p.id);
      expect(tops).toContainEqual(p.opts.at);
    }
    expect(new Set(a.played.map((p) => p.id)).size).toBe(BIRDS.sounds.length);
  });

  it('none at night, in the rain or a gale, on a map without the bed of a campus, or with no tree in reach', () => {
    const silent = (map: ReturnType<typeof campus> | { ambience: 'city'; entities: MapEntity[] }, w = FAIR, night = false) => {
      const a = player();
      pass(new MapSounds(a, map, random()), 0, 120, w, night);
      return a.played.length === 0;
    };
    expect(silent(campus(trees))).toBe(false);
    expect(silent(campus(trees), FAIR, true)).toBe(true);
    expect(silent(campus(trees), { ...FAIR, fall: 'rain', amount: 0.6 })).toBe(true);
    expect(silent(campus(trees), { ...FAIR, wind: 0.8 })).toBe(true);
    expect(silent({ ambience: 'city', entities: trees })).toBe(true);
    expect(silent(campus([prop('env.broadleaf.oak', 200, 0, 0), prop('env.shrub.laurel', 20, 0, 0)]))).toBe(true);
  });

  it('fall silent after a shot near you, and sing again when it has been quiet for a while; a far one leaves them be', () => {
    const a = player();
    const m = new MapSounds(a, campus(trees), random());
    let t = 0;
    for (; t < 300; t += 4) {
      m.shot({ x: 5, y: 1.5, z: 5 }, EAR, t * 1000);
      pass(m, t, 4);
    }
    expect(a.played).toEqual([]);
    for (; t < 600; t += 4) {
      m.shot({ x: -150, y: 1.5, z: 5 }, EAR, t * 1000);
      pass(m, t, 4);
    }
    expect(a.played.length).toBeGreaterThan(10);
    expect(a.played.length).toBeLessThan(80);
  });
});

describe("St. Jasper's", () => {
  const r = loadMap(readFileSync(new URL('../../../maps/st_johns.json', import.meta.url), 'utf8'));
  if (!r.ok) throw new Error("St. Jasper's failed to load");
  it("has its tower clock, its flag and its trees; every sound is in the manifest, loaded with the map alone, and has no caption", async () => {
    const { captionRule } = await import('../src/game/soundCaptions.ts');
    const m = new MapSounds(player(), r.map);
    expect(m.clocks).toHaveLength(1);
    expect(m.clocks[0]!.y).toBeGreaterThan(8);
    expect(m.flags.length).toBeGreaterThanOrEqual(1);
    expect(m.trees.length).toBeGreaterThan(100);
    expect(m.ids).toEqual(MAP_SOUND_IDS);
    for (const id of m.ids) {
      expect((SOUNDS as Record<string, { lazy?: boolean }>)[id]?.lazy, id).toBe(true);
      expect(captionRule(id), id).toBe(-1);
    }
  });
});
