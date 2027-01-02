import type { Vec3 } from '@tiletrigger/shared';
import soundManifest from '../../../../content/sounds.json';
import { SYNTH_RATE, synthesize, type SynthRecipe } from './synth.ts';
import { versioned } from '../assetUrl.ts';

import { echoShareOf, ROOM, type EchoPlace, type RoomSize } from './roomEcho.ts';
import { heardAs, nearestEar, type Ear } from './ears.ts';

export const SOUND_BASE = `${import.meta.env.BASE_URL}sounds/`;
/** The lines themselves are listed by the announcer (audio/announcer.ts), which loads with a match: not in the menu's first JS. */
export type VoiceLine = keyof (typeof import('../../../../content/owner-audio.json'))['announcer'];

type Range = 'near' | 'mid' | 'far';

export interface SoundDef {
  gain?: number;
  range?: Range;
  jitter?: number;
  rate?: number;
  synth?: string;
  /**
   * A picker-only sound (the Weapon Manager's alternates and the old synth recipes): not loaded with the game's sounds,
   * only when something wants it (a weapon that uses it, `want`; the picker's play button, `ensure`).
   */
  lazy?: boolean;
  variants: number | { pack: string; file: string }[];
}

export const SOUNDS = soundManifest.sounds as Record<string, SoundDef>;
export type SoundId = keyof typeof soundManifest.sounds;

/** How each range carries: reference distance, rolloff, and the distance past which it isn't played. */
const RANGES: Record<Range, { ref: number; rolloff: number; cull: number }> = {
  near: { ref: 2, rolloff: 2, cull: 30 },
  mid: { ref: 3, rolloff: 1.4, cull: 60 },
  far: { ref: 6, rolloff: 1, cull: 250 },
};

/** Voices of one sound allowed at once; the oldest is cut when exceeded. */
const MAX_VOICES_PER_SOUND = 6;
const MAX_VOICES = 40;
/** Seconds a voice cut to make room fades over. */
const STEAL_FADE = 0.015;
/** Seconds a far shot's ring takes to give way to the same shooter's next (PlayOptions.chain). */
const CHAIN_FADE = 0.12;

/** A world copy of a gun's report longer than this (s) is let ring less the farther it is (worldTail). */
export const WORLD_TAIL_FROM = 0.6;
/**
 * How long (s) a world copy of a weapon report rings, given its length `seconds` and its distance against its range's
 * cull distance (owner, 2026-11-23: the slow guns' reports ring 1-1.5 s now, docs/AUDIO.md "Slow guns ring out"). Your
 * own shots and anything up to WORLD_TAIL_FROM ring whole; past it a far copy is let go sooner, `seconds × (1 - dist /
 * cull)` but never under WORLD_TAIL_FROM, fading out over its last quarter. A far report's tail is quiet and muffled
 * anyway, and in a 64-bot match on slow guns the long tails held the world's voices: the far ones now give them back.
 */
export function worldTail(seconds: number, dist: number, cull: number): number {
  if (seconds <= WORLD_TAIL_FROM) return seconds;
  return Math.min(seconds, Math.max(WORLD_TAIL_FROM, seconds * (1 - dist / cull)));
}

interface Voice {
  id: string;
  src: AudioBufferSourceNode;
  started: number;
  /** When it has rung out, on the audio clock. */
  ends: number;
  /** Its gain has a fade on the clock already (worldTail, handOver). */
  fades?: boolean;
  /** Its gain node (a stolen voice fades out through it instead of clicking off). */
  gain?: GainNode;
  /** Your own (unpositioned: your shots, steps, reloads, the HUD): never cut to make room for the world's sounds. */
  own: boolean;
  /** Metres from the listener when it started (0: your own). */
  dist: number;
  /** Whose ring it is (PlayOptions.chain), until their next one takes over. */
  chain?: number | undefined;
  /**
   * Split screen: heard by another player (their ear's number, audio/ears.ts), with its panner and where it is in the
   * world: it is put again each frame, as the players move and turn (AudioSystem.setEars).
   */
  ear?: number;
  panner?: PannerNode;
  at?: Vec3;
}

/** A voice as the steal rule reads it (voiceToSteal). */
export interface VoiceSlot {
  id: string;
  own: boolean;
  dist: number;
  started: number;
  /** When it has rung out, on the audio clock (a sound that starts after that needs no other's place). */
  ends?: number;
}

/** Which of `takes` takes the `run`th of a quick run plays (PlayOptions.run): 0 1 2 3 2 1 0 1 … for four of them. */
export function takeOf(run: number, takes: number): number {
  if (takes < 2) return 0;
  const k = run % (2 * (takes - 1));
  return k < takes ? k : 2 * (takes - 1) - k;
}

/**
 * Which voice a new sound takes the place of: `index` into `voices` (-1: none needed), or `drop` when the new sound
 * should not play (owner, 2026-11-18: "gunshots are lagging now… chugging", in a 64-player Deathmatch on St. Jasper's).
 * There every bot's rifle is heard (about 110 rifle shots a second, all inside the far range's 250 m), and the oldest
 * voice of a sound was cut for each new one: your own rifle's report, 0.4 s long, was cut within about 50 ms by the
 * bots' shots, every shot, so your full-auto stuttered. Now:
 * - your own sounds are only ever cut by your own (the oldest of the same sound past MAX_VOICES_PER_SOUND);
 * - a world sound replaces the farthest world voice of the same sound, or of any sound when every voice is in use,
 *   and is dropped instead when it is farther than all of those (a distant shot never silences a near one).
 * `when`: the audio clock as the new sound starts. A shot is heard late by its distance (farShots.ts), so it is handed
 * over a few hundredths of a second early: a voice that has rung out by then is no longer in its way.
 */
export function voiceToSteal(voices: readonly VoiceSlot[], id: string, own: boolean, dist: number, when = 0): Readonly<{ index: number; drop: boolean }> {
  let ringing = 0;
  let same = 0;
  // Of this sound: your oldest, or the world's farthest. Of all: the world's farthest, and the oldest.
  let ofSame = -1;
  let world = -1;
  let oldest = -1;
  for (let i = 0; i < voices.length; i++) {
    const v = voices[i]!;
    if (v.ends !== undefined && v.ends <= when) continue;
    ringing++;
    if (v.id === id && v.own === own) {
      same++;
      if (ofSame < 0 || (own ? v.started < voices[ofSame]!.started : farther(v, voices[ofSame]!))) ofSame = i;
    }
    if (!v.own && (world < 0 || farther(v, voices[world]!))) world = i;
    if (oldest < 0 || v.started < voices[oldest]!.started) oldest = i;
  }
  if (same >= MAX_VOICES_PER_SOUND) return !own && voices[ofSame]!.dist <= dist ? steal(-1, true) : steal(ofSame);
  if (ringing < MAX_VOICES) return steal(-1);
  if (world >= 0 && (own || voices[world]!.dist > dist)) return steal(world);
  return own ? steal(oldest) : steal(-1, true);
}

/** voiceToSteal's answer, reused: read before the next is asked for (it is asked for every sound: nothing is allocated). */
const STEAL = { index: -1, drop: false };
function steal(index: number, drop = false): typeof STEAL {
  STEAL.index = index;
  STEAL.drop = drop;
  return STEAL;
}
/** Of two world voices, whether `a` gives way before `b`: the farther, and of two as far the older. */
const farther = (a: VoiceSlot, b: VoiceSlot): boolean => a.dist > b.dist || (a.dist === b.dist && a.started < b.started);

export interface PlayOptions {
  /** World position; omit for a non-positional (first-person / UI) sound. */
  at?: Vec3;
  /** Extra volume multiplier. */
  gain?: number;
  /** Extra playback-rate multiplier (pitch and speed: the kill sound climbs with multi-kills). */
  rate?: number;
  /** The announcer's own volume (its slider) on top of the master: the announcer's Kenney fallbacks. */
  announcer?: boolean;
  /** Seconds from now to start it (your own shots keep their ticks' spacing when a frame runs several: SessionAudio.localShot). */
  delay?: number;
  /**
   * Stereo place of a non-positional sound, -1 (left) to 1 (right): your own pair's guns each a little to their
   * side (game/pairView.ts gunPan). Ignored with `at` (the world places it).
   */
  pan?: number;
  /** Who made it (a player slot): Sound captions tell friend from foe by it (game/soundCaptions.ts). */
  by?: number;
  /** A suppressed gun's report (game/attachments.ts): its top end cut, a dull thud instead of a crack. */
  muffle?: boolean;
  /** How far it carries, as a multiple of its range (a suppressed shot is heard closer, a muzzle brake's further): past it, neither heard nor captioned. */
  reach?: number;
  /**
   * The caption table's key for this sound when its id doesn't say what it is (game/soundCaptions.ts): a gun's report
   * is 'fire.shot' whatever sound it borrows (the Nailgun's is a door's), its pump or bolt 'fire.cycle' (none).
   */
  caption?: string;
  /** A low-pass (Hz) on top of the distance's own: a far blast's rumble (audio/explosionLayers.ts). */
  lowpass?: number;
  /**
   * How much of it goes to the room echo (0-1): a blast under a roof (audio/explosionLayers.ts). Absent: the
   * `roomEcho` hook decides (every shot, step and impact under a roof; audio/roomEcho.ts). 0: none.
   */
  echo?: number;
  /** Which echo `echo` goes to (default a small room's); outdoors the street's or the hills' (audio/farShots.ts). */
  room?: EchoPlace;
  /** A gun's report heard whole however far it is (worldTail): a far recording is all tail. */
  ring?: boolean;
  /** At most this many seconds of it are heard, faded out over the last quarter (a character's reaction, audio/reactions.ts). */
  most?: number;
  /** Whose far shot this is (a player slot): it takes over from the ring of their last one, so a burst rings out once, after its last shot. */
  chain?: number | undefined;
  /** Seconds into the recording to start from (a take whose hit comes a little in). */
  offset?: number;
  /**
   * Its place in a quick run of the same sound, from 0 (your hits in automatic fire): its takes go up and down one by one
   * (`takeOf`), so no two in a row are the same and each is one small step from the last. Absent: a take at random.
   */
  run?: number;
  /**
   * Where a sound without `at` was made: split screen's further players' own sounds (their gun, steps and hits play
   * centred as the first player's do, docs/SPLIT_SCREEN.md "Sound"). It rings in the room they stand in, not the
   * first player's, and Sound captions (the first player's) tell it from there, as they did when it was a world sound.
   */
  heardAt?: Vec3;
}

export interface EchoShape {
  seconds: number;
  /** Single reflections off near walls: [ms, level]. */
  early: readonly (readonly [number, number])[];
  /** Seconds the diffuse tail takes to build up. */
  onset: number;
  /** How dull the tail is as it starts and as it dies (0: as bright as the shot, toward 1: a rumble). */
  dark?: number;
  darken: number;
  /** Whole returns, thrown back by something far off: [ms, level, ms to build up, ms to die away]. */
  returns?: readonly (readonly [number, number, number, number])[];
  /** The diffuse tail between them. */
  tail?: number;
}

/** The echoes' shapes (echoImpulse): a room's (the blasts' echo since 2026-11-29), a hall's, a chapel's, an indoor pool's, and outdoors a street's and the hills' (far gunfire). */
export const ECHO_SHAPES: Readonly<Record<EchoPlace, EchoShape>> = {
  // Near walls: early reflections 11-53 ms, a 0.6 s tail.
  small: { seconds: 0.6, early: [[11, 0.7], [23, 0.5], [37, 0.42], [53, 0.3]], onset: 0.012, darken: 0 },
  // Far walls and a high ceiling: sparse early reflections 29-131 ms, a 1.8 s tail that loses its top end as it dies.
  large: { seconds: 1.8, early: [[29, 0.45], [47, 0.38], [71, 0.33], [97, 0.28], [131, 0.22]], onset: 0.03, darken: 0.85 },
  // Bare stone and a high vault: reflections 37-211 ms apart, a warm tail that takes its time to build and rings for 3.2 s, its top end going first.
  nave: { seconds: 3.2, early: [[37, 0.4], [61, 0.36], [89, 0.32], [127, 0.28], [167, 0.24], [211, 0.18]], onset: 0.06, dark: 0.7, darken: 0.96 },
  // Tiles and water: a thick cluster of bright reflections 9-67 ms, the slap back and forth between the walls every 73 ms, a 2 s tail that stays bright.
  pool: { seconds: 2, early: [[9, 0.5], [17, 0.46], [26, 0.42], [38, 0.36], [52, 0.3], [67, 0.26]], onset: 0.015, dark: 0.1, darken: 0.5, returns: [[73, 0.5, 1, 9], [146, 0.36, 2, 11], [219, 0.26, 2, 13], [292, 0.18, 3, 15]] },
  // House fronts either side: a slap off the nearest, then the next ones down the street, 90-330 ms, over a thin tail.
  street: { seconds: 1.1, early: [], onset: 0.06, dark: 0.2, darken: 0.75, returns: [[90, 1, 1, 9], [148, 0.62, 2, 13], [212, 0.45, 3, 18], [330, 0.26, 4, 26]], tail: 0.18 },
  // Hillsides far off: one after another, 250-1,250 ms, each a dull swell, rolling into each other.
  hills: { seconds: 2.6, early: [], onset: 0.35, dark: 0.86, darken: 0.97, returns: [[250, 0.8, 25, 70], [430, 1, 35, 95], [690, 0.7, 45, 130], [1250, 0.45, 60, 190]], tail: 0.22 },
};

/** The energy (sum of squares, one ear) of the small echo's impulse: the others are scaled to it, so a send means as much in any of them. */
let smallEnergy = 0;

/**
 * An echo's impulse (one buffer per place for the app, made once): early reflections or whole returns, and a diffuse
 * tail, stereo-decorrelated, falling 60 dB. Deterministic (a fixed seed). `place` small is the blasts' echo as it was;
 * the others carry the same energy (ECHO_SHAPES).
 */
export function echoImpulse(rate: number, seconds?: number, place: EchoPlace = 'small'): Impulse {
  const work = echoWork(rate, seconds, place);
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}
type Impulse = [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>];

/** echoImpulse in steps of ECHO_STEP samples (well under a millisecond each): for one made while a match runs. */
export function* echoWork(rate: number, seconds?: number, place: EchoPlace = 'small'): Generator<undefined, Impulse, undefined> {
  const shape = ECHO_SHAPES[place];
  const n = Math.round(rate * (seconds ?? shape.seconds));
  const out: Impulse = [new Float32Array(n), new Float32Array(n)];
  let seed = place === 'small' ? 0x2545f491 : 0x6a09e667;
  const rnd = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return ((seed >>> 0) / 4294967296) * 2 - 1;
  };
  const dark = shape.dark ?? 0;
  for (let c = 0; c < 2; c++) {
    const ch = out[c]!;
    const back = shape.returns ? returnLevels(shape.returns, n, rate, c * 4) : null;
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const v = rnd();
      // A hall's tail darkens as it dies (air takes the top end first): a one-pole low-pass closing over the tail.
      const k = dark + (shape.darken - dark) * (i / n);
      lp = lp * k + v * (1 - k);
      const s = shape.darken ? lp / Math.sqrt(Math.max(0.01, (1 - k) / (1 + k))) : v;
      let level = Math.exp((-6.9 * i) / n) * 0.35 * (shape.tail ?? 1) * Math.min(1, i / (rate * shape.onset));
      if (back) {
        const j = Math.floor(i / RETURN_STEP);
        level += back[j]! + (back[j + 1]! - back[j]!) * (i / RETURN_STEP - j);
      }
      ch[i] = s * level;
      if (i % ECHO_STEP === ECHO_STEP - 1) yield;
    }
    // Early reflections off the walls, a little apart in each ear.
    for (const [ms, g] of shape.early) {
      const at = Math.round(((ms + c * 3) / 1000) * rate);
      if (at < n) ch[at] = ch[at]! + g * (c ? -1 : 1);
    }
  }
  if (place !== 'small' && seconds === undefined) {
    if (!smallEnergy) {
      const [l] = echoImpulse(rate, undefined, 'small');
      for (const v of l) smallEnergy += v * v;
    }
    let e = 0;
    for (const v of out[0]) e += v * v;
    const k = Math.sqrt(smallEnergy / e);
    for (const ch of out) for (let i = 0; i < n; i++) ch[i] = ch[i]! * k;
  }
  return out;
}

const ECHO_STEP = 4096;

/** Samples between two levels of the whole returns: they change over milliseconds, so not worked out for each. */
const RETURN_STEP = 12;
/** An echo's whole returns as levels, one every RETURN_STEP samples, `late` ms later (one ear hears them a little after the other). */
function returnLevels(returns: NonNullable<EchoShape['returns']>, n: number, rate: number, late: number): Float32Array {
  const out = new Float32Array(Math.ceil(n / RETURN_STEP) + 2);
  for (const [at, g, rise, fall] of returns) {
    for (let j = 0; j < out.length; j++) {
      const ms = ((j * RETURN_STEP) / rate) * 1000 - late - at;
      if (ms > 0) out[j]! += g * 0.35 * Math.min(1, ms / rise) * Math.exp(-ms / fall);
    }
  }
  return out;
}

/** The RMS of a recording's loudest 50 ms: how loud a report sounds (a click in it, or its long tail, doesn't count). */
export function loudest(samples: Float32Array, rate: number): number {
  const n = Math.max(1, Math.round(rate * 0.05));
  let sum = 0;
  let most = 0;
  for (let i = 0; i < samples.length; i++) {
    sum += samples[i]! * samples[i]!;
    if (i >= n) sum -= samples[i - n]! * samples[i - n]!;
    if (sum > most) most = sum;
  }
  return Math.sqrt(most / n);
}

/** A looping sound (AudioSystem.loop): a fire's crackle, a gas hiss, an engine, a map's ambience bed. */
export interface LoopHandle {
  /** Move it (positioned loops), set its level (times the sound's gain) or its playback rate; smoothed over ~0.1 s. */
  set(o: { at?: Vec3; gain?: number; rate?: number }): void;
  /** Fade it out over `fade` seconds (default 0.25) and let it go: no click. */
  stop(fade?: number): void;
  readonly id: string;
  readonly stopped: boolean;
}

/** Loops playing at once, at most (each zone, flare, engine and the ambience bed is one). */
export const MAX_LOOPS = 14;

/**
 * A sound started (SoundCaptions, game/soundCaptions.ts): its id (or its PlayOptions.caption), where (undefined: not positioned, your own or the
 * interface's), its distance and its range's cull distance, and who made it. Called only for sounds within their
 * range, whether or not audio is running (a muted phone still gets captions).
 */
export type SoundHook = (id: string, at: Vec3 | undefined, dist: number, cull: number, by: number | undefined) => void;

/** Where a sound another player hears is put for the listener (heardAs), reused: read before the next is asked for. */
const PLACE: Vec3 = { x: 0, y: 0, z: 0 };
/** A sound played with no options. */
const PLAIN: PlayOptions = {};

/** What of the world's sound gets through to ears under water (Hz): thuds and rumble, no crack and no hiss. */
export const UNDER_WATER_HZ = 520;
/** An ear's way to the speakers: its filter, and whether that is set to under water. */
interface EarWay {
  f: BiquadFilterNode;
  under: boolean;
}
/** Sounds that aren't out in the world: the interface's, messages, and your own breath and blood under water. */
const inside = (id: string): boolean => /^(ui|dive|cue|message|objective|announce)(\.|$)/.test(id);

/** What the browser says of its sound's delay (AudioSystem.delay). */
export interface SoundDelay {
  base: number | null;
  output: number | null;
  rate: number;
  state: string;
  /** Its clock (ms): falls behind the page's when the mix doesn't keep up. */
  clock: number;
  /** Sounds playing. */
  voices: number;
}

/**
 * Game audio on the Web Audio API. Sound buffers are loaded once and shared by
 * every match. World sounds are positioned with HRTF panners relative to the
 * listener (the camera); distant sounds are also muffled with a low-pass.
 *
 * World space is Babylon's left-handed system; Web Audio is right-handed, so Z
 * is mirrored on the way in.
 */
export class AudioSystem {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffers = new Map<string, AudioBuffer[]>();
  private voices: Voice[] = [];
  private readonly loops = new Set<LoopHandle & { kill(): void; place(): void }>();
  private loading: Promise<void> | null = null;
  /** Lazy sounds asked for (`want`), loaded with the rest; and each lazy sound's own load once started. */
  private readonly wanted = new Set<string>();
  private readonly loadingOne = new Map<string, Promise<void>>();
  /** Where the listener is and which way it faces (setListener's yaw): Sound captions' directions. */
  earAt: Readonly<Vec3> = { x: 0, y: 0, z: 0 };
  earYaw = 0;
  private earPitch = 0;
  /** Split screen: the screen's other players' ears (setEars); none with one player. */
  private others: readonly Ear[] = [];
  /**
   * What each player's ears let through (0 the listener's, then setEars' order): the world's sounds go to the speakers
   * past the ear that hears them, and under water only their low end does. Dry they pass untouched. The interface, the
   * announcer, the music and your own breath don't come from the world: they go straight on (`inside`).
   */
  private readonly ears: EarWay[] = [];
  /** The echoes' way to the speakers: muffled when every ear on this screen is under water. */
  private echoOut: EarWay | null = null;
  private under = false;
  /** Sound captions listen here (null: off; costs nothing). */
  onSound: SoundHook | null = null;
  /**
   * Split screen: each further player's Sound captions (soundCaptions.ts, one a player). They are told every sound
   * with its place and the first player's distance, whatever that distance, and measure from their own player.
   */
  readonly seatHooks = new Set<SoundHook>();

  /** Tell the captions a sound started (`first`: metres from the first player; the first player's within `cull`). */
  private tell(id: string, at: Vec3 | undefined, first: number, cull: number, by: number | undefined): void {
    if (this.onSound && first <= cull) this.onSound(id, at, first, cull, by);
    for (const h of this.seatHooks) h(id, at, first, cull, by);
  }
  private volume = 0.8;
  /** The music's and the announcer's own volumes (Options), under the master volume. */
  private musicVolume = 0.5;
  private announcerVolume = 1;
  private musicBus: GainNode | null = null;
  /** The echoes (convolvers into the master), one each for the app: a small and a large room (audio/roomEcho.ts), a high stone hall and an indoor pool (made when the first sound asks: echoFor), a street and hills (far gunfire; made for the first match: prepareOutside). */
  private readonly echoBus: Record<EchoPlace, AudioNode | null> = { small: null, large: null, nave: null, pool: null, street: null, hills: null };
  private readonly asked = new Set<EchoPlace>();
  private outside = false;
  /**
   * Interiors (audio/roomEcho.ts): the echo a sound takes when its PlayOptions don't say, from its id and where it is
   * (undefined: yours, at the listener); null for none. Set by the match (SessionAudio); null: no echo.
   */
  roomEcho: ((id: string, at: Vec3 | undefined) => RoomSize | null) | null = null;
  /** Sounds sent to each echo (tests, the e2e flow). */
  readonly echoStats: Record<EchoPlace, number> = { small: 0, large: 0, nave: 0, pool: 0, street: 0, hills: 0 };
  /** How loud each sound is (`loudness`), once asked for. */
  private readonly loud = new Map<string, number>();
  private announcerBus: GainNode | null = null;
  /** The owner's announcer lines, decoded (audio/announcer.ts loads them, with a match: not in the menu's first JS). */
  readonly voice = new Map<VoiceLine, AudioBuffer>();
  private readonly unlockListeners: (() => void)[] = [];
  private readonly musicListeners: (() => void)[] = [];
  /** Counters for tests and the stats overlay (`voice`: the announcer lines loaded). */
  readonly stats = { loaded: 0, failed: 0, played: 0, culled: 0, dropped: 0, voice: 0, voiceFailed: 0, spoken: 0 };

  /**
   * How late the browser and the device play what is started now (ms; a recording's, perfRecorder.ts): `base` inside the
   * browser, `output` to the speaker or headphones where it says so (Bluetooth counts), null where it doesn't.
   */
  delay(): SoundDelay | null {
    const c = this.ctx;
    if (!c) return null;
    const ms = (s: number | undefined) => (typeof s === 'number' && Number.isFinite(s) ? Math.round(s * 1000) : null);
    return { base: ms(c.baseLatency), output: ms(c.outputLatency), rate: c.sampleRate, state: c.state, clock: Math.round(c.currentTime * 1000), voices: this.voices.length };
  }

  /** Create the context and start loading. Call from a user gesture so the context can start. */
  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor({ latencyHint: 'interactive' });
      // A gentle limiter keeps many simultaneous shots from clipping.
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 8;
      comp.ratio.value = 6;
      comp.attack.value = 0.002;
      comp.release.value = 0.15;
      comp.connect(this.ctx.destination);
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(comp);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicVolume;
      this.musicBus.connect(this.master);
      this.announcerBus = this.ctx.createGain();
      this.announcerBus.gain.value = this.announcerVolume;
      this.announcerBus.connect(this.master);
      this.makeEcho('small');
      this.makeEcho('large');
      if (this.outside) this.prepareOutside();
      void this.load();
      for (const f of this.unlockListeners.splice(0)) f();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private makeEcho(place: EchoPlace): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || typeof ctx.createConvolver !== 'function') return;
    this.setEcho(place, echoImpulse(ctx.sampleRate, undefined, place));
  }

  private setEcho(place: EchoPlace, [l, r]: Impulse): void {
    const ctx = this.ctx!;
    const conv = ctx.createConvolver();
    const ir = ctx.createBuffer(2, l.length, ctx.sampleRate);
    ir.copyToChannel(l, 0);
    ir.copyToChannel(r, 1);
    conv.normalize = false;
    conv.buffer = ir;
    conv.connect((this.echoOut ??= this.earWay(this.allUnder())).f);
    this.echoBus[place] = conv;
  }

  /**
   * The echo of `place`. Few maps have a chapel or a pool, so theirs are made when the first sound in one asks, a little
   * a frame (echoWork); until then a large room's stands in.
   */
  private echoFor(place: EchoPlace): AudioNode | null {
    const bus = this.echoBus[place];
    const ctx = this.ctx;
    if (bus || !ctx || (place !== 'nave' && place !== 'pool')) return bus;
    if (!this.asked.has(place) && typeof ctx.createConvolver === 'function') {
      this.asked.add(place);
      const work = echoWork(ctx.sampleRate, undefined, place);
      const go = () => {
        const until = performance.now() + 2;
        for (;;) {
          const step = work.next();
          if (step.done) return this.setEcho(place, step.value);
          if (performance.now() >= until) break;
        }
        setTimeout(go, 16);
      };
      setTimeout(go, 16);
    }
    return this.echoBus.large;
  }

  /** The echoes outdoors, for a match (SessionAudio.setMap, behind the loading screen): some 10 ms of work, once for the app. */
  prepareOutside(): void {
    this.outside = true;
    if (!this.ctx) return;
    for (const place of ['street', 'hills'] as const) if (!this.echoBus[place]) this.makeEcho(place);
  }

  /** Run `f` once audio is unlocked (now, if it already is): the music starts on the first click or key. */
  onUnlock(f: () => void): void {
    if (this.ctx) f();
    else this.unlockListeners.push(f);
  }

  /** The context and the music's bus (music.ts), once unlocked. */
  get musicOut(): { ctx: AudioContext; bus: GainNode } | null {
    return this.ctx && this.musicBus ? { ctx: this.ctx, bus: this.musicBus } : null;
  }

  setMusicVolume(v: number): void {
    this.musicVolume = Math.max(0, Math.min(1, v));
    if (this.musicBus) this.musicBus.gain.value = this.musicVolume;
    for (const f of this.musicListeners) f();
  }

  /** Call `f` when the music's volume changes (the player starts at the slider's first move up from 0, stops at 0). */
  onMusicVolume(f: () => void): void {
    this.musicListeners.push(f);
  }

  getMusicVolume(): number {
    return this.musicVolume;
  }

  setAnnouncerVolume(v: number): void {
    this.announcerVolume = Math.max(0, Math.min(1, v));
    if (this.announcerBus) this.announcerBus.gain.value = this.announcerVolume;
  }

  getAnnouncerVolume(): number {
    return this.announcerVolume;
  }

  /** The audio context, once unlocked. */
  get context(): AudioContext | null {
    return this.ctx;
  }

  /**
   * Speak one of the owner's announcer lines (unpositioned, on the announcer's volume): its length in seconds, or
   * null when it can't be heard yet (audio locked, or the line not loaded), so the announcer can fall back.
   */
  speak(id: VoiceLine, gain = 1): number | null {
    const ctx = this.ctx;
    const buf = this.voice.get(id);
    if (!ctx || !this.announcerBus || ctx.state !== 'running' || !buf) return null;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g);
    g.connect(this.announcerBus);
    src.onended = () => {
      src.disconnect();
      g.disconnect();
    };
    src.start();
    this.stats.spoken++;
    return buf.duration;
  }

  /** A sound's length in seconds (its first variant), or null if it isn't loaded. */
  duration(id: SoundId): number | null {
    return this.buffers.get(id)?.[0]?.duration ?? null;
  }

  /** How loud a sound is: its loudest 50 ms (its variants' mean) times its gain; 0 until it is loaded. */
  loudness(id: string): number {
    const known = this.loud.get(id);
    if (known !== undefined) return known;
    const list = this.buffers.get(id);
    if (!list?.length || typeof list[0]!.getChannelData !== 'function') return 0;
    let sum = 0;
    for (const b of list) sum += loudest(b.getChannelData(0), b.sampleRate);
    const v = (sum / list.length) * (SOUNDS[id]?.gain ?? 1);
    this.loud.set(id, v);
    return v;
  }

  /** One-shot voices in use (of MAX_VOICES). */
  get voiceCount(): number {
    return this.voices.length;
  }

  /** Number of sounds this page loads: every sound but the lazy ones, plus the lazy ones wanted. */
  get total(): number {
    let n = 0;
    for (const [id, def] of Object.entries(SOUNDS)) if (!def.lazy || this.wanted.has(id)) n++;
    return n;
  }

  /**
   * Lazy sounds something will play (the weapons' own picks: SessionAudio asks for every weapon's): loaded with the
   * game's sounds, or now if those are already loading. Unknown ids and sounds already loaded are ignored.
   */
  want(ids: Iterable<string>): void {
    for (const id of ids) {
      if (!SOUNDS[id]?.lazy || this.wanted.has(id)) continue;
      this.wanted.add(id);
      if (this.loading) void this.ensure(id);
    }
  }

  /** Whether a sound's buffers are in. */
  isLoaded(id: string): boolean {
    return this.buffers.has(id);
  }

  /** Load one sound now if it isn't (the Weapon Manager's play button): resolves when it has loaded or failed. */
  ensure(id: string): Promise<void> {
    const ctx = this.ctx;
    const def = SOUNDS[id];
    if (!ctx || !def) return Promise.resolve();
    return this.ensureAt(ctx, id, def, 0);
  }

  get ready(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master) this.master.gain.value = this.volume;
  }

  getVolume(): number {
    return this.volume;
  }

  /** Load every sound in the manifest but the lazy ones not wanted. Resolves when all have loaded or failed. */
  load(): Promise<void> {
    const ctx = this.ctx;
    if (!ctx) return Promise.resolve();
    this.loading ??= Promise.all(
      Object.entries(SOUNDS)
        .filter(([id, def]) => !def.lazy || this.wanted.has(id))
        .map(([id, def], n) => this.ensureAt(ctx, id, def, n)),
    ).then(() => undefined);
    return this.loading;
  }

  private ensureAt(ctx: AudioContext, id: string, def: SoundDef, n: number): Promise<void> {
    let p = this.loadingOne.get(id);
    if (!p) {
      p = this.loadOne(ctx, id, def, n);
      this.loadingOne.set(id, p);
    }
    return p;
  }

  private async loadOne(ctx: AudioContext, id: string, def: SoundDef, n: number): Promise<void> {
    try {
      let list: AudioBuffer[];
      if (def.synth) {
        // One sound per task, spread out: synthesising them all at once froze the page for most of a second
        // right after the first click (which is usually opening a menu screen).
        await new Promise((r) => setTimeout(r, n * 8));
        const count = def.variants as number;
        list = Array.from({ length: count }, (_, v) => {
          const samples = synthesize(def.synth as SynthRecipe, v);
          const buf = ctx.createBuffer(1, samples.length, SYNTH_RATE);
          buf.copyToChannel(samples, 0);
          return buf;
        });
      } else {
        const files = def.variants as { file: string }[];
        list = await Promise.all(
          files.map(async (_, i) => {
            const res = await fetch(versioned(`${SOUND_BASE}${id}_${i}.ogg`));
            if (!res.ok) throw new Error(`${res.status}`);
            return ctx.decodeAudioData(await res.arrayBuffer());
          }),
        );
      }
      this.buffers.set(id, list);
      this.stats.loaded++;
    } catch (err) {
      this.stats.failed++;
      console.warn(`sound ${id} failed to load`, err);
    }
  }

  /** Move the listener (call once per frame with the camera). */
  setListener(eye: Vec3, yaw: number, pitch: number): void {
    this.earAt = eye;
    this.earYaw = yaw;
    this.earPitch = pitch;
    const ctx = this.ctx;
    if (!ctx) return;
    const l = ctx.listener;
    const cp = Math.cos(pitch);
    // Forward and up in audio space (Z mirrored).
    const f = [Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp] as const;
    const u = [-Math.sin(yaw) * Math.sin(pitch), cp, Math.cos(yaw) * Math.sin(pitch)] as const;
    if (l.positionX) {
      const t = ctx.currentTime;
      l.positionX.setValueAtTime(eye.x, t);
      l.positionY.setValueAtTime(eye.y, t);
      l.positionZ.setValueAtTime(-eye.z, t);
      l.forwardX.setValueAtTime(f[0], t);
      l.forwardY.setValueAtTime(f[1], t);
      l.forwardZ.setValueAtTime(f[2], t);
      l.upX.setValueAtTime(u[0], t);
      l.upY.setValueAtTime(u[1], t);
      l.upZ.setValueAtTime(u[2], t);
    } else {
      l.setPosition(eye.x, eye.y, -eye.z);
      l.setOrientation(f[0], f[1], f[2], u[0], u[1], u[2]);
    }
  }

  /**
   * Split screen (docs/SPLIT_SCREEN.md, "Sound"): the screen's other players' ears, told each frame after the
   * listener's (the first player's). There is one pair of speakers: a sound in the world is heard by the player
   * nearest to it and placed as that player hears it (audio/ears.ts), near sounds are kept and far ones culled by that
   * distance, and what a further player hears stays put for them as everyone moves and turns. None (one player):
   * everything is the listener's, as ever.
   */
  setEars(others: readonly Ear[]): void {
    const had = this.others.length > 0;
    this.others = others;
    this.tuneEars();
    const ctx = this.ctx;
    if (!ctx || (!had && !others.length)) return;
    const listener = this.listenerEar();
    const t = ctx.currentTime;
    for (const v of this.voices) {
      if (!v.ear || !v.panner || !v.at) continue;
      const hearer = others[v.ear - 1];
      // (Their player left: it is the listener's from here.)
      if (!hearer) v.ear = 0;
      const p = hearer ? heardAs(v.at, hearer, listener, PLACE) : v.at;
      v.panner.positionX.setValueAtTime(p.x, t);
      v.panner.positionY.setValueAtTime(p.y, t);
      v.panner.positionZ.setValueAtTime(-p.z, t);
    }
    for (const l of this.loops) l.place();
  }

  private listenerEar(): Ear {
    return { pos: this.earAt, yaw: this.earYaw, pitch: this.earPitch };
  }

  /** Whether the listener's ears are under water (game/dive.ts); a shared screen's other players say it with theirs (Ear.under). */
  setUnder(under: boolean): void {
    if (under === this.under) return;
    this.under = under;
    this.tuneEars();
  }

  /** Whether ear `k`'s world is muffled (tests, the e2e flow). */
  isUnder(k = 0): boolean {
    return k ? !!this.others[k - 1]?.under : this.under;
  }
  private allUnder(): boolean {
    return this.under && this.others.every((o) => o.under);
  }

  /** Ear `k`'s way to the speakers, made when it first hears something. */
  private earOut(k: number): AudioNode {
    return (this.ears[k] ??= this.earWay(this.isUnder(k))).f;
  }
  private earWay(under: boolean): EarWay {
    const f = this.ctx!.createBiquadFilter();
    f.type = 'lowpass';
    // (At half the sample rate a low-pass lets everything through as it is.)
    f.frequency.value = under ? UNDER_WATER_HZ : this.ctx!.sampleRate / 2;
    f.connect(this.master!);
    return { f, under };
  }
  private tuneEars(): void {
    this.ears.forEach((e, k) => this.muffle(e, this.isUnder(k)));
    if (this.echoOut) this.muffle(this.echoOut, this.allUnder());
  }
  /** Going under and coming up: within a tenth of a second, no click. */
  private muffle(e: EarWay, under: boolean): void {
    if (e.under === under) return;
    e.under = under;
    const t = this.ctx!.currentTime;
    const open = this.ctx!.sampleRate / 2;
    e.f.frequency.cancelScheduledValues(t);
    e.f.frequency.setTargetAtTime(under ? UNDER_WATER_HZ : open, t, under ? 0.05 : 0.08);
    if (!under) e.f.frequency.setValueAtTime(open, t + 0.9);
  }

  /** The ear a sound at `at` is heard by: the listener's place, or on a shared screen the nearest player's (setEars). */
  earNear(at: Readonly<Vec3>): Readonly<Vec3> {
    if (!this.others.length) return this.earAt;
    const { ear } = nearestEar(at, this.earAt, this.others);
    return ear ? this.others[ear - 1]!.pos : this.earAt;
  }

  play(id: SoundId, opts: PlayOptions = PLAIN): void {
    const def = SOUNDS[id];
    if (!def) return;
    const range = RANGES[def.range ?? 'mid'];
    const cull = range.cull * (opts.reach ?? 1);
    const at = opts.at;
    // Sound captions are the first player's, by their own distance (a further player's own sound: from where they stand).
    const told = at ?? opts.heardAt;
    const first = told ? Math.hypot(told.x - this.earAt.x, told.y - this.earAt.y, told.z - this.earAt.z) : 0;
    // Captions hear what you would: within range, before the mixer's checks (a muted or locked context still captions).
    this.tell(opts.caption ?? id, told, first, cull, opts.by);
    // Split screen: the player nearest to it hears it (setEars).
    const near = at && this.others.length ? nearestEar(at, this.earAt, this.others) : null;
    const dist = near ? near.dist : at ? first : 0;
    const ctx = this.ctx;
    const master = this.master;
    const list = this.buffers.get(id);
    if (!ctx || !master || ctx.state !== 'running' || !list?.length) return;
    if (dist > cull) {
      this.stats.culled++;
      return;
    }
    // The voice limits, asked before anything is made for it: a sound that gives way costs nothing.
    const own = !at;
    const when = ctx.currentTime + Math.max(0, opts.delay ?? 0);
    const { index, drop } = voiceToSteal(this.voices, id, own, dist, when);
    if (drop) {
      this.stats.dropped++;
      return;
    }
    if (index >= 0) this.stop(this.voices[index]!, when);

    const src = ctx.createBufferSource();
    const buffer = list[opts.run === undefined ? Math.floor(Math.random() * list.length) : takeOf(opts.run, list.length)]!;
    src.buffer = buffer;
    src.playbackRate.value = (def.rate ?? 1) * (opts.rate ?? 1) * (1 + (Math.random() * 2 - 1) * (def.jitter ?? 0));
    const gain = ctx.createGain();
    gain.gain.value = (def.gain ?? 1) * (opts.gain ?? 1);
    let tail: AudioNode = gain;
    src.connect(gain);
    if (opts.muffle) {
      // A suppressor: the crack's top end gone (a thud), whether yours or heard from afar.
      const mf = ctx.createBiquadFilter();
      mf.type = 'lowpass';
      mf.frequency.value = 1400;
      tail.connect(mf);
      tail = mf;
    }
    // Another player's ear hears it (split screen): it goes where the listener hears it the same, and is kept there.
    const hearer = near && near.ear > 0 ? this.others[near.ear - 1] : undefined;
    let placed: PannerNode | null = null;
    if (at) {
      // Air absorption: far sounds lose their top end.
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = Math.min(opts.lowpass ?? 20000, Math.max(1200, 20000 / (1 + dist / 12)));
      const p = hearer ? heardAs(at, hearer, this.listenerEar(), PLACE) : at;
      const panner = new PannerNode(ctx, {
        panningModel: 'HRTF',
        distanceModel: 'inverse',
        refDistance: range.ref,
        rolloffFactor: range.rolloff,
        maxDistance: cull,
        positionX: p.x,
        positionY: p.y,
        positionZ: -p.z,
      });
      tail.connect(lp);
      lp.connect(panner);
      tail = panner;
      placed = panner;
    }
    else if (opts.pan && typeof ctx.createStereoPanner === 'function') {
      const pan = ctx.createStereoPanner();
      pan.pan.value = Math.max(-1, Math.min(1, opts.pan));
      tail.connect(pan);
      tail = pan;
    }
    // (Another player's own sound, made where they stand: their ears'.)
    const by = near ? near.ear : told && this.others.length ? nearestEar(told, this.earAt, this.others).ear : 0;
    tail.connect(opts.announcer && this.announcerBus ? this.announcerBus : inside(id) ? master : this.earOut(by));
    let send: GainNode | null = null;
    let echo = opts.echo ?? 0;
    let room: EchoPlace = opts.room ?? 'small';
    if (opts.echo === undefined && this.roomEcho && !opts.announcer) {
      const share = echoShareOf(id);
      const r = share > 0 ? this.roomEcho(id, told) : null;
      if (r) {
        room = r;
        echo = ROOM.send[r] * share;
      }
    }
    const bus = echo > 0 ? this.echoFor(room) : null;
    if (bus) {
      send = ctx.createGain();
      send.gain.value = Math.min(1, echo);
      tail.connect(send);
      send.connect(bus);
      this.echoStats[room]++;
    }

    const offset = Math.max(0, Math.min(buffer.duration * 0.5, opts.offset ?? 0));
    const full = buffer.duration / src.playbackRate.value;
    const voice: Voice = { id, src, started: when, ends: when + full - offset / src.playbackRate.value, gain, own, dist };
    if (hearer && placed && at) {
      voice.ear = near!.ear;
      voice.panner = placed;
      voice.at = { x: at.x, y: at.y, z: at.z };
    }
    if (opts.chain !== undefined) {
      for (const v of this.voices) if (v.chain === opts.chain) this.handOver(v, when);
      voice.chain = opts.chain;
    }
    this.voices.push(voice);
    src.onended = () => {
      const i = this.voices.indexOf(voice);
      if (i >= 0) this.voices.splice(i, 1);
      src.disconnect();
      tail.disconnect();
      send?.disconnect();
    };
    src.start(when, offset);
    // A far world copy of a long gun report rings shorter (worldTail): faded over its last quarter, then stopped,
    // which frees its voice.
    if (opts.most !== undefined || (at && !opts.ring && id.startsWith('fire.'))) {
      const keep = opts.most !== undefined ? Math.min(full, opts.most) : worldTail(full, dist, cull);
      if (keep < full) {
        voice.ends = when + keep;
        voice.fades = true;
        const g = gain.gain.value;
        gain.gain.setValueAtTime(g, when + keep * 0.75);
        gain.gain.linearRampToValueAtTime(0, when + keep);
        src.stop(when + keep);
      }
    }
    this.stats.played++;
  }

  /** Its shooter fired again: a far shot's ring fades out as the new one starts (`when`). */
  private handOver(v: Voice, when: number): void {
    v.chain = undefined;
    const t = Math.max(when, v.started);
    const g = v.gain!.gain;
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0, t + CHAIN_FADE);
    v.src.stop(t + CHAIN_FADE);
    v.ends = t + CHAIN_FADE;
    v.fades = true;
  }

  /** Cut `v` to make room for a sound that starts at `when`: it rings until then (one fading already goes now). */
  private stop(v: Voice, when = 0): void {
    try {
      // A short fade, not a click: a cut voice dies away over STEAL_FADE seconds.
      const now = this.ctx?.currentTime ?? 0;
      const t = v.fades ? now : Math.max(now, when);
      if (v.gain && this.ctx) {
        if (v.fades) v.gain.gain.cancelScheduledValues(t);
        v.gain.gain.setValueAtTime(v.gain.gain.value, t);
        v.gain.gain.linearRampToValueAtTime(0, t + STEAL_FADE);
        v.src.stop(Math.max(t, v.started) + STEAL_FADE);
      } else v.src.stop();
    } catch {
      // Already stopped.
    }
    const i = this.voices.indexOf(v);
    if (i >= 0) this.voices.splice(i, 1);
  }

  /** Sound captions for a steady sound still going (a loop's caption, refreshed by game/loopAudio.ts): as `play` tells them, within range. */
  note(id: string, at?: Vec3): void {
    if (!this.onSound && !this.seatHooks.size) return;
    const range = RANGES[SOUNDS[id]?.range ?? 'mid'];
    const d = at ? Math.hypot(at.x - this.earAt.x, at.y - this.earAt.y, at.z - this.earAt.z) : 0;
    this.tell(id, at, d, range.cull, undefined);
  }

  /** Loops playing now (tests, the stats overlay). */
  get loopCount(): number {
    return this.loops.size;
  }

  /**
   * Start a looping sound (sound pass 2: active sounds, engines, ambience): one of its variants at random, looped
   * whole (its file is cut to loop seamlessly: tools/content/sonniss-audio.mjs `loop`), faded in over `fadeIn` seconds.
   * Positioned with `at` (as `play`, without the distance cull: the caller keeps the nearest), else round you. Null
   * when it can't play yet (audio locked or the sound not loaded: call again later) or MAX_LOOPS already play. Loops
   * take no voices from one-shot sounds. Captions: `onSound` is told at the start; a caller refreshes a steady line.
   */
  loop(id: string, opts: { at?: Vec3; gain?: number; rate?: number; fadeIn?: number } = {}): LoopHandle | null {
    const def = SOUNDS[id];
    const ctx = this.ctx;
    const master = this.master;
    const list = this.buffers.get(id);
    if (!def || !ctx || !master || ctx.state !== 'running' || !list?.length || this.loops.size >= MAX_LOOPS) return null;
    const range = RANGES[def.range ?? 'mid'];
    const src = ctx.createBufferSource();
    src.buffer = list[Math.floor(Math.random() * list.length)]!;
    src.loop = true;
    const baseRate = def.rate ?? 1;
    src.playbackRate.value = baseRate * (opts.rate ?? 1);
    const gain = ctx.createGain();
    const level = (g: number | undefined) => (def.gain ?? 1) * (g ?? 1);
    const t0 = ctx.currentTime;
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(level(opts.gain), t0 + Math.max(0.02, opts.fadeIn ?? 0.3));
    src.connect(gain);
    let lp: BiquadFilterNode | null = null;
    let panner: PannerNode | null = null;
    let tail: AudioNode = gain;
    // Where it is in the world (a positioned loop), and where that is put for the listener: there, or on a shared
    // screen where the nearest player hears it from (setEars; audio/ears.ts), by whose distance it is muffled.
    const where: Vec3 | null = opts.at ? { x: opts.at.x, y: opts.at.y, z: opts.at.z } : null;
    const hear = (): { p: Readonly<Vec3>; dist: number; ear: number } => {
      const near = nearestEar(where!, this.earAt, this.others);
      const hearer = near.ear > 0 ? this.others[near.ear - 1] : undefined;
      return { p: hearer ? heardAs(where!, hearer, this.listenerEar(), PLACE) : where!, dist: near.dist, ear: near.ear };
    };
    if (where) {
      lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      const { p } = hear();
      panner = new PannerNode(ctx, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: range.ref, rolloffFactor: range.rolloff, maxDistance: range.cull, positionX: p.x, positionY: p.y, positionZ: -p.z });
      gain.connect(lp);
      lp.connect(panner);
      tail = panner;
    }
    let out = this.earOut(where ? hear().ear : 0);
    tail.connect(out);
    // Start somewhere into it, so two fires lit together don't crackle in step.
    src.start(t0, Math.random() * src.buffer.duration);
    const muffle = (d: number) => {
      if (lp) lp.frequency.setTargetAtTime(Math.max(1200, 20000 / (1 + d / 12)), ctx.currentTime, 0.1);
    };
    if (where) muffle(hear().dist);
    let stopped = false;
    let dead = false;
    const loops = this.loops;
    const outFor = (ear: number): AudioNode => this.earOut(ear);
    const kill = () => {
      if (dead) return;
      dead = stopped = true;
      loops.delete(handle);
      try {
        src.stop();
      } catch {
        // Already stopped.
      }
      src.disconnect();
      tail.disconnect();
      gain.disconnect();
      lp?.disconnect();
    };
    const handle = {
      id,
      get stopped() {
        return stopped;
      },
      set(o: { at?: Vec3; gain?: number; rate?: number }) {
        if (stopped) return;
        const t = ctx.currentTime;
        if (o.gain !== undefined) gain.gain.setTargetAtTime(level(o.gain), t, 0.08);
        if (o.rate !== undefined) src.playbackRate.setTargetAtTime(baseRate * o.rate, t, 0.08);
        if (o.at && where) {
          where.x = o.at.x;
          where.y = o.at.y;
          where.z = o.at.z;
          handle.place();
        }
      },
      /** Put it where it is heard from now (it moved, or on a shared screen the players did). */
      place() {
        if (stopped || !panner || !where) return;
        const t = ctx.currentTime;
        const { p, dist, ear } = hear();
        const now = outFor(ear);
        if (now !== out) {
          // (Another player's ears have it now.)
          panner.disconnect();
          panner.connect((out = now));
        }
        panner.positionX.setTargetAtTime(p.x, t, 0.05);
        panner.positionY.setTargetAtTime(p.y, t, 0.05);
        panner.positionZ.setTargetAtTime(-p.z, t, 0.05);
        muffle(dist);
      },
      stop(fade = 0.25) {
        if (stopped) return;
        const t = ctx.currentTime;
        gain.gain.cancelScheduledValues(t);
        gain.gain.setValueAtTime(gain.gain.value, t);
        gain.gain.linearRampToValueAtTime(0, t + Math.max(0.015, fade));
        loops.delete(handle);
        setTimeout(kill, Math.max(15, fade * 1000) + 60);
        // Counted as stopped at once: a caller may start another in its place.
        stopped = true;
        try {
          src.stop(t + Math.max(0.015, fade) + 0.02);
        } catch {
          // Already stopped.
        }
      },
      kill,
    };
    loops.add(handle);
    if (this.onSound || this.seatHooks.size) {
      const d = opts.at ? Math.hypot(opts.at.x - this.earAt.x, opts.at.y - this.earAt.y, opts.at.z - this.earAt.z) : 0;
      this.tell(id, opts.at, d, range.cull, undefined);
    }
    this.stats.played++;
    return handle;
  }

  /** Silence everything (leaving a match): one-shot voices and loops. */
  stopAll(): void {
    for (const v of [...this.voices]) this.stop(v);
    for (const l of [...this.loops]) l.stop(0.05);
  }
}
