import { ambienceFor, envVariant, getEnvSpecies, isEnvModel, TICK_RATE, type AmbienceSource, type MapEntity, type MapWeather, type Vec3 } from '@tiletrigger/shared';
import type { PlayOptions } from '../audio/audio.ts';
import { earReach, LoopSet, sharedIndoor, type LoopPlayer } from './loopAudio.ts';

/**
 * What a map's own things sound like (docs/AUDIO.md, "Clocks, flags and birds"): a tower clock chimes, a flag flaps on
 * its pole, birds call from the trees. By the pieces that stand on the map, not by the map: put a clock face on a tower
 * in MapMaker and it chimes. Sound only, on this screen alone; quiet enough to leave steps, shots and voices alone.
 */
export interface MapSoundPlayer extends LoopPlayer {
  play(id: string, opts?: PlayOptions): void;
}

/** The clock's face. */
const CLOCK_FACE = 'kit.sign.clock_face';
export const CLOCK = {
  /** A tower's face is at least this big (of the piece's 1); a small one on a wall indoors doesn't chime. */
  leastScale: 0.6,
  /** Faces this near (m) to each other are one clock, its bell in their middle. */
  one: 14,
  /** It chimes this often in the match's own time (s), so everyone hears it at once: three or four times a match. */
  every: 150,
  /** Between two notes (s). */
  beat: 0.95,
  /** Nearer than this (m) it gets no louder: under the tower a chime must not cover steps (docs/AUDIO.md). */
  near: 40,
  sound: 'place.clock',
} as const;
/** The four quarters' changes on four bells (the Westminster quarters, 1793), as rates of the one recording: E above, D, C, G below. */
const BELLS = [1.26, 1.122, 1, 0.749] as const;
const QUARTERS: readonly (readonly number[])[] = [
  [0, 1, 2, 3],
  [2, 0, 1, 3],
  [2, 1, 0, 2],
  [3, 1, 0, 2],
];

/** Poles with a flag on them, and how high up it flies (m, at scale 1). */
const FLAGS: Readonly<Record<string, number>> = { 'kit.monument.flagpole': 12.6, 'prop.flag': 3.2, 'kit.oddments.flag': 3.2, 'prop.so_flagpole': 7.2 };
export const FLAG = { sound: 'loop.flag', reach: 34, most: 2 } as const;

/** Birds: on a map with the campus's bed, by day, in fair weather. */
export const BIRDS = {
  beds: new Set(['campus']) as ReadonlySet<string>,
  sounds: ['place.bird.cardinal', 'place.bird.chickadee', 'place.bird.titmouse', 'place.bird.sparrow'],
  /** The tree one calls from: this near and this far (m). */
  near: 12,
  far: 48,
  /** Between one bird and the next (s), and a bird's own calls: how many, and how far apart. */
  pause: [6, 15],
  calls: [1, 3],
  again: [2.6, 4.2],
  /** They keep quiet this long (s) after a shot or a blast this near (m) to you or to their tree. */
  hush: 9,
  hushNear: 40,
  /** No bird sings in more rain or snow, or wind, than this. */
  weather: 0.35,
} as const;

/** Every sound a map's own things can play (`lazy` in content/sounds.json: loaded with a map that has them). */
export const MAP_SOUND_IDS: readonly string[] = [CLOCK.sound, FLAG.sound, ...BIRDS.sounds];

/** What is left of them under a roof. */
const INDOORS_LEFT = 0.25;

/** The clocks of a map: one place for each cluster of faces. */
export function clocksOf(entities: readonly MapEntity[]): Vec3[] {
  const groups: Vec3[][] = [];
  for (const e of entities) {
    if (e.kind !== 'prop' || e.model !== CLOCK_FACE || (e.scale ?? 1) < CLOCK.leastScale) continue;
    const at = { x: e.position[0], y: e.position[1], z: e.position[2] };
    const g = groups.find((o) => o.some((p) => Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z) < CLOCK.one));
    if (g) g.push(at);
    else groups.push([at]);
  }
  return groups.map((g) => ({ x: mean(g.map((p) => p.x)), y: mean(g.map((p) => p.y)), z: mean(g.map((p) => p.z)) }));
}
const mean = (v: readonly number[]): number => v.reduce((a, b) => a + b, 0) / v.length;

/** Where a map's flags fly. */
export function flagsOf(entities: readonly MapEntity[]): Vec3[] {
  return entities.flatMap((e) => {
    const up = e.kind === 'prop' ? FLAGS[e.model] : undefined;
    return up !== undefined && e.kind === 'prop' ? [{ x: e.position[0], y: e.position[1] + up * (e.scale ?? 1), z: e.position[2] }] : [];
  });
}

/** A map's treetops (two thirds up each tree). */
export function treetopsOf(entities: readonly MapEntity[]): Vec3[] {
  return entities.flatMap((e) => {
    if (e.kind !== 'prop' || !isEnvModel(e.model)) return [];
    const s = getEnvSpecies(e.model);
    if (s?.category !== 'tree') return [];
    return [{ x: e.position[0], y: e.position[1] + envVariant(s, e.variant).size[1] * e.scale * 0.66, z: e.position[2] }];
  });
}

interface Bird {
  at: Vec3;
  sound: string;
  left: number;
  next: number;
}

export class MapSounds {
  private readonly loops: LoopSet;
  readonly clocks: Vec3[];
  readonly flags: Vec3[];
  readonly trees: Vec3[];
  private chimed: number | null = null;
  private bird: Bird | null = null;
  private nextBird = 0;
  private quietUntil = 0;
  /** What it played last (tests, the e2e flow). */
  readonly counts = { chimes: 0, calls: 0 };

  constructor(
    private readonly audio: MapSoundPlayer,
    map: AmbienceSource & { entities: readonly MapEntity[] },
    private readonly random: () => number = Math.random,
  ) {
    this.loops = new LoopSet(audio);
    this.clocks = clocksOf(map.entities);
    this.flags = flagsOf(map.entities);
    // (The day's bed: at night, or in a day cycle's, they only keep quiet.)
    const bed = ambienceFor({ ambience: map.ambience, classicStructure: map.classicStructure, backdrop: map.backdrop, timeOfDay: 12 });
    this.trees = bed && BIRDS.beds.has(bed) ? treetopsOf(map.entities) : [];
  }

  /** The sounds this map plays (to load with the match). */
  get ids(): string[] {
    return [...(this.clocks.length ? [CLOCK.sound] : []), ...(this.flags.length ? [FLAG.sound] : []), ...(this.trees.length ? BIRDS.sounds : [])];
  }

  /**
   * `tick`: the match's (null before it is known); `ears`: every local player's; `night`: whether it is dark out;
   * `indoor`: the listener's indoor level, or every view's; `now`: ms.
   */
  update(tick: number | null, ears: Vec3 | readonly Vec3[], w: MapWeather | null | undefined, night: boolean, indoor: number | readonly number[], now: number): void {
    const open = 1 - sharedIndoor(indoor) * (1 - INDOORS_LEFT);
    this.chime(tick, ears, open);
    this.fly(ears, w, open, now);
    if (this.trees.length) this.sing(ears, w, night, open, now);
  }

  /** A shot or a blast at `at`: birds near it (or you, near it) fall silent for a while. */
  shot(at: Vec3, ears: Vec3 | readonly Vec3[], now: number): void {
    if (!this.trees.length) return;
    if (earReach(at, ears) > BIRDS.hushNear && !(this.bird && earReach(at, this.bird.at) <= BIRDS.hushNear)) return;
    this.quietUntil = now + BIRDS.hush * 1000;
    this.bird = null;
  }

  stop(): void {
    this.loops.stop(0.5);
    this.bird = null;
  }

  private chime(tick: number | null, ears: Vec3 | readonly Vec3[], open: number): void {
    if (tick === null || !this.clocks.length) return;
    const n = Math.floor(tick / (CLOCK.every * TICK_RATE));
    const was = this.chimed;
    this.chimed = n;
    // (Not on joining, nor when the clock jumps: only as it comes round. Nor at a match's first tick: what is drawn lies a
    // little before it, so the clock passes nought there, which is no quarter.)
    if (was === null || n !== was + 1 || n < 1) return;
    this.counts.chimes++;
    const change = QUARTERS[(n - 1) % QUARTERS.length]!;
    for (const at of this.clocks) {
      const gain = open * Math.min(1, earReach(at, ears) / CLOCK.near);
      change.forEach((bell, k) => this.audio.play(CLOCK.sound, { at, rate: BELLS[bell]!, delay: k * CLOCK.beat, gain, ...(open < 0.7 ? { muffle: true } : {}) }));
    }
  }

  private fly(ears: Vec3 | readonly Vec3[], w: MapWeather | null | undefined, open: number, now: number): void {
    if (!this.flags.length) return;
    const near = this.flags
      .map((at, k) => ({ at, k, d: earReach(at, ears) }))
      .filter((f) => f.d <= FLAG.reach)
      .sort((a, b) => a.d - b.d)
      .slice(0, FLAG.most);
    // It flaps harder and quicker in the wind.
    const wind = Math.max(0, Math.min(1, w?.wind ?? 0));
    this.loops.sync(new Map(near.map((f) => [`flag${f.k}`, { id: FLAG.sound, at: f.at, gain: open * (0.75 + 0.5 * wind), rate: 0.94 + 0.2 * wind, fadeIn: 0.6 }])), now);
  }

  private sing(ears: Vec3 | readonly Vec3[], w: MapWeather | null | undefined, night: boolean, open: number, now: number): void {
    if (night || now < this.quietUntil || (w && (Math.max(w.fall === 'none' ? 0 : w.amount, w.wind) > BIRDS.weather))) {
      this.bird = null;
      return;
    }
    const between = (r: readonly number[]) => r[0]! + (r[1]! - r[0]!) * this.random();
    if (!this.nextBird) this.nextBird = now + between(BIRDS.pause) * 500;
    if (!this.bird) {
      if (now < this.nextBird) return;
      this.nextBird = now + between(BIRDS.pause) * 1000;
      const some = this.trees.filter((t) => {
        const d = earReach(t, ears);
        return d >= BIRDS.near && d <= BIRDS.far;
      });
      if (!some.length) return;
      const pick = <T>(of: readonly T[]): T => of[Math.min(of.length - 1, Math.floor(this.random() * of.length))]!;
      this.bird = { at: pick(some), sound: pick(BIRDS.sounds), left: Math.round(between(BIRDS.calls)), next: now };
    }
    const b = this.bird;
    if (now < b.next) return;
    this.counts.calls++;
    this.audio.play(b.sound, { at: b.at, gain: open, ...(open < 0.7 ? { muffle: true } : {}) });
    b.next = now + between(BIRDS.again) * 1000;
    if (--b.left > 0) return;
    this.bird = null;
    this.nextBird = b.next + between(BIRDS.pause) * 1000;
  }
}
