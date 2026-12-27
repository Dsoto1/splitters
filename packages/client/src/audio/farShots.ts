import type { Vec3, WeaponDefinition } from '@tiletrigger/shared';
import type { AudioSystem, PlayOptions, SoundId } from './audio.ts';
import { NoRepeat, SPEED_OF_SOUND } from './explosionLayers.ts';
import { ROOM, type RoomSize } from './roomEcho.ts';
import type { Outside } from './surroundings.ts';

/**
 * Other people's gunfire at a distance (docs/AUDIO.md "Gunfire from afar"; sound pass 3, owner 2026-11-29 and
 * 26 December 2026):
 * - **late**: a report is heard when its sound has come the distance (SPEED_OF_SOUND), after the flash you saw;
 * - **far off**: past FAR_FROM m a firearm's own recording gives way to one of a gun far away (FAR_TAKES), as loud as
 *   its own would be there; from FAR_FULL m on only that one is heard. A far shooter's burst rings out once, after its
 *   last shot: each shot takes the ring of the one before (PlayOptions.chain), so a shooter holds two voices, not ten;
 * - **where**: a street throws it back, hills roll it about, a building muffles it and rings in its own echo; over
 *   open ground it just dies away (audio/surroundings.ts).
 * Beams, launchers and suppressed guns keep their own recordings, late and muffled by the distance like the rest.
 * Nothing is allocated per shot here (the audio graph's nodes are Web Audio's own).
 */

/** Metres: a firearm's own recording is whole up to FAR_FROM, the far one alone from FAR_FULL. */
export const FAR_FROM = 45;
export const FAR_FULL = 80;
/** With more voices than this in use, a shot between the two plays only the louder of its pair. */
export const FAR_CROWD = 28;

export type FarFamily = 'light' | 'rifle' | 'heavy';
/** The far recordings: distant takes of the Sonniss packs (content/sounds.json), picked by measure for a long, dark tail. */
export const FAR_TAKES: Readonly<Record<FarFamily, readonly SoundId[]>> = {
  light: ['fire.smg.1', 'fire.smg.3', 'fire.pistol.2'],
  rifle: ['fire.rifle.7', 'fire.rifle.9'],
  heavy: ['fire.heavy.2', 'fire.heavy.3'],
};
/** Every one of them (they load with the weapons' own sounds: sessionAudio.ts weaponSoundIds). */
export const FAR_TAKE_IDS: readonly SoundId[] = Object.values(FAR_TAKES).flat();

/** Which far recordings a gun takes, by its gunplay family; without one, by the recording it fires with. */
const BY_FAMILY: Readonly<Record<string, FarFamily>> = {
  pistol: 'light', smg: 'light', machine_pistol: 'light',
  rifle: 'rifle', battle_rifle: 'rifle', lmg: 'rifle', marksman: 'rifle',
  revolver: 'heavy', shotgun: 'heavy', precision: 'heavy',
};
const BY_SOUND: Readonly<Record<string, FarFamily>> = { pistol: 'light', smg: 'light', rifle: 'rifle', heavy: 'rifle', sniper: 'heavy', shotgun: 'heavy', revolver: 'heavy' };
/** A little pitch apart, so two families on one recording don't sound the same. */
const RATE: Readonly<Record<string, number>> = { shotgun: 0.92, revolver: 1.08, battle_rifle: 0.95, lmg: 0.97, machine_pistol: 1.05 };
/** A round this heavy (the anti-materiel rifle's, the culverin's ball) is lowest. */
const HUGE_ROUND = 110;

export interface FarGun {
  family: FarFamily;
  rate: number;
}

/** How a gun firing with recording `sound` is heard from afar; null: with that recording (a beam, a launcher, a suppressed gun). */
export function farGunOf(sound: string, def?: Pick<WeaponDefinition, 'family' | 'damage'> | null): FarGun | null {
  const [head, kind, take] = sound.split('.');
  const own = head === 'fire' && take !== 'suppressed' ? BY_SOUND[kind ?? ''] : undefined;
  if (!own) return null;
  const family = def?.family ?? null;
  return { family: (family && BY_FAMILY[family]) || own, rate: family && def!.damage >= HUGE_ROUND ? 0.8 : ((family && RATE[family]) || 1) };
}

const guns = new WeakMap<object, { sound: string; gun: FarGun | null }>();
/** farGunOf, kept per gun (asked for every shot; the Weapon Manager may change a gun's recording while the game runs). */
export function farGunFor(def: WeaponDefinition, sound: string): FarGun | null {
  let kept = guns.get(def);
  if (!kept || kept.sound !== sound) guns.set(def, (kept = { sound, gun: farGunOf(sound, def) }));
  return kept.gun;
}

/** A gun going off somewhere (someone else's): filled in by the caller (FarShots.next) and read by `shot`. */
export interface Report {
  /** The gun's own recording. */
  id: string;
  far: FarGun | null;
  x: number;
  y: number;
  z: number;
  gain: number;
  rate: number;
  muffle: boolean;
  reach: number;
  by: number;
  caption: string;
  /** Seconds after the shot (its pump or bolt). */
  after: number;
}

interface Waiting extends Report {
  /** When it is heard (ms, performance.now). */
  due: number;
  dist: number;
}

/** Reports on their way at once: the farthest gives way past it. */
export const WAITING = 256;
/**
 * A report due before the next frame is handed to the audio clock at once, for its own moment; later ones wait here, so
 * they hold no voice meanwhile. The next frame is taken to be as long as the last one: at least, and at most, this (ms).
 */
const AHEAD = 50;
const AHEAD_MAX = 200;
/** A report this late (ms) isn't played at all: the tab was hidden. */
const STALE = 300;
/** How loud a far recording may be made against its own gain, to sound as loud as the gun's. */
const LEVEL_MIN = 0.35;
const LEVEL_MAX = 3;

const blank = (): Waiting => ({ id: '', far: null, x: 0, y: 0, z: 0, gain: 1, rate: 1, muffle: false, reach: 1, by: -1, caption: 'fire.shot', after: 0, due: 0, dist: 0 });
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** How much of a shot is sent to the echo outside, `dist` m off: a slap in the street, a roll in the hills, more of it the farther (the direct sound fades, the echo comes from everywhere). */
export function outsideSend(where: Exclude<Outside, 'open'>, dist: number): number {
  const f = clamp01((dist - 15) / 135);
  return where === 'street' ? 0.02 + 0.05 * f : 0.012 + 0.063 * f;
}

export class FarShots {
  /** The next report, for the caller to fill in. */
  readonly next: Report = blank();
  private readonly ring: Waiting[] = Array.from({ length: WAITING }, blank);
  private n = 0;
  private last = 0;
  private ahead = AHEAD;
  private readonly at: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly opts: PlayOptions & { at: Vec3 } = { at: this.at };
  private readonly takes: Record<FarFamily, NoRepeat>;

  constructor(
    private readonly audio: AudioSystem,
    /** The room a gun is in (null: outdoors), and outdoors what stands round it. */
    private readonly roomAt: (at: Vec3) => RoomSize | null,
    private readonly outside: (at: Vec3) => Outside,
    random: () => number = Math.random,
  ) {
    this.takes = { light: new NoRepeat(FAR_TAKES.light, random), rifle: new NoRepeat(FAR_TAKES.rifle, random), heavy: new NoRepeat(FAR_TAKES.heavy, random) };
  }

  /** Reports on their way. */
  get waiting(): number {
    return this.n;
  }

  /** `next` went off now: heard at once when it is near, else when its sound has come here (tick). */
  shot(now: number): void {
    const r = this.next;
    const dist = this.distance(r);
    const wait = (dist / SPEED_OF_SOUND + r.after) * 1000;
    if (wait <= this.ahead) {
      this.sound(r, dist, wait / 1000);
      return;
    }
    const w = this.place(dist);
    if (!w) return;
    Object.assign(w, r);
    w.dist = dist;
    w.due = now + wait;
    // (What stands round it is looked up while it is on its way: surroundings.ts probes one place at a time.)
    if (!this.roomAt(this.put(r))) this.outside(this.at);
  }

  /** Every frame: play what is heard before the next one, each at its own moment. */
  tick(now: number): void {
    this.ahead = Math.min(AHEAD_MAX, Math.max(AHEAD, now - this.last));
    this.last = now;
    for (let i = 0; i < this.n; ) {
      const w = this.ring[i]!;
      if (w.due > now + this.ahead) {
        i++;
        continue;
      }
      if (w.due > now - STALE) this.sound(w, this.distance(w), Math.max(0, w.due - now) / 1000);
      this.drop(i);
    }
  }

  /** A new match or map: what was on its way isn't heard any more. */
  clear(): void {
    this.n = 0;
  }

  /** Metres to the ear that hears it (on a shared screen the nearest player's). */
  private distance(r: Report): number {
    const at = this.put(r);
    const ear = this.audio.earNear?.(at) ?? this.audio.earAt ?? at;
    return Math.hypot(at.x - ear.x, at.y - ear.y, at.z - ear.z);
  }

  private put(r: Report): Vec3 {
    this.at.x = r.x;
    this.at.y = r.y;
    this.at.z = r.z;
    return this.at;
  }

  /** A free place, or the farthest one's when it is farther than `dist` (null: this one is the farthest). */
  private place(dist: number): Waiting | null {
    if (this.n < WAITING) return this.ring[this.n++]!;
    let far = this.ring[0]!;
    for (const w of this.ring) if (w.dist > far.dist) far = w;
    return far.dist > dist ? far : null;
  }

  private drop(i: number): void {
    const w = this.ring[i]!;
    this.n--;
    this.ring[i] = this.ring[this.n]!;
    this.ring[this.n] = w;
  }

  /** One report as it is heard `dist` m off, `delay` seconds from now. */
  private sound(r: Report, dist: number, delay: number): void {
    const at = this.put(r);
    const o = this.opts;
    o.by = r.by;
    o.delay = delay;
    o.rate = r.rate;
    o.muffle = r.muffle;
    o.reach = r.reach;
    o.lowpass = 20000;
    o.echo = undefined;
    const room = this.roomAt(at);
    if (!room) {
      const where = this.outside(at);
      o.echo = where === 'open' ? 0 : outsideSend(where, dist);
      if (where !== 'open') o.room = where;
    } else if (dist > ROOM.far) {
      // From inside a building across the map: through its walls, with the room's ring on it.
      o.room = room;
      o.echo = ROOM.send[room];
      o.lowpass = Math.max(600, 10000 / (1 + dist / 12));
    }
    let far = r.far && !r.muffle ? clamp01((dist - FAR_FROM) / (FAR_FULL - FAR_FROM)) : 0;
    const take = far > 0 ? this.takes[r.far!.family].pick() : null;
    const level = take ? this.level(r.id, take) : 0;
    if (!level) far = 0;
    if (far > 0 && far < 1 && (this.audio.voiceCount ?? 0) > FAR_CROWD) far = far < 0.5 ? 0 : 1;
    if (far < 1) {
      o.gain = r.gain * Math.cos((far * Math.PI) / 2);
      o.caption = r.caption;
      o.ring = false;
      o.chain = undefined;
      this.audio.play(r.id as SoundId, o);
    }
    if (far > 0) {
      o.gain = r.gain * level * Math.sin((far * Math.PI) / 2);
      o.rate = r.rate * r.far!.rate;
      // (One caption a shot.)
      o.caption = far < 1 ? 'fire.cycle' : r.caption;
      o.ring = true;
      o.chain = r.by;
      this.audio.play(take as SoundId, o);
    }
  }

  /** What makes a far recording as loud as the gun's own (0: one of them isn't loaded, so its own plays on). */
  private level(own: string, take: string): number {
    const a = this.audio.loudness?.(own) ?? 0;
    const b = this.audio.loudness?.(take) ?? 0;
    return a > 0 && b > 0 ? Math.min(LEVEL_MAX, Math.max(LEVEL_MIN, a / b)) : 0;
  }
}
