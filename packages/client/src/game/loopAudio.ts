import {
  CORE_WEAPONS,
  PROJECTILE_VISUALS,
  THROWABLE_DEFS,
  ZONE_KINDS,
  activeSoundOf,
  activeSoundUse,
  ambienceFor,
  indoorAmbienceFor,
  type IndoorAmbienceChoice,
  zoneActiveSound,
  type AmbienceSource,
  type MapWeather,
  type Vec3,
  type ZoneKind,
  type ZoneSnapshot,
} from '@tiletrigger/shared';
import type { LoopHandle } from '../audio/audio.ts';

/**
 * The game's looping sounds (sound pass 2, docs/AUDIO.md "Active sounds", "Engines", "Ambience beds"): what a fire, a
 * gas cloud, a gravity field or a burning flare sounds like while it lasts (each weapon's or throwable's active sound,
 * the Weapon Manager's Active slot), the vehicles' recorded engines, and the map's ambience bed. Each plays as one
 * seamless loop (AudioSystem.loop) that is moved, levelled and pitched every frame and faded out when it ends.
 */
export interface LoopPlayer {
  loop(id: string, opts?: { at?: Vec3; gain?: number; rate?: number; fadeIn?: number }): LoopHandle | null;
  /** Tell Sound captions a steady sound is still going (AudioSystem.note). */
  note?(id: string, at?: Vec3): void;
}

/** Zones and flares heard at once (the nearest), and how far (m). */
export const ACTIVE_MAX = 6;
export const ACTIVE_REACH = 45;
/** A steady loop's caption is refreshed this often (ms). */
const NOTE_MS = 900;

/** Every active sound something in the game can play (loaded with a match: they are `lazy` in content/sounds.json). */
export function activeSoundIds(): Set<string> {
  const out = new Set<string>();
  for (const k of ZONE_KINDS) {
    const s = zoneActiveSound(k, 0);
    if (s) out.add(s);
  }
  // The default for what lies burning (a throwable or weapon with no pick of its own), as the zone kinds' defaults.
  const lyingDefault = activeSoundOf(undefined, 'lying');
  if (lyingDefault) out.add(lyingDefault);
  for (const w of Object.values(CORE_WEAPONS)) {
    const s = activeSoundOf(w.view.activeSound, activeSoundUse(w.projectile, w.alt?.projectile));
    if (s) out.add(s);
  }
  for (const t of Object.values(THROWABLE_DEFS)) {
    const s = activeSoundOf(t.activeSound, activeSoundUse(t.projectile));
    if (s) out.add(s);
  }
  return out;
}

let lying: Map<number, string> | null = null;
/**
 * Projectiles that burn where they lie and leave no zone (the Airstrike Flare), by their look (a snapshot's projectile
 * visual): their maker's active sound. Only a look one maker uses alone, so the sound can't be someone else's.
 */
export function lyingSounds(): Map<number, string> {
  if (lying) return lying;
  const byVisual = new Map<string, (string | null)[]>();
  const add = (visual: string, s: string | null) => byVisual.set(visual, [...(byVisual.get(visual) ?? []), s]);
  for (const w of Object.values(CORE_WEAPONS)) {
    if (!w.projectile) continue;
    const use = activeSoundUse(w.projectile, w.alt?.projectile);
    add(w.projectile.visual, use === 'lying' ? activeSoundOf(w.view.activeSound, use) : null);
  }
  for (const t of Object.values(THROWABLE_DEFS)) {
    const use = activeSoundUse(t.projectile);
    add(t.projectile.visual, use === 'lying' ? activeSoundOf(t.activeSound, use) : null);
  }
  lying = new Map();
  for (const [visual, sounds] of byVisual) if (sounds.length === 1 && sounds[0]) lying.set(PROJECTILE_VISUALS.indexOf(visual as never), sounds[0]);
  return lying;
}

interface Playing {
  id: string;
  h: LoopHandle | null;
  noted: number;
  /** Started positioned (a world loop) or round you. */
  positioned: boolean;
}

/** One loop per key: started when wanted (retried until it can play), set each frame, faded out when no longer wanted. */
export class LoopSet {
  readonly playing = new Map<string, Playing>();
  constructor(private readonly audio: LoopPlayer) {}

  /** `want`: key -> what should play there this frame. */
  sync(want: ReadonlyMap<string, { id: string; at?: Vec3; gain: number; rate?: number; fadeIn?: number }>, now: number, fadeOut = 0.4): void {
    for (const [key, p] of this.playing) {
      const w = want.get(key);
      if (w && w.id === p.id && !!w.at === p.positioned) continue;
      p.h?.stop(fadeOut);
      this.playing.delete(key);
    }
    for (const [key, w] of want) {
      let p = this.playing.get(key);
      if (!p) {
        p = { id: w.id, h: null, noted: 0, positioned: !!w.at };
        this.playing.set(key, p);
      }
      if (!p.h || p.h.stopped) {
        p.h = this.audio.loop(w.id, { ...(w.at ? { at: w.at } : {}), gain: w.gain, rate: w.rate ?? 1, fadeIn: w.fadeIn ?? 0.3 });
        if (p.h) p.noted = now;
        continue;
      }
      p.h.set({ ...(w.at ? { at: w.at } : {}), gain: w.gain, ...(w.rate !== undefined ? { rate: w.rate } : {}) });
      if (this.audio.note && now - p.noted >= NOTE_MS) {
        p.noted = now;
        this.audio.note(w.id, w.at);
      }
    }
  }

  stop(fade = 0.3): void {
    for (const p of this.playing.values()) p.h?.stop(fade);
    this.playing.clear();
  }
}

/**
 * Metres from `at` to the ear: the listener's place, or on a shared screen (split screen: one pair of speakers) the
 * nearest of every local player's.
 */
export function earReach(at: Vec3, ear: Vec3 | readonly Vec3[]): number {
  if (!Array.isArray(ear)) {
    const e = ear as Vec3;
    return Math.hypot(at.x - e.x, at.y - e.y, at.z - e.z);
  }
  let d = Infinity;
  for (const e of ear as readonly Vec3[]) d = Math.min(d, Math.hypot(at.x - e.x, at.y - e.y, at.z - e.z));
  return d;
}

/** A snapshot projectile as the interpolator gives it: x, y, z, visual, (owner). */
export type ShellSample = readonly [number, number, number, number, number?];

/**
 * Active sounds: a loop at each of the nearest ACTIVE_MAX zones (ZoneSnapshot, with its maker: zoneActiveSound) and
 * flares lying burning (lyingSounds), within ACTIVE_REACH of the ear. A zone's loop fades with its last half second.
 */
export class ActiveSounds {
  private readonly loops: LoopSet;
  constructor(audio: LoopPlayer) {
    this.loops = new LoopSet(audio);
  }

  get count(): number {
    return this.loops.playing.size;
  }

  update(zones: readonly ZoneSnapshot[] | undefined, shells: ReadonlyMap<number, ShellSample> | undefined, ear: Vec3 | readonly Vec3[], now: number): void {
    const near: { key: string; id: string; at: Vec3; d: number; gain: number }[] = [];
    for (const z of zones ?? []) {
      const kind = ZONE_KINDS[z[0]] as ZoneKind | undefined;
      if (!kind) continue;
      const id = zoneActiveSound(kind, z[6]);
      if (!id) continue;
      const at = { x: z[1], y: z[2] + (kind === 'singularity' ? 0 : 0.3), z: z[3] };
      const d = earReach(at, ear);
      if (d > ACTIVE_REACH) continue;
      const size = kind === 'fire' ? Math.min(1.25, Math.max(0.6, z[4] / 3)) : 1;
      near.push({ key: `z${z[0]}:${Math.round(z[1] * 10)}:${Math.round(z[3] * 10)}`, id, at, d, gain: size * Math.min(1, Math.max(0, z[5]) / 0.5) });
    }
    if (shells?.size) {
      const sounds = lyingSounds();
      for (const [pid, s] of shells) {
        const id = sounds.get(s[3]);
        if (!id) continue;
        const at = { x: s[0], y: s[1], z: s[2] };
        const d = earReach(at, ear);
        if (d <= ACTIVE_REACH) near.push({ key: `p${pid}`, id, at, d, gain: 1 });
      }
    }
    near.sort((a, b) => a.d - b.d);
    const want = new Map<string, { id: string; at: Vec3; gain: number; fadeIn: number }>();
    for (const n of near.slice(0, ACTIVE_MAX)) want.set(n.key, { id: n.id, at: n.at, gain: n.gain, fadeIn: n.id === 'loop.pull' ? 0.15 : 0.35 });
    this.loops.sync(want, now);
  }

  stop(): void {
    this.loops.stop(0.2);
  }
}

/** What the engines read of a mount (game/mountState.ts ClientMount). */
export interface EngineMount {
  index: number;
  alive: boolean;
  /** Switched off by an EMP: it winds down, and starts again with its power. */
  off?: boolean;
  seats: readonly number[];
  vel: Vec3;
  shown: { pos: Vec3 };
  def: { kind: string; turret?: unknown; vehicle?: { fly?: unknown; hover?: boolean; maxSpeed?: number; mass?: number } };
}

export type EngineSound = 'vehicle.engine.car' | 'vehicle.engine.heavy' | 'vehicle.engine.hover' | 'vehicle.engine.flyer';
export const ENGINE_SOUNDS: readonly EngineSound[] = ['vehicle.engine.car', 'vehicle.engine.heavy', 'vehicle.engine.hover', 'vehicle.engine.flyer'];

/** A vehicle's engine: flyers a jet's roar, hover craft a turbine's hum, tanks and the heavy trucks a diesel, the rest a car's. */
export function engineSoundOf(def: EngineMount['def']): EngineSound {
  const v = def.vehicle;
  if (v?.fly) return 'vehicle.engine.flyer';
  if (v?.hover) return 'vehicle.engine.hover';
  if (def.turret || (v?.mass ?? 0) >= 3) return 'vehicle.engine.heavy';
  return 'vehicle.engine.car';
}

/** Pitch and level of an engine at a share of its top speed (0-1): each recording climbs from its idle. */
export function engineVoice(sound: EngineSound, pace: number): { rate: number; gain: number } {
  const p = Math.max(0, Math.min(1, pace));
  const [lo, span] = sound === 'vehicle.engine.heavy' ? [0.8, 0.45] : sound === 'vehicle.engine.flyer' ? [0.9, 0.35] : sound === 'vehicle.engine.hover' ? [0.9, 0.5] : [0.85, 0.6];
  return { rate: lo + p * span, gain: 0.6 + p * 0.5 };
}

/** How many others' engines are heard (the nearest) and how far (m). */
export const ENGINE_OTHERS = 2;
export const ENGINE_REACH = 60;

/**
 * Vehicle engines (recorded loops; sound pass 2): each living vehicle anyone rides runs its engine loop, pitched and
 * levelled by its speed. Yours is round you; the nearest ENGINE_OTHERS others come from where they are. On a shared
 * screen `mine` lists every local rider's vehicle (each is round its riders) and `ear` every local player's place.
 */
export class EngineSounds {
  private readonly loops: LoopSet;
  constructor(audio: LoopPlayer) {
    this.loops = new LoopSet(audio);
  }

  get count(): number {
    return this.loops.playing.size;
  }

  update(mounts: Iterable<EngineMount>, mine: number | readonly number[] | null, ear: Vec3 | readonly Vec3[], now: number): void {
    const own = (i: number) => (typeof mine === 'number' ? i === mine : !!mine && mine.includes(i));
    const running: { m: EngineMount; d: number }[] = [];
    let owned = 0;
    for (const m of mounts) {
      if (!m.alive || m.off || m.def.kind !== 'vehicle' || !m.seats.some((s) => s >= 0)) continue;
      const d = own(m.index) ? -1 : earReach(m.shown.pos, ear);
      if (d < 0) owned++;
      if (d <= ENGINE_REACH) running.push({ m, d });
    }
    running.sort((a, b) => a.d - b.d);
    const want = new Map<string, { id: string; at?: Vec3; gain: number; rate: number; fadeIn: number }>();
    // (Yours on top of the others': one, or on a shared screen each local rider's vehicle that runs.)
    for (const { m, d } of running.slice(0, ENGINE_OTHERS + (typeof mine === 'number' ? 1 : mine ? owned : 0))) {
      const id = engineSoundOf(m.def);
      const pace = Math.hypot(m.vel.x, m.vel.z) / (m.def.vehicle?.maxSpeed || 25);
      const { rate, gain } = engineVoice(id, pace);
      // Yours (unpositioned) and someone else's are different loops: getting in starts yours afresh.
      want.set(`${m.index}${d < 0 ? 'me' : ''}`, { id, ...(d < 0 ? {} : { at: { x: m.shown.pos.x, y: m.shown.pos.y + 0.6, z: m.shown.pos.z } }), gain: d < 0 ? gain * 0.8 : gain, rate, fadeIn: 0.4 });
    }
    this.loops.sync(want, now, 0.6);
  }

  stop(): void {
    this.loops.stop(0.3);
  }
}

/**
 * The indoor level the beds take on a shared screen (SS-BEDS): the views' indoor levels averaged, as if one listener
 * stood partway through a doorway. One player inside and one out hear both beds at a doorway's mix, whichever player is
 * where; the screen keeps one listener, so nothing is louder than solo. Solo (one level) is that level.
 */
export function sharedIndoor(levels: number | readonly number[]): number {
  const all = typeof levels === 'number' ? [levels] : levels;
  if (!all.length) return 0;
  return all.reduce((sum, l) => sum + Math.max(0, Math.min(1, l)), 0) / all.length;
}

/** What is left of the outdoor bed inside, under a map's indoor bed (a window or a door's worth). */
export const INDOOR_OUTDOOR_LEFT = 0.15;
/** A campus after dark plays the crickets at half (6 dB down): about as loud as its day, shots and steps stay over them (owner, 2027-01-01). */
const CAMPUS_NIGHT = 0.5;

/**
 * The map's ambience bed (map/ambience.ts ambienceFor; `ambience.<bed>`): one quiet loop round you for the whole match,
 * faded in over 2 s, a little lower under rain or a strong wind (their own beds cover it) and indoors. With the map's
 * indoor bed (indoorAmbienceFor; `ambience.indoor.<bed>`), under a roof the outdoor bed fades down and that one in,
 * following the listener's indoor level (audio/roomEcho.ts ListenerRoom: about a second each way).
 */
export class AmbienceBed {
  private readonly loops: LoopSet;
  /** Of the outdoor bed's own level (CAMPUS_NIGHT). */
  private readonly quiet: number;
  readonly id: string | null;
  /** The map's indoor bed (`ambience.indoor.<id>`; map format v59), null: none. */
  readonly indoorId: string | null;
  /** The levels it last played at (tests, the e2e flow): the outdoor bed's and the indoor bed's. */
  outdoorGain = 0;
  indoorGain = 0;
  constructor(audio: LoopPlayer, map: AmbienceSource & { indoorAmbience?: IndoorAmbienceChoice }) {
    this.loops = new LoopSet(audio);
    const bed = ambienceFor(map);
    this.id = bed ? `ambience.${bed}` : null;
    this.quiet = bed === 'night' && map.ambience === 'campus' ? CAMPUS_NIGHT : 1;
    const indoor = indoorAmbienceFor(map);
    this.indoorId = indoor ? `ambience.indoor.${indoor}` : null;
  }

  /** The beds this map plays (to load with the match). */
  get ids(): string[] {
    return [this.id, this.indoorId].filter((i): i is string => !!i);
  }

  /**
   * How loud the outdoor bed plays for a weather and shelter (0 in the open, 1 under a roof): a third lower under a
   * roof; with an indoor bed (`indoorBed`), down to INDOOR_OUTDOOR_LEFT of itself, the indoor one fading in instead.
   */
  static level(w: MapWeather | null | undefined, shelter: number, indoorBed = false): number {
    const covered = w ? Math.max(w.fall === 'rain' ? w.amount : 0, w.wind * 0.7) : 0;
    const s = Math.max(0, Math.min(1, shelter));
    return (1 - covered * 0.45) * (1 - s * (indoorBed ? 1 - INDOOR_OUTDOOR_LEFT : 0.35));
  }

  /**
   * `shelter`: the weather's roof test (rain and snow only); `indoor`: the listener's indoor level (audio/roomEcho.ts
   * ListenerRoom, 0-1, eased over a second), or on a shared screen every view's (mixed by sharedIndoor).
   */
  update(w: MapWeather | null | undefined, shelter: number, indoor: number | readonly number[], now: number): void {
    const inside = sharedIndoor(indoor);
    const want = new Map<string, { id: string; gain: number; fadeIn: number }>();
    this.outdoorGain = this.id ? this.quiet * AmbienceBed.level(w, Math.max(shelter, inside), !!this.indoorId) : 0;
    if (this.id) want.set('bed', { id: this.id, gain: this.outdoorGain, fadeIn: 2 });
    this.indoorGain = this.indoorId ? inside : 0;
    if (this.indoorId && inside > 0) want.set('indoor', { id: this.indoorId, gain: this.indoorGain, fadeIn: 0.1 });
    if (want.size || this.loops.playing.size) this.loops.sync(want, now, 0.3);
  }

  /** Whether the indoor bed is sounding (the e2e flow). */
  get indoorPlaying(): boolean {
    const p = this.loops.playing.get('indoor');
    return !!p?.h && !p.h.stopped;
  }

  get playing(): boolean {
    return [...this.loops.playing.values()].some((p) => !!p.h && !p.h.stopped);
  }

  stop(): void {
    this.loops.stop(1.2);
  }
}
