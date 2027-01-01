import type { DiveCue } from './dive.ts';
import { wallSectionAt, CORE_WEAPONS, THROWABLE_DEFS, type ThrowableKind, ELECTRIC_FENCE, PLAYER, STANCES, UNARMED, lookGroup, borderShockLines, borderStyles, fenceRun, getItem, shockLineNearest, type ShockLine, type MapDocument, type GameEvent, type Tuple3, type Vec3, type WeaponDefinition, getWeapon, getProp, glassAt, propBreakLook, SHIELD_ZONE, weaponByCode } from '@tiletrigger/shared';
import { attachmentModsFor } from './attachments.ts';
import { doorSound } from './doorSounds.ts';
import type { AttachmentMods } from '@tiletrigger/shared/attachments';
import { RELOAD_SOUNDS, ReloadEars } from './reloadSounds.ts';
import { gunPan } from './pairView.ts';
import { SOUNDS, type AudioSystem, type LoopHandle, type PlayOptions, type SoundId } from '../audio/audio.ts';
import { Announcer, loadVoiceLines, type AnnouncerOut } from '../audio/announcer.ts';
import type { LocalPlayer } from './prediction.ts';
import { WindAudio, type Winder } from './windAudio.ts';
import type { RemotePose } from './interpolation.ts';
import { activeSoundIds } from './loopAudio.ts';
import { shieldStrikeSound, shieldWearSound } from './shieldWear.ts';
import { ExplosionVoice } from '../audio/explosionLayers.ts';
import { FAR_TAKE_IDS, FarShots, farGunFor } from '../audio/farShots.ts';
import { NearMiss, type Head } from '../audio/nearMiss.ts';
import { Reactions, reactionIds } from '../audio/reactions.ts';
import type { Outside } from '../audio/surroundings.ts';
import { smallSplash, splashSpecOf } from './fxMap.ts';
import { SplashMerge } from './splashMerge.ts';
import { perfOn } from './perfSwitches.ts';
import { ArmorBreakWatch } from './armorBreak.ts';
import { HitCues } from './hitCues.ts';
import { blowKind, hitKind, tookByShield, type HitKind } from './hitKind.ts';
import type { RoomSize } from '../audio/roomEcho.ts';

/** Metres walked per footstep. */
const STRIDE = 2.3;
/** Kills this close together (seconds) count towards a multi-kill (the announcer's chain uses the same window). */
const MULTI_KILL_WINDOW = 4;
/**
 * Your hit, by sound (GUNPLAY_SPEC §21): a crisp tick for flesh, a chime for the head, a muted clank for armour, and off a
 * shield a hollow ping: the clank lighter, and the chime far down and left ringing. `note`: the ring keeps its one pitch
 * through a burst (three takes of it over each other beat against one another: a buzz).
 */
const HIT_SOUNDS: Readonly<Record<HitKind, readonly { id: SoundId; rate?: number; gain?: number; note?: true }[]>> = {
  body: [{ id: 'ui.hit' }],
  head: [{ id: 'ui.hit.head' }],
  armor: [{ id: 'ui.hit.armor' }],
  shield: [{ id: 'ui.hit.armor', rate: 1.35, gain: 0.5 }, { id: 'ui.hit.head', rate: 0.42, gain: 0.36, note: true }],
};

/** What somebody's spawn protection says when it takes a hit, heard where it landed: a field's short crackle, no flesh (3 to 4 dB under a hit on a body). */
const PROTECTION_SOUND = { id: 'impact.energy', gain: 1 } as const satisfies { id: SoundId; gain: number };

/** A kill this soon (ms) after its killer's blast with the same weapon was that blast's. */
const BLAST_KILL_MS = 300;
/** A Stormvolt bolt leaping on to the next one (an `arc` event's `b`): the electric fuse's snap, the gun's hit sound too. */
export const BOLT_LEAP_SOUND = 'fire.arc.b';

/**
 * The Gravity Inverter's own sounds (group 1 sound pass, docs/AUDIO.md "Group 1's own sounds"): a low knock as it goes
 * off under someone and a glassy shimmer swelling through the lift; shot before it goes off, the knock alone, higher.
 */
export const FLOAT_SOUNDS = { trip: 'fx.30', lift: 'inverter.lift' } as const;

/** What the Barrier Foam Cannon's wall says (all ours, synth.ts): stiffening as it sets, a round stopping in it, shot to pieces. */
export const FOAM_SOUNDS = { set: 'foam.set', hit: 'foam.hit', foam: 'foam.break' } as const;

/** What the Rewind Mine says (all ours, synth.ts): each step of its hand, somebody sent back, nowhere to go back to, shot. */
export const REWIND_SOUNDS = { tick: 'rewind.tick', back: 'rewind.snap', none: 'rewind.fail', pop: 'rewind.break' } as const;

/** The EMP: its pulse, power leaving and coming back; and for the one jammed alone, a thin whine and, whole again, a chime. */
export const EMP_SOUNDS = { burst: 'emp.burst', down: 'emp.down', up: 'emp.up', jam: 'emp.jam', back: 'emp.back' } as const;

/**
 * What picking up `item` sounds like: its weapon's or grenade's own (content/sounds.json `pickup.<weapon>`, the Barrier
 * Foam Cannon's; `pickup.<throwable>`, the Rewind Mine's), a newer power-up's own (`powerup.<kind>`; Speed and Damage share one), else its kind's.
 */
export function pickupSoundOf(item: string): SoundId {
  const fx = getItem(item)?.effect;
  if (fx?.kind === 'powerup' && fx.powerup !== 'speed' && fx.powerup !== 'damage') return `powerup.${fx.powerup}` as SoundId;
  const own = fx?.kind === 'weapon' ? `pickup.${fx.weapon.replace(/^core\./, '')}` : fx?.kind === 'throwable' ? `pickup.${fx.throwable}` : '';
  return (SOUNDS[own] ? own : `pickup.${fx?.kind ?? 'ammo'}`) as SoundId;
}

/** A charge weapon's shot (the Hyper Lumen) by how full the charge was (0-1): a tap smaller and higher, a full charge the whole report. */
export function chargeVoice(c: number | undefined): { gain: number; rate: number } | null {
  if (c === undefined) return null;
  const f = Math.max(0, Math.min(1, c));
  return { gain: 0.55 + 0.45 * f, rate: 1.2 - 0.2 * f };
}

/** Small splashes heard as their own sound (`?perfoff=streamfx`: every splash a boom, as before). */
const STREAM_FX = perfOn('streamfx');
const weaponDef = (id: string) => CORE_WEAPONS[id];
/** Shotgun pellets that each make an impact sound (the rest would only add mush). */
const MAX_IMPACTS_PER_SHOT = 2;

/** Every sound a weapon plays: its shot, near and from afar, its second trigger's, its reload, its pump or bolt, its own blast and hit; and a throwable's blast. */
export function weaponSoundIds(): Set<string> {
  const out = new Set<string>();
  for (const def of Object.values(CORE_WEAPONS)) {
    out.add(def.view.sound ?? `fire.${def.id.replace(/^core\./, '')}`);
    if (def.view.altShot?.sound) out.add(def.view.altShot.sound);
    if (def.view.reloadSound) out.add(def.view.reloadSound);
    if (def.view.cycle?.sound) out.add(def.view.cycle.sound);
    if (def.view.explosionSound) out.add(def.view.explosionSound);
    if (def.view.impactSound) out.add(def.view.impactSound);
    if (def.view.wind) out.add(def.view.wind.sound);
  }
  for (const t of Object.values(THROWABLE_DEFS)) if (t.explosionSound) out.add(t.explosionSound);
  // The Gravity Inverter's lift and its pop (the `float` event).
  for (const id of Object.values(FLOAT_SOUNDS)) out.add(id);
  for (const id of Object.values(FOAM_SOUNDS)) out.add(id);
  for (const id of Object.values(RELOAD_SOUNDS)) out.add(id);
  for (const id of Object.values(REWIND_SOUNDS)) out.add(id);
  for (const id of Object.values(EMP_SOUNDS)) out.add(id);
  // A firearm heard from afar (audio/farShots.ts).
  for (const id of FAR_TAKE_IDS) out.add(id);
  out.add(BOLT_LEAP_SOUND);
  // Their active sounds (sound pass 2: fires, hisses, the gravity pull, a burning flare), looped while they last.
  for (const id of activeSoundIds()) out.add(id);
  return out;
}

/** A grenade's bounce by what it knocked on (the struck surface's impact family): metal rings, wood knocks, soft ground thuds. */
export function bounceSoundOf(impact: SoundId | null): SoundId {
  switch (impact) {
    case 'impact.metal':
    case 'impact.sheet':
      return 'bounce.metal';
    case 'impact.wood':
      return 'bounce.wood';
    case 'impact.soft':
      return 'bounce.soft';
    case 'water.splash':
      return 'water.splash';
    default:
      return 'bounce.hard';
  }
}

/**
 * The blast sound of what blew up (`weapon`: a weapon's id, or a throwable's `core.<kind>`): its own (the Weapon
 * Manager's Explosion pick), else the shared one.
 */
export function explosionSoundOf(weapon: string | undefined): SoundId {
  if (!weapon) return 'explosion';
  const own = CORE_WEAPONS[weapon]?.view.explosionSound ?? THROWABLE_DEFS[weapon.replace(/^core\./, '') as ThrowableKind]?.explosionSound;
  return (own ?? 'explosion') as SoundId;
}

/** A weapon's own hit sound (the Weapon Manager's Impact pick), layered on the struck surface's; none by default. */
export const impactSoundOf = (weapon: string): SoundId | null => (CORE_WEAPONS[weapon]?.view.impactSound as SoundId | undefined) ?? null;
const fireSound = (weaponId: string) => (CORE_WEAPONS[weaponId]?.view.sound ?? `fire.${weaponId.replace(/^core\./, '')}`) as SoundId;
export type { EngineMount } from './loopAudio.ts';

const tuple = (p: readonly number[]): Vec3 => ({ x: p[0]!, y: p[1]!, z: p[2]! });

/**
 * Turns one match's events and movement into sounds. Local actions (own shots,
 * footsteps, reloads) play immediately from prediction and without position;
 * everything else is positioned in the world.
 */
/** How often an arc sentry's locked arc is heard (ms): its hits come ten a second. */
const ARC_SOUND_MS = 300;

/**
 * One local player's own sounds' memory (steps and landings, reload and weapon cues, dry fire, kills in a row): the
 * first player's, and on a shared screen each further player's (SessionAudio.seat). There is one pair of speakers
 * (docs/SPLIT_SCREEN.md, "Sound"): everyone's own sounds play centred, as the first player's always have.
 */
class OwnSounds {
  stride = 0;
  wasGrounded = true;
  fallSpeed = 0;
  /** Their reload, stage by stage (reloadSounds.ts). */
  readonly reload = new ReloadEars();
  prevHeld = 0;
  dryFireAt = 0;
  recentKills: number[] = [];
  /** Which of their rounds broke someone's armour (armorBreak.ts: the match's events don't say whose round did). */
  readonly armorBreaks = new ArmorBreakWatch();
  /** Their hits and kills in the message being read, heard when it is read to its end (SessionAudio.settle). */
  readonly hits = new HitCues();
  /** A further player's announcer for their own kills (the first player's is SessionAudio's `announcer`). */
  announcer: Announcer | null = null;

  /**
   * `slot`: whose they are. `head`: where that player's head is, for a further player (null: the first player, at the
   * listener): their sounds ring in the room they stand in and caption from there (PlayOptions.heardAt). `whirr`:
   * their zipline trolley's key (SessionAudio.whirrAt).
   */
  constructor(
    readonly slot: () => number,
    private readonly head: (() => Vec3 | undefined) | null = null,
    readonly whirr = -1,
  ) {}

  /** Where they are (their head), for a kill's distance. */
  where(): Vec3 | undefined {
    return this.head?.();
  }

  /** A further player's sound, said from where they stand (nothing for the first player's: the listener's own). */
  from(): Pick<PlayOptions, 'heardAt' | 'by'> | undefined {
    const at = this.head?.();
    return at ? { heardAt: at, by: this.slot() } : undefined;
  }
}

/**
 * A further local player's own sounds on a shared screen (SessionAudio.seat): what the session plays for the first
 * player from their prediction (their shots, steps, reloads), for this one.
 */
export interface SeatSounds {
  shot(def: WeaponDefinition, alt?: boolean, delay?: number, pan?: number, charge?: number): void;
  dryFire(now: number): void;
  fireModeClick(): void;
  step(local: LocalPlayer, before: Vec3, speedScale: number, mounted?: boolean): void;
  weapon(local: LocalPlayer): void;
  heartbeat(level: number): void;
  /** Their head under water and up again (game/dive.ts), each frame's sounds. */
  dive(cues: readonly DiveCue[]): void;
  /** Whether an EMP has their display (SessionAudio.jammed), each frame. */
  jammed(out: boolean, alive: boolean): void;
  /**
   * Their own announcer: their kills, multi-kills, streaks and special kills (docs/AUDIO_MUSIC_ANNOUNCER_PLAN.md),
   * through the one voice the screen's announcers share (one line at a time). Match lines are everyone's, said once.
   */
  readonly announcer: Announcer;
  /** They leave the screen: their sounds are everyone else's again. */
  leave(): void;
}

export class SessionAudio {
  private readonly pickupAt = new Map<string, Vec3>();
  private entities: MapDocument['entities'] = [];
  private doc: MapDocument | null = null;
  private readonly strides = new Map<number, { x: number; z: number; acc: number }>();
  /** The first player's own sounds' memory, and each further local player's (split screen: seat()). */
  private readonly mine: OwnSounds;
  /** Wind-up and charge sounds (windAudio.ts), and this frame's winding guns, gathered until `tick` plays them. */
  private readonly wind: WindAudio;
  private winders: Winder[] = [];
  private readonly seats: OwnSounds[] = [];
  /** The last further player's zipline trolley key (theirs count down from the first player's -1). */
  private seatKey = -1;
  private fences: ShockLine[] = [];
  private humAt = 0;
  /** Force fields (block index and the run of its long side) and when one last hummed. */
  private fields: { i: number; line: ShockLine }[] = [];
  private fieldHumAt = 0;
  /** When each arc sentry (mount index) last crackled: its arc hits ten times a second, heard every ARC_SOUND_MS. */
  private readonly arcSoundAt = new Map<number, number>();
  /** Recent blasts (who, with what, when; `key` tells them apart), for the announcer's explosive kills. */
  private blasts: { s: number; w: string; at: number; key: string }[] = [];
  private blastCount = 0;
  /** The announcer's "3, 2, 1, FIGHT!" is under way (the countdown's beeps give way). */
  private countingDown = false;

  /** The owner's announcer (audio/announcer.ts): lines on match flow, objectives and your kills. */
  readonly announcer: Announcer;
  /** What every announcer on this screen says through: the owner's line, or a Kenney sound. */
  private readonly voiceOut: AnnouncerOut = {
    speak: (line) => this.audio.speak(line),
    sound: (id) => {
      const secs = this.audio.duration(id);
      if (secs !== null) this.audio.play(id, { announcer: true });
      return secs;
    },
  };

  /** A player's look (the roster's, or this life's): "blew up a dog" asks if it is an animal. */
  lookOf: (slot: number) => string | undefined = () => undefined;

  /** Your own position (the predicted one), for a kill's distance, and your head (alive), for a shared screen's captions. */
  myPos: () => Vec3 | undefined = () => undefined;
  myHead: () => Vec3 | undefined = () => undefined;

  /** At the match's end: whether you top the board (most kills, nobody level with you). */
  topScorer: () => boolean = () => false;
  /** ...and the score the match was won with. */
  wonWith: () => number = () => 0;
  /** A player's health now, 0 to 1 (null: not known). */
  healthOf: (slot: number) => number | null = () => null;

  /** Bomb and Breakthrough: the attacking team this round, as the snapshot has it (ModeHud.attackTeam), else null. */
  attackers: () => string | null = () => null;

  /** The low-health warning's heartbeat (lowHealth.ts): louder as it gets worse, never loud. */
  heartbeat(level: number, who = this.mine): void {
    this.audio.play('ui.heartbeat', { gain: 0.45 + 0.55 * Math.max(0, Math.min(1, level)), ...who.from() });
  }

  /** Your head under water and up again: bubbles, the strain, the gasp and the breaths after it (game/dive.ts). */
  dive(cues: readonly DiveCue[], who = this.mine): void {
    for (const c of cues) this.audio.play(c.id, { gain: c.gain, ...who.from() });
  }

  /** Whether a block (entity index) is up: force fields only hum while they stand. */
  blockPresent: (i: number) => boolean = () => true;

  /** Your team in team modes (null otherwise), for objective and round announcements. */
  myTeam: () => string | null = () => null;

  /**
   * The sound of a round from `from` landing at `to` in the level: its surface type's sound family (game/fxMap.ts
   * impactSoundId; the session asks the view what it struck). Default: the one generic impact.
   */
  worldImpact: (from: Vec3, to: Vec3) => SoundId | null = () => 'impact.world';
  /** Whether the water stopped a round that ended at `to` (no wall there to knock on). */
  stoppedByWater: (from: Vec3, to: Vec3) => boolean = () => false;

  /**
   * The footstep for feet at `at`: the recorded steps of the surface under them (game/fxMap.ts footstepSoundId; the
   * session asks the view what is underfoot, from the map on this machine, so nothing is sent). Default: the plain one.
   */
  stepSound: (at: Vec3) => SoundId = () => 'footstep';

  /**
   * The room echo a blast at `at` rings in (null: not under a roof; the view's room probe, audio/roomEcho.ts): its
   * crack and body go to that room's echo, small or large.
   */
  roomAt: (at: Vec3) => RoomSize | null = () => null;

  /** What a gun outdoors at `at` echoes off: a street's house fronts, hills, or nothing (audio/surroundings.ts, from the view's level). */
  outsideAt: (at: Vec3) => Outside = () => 'open';

  /** Whether the level leaves the straight line between two places free (a round still in the air on its way past somebody). */
  clearLine: (from: Vec3, to: Vec3) => boolean = () => true;

  /** How flat a round from `from` struck the level at `to`: 0 straight on, 1 along the surface (a ricochet's odds). */
  grazeAt: (from: Vec3, to: Vec3) => number = () => 0.5;

  /** Everyone else's gunfire: as late, as dull and as far off as they are (audio/farShots.ts). */
  private readonly far: FarShots;
  /** Rounds going by a head on this screen, or landing close to it (audio/nearMiss.ts), and those heads (kept, filled in for each shot). */
  private readonly near: NearMiss;
  private readonly heads: Head[] = [];
  /** Characters' wordless reactions: hurt, going down, a hard effort (audio/reactions.ts). */
  private readonly voices: Reactions;
  /** Layered explosions (audio/explosionLayers.ts): picks each blast's recordings. */
  private readonly boom = new ExplosionVoice();
  /** Small splashes heard per shooter, a stream's merged. */
  private readonly splashMerge = new SplashMerge();
  /** play()'s options for a blast's layers, reused (nothing allocated per blast but the audio nodes). */
  private readonly boomOpts: { at: Vec3; gain: number; rate: number; delay: number; lowpass: number; offset: number; echo: number; room: RoomSize; caption: string | undefined } = { at: { x: 0, y: 0, z: 0 }, gain: 1, rate: 1, delay: 0, lowpass: 20000, offset: 0, echo: 0, room: 'small', caption: undefined };

  /** Whether a kill of this victim makes the wet splat: blood is shown (the map's setting and the player's) and the victim's blood is a liquid (not bone dust or a wisp). */
  bloodOn: (victim: number) => boolean = () => true;

  constructor(
    private readonly audio: AudioSystem,
    private readonly localSlot: () => number,
  ) {
    // (On a shared screen the first player's own sounds say where they were made too, so the other players' captions
    // tell them; with one player they are the listener's, as ever.)
    this.mine = new OwnSounds(localSlot, () => (this.seats.length ? this.myHead() : undefined));
    this.far = new FarShots(audio, (at) => this.roomAt(at), (at) => this.outsideAt(at));
    this.near = new NearMiss(audio, (from, to) => this.clearLine(from, to), (from, to) => this.grazeAt(from, to));
    this.voices = new Reactions(
      {
        play: (id, o) => audio.play(id, o),
        distance: (at) => {
          const ear = typeof audio.earNear === 'function' ? audio.earNear(at) : at;
          return Math.hypot(at.x - ear.x, at.y - ear.y, at.z - ear.z);
        },
      },
      (slot) => this.lookOf(slot),
    );
    this.wind = new WindAudio({ play: (id, o) => audio.play(id as SoundId, o), loop: (id, o) => (typeof audio.loop === 'function' ? audio.loop(id, o) : null) });
    this.announcer = new Announcer(this.voiceOut, localSlot);
    // Its lines load once the game's sounds are in, when the page is idle (never on the match's way in).
    if (typeof audio.onUnlock === 'function') loadVoiceLines(audio);
    // The weapons' own sounds that are picker-only alternates (content/sounds.json `lazy`, the Weapon Manager's picks)
    // load with the game's sounds; the rest of the picker's library never loads in a match.
    if (typeof audio.want === 'function') audio.want([...weaponSoundIds(), ...this.boom.ids, ...reactionIds()]);
  }

  /**
   * One blast's layered sound (audio/explosionLayers.ts): crack, body (the weapon's Explosion pick when it has one),
   * the far rumble and, after a big one, debris. Only the body captions ("Explosion", as before); the other layers
   * ride as `explosion.debris`, which captions nothing.
   */
  private blast(at: Vec3, radius: number, vehicle: boolean, weapon: string | undefined): void {
    const own = explosionSoundOf(weapon);
    // (From the ear that hears it: on a shared screen, the nearest player's.)
    const ear = this.audio.earNear?.(at) ?? this.audio.earAt ?? at;
    const dist = Math.hypot(at.x - ear.x, at.y - ear.y, at.z - ear.z);
    const o = this.boomOpts;
    o.at = at;
    const room = this.roomAt(at);
    o.room = room ?? 'small';
    const voices = this.boom.plan({ radius, dist, indoors: room !== null, vehicle, override: own === 'explosion' ? null : own, now: performance.now() });
    for (const v of voices) {
      o.gain = v.gain;
      o.rate = v.rate;
      o.delay = v.delay;
      o.lowpass = v.lowpass;
      o.offset = v.offset;
      o.echo = v.echo;
      o.caption = v.layer === 'body' ? undefined : 'explosion.debris';
      this.audio.play(v.id as SoundId, o);
    }
  }

  /** Every frame: the gunfire heard by now, and the announcer says what's waiting once the last line is done. */
  tick(now: number): void {
    this.far.tick(now);
    // Wind-ups and charges (windAudio.ts): every local player's and everyone else's this frame.
    this.wind.update(this.winders);
    this.winders = [];
    this.announcer.update(now / 1000);
    for (const s of this.seats) s.announcer?.update(now / 1000);
  }

  /** King of the Hill: the hill your side holds is contested. */
  hillContested(now = performance.now()): void {
    this.announcer.hill('contested', now / 1000);
  }

  /** King of the Hill: a side was named as holding the hill (hillCalls.ts), yours or not. */
  hillHeld(ours: boolean): void {
    this.audio.play(ours ? 'cue.chime' : 'cue.buzzer', { gain: 0.6 });
  }

  /** A new match (or rejoining): every announcer on the screen forgets the last one's counts, and its gunfire is over. */
  resetAnnouncers(): void {
    this.far.clear();
    this.near.clearAll();
    this.announcer.reset();
    this.mine.hits.clear();
    for (const s of this.seats) {
      s.announcer?.reset();
      s.hits.clear();
    }
  }

  /** An arc sentry starting its wind-up on someone: the warning (break its line of sight). */
  sentryCharge(at: Vec3): void {
    this.audio.play('trap.warn', { at });
  }

  setMap(doc: MapDocument): void {
    this.far.clear();
    this.near.clearAll();
    this.audio.prepareOutside?.();
    this.entities = doc.entities;
    this.doc = doc;
    // Electric fences hum: the border's, and placed ones that are always on.
    this.fences = Object.values(borderStyles(doc)).includes('fence') ? borderShockLines(doc, 0) : [];
    for (const e of doc.entities) {
      if (e.kind !== 'trap' || e.trap !== 'shock' || e.activation !== 'always' || !e.startEnabled) continue;
      const run = fenceRun(e);
      this.fences.push({ a: run.a, b: run.b, y0: e.position[1], height: ELECTRIC_FENCE.height, push: null, entity: null });
    }
    for (const e of doc.entities) if (e.kind === 'pickup') this.pickupAt.set(e.id, tuple(e.position));
    // Force fields hum along their long side.
    this.fields = [];
    doc.entities.forEach((e, i) => {
      if (e.kind !== 'block' || !e.field) return;
      const [w, h, d] = e.size;
      const along = w >= d ? w / 2 : d / 2;
      const [ax, az] = w >= d ? [Math.cos(e.yaw), -Math.sin(e.yaw)] : [Math.sin(e.yaw), Math.cos(e.yaw)];
      const [x, , z] = e.position;
      this.fields.push({ i, line: { a: [x - ax * along, z - az * along], b: [x + ax * along, z + az * along], y0: e.position[1], height: h, push: null, entity: null } });
    });
  }

  /** Someone or something going into water (the view's splash effects call this). */
  splash(at: Vec3): void {
    this.audio.play('water.splash', { at });
  }

  /** A round spent in open water: a dull thup under the surface, not the knock and ricochet of a wall. */
  private spentInWater(from: Tuple3, to: Tuple3): boolean {
    if (!this.stoppedByWater(tuple(from), tuple(to))) return false;
    this.audio.play('bullet.thup', { at: tuple(to), gain: 0.6, rate: 0.7, lowpass: 900 });
    return true;
  }

  joined(): void {
    // The announcer waits for the countdown's "Go!" (countdownBeep).
  }

  /**
   * One tick of the start countdown (`secondsLeft`), or the "Go!" when it ends. At 3 the announcer's "3, 2, 1,
   * FIGHT!" starts (its FIGHT on the Go), and the beeps under it stop; without it, the old "Fight!" on the Go.
   */
  countdownBeep(go: boolean, secondsLeft = 0, now = performance.now()): void {
    if (go) {
      this.countingDown = false;
      this.announcer.started(now / 1000);
      return;
    }
    if (this.announcer.countdown(secondsLeft, now / 1000)) this.countingDown = true;
    if (!this.countingDown) this.audio.play('message');
  }

  /** A shot the local player just fired (predicted); `delay`: seconds to wait, its tick's place in a slow frame (shotDelay). */
  localShot(def: WeaponDefinition, alt = false, delay = 0, pan = 0, who = this.mine, charge?: number): void {
    // (A further player's on a shared screen, `who`: with their own attachments, captioned as their gunfire.)
    const from = who.from();
    const told = from && { ...from, caption: 'fire.shot' };
    const own = alt ? def.view.altShot : undefined;
    if (own) this.audio.play(own.sound as SoundId, { rate: own.rate ?? 1, gain: 1.15, delay, ...told });
    // (`pan`: a pair's guns sound a little to their own side, pairView.ts gunPan; one gun's stays in the middle.)
    else this.audio.play(alt && def.alt?.kind === 'projectile' && def.alt.ammo === 'own' ? 'fire.launcher' : fireSound(def.id), { ...(pan ? { delay, pan } : { delay }), ...(alt ? {} : shotVoice(attachmentModsFor(def, from?.by))), ...(alt ? {} : chargeVoice(charge)), ...told });
    // A pump gun's pump, worked after the shot (its `view.cycle`).
    const cycle = def.view.cycle;
    if (cycle) this.audio.play(cycle.sound as SoundId, { ...(pan ? { delay: delay + cycle.at, pan } : { delay: delay + cycle.at }), ...(from && { ...from, caption: 'fire.cycle' }) });
  }

  /** Foam setting, or shot to pieces, at `at` (the covers say when: coverState.ts). */
  foam(what: 'set' | 'foam', at: Vec3): void {
    this.audio.play(FOAM_SOUNDS[what], { at });
  }

  /** Something an EMP switched off (`on` false), or its power back, at `at` (mountState.ts takePower). */
  power(at: Vec3, on: boolean): void {
    this.audio.play(on ? EMP_SOUNDS.up : EMP_SOUNDS.down, { at });
  }

  /** Each frame, for each local player: whether their display is jammed. A thin whine while it is; whole again (not by dying), one chime. */
  jammed(out: boolean, alive: boolean, who = this.mine): void {
    const now = this.jams.get(who.whirr);
    if (out) {
      if (!now || now.stopped) {
        const loop = typeof this.audio.loop === 'function' ? this.audio.loop(EMP_SOUNDS.jam, { fadeIn: 0.3 }) : null;
        this.jams.set(who.whirr, loop);
      }
    } else if (now !== undefined) {
      now?.stop(0.12);
      this.jams.delete(who.whirr);
      if (alive) this.audio.play(EMP_SOUNDS.back, { ...who.from() });
    }
  }
  private readonly jams = new Map<unknown, LoopHandle | null>();

  /** A Rewind Mine's hand steps back a mark (view.ts, as drawn); the step it arms with is the loudest. */
  rewindTick(at: Vec3, first: boolean): void {
    this.audio.play(REWIND_SOUNDS.tick, { at, gain: first ? 1.6 : 0.7 });
  }

  /** A moment of play read off movement (gameplayFxWatch.ts): a jump pad throwing someone sounds its launch. */
  gameplayMoment(key: string, at: Vec3): void {
    if (key === 'pad') this.audio.play('pad.launch', { at });
  }

  /** Your own punch or kick: a swish as you throw it. */
  localStrike(who = this.mine): void {
    this.audio.play('fire.knife', { gain: 0.6, ...who.from() });
  }

  /** The selector clicked over to another fire mode: the magazine's metal click, quieter and higher (a small part). */
  fireModeClick(who = this.mine): void {
    this.audio.play('reload.start', { gain: 0.45, rate: 1.4, ...who.from() });
  }

  /** The fire button is down with an empty magazine. */
  dryFire(now: number, who = this.mine): void {
    if (now - who.dryFireAt < 300) return;
    who.dryFireAt = now;
    this.audio.play('dryfire', who.from());
  }

  /** Per-tick local movement: footsteps and landings (none while `mounted`: riding in a seat). */
  localStep(local: LocalPlayer, before: Vec3, speedScale: number, mounted = false, who = this.mine): void {
    const s = local.state;
    if (!local.alive || mounted) {
      // A seat moves you without a step (and getting out isn't a landing).
      who.wasGrounded = true;
      who.fallSpeed = 0;
      who.stride = 0;
      return;
    }
    // On a zipline: the trolley's whirr, higher the faster it runs (no footsteps, no landing from it).
    if (s.zip !== undefined) {
      this.whirr(who.whirr, undefined, Math.abs(s.zv ?? 0), who.from());
      who.fallSpeed = 0;
      return;
    }
    if (s.grounded) {
      if (!who.wasGrounded && who.fallSpeed > 5) {
        this.audio.play('land', { gain: Math.min(1.4, who.fallSpeed / 9), ...who.from() });
        this.voices.landed(who.slot(), who.fallSpeed, who.from() ?? true, performance.now());
      }
      who.stride += Math.hypot(s.pos.x - before.x, s.pos.z - before.z);
      if (who.stride > STRIDE * speedScale) {
        who.stride = 0;
        this.audio.play(this.stepSound(s.pos), { gain: 0.7, ...who.from() });
      }
    } else {
      if (who.wasGrounded && s.velY > 1) this.voices.jumped(who.slot(), who.from() ?? true, performance.now());
      who.fallSpeed = -s.velY;
    }
    who.wasGrounded = s.grounded;
    this.fenceHum(s.pos);
    this.fieldHum(s.pos);
  }

  /** The low hum of a standing force field nearby (and only while it is up). */
  private fieldHum(pos: Vec3): void {
    if (!this.fields.length) return;
    const now = performance.now();
    if (now - this.fieldHumAt < 1700) return;
    let best: { x: number; z: number; dist: number } | null = null;
    for (const f of this.fields) {
      if (!this.blockPresent(f.i) || pos.y < f.line.y0 - 3 || pos.y > f.line.y0 + f.line.height + 2) continue;
      const n = shockLineNearest(f.line, pos.x, pos.z);
      if (!best || n.dist < best.dist) best = n;
    }
    if (!best || best.dist > 12) return;
    this.fieldHumAt = now;
    this.audio.play('fence.hum', { at: { x: best.x, y: pos.y + 1.2, z: best.z }, gain: 0.55 });
  }

  /** The hum of a live electric fence nearby, from its nearest point (each buzz is 2 s; they overlap). */
  private fenceHum(pos: Vec3): void {
    if (!this.fences.length) return;
    const now = performance.now();
    if (now - this.humAt < 1700) return;
    let best: { x: number; z: number; dist: number } | null = null;
    for (const l of this.fences) {
      const n = shockLineNearest(l, pos.x, pos.z);
      if (!best || n.dist < best.dist) best = n;
    }
    if (!best || best.dist > 16) return;
    this.humAt = now;
    this.audio.play('fence.hum', { at: { x: best.x, y: pos.y + 1.6, z: best.z } });
  }

  /** Per-frame local weapon state: reload and weapon-raise cues. */
  localWeapon(local: LocalPlayer, who = this.mine): void {
    const wound = local.windNow;
    if (wound) this.winders.push({ key: `me${who.whirr}`, def: local.weapon, f: wound, extra: who.from() });
    if (local.alive) {
      const from = who.from();
      if (local.held !== who.prevHeld && who.prevHeld !== 0) this.audio.play('weapon.raise', from);
      // A reload's stages (a pair's from their own hands: the second gun's a little left, the first's a little right).
      // Each takes over from the last one's ring, so a quick reload never runs them into each other.
      for (const cue of who.reload.step(local.weapon, local.reloadNow(), local.reloadsDone)) {
        const { id, hand, ...how } = cue;
        this.audio.play(id, { ...how, caption: 'reload.', chain: hand === 'main' ? -1 - 2 * who.slot() : -2 - 2 * who.slot(), ...(local.paired ? { pan: gunPan(true, hand === 'main' ? 'right' : 'left') } : {}), ...from });
      }
    } else who.reload.clear(local.reloadsDone);
    who.prevHeld = local.alive ? local.held : 0;
  }

  /**
   * Split screen (docs/SPLIT_SCREEN.md, "Sound"): a further local player. What is theirs sounds as the first player's
   * does: their gun, steps, reloads and hits centred (one pair of speakers), from their own prediction where the first
   * player's are, instead of out in the world as another player's. `slot`: their place in the match (-1: none yet);
   * `head`: where their head is.
   */
  seat(slot: () => number, head: () => Vec3 | undefined): SeatSounds {
    const who = new OwnSounds(slot, head, --this.seatKey);
    const announcer = new Announcer(this.voiceOut, slot, Math.random, this.announcer.voice);
    who.announcer = announcer;
    this.seats.push(who);
    return {
      announcer,
      shot: (def, alt, delay, pan, charge) => this.localShot(def, alt, delay, pan, who, charge),
      dryFire: (now) => this.dryFire(now, who),
      fireModeClick: () => this.fireModeClick(who),
      step: (local, before, speedScale, mounted) => this.localStep(local, before, speedScale, mounted, who),
      weapon: (local) => this.localWeapon(local, who),
      heartbeat: (level) => this.heartbeat(level, who),
      dive: (cues) => this.dive(cues, who),
      jammed: (out, alive) => this.jammed(out, alive, who),
      leave: () => {
        this.jammed(false, false, who);
        const i = this.seats.indexOf(who);
        if (i >= 0) this.seats.splice(i, 1);
      },
    };
  }

  /** The local player in `slot`: the first player (`me`), a further one on a shared screen, or null (someone else). */
  private localOf(slot: number | null | undefined, me: number): OwnSounds | null {
    if (slot === me) return this.mine;
    if (slot === null || slot === undefined || slot < 0) return null;
    for (const s of this.seats) if (s.slot() === slot) return s;
    return null;
  }

  /** When each rider's (slot; -1 you) zipline whirr last started. */
  private readonly whirrAt = new Map<number, number>();

  /** A zipline trolley running: the whirr again every ~0.6 s (each one overlaps the last), pitched by speed. */
  private whirr(slot: number, at: Vec3 | undefined, speed: number, from?: Pick<PlayOptions, 'heardAt' | 'by'>): void {
    const now = performance.now();
    if (now - (this.whirrAt.get(slot) ?? 0) < 600) return;
    this.whirrAt.set(slot, now);
    if (this.whirrAt.size > 64) this.whirrAt.clear();
    this.audio.play('zip.whirr', { ...(at ? { at } : {}), rate: 0.75 + Math.min(1, speed / 20) * 0.6, gain: 0.5 + Math.min(1, speed / 15) * 0.6, ...from });
  }


  /** Per-frame remote movement: footsteps from interpolated poses (none for `riding`: slots in a seat). */
  remoteSteps(poses: readonly RemotePose[], riding: ReadonlySet<number> = new Set()): void {
    const me = this.localSlot();
    for (const p of poses) {
      // (Your own, and on a shared screen each local player's, come from their prediction: localStep.)
      if (this.localOf(p.slot, me)) continue;
      // A gun winding up or charging in their hands (windAudio.ts), from about their gun.
      if (p.alive && p.wind) this.winders.push({ key: `s${p.slot}`, def: weaponByCode(p.weapon), f: p.wind / 100, at: { x: p.x, y: p.y + 1.3, z: p.z }, by: p.slot });
      if (p.alive && p.zip !== undefined) this.whirr(p.slot, { x: p.x, y: p.y + 2, z: p.z }, p.zipSpeed ?? 0);
      const prev = this.strides.get(p.slot);
      if (!p.alive || !prev || riding.has(p.slot)) {
        this.strides.set(p.slot, { x: p.x, z: p.z, acc: 0 });
        continue;
      }
      const d = Math.hypot(p.x - prev.x, p.z - prev.z);
      // Teleports (respawns) are not steps.
      prev.acc = d > 3 ? 0 : prev.acc + d;
      prev.x = p.x;
      prev.z = p.z;
      if (prev.acc > STRIDE) {
        prev.acc = 0;
        const at = { x: p.x, y: p.y, z: p.z };
        this.audio.play(this.stepSound(at), { at, by: p.slot });
      }
    }
  }

  /** Whether a player is under spawn protection now, you too (set by the session): what strikes them strikes a shield. */
  shielded: (slot: number) => boolean = () => false;

  /** The armour a round of `who`'s broke in this event, noted for `settle`. */
  private noteBreak(who: OwnSounds, ev: GameEvent, slot: number, simMs: number): void {
    if (who.armorBreaks.event(ev, slot, simMs)) for (const s of who.armorBreaks.just) who.hits.armorBroke(s);
  }

  /** A round of `who`'s landed: noted by its kind (hitKind.ts, the marker's own rule), heard when the message is read (settle). */
  private landed(who: OwnSounds, hits: readonly (number | null)[], zones: readonly number[] | undefined, armor: boolean, shot: number | undefined): void {
    const kind = hitKind(hits, zones, armor, this.shielded);
    if (kind) who.hits.hit(kind, hits, shot);
  }

  /**
   * A message of the match is read to its end (the session calls this after its last `event`): the hits in it of each
   * player on this screen, each player's as one sound, and none for the shot that killed (hitCues.ts).
   */
  settle(now: number): void {
    this.tellHits(this.mine, now);
    for (const s of this.seats) this.tellHits(s, now);
    this.voices.settle(now);
  }

  /** `slot` was hit in the flesh at `at`. */
  private hurt(slot: number, at: Vec3 | undefined, own: OwnSounds | null, now: number): void {
    this.voices.hurt(slot, at, own ? (own.from() ?? true) : null, now);
  }

  private tellHits(who: OwnSounds, now: number): void {
    const cue = who.hits.take(now);
    if (!cue) return;
    if (cue.kind) for (const { note, ...s } of HIT_SOUNDS[cue.kind]) this.audio.play(s.id, { ...s, run: note ? 0 : cue.run, ...who.from() });
    if (cue.broke) this.armorBroke(who);
  }

  /**
   * A round or a blow stopped on `victim`'s shield, heard where it landed (`at`), or, on a local player's own, as theirs:
   * the face of the one they hold up, or their spawn protection.
   */
  private strikeShield(victim: number, at: Vec3 | undefined, own: OwnSounds | null, poses: () => readonly RemotePose[], face: boolean): void {
    const p = poses().find((q) => q.slot === victim);
    const s = face ? shieldStrikeSound(p && (p.shield ?? weaponByCode(p.weapon))) : PROTECTION_SOUND;
    this.audio.play(s.id, own ? { gain: s.gain * 0.8, ...own.from() } : { at, gain: s.gain });
  }

  /**
   * Your round broke someone's armour (GUNPLAY_SPEC §21), by sound: the armour clank an octave down and louder with a
   * dry crack over it, on top of the hit's own clank (both in-house synthesised sounds already in content/sounds.json:
   * no new audio). Not placed in the world: it is your hit's confirmation, like the hit sounds.
   */
  private armorBroke(who = this.mine): void {
    this.audio.play('ui.hit.armor', { rate: 0.55, gain: 1.2, ...who.from() });
    this.audio.play('glass.crack', { rate: 1.25, gain: 0.6, ...who.from() });
  }

  /**
   * An event of the match. `poses` gives remote positions for events that carry none. `simMs`: the match's time of the
   * message (ms), a stream's small splashes are merged by it (splashMerge.ts); else `now`. `settle` follows a message's last.
   */
  event(ev: GameEvent, poses: () => readonly RemotePose[], now: number, simMs = now): void {
    const me = this.localSlot();
    this.noteBreak(this.mine, ev, me, simMs);
    for (const s of this.seats) this.noteBreak(s, ev, s.slot(), simMs);
    // Whose it is on this screen: yours, on a shared screen another local player's (theirs sounds as yours does:
    // centred, not out in the world), or null for anyone else's.
    const local = (slot: number | null | undefined): OwnSounds | null => this.localOf(slot, me);
    const poseOf = (slot: number): Vec3 | undefined => {
      const p = poses().find((q) => q.slot === slot);
      return p && { x: p.x, y: p.y + PLAYER.eyeHeight, z: p.z };
    };
    switch (ev.e) {
      case 'shot': {
        const shooter = local(ev.s);
        const mine = !!shooter;
        // (Own shots already played from prediction.)
        if (!mine) this.report(ev, now);
        const def = getWeapon(ev.w);
        // A round that goes close by your head (not yours, not one that hit you) cracks or whizzes past: one per shot.
        // (A shared screen: by any local player's head but the shooter's own.)
        const heads = this.headsNow(poses(), me);
        this.near.shot(ev, def, this.heads, heads, now);
        let impacts = 0;
        // The weapon's own hit sound (none unless picked), on top of the surface's.
        const ownHit = impactSoundOf(ev.w);
        // Bodies: one meaty hit per victim (a shotgun blast is one big hit, not nine little ones), heavier for big damage.
        const perVictim = new Map<number, { at: Tuple3; pellets: number; head: boolean }>();
        // (Those a shield stopped strike it: one sound a shield, too, the face of one they hold up before their protection.)
        const onShield = new Map<number, { at: Tuple3; face: boolean }>();
        ev.to.forEach((to, i) => {
          // Rounds still in the air sound where they land (their impact event).
          if (ev.fl?.includes(i)) return;
          const hit = ev.hit[i];
          if (hit !== null && hit !== undefined) {
            const face = ev.z?.[i] === SHIELD_ZONE;
            if (face || this.shielded(hit)) {
              if (face || !onShield.has(hit)) onShield.set(hit, { at: to, face });
              return;
            }
            const v = perVictim.get(hit);
            perVictim.set(hit, { at: v?.at ?? to, pellets: (v?.pellets ?? 0) + 1, head: (v?.head ?? false) || ev.z?.[i] === 1 });
            return;
          }
          if (impacts >= MAX_IMPACTS_PER_SHOT) return;
          impacts++;
          if (this.spentInWater(ev.from, to)) return;
          const sound = this.worldImpact(tuple(ev.from), tuple(to));
          if (sound) {
            this.audio.play(sound, { at: tuple(to) });
            this.near.landed(sound, ev.s, ev.from, to, def, this.heads, heads, now, !!ev.alt);
          }
          if (ownHit) this.audio.play(ownHit, { at: tuple(to) });
        });
        for (const [victim, v] of perVictim) {
          const heavy = v.head || ((ev.alt ? def.alt?.damage : undefined) ?? def.damage) * v.pellets >= 45;
          const struck = local(victim);
          const at = struck ? undefined : tuple(v.at);
          this.audio.play(heavy ? 'impact.heavy' : 'impact.body', { at, gain: struck ? 0.6 : 1, ...struck?.from() });
          this.audio.play('impact.thud', { at, gain: 0.8, ...struck?.from() });
          this.hurt(victim, at, struck, now);
        }
        for (const [victim, s] of onShield) this.strikeShield(victim, tuple(s.at), local(victim), poses, s.face);
        if (shooter) this.landed(shooter, ev.hit, ev.z, !!ev.ar, ev.q);
        break;
      }
      case 'impact': {
        // A bullet that was in flight landed (no shot sound: that played when it was fired).
        if (ev.gone) break;
        const def = getWeapon(ev.w);
        if (ev.hit !== null && tookByShield(ev.hit, ev.z, this.shielded)) this.strikeShield(ev.hit, tuple(ev.to), local(ev.hit), poses, ev.z === SHIELD_ZONE);
        else if (ev.hit !== null) {
          const head = ev.z === 1;
          const struck = local(ev.hit);
          const at = struck ? undefined : tuple(ev.to);
          this.audio.play(head || def.damage >= 45 ? 'impact.heavy' : 'impact.body', { at, gain: struck ? 0.6 : 1, ...struck?.from() });
          this.audio.play('impact.thud', { at, gain: 0.8, ...struck?.from() });
          this.hurt(ev.hit, at, struck, now);
        } else if (!this.spentInWater(ev.from, ev.to)) {
          const sound = this.worldImpact(tuple(ev.from), tuple(ev.to));
          if (sound) {
            this.audio.play(sound, { at: tuple(ev.to) });
            this.near.landed(sound, ev.s, ev.from, ev.to, def, this.heads, this.headsNow(poses(), me), now);
          }
          const ownHit = impactSoundOf(ev.w);
          if (ownHit) this.audio.play(ownHit, { at: tuple(ev.to) });
        }
        const shooter = local(ev.s);
        if (shooter) this.landed(shooter, [ev.hit], ev.z !== undefined ? [ev.z] : undefined, !!ev.ar, ev.q);
        break;
      }
      case 'float': {
        // A Gravity Inverter (FLOAT_SOUNDS): the knock as it goes off and the shimmer swelling through the lift; shot,
        // the knock alone, higher and lighter.
        const at = tuple(ev.p);
        if (ev.pop) this.audio.play(FLOAT_SOUNDS.trip, { at, rate: 1.35, gain: 0.7, by: ev.s });
        else {
          this.audio.play(FLOAT_SOUNDS.trip, { at, rate: 0.8, by: ev.s });
          this.audio.play(FLOAT_SOUNDS.lift, { at: { x: at.x, y: at.y + 1.5, z: at.z }, by: ev.s });
        }
        break;
      }
      case 'emp':
        this.audio.play(EMP_SOUNDS.burst, { at: tuple(ev.p), by: ev.s });
        break;
      case 'rewind': {
        // A Rewind Mine: heard where it lies; and by whoever it sent, as their own (they are elsewhere now).
        const at = tuple(ev.p);
        if (ev.pop) this.audio.play(REWIND_SOUNDS.pop, { at, by: ev.s });
        else if (ev.t.length) {
          this.audio.play(REWIND_SOUNDS.back, { at, by: ev.s });
          for (const [slot] of ev.t) {
            const own = local(slot);
            if (own) this.audio.play(REWIND_SOUNDS.back, { gain: 0.8, ...own.from() });
          }
        } else if (ev.none) this.audio.play(REWIND_SOUNDS.none, { at, by: ev.s });
        break;
      }
      case 'bounce': {
        // A grenade knocking on the ground or a wall (sound pass 2), louder the harder it hit; by the surface under it.
        const at = tuple(ev.p);
        const sound = bounceSoundOf(this.worldImpact({ x: at.x, y: at.y + 0.4, z: at.z }, { x: at.x, y: at.y - 0.3, z: at.z }));
        this.audio.play(sound, { at, gain: Math.min(1.2, 0.35 + ev.n / 10), by: ev.s });
        break;
      }
      case 'land': {
        // A projectile with no blast landed: on a body its thud, on a surface the surface's own sound (not for a
        // glancing bounce); either way the weapon's own Impact sound (the Weapon Manager's Impact slot) over it.
        const struck = local(ev.hit);
        const at = struck ? undefined : tuple(ev.to);
        if (ev.hit !== null && this.shielded(ev.hit)) this.strikeShield(ev.hit, at, struck, poses, false);
        else if (ev.hit !== null) this.audio.play('impact.body', { at, gain: struck ? 0.5 : 0.8, ...struck?.from() });
        else if (!ev.b) {
          const sound = this.worldImpact(tuple(ev.from), tuple(ev.to));
          if (sound) this.audio.play(sound, { at: tuple(ev.to), gain: 0.8 });
        }
        const ownHit = impactSoundOf(ev.w);
        if (ownHit) this.audio.play(ownHit, { at, gain: ev.b ? 0.5 : 1, ...struck?.from() });
        break;
      }
      case 'melee': {
        const striker = local(ev.s);
        if (ev.u) {
          // Punch or kick: a swish, and a meaty thump when it lands, on a shield its plate or hide (yours swished when
          // you pressed the key; a further local player's swishes here, on the match's word).
          const at = poseOf(ev.s);
          const struck = local(ev.hit);
          const hitAt = ev.hit !== null && !struck ? poseOf(ev.hit) : undefined;
          if (striker && striker !== this.mine) this.localStrike(striker);
          else if (!striker && at) this.audio.play('fire.knife', { at, gain: 0.6 });
          if (ev.hit !== null) {
            if (ev.bl || this.shielded(ev.hit)) this.strikeShield(ev.hit, hitAt, struck, poses, !!ev.bl);
            else {
              this.audio.play('impact.body', hitAt ? { at: hitAt, gain: 0.9 } : { gain: 0.6, ...struck?.from() });
              this.hurt(ev.hit, hitAt, struck, now);
            }
            this.audio.play('impact.thud', hitAt ? { at: hitAt } : { ...struck?.from() });
            striker?.hits.hit(blowKind(ev.hit, !!ev.bl, this.shielded), [ev.hit]);
          }
          break;
        }
        if (!striker) {
          const at = poseOf(ev.s);
          if (at) this.audio.play('fire.knife', { at });
          if (at && ev.hit !== null) {
            if (ev.bl || this.shielded(ev.hit)) this.strikeShield(ev.hit, at, local(ev.hit), poses, !!ev.bl);
            else this.audio.play('knife.hit', { at });
          }
        } else if (ev.hit !== null) {
          if (ev.bl || this.shielded(ev.hit)) this.strikeShield(ev.hit, undefined, striker, poses, !!ev.bl);
          else this.audio.play('knife.hit', striker.from());
          striker.hits.hit(blowKind(ev.hit, !!ev.bl, this.shielded), [ev.hit]);
        }
        break;
      }
      case 'knock': {
        const struck = local(ev.t);
        const at = struck ? undefined : poseOf(ev.t);
        this.audio.play('impact.thud', at ? { at } : { ...struck?.from() });
        local(ev.s)?.hits.hit('body', [ev.t]);
        break;
      }
      case 'explode': {
        const at = tuple(ev.p);
        if (ev.m === undefined && STREAM_FX && smallSplash(ev.w, ev.r, weaponDef)) {
          // A small splash (fxMap.ts smallSplash) is no explosion: no boom, crack or rumble; its weapon's own splash
          // sound if it has one (the goo's, an acid bubble's), else an energy pop's tick (a plasma bolt's) or nothing;
          // a stream's merged as its looks are (splashMerge.ts).
          if (!this.splashMerge.take(ev.s, ev.w!, at, simMs)) break;
          const own = explosionSoundOf(ev.w);
          const spec = splashSpecOf(ev.w, ev.r, weaponDef);
          if (own !== 'explosion') this.audio.play(own, { at, gain: 0.8 });
          else if (!spec?.ignites) this.audio.play('impact.energy', { at, gain: 0.5 });
          break;
        }
        if (ev.w) {
          this.blasts = [...this.blasts.filter((b) => now - b.at < BLAST_KILL_MS), { s: ev.s, w: ev.w, at: now, key: `b${++this.blastCount}` }];
        }
        // A vehicle going up: a deeper, longer boom under the usual crack, and metal raining down.
        if (ev.m !== undefined) this.audio.play('explosion.vehicle', { at });
        this.blast(at, ev.r, ev.m !== undefined, ev.w);
        if (ev.m !== undefined) this.audio.play('vehicle.crash', { at, gain: 0.7 });
        break;
      }
      case 'ice': {
        // A freeze blast: the ice cracking shut round them; when they die in it, the block breaking. A melt is quiet.
        const frozen = local(ev.s);
        const at = frozen ? undefined : tuple(ev.p);
        if (ev.on) this.audio.play('glass.crack', { at, gain: 0.8, ...frozen?.from() });
        else if (ev.x) this.audio.play('break.glass', { at, gain: 0.6, ...frozen?.from() });
        break;
      }
      case 'crash': {
        this.audio.play('vehicle.crash', { at: tuple(ev.p), gain: 0.4 + ev.n * 0.8 });
        break;
      }
      case 'resupply': {
        // The Supply Buggy's back: the ammo pickup's sound when it gave something.
        if (!ev.ok) break;
        const taker = local(ev.s);
        if (taker) this.audio.play('pickup.ammo', taker.from());
        else {
          const at = poseOf(ev.s);
          if (at) this.audio.play('pickup.ammo', { at, gain: 0.7 });
        }
        break;
      }
      case 'pickup': {
        const id = pickupSoundOf(ev.item);
        const taker = local(ev.s);
        if (taker) this.audio.play(id, taker.from());
        else {
          const at = this.pickupAt.get(ev.id) ?? poseOf(ev.s);
          if (at) this.audio.play(id, { at, gain: 0.7 });
        }
        break;
      }
      case 'kill': {
        const fallen = local(ev.victim);
        const at = fallen ? undefined : poseOf(ev.victim);
        if (fallen) this.audio.play('death', fallen.from());
        else if (at) this.audio.play('death', { at });
        this.voices.down(ev.victim, at, fallen ? (fallen.from() ?? true) : null, now);
        if (at && this.bloodOn(ev.victim)) this.audio.play('blood.splat', { at });
        // A team kill: the death sounds only, no kill confirmation.
        const killer = local(ev.killer);
        if (killer && killer !== fallen && !ev.tk) {
          killer.hits.kill(ev.victim);
          const t = now / 1000;
          killer.recentKills = [...killer.recentKills.filter((k) => t - k < MULTI_KILL_WINDOW), t];
          // Crunchy kill confirmation (GUNPLAY_SPEC §22): short, and each kill in a row climbs a step, so a multi-kill is a rhythm.
          const step = Math.min(4, killer.recentKills.length) - 1;
          this.audio.play('ui.kill.confirm', { rate: 1 + step * 0.12, ...killer.from() });
          this.audio.play('ui.kill', { rate: 1 + step * 0.122, gain: 0.8, ...killer.from() });
        }
        this.announceKill(ev, poses, now);
        break;
      }
      case 'round_end': {
        const t = now / 1000;
        if (ev.team !== undefined) this.announcer.sound(ev.team === null ? 'announce.tie' : ev.team === this.myTeam() ? 'announce.win' : 'announce.lose', 'flow', t, 'result');
        else this.announcer.sound(ev.winner === null ? 'announce.tie' : ev.winner === me ? 'announce.win' : 'announce.lose', 'flow', t, 'result');
        this.announcer.matchOver(this.topScorer(), !!(ev.next || ev.up), t + 0.001, (ev.team !== undefined ? ev.team !== null && ev.team === this.myTeam() : ev.winner === me) ? this.wonWith() : null);
        break;
      }
      // Objective modes: existing cues, chosen by whether it is good or bad news for your team.
      case 'flag': {
        const ours = ev.team === this.myTeam();
        if (ev.a === 'take') this.audio.play(ours ? 'cue.alarm' : local(ev.s) ? 'pickup.powerup' : 'objective.new');
        else if (ev.a === 'drop') this.audio.play('message');
        else if (ev.a === 'return') this.audio.play('cue.chime');
        else this.audio.play(ours ? 'cue.buzzer' : 'objective.complete');
        this.announcer.flag(ev.a, now / 1000);
        break;
      }
      case 'hill':
        // (Who holds it: hillHeld, with its line.)
        if (ev.a === 'move') {
          this.audio.play('objective.new');
          this.announcer.hill('move', now / 1000);
        }
        break;
      case 'hostage':
        if (ev.a === 'rescue') {
          this.audio.play('objective.complete');
          this.announcer.hostageRescued(now / 1000);
        } else if (ev.a === 'follow' && local(ev.s)) this.audio.play('cue.chime');
        break;
      case 'bomb':
        if (ev.a === 'plant' || ev.a === 'defuse') this.announcer.bomb(ev.a, now / 1000);
        if (ev.a === 'plant') this.audio.play('cue.alarm');
        else if (ev.a === 'defuse') this.audio.play('objective.complete');
        else if (ev.a === 'pickup' && local(ev.s)) this.audio.play('pickup.powerup');
        else if (ev.a === 'drop') this.audio.play('message');
        break;
      // Breakthrough (`team`: the attackers, but on a round's end the winners): good or bad news for your side.
      case 'bt': {
        const ours = ev.team === this.myTeam();
        if (ev.a === 'plant') this.audio.play('cue.alarm');
        else if (ev.a === 'capture' || ev.a === 'destroy' || ev.a === 'defuse') this.audio.play(ours === (ev.a !== 'defuse') ? 'objective.complete' : 'cue.buzzer');
        else if (ev.a === 'sector') this.audio.play(ours ? 'objective.new' : 'cue.alarm');
        // A round's end by side (`team`: the winners), "Attackers win" or "Defenders win"; the start, "3, 2, 1, FIGHT!".
        else if (ev.a === 'round') this.announcer.sideWon(ev.team === this.attackers(), now / 1000);
        else if (ev.a === 'start') this.announcer.started(now / 1000);
        else if (ev.a === 'pool' && ours) this.audio.play('cue.alarm');
        if (ev.a === 'sector') this.announcer.sector(now / 1000);
        else if (ev.a === 'pool' && ours && ev.n === 0) this.announcer.oneLife(now / 1000);
        if (ev.a === 'plant' || ev.a === 'defuse') this.announcer.bomb(ev.a, now / 1000);
        break;
      }
      case 'last':
        if (ev.a === 'win' && ev.s !== null && !ev.why) this.announcer.lastStanding(now / 1000);
        break;
      // (A callout is for whoever it is about, on a shared screen too; it comes after its kill.)
      case 'callout':
        if (ev.s === me) this.announcer.callout(ev.a, now / 1000);
        for (const s of this.seats) if (s.slot() === ev.s) s.announcer?.callout(ev.a, now / 1000);
        break;
      case 'elim': {
        const t = now / 1000;
        const attackers = this.attackers();
        if (ev.a === 'start') this.announcer.started(t);
        // Bomb mode's rounds by side; Elimination's by your team.
        else if (attackers && ev.team !== null) this.announcer.sideWon(ev.team === attackers, t);
        else this.announcer.sound(ev.team === null ? 'announce.tie' : ev.team === this.myTeam() ? 'announce.win' : 'announce.lose', 'flow', t, 'round');
        break;
      }
      case 'round_start':
        this.mine.recentKills = [];
        for (const s of this.seats) s.recentKills = [];
        this.announcer.started(now / 1000);
        break;
      case 'rl':
        if (ev.a === 'jackpot' && ev.s === me) this.announcer.jackpot(now / 1000);
        break;
      case 'door':
        if (ev.open) this.door(ev.i, 'open');
        break;
      case 'use':
        // (A door opened or shut by hand is heard itself: no button's click.)
        if (ev.ok && this.entities[ev.i]?.kind === 'door') break;
        if (local(ev.s)) this.audio.play(ev.ok ? 'button.press' : 'use.denied', local(ev.s)!.from());
        else if (ev.ok) this.audio.play('button.press', { at: this.entityAt(ev.i, 1.2) });
        break;
      case 'arc':
        if (ev.m !== undefined && ev.pts[0]) {
          // An arc sentry's locked arc: its crackle at the gun, a few times a second.
          const now = performance.now();
          if (now - (this.arcSoundAt.get(ev.m) ?? -Infinity) >= ARC_SOUND_MS) {
            this.arcSoundAt.set(ev.m, now);
            this.audio.play('fire.arc', { at: tuple(ev.pts[0]), gain: 0.8 });
          }
        }
        // An electric fence zapping someone (chain-lightning arcs are heard as the gun's own sound).
        else if (ev.s === -1 && ev.pts[0]) this.audio.play('trap.shock', { at: tuple(ev.pts[0]) });
        // A lightning bolt leaping on (the Stormvolt's: the gun was heard as it fired): its own zap where it struck.
        else if (ev.b && ev.pts[0]) this.audio.play(BOLT_LEAP_SOUND, { at: tuple(ev.pts[0]), gain: 0.7 });
        break;
      case 'trap': {
        const e = this.entities[ev.i];
        if (e?.kind !== 'trap') break;
        const at = this.entityAt(ev.i, 0.5);
        if (ev.warn) this.audio.play('trap.warn', { at });
        else if (e.trap !== 'mine') this.audio.play(`trap.${e.trap}` as SoundId, { at });
        break;
      }
      case 'thit': {
        // A Practice Target rings where it stands; your own hit also sounds the hit marker (a head hit its own), so a
        // hit at 200 m, far past the ring's reach, still tells.
        this.audio.play('impact.metal', { at: this.entityAt(ev.i, 1.2), gain: 0.9 });
        local(ev.s)?.hits.hit(ev.z === 1 ? 'head' : 'body', []);
        break;
      }
      case 'crack': {
        const pane = this.doc && glassAt(this.doc, ev.i);
        if (pane) this.audio.play('glass.crack', { at: pane.box.center });
        break;
      }
      case 'broken': {
        const e = this.entities[ev.i];
        // Window panes (past the entities) and glass blocks shatter.
        const pane = this.doc && glassAt(this.doc, ev.i);
        if (pane) {
          this.audio.play('break.glass', { at: pane.box.center });
          break;
        }
        // A breakable wall (shared sim/breakWalls.ts) gives way like a scenario wall.
        const wall = this.doc && wallSectionAt(this.doc, ev.i);
        if (wall) {
          this.audio.play('break.wall', { at: wall.bounds.center });
          this.audio.play('explosion.debris', { at: wall.bounds.center });
          break;
        }
        // A force field switching off crackles out.
        if (e?.kind === 'block' && e.field) {
          this.audio.play('trap.shock', { at: this.entityAt(ev.i, e.size[1] / 2), gain: 0.6 });
          break;
        }
        if (e?.kind === 'prop') {
          if (!getProp(e.model)?.breakable?.blast) this.audio.play(getProp(e.model)?.breakable ? 'break.crate' : propBreakLook(e.model).sound, { at: this.entityAt(ev.i, 0.6) });
          break;
        }
        // Barrels, gas and generators are heard as their explosions.
        if (e?.kind !== 'destructible' || e.model === 'barrel' || e.model === 'gas' || e.model === 'generator') break;
        this.audio.play(e.model === 'wall' ? 'break.wall' : e.model === 'glass' ? 'break.glass' : 'break.crate', { at: this.entityAt(ev.i, e.model === 'glass' ? 1.7 : 0.6) });
        if (e.model === 'wall') this.audio.play('explosion.debris', { at: this.entityAt(ev.i, 1) });
        break;
      }
      case 'plant': {
        // A shield set down rings as plate on the ground; taken back, a weapon pickup.
        const planter = local(ev.s);
        const at = planter ? undefined : poseOf(ev.s);
        const sound = ev.on ? 'impact.metal' : 'pickup.weapon';
        if (planter) this.audio.play(sound, planter.from());
        else if (at) this.audio.play(sound, { at, by: ev.s });
        break;
      }
      case 'shield': {
        // A worn shield cracking as it weakens, or breaking (shieldWear.ts: approved sounds already in the game).
        const bearer = local(ev.s);
        const at = bearer ? undefined : poseOf(ev.s);
        for (const snd of shieldWearSound(weaponByCode(ev.w), ev.k)) {
          if (bearer) this.audio.play(snd.id, { gain: snd.gain, ...(snd.rate ? { rate: snd.rate } : {}), ...bearer.from() });
          else if (at) this.audio.play(snd.id, { at, by: ev.s, gain: snd.gain, ...(snd.rate ? { rate: snd.rate } : {}) });
        }
        break;
      }
      case 'throw': {
        const thrower = local(ev.s);
        const at = thrower ? undefined : poseOf(ev.s);
        if (thrower) this.audio.play('throw', thrower.from());
        else if (at) this.audio.play('throw', { at, by: ev.s });
        break;
      }
      case 'cue':
        this.audio.play(ev.cue === 'boom' ? 'explosion' : (`cue.${ev.cue}` as SoundId));
        break;
      case 'obj':
        this.audio.play(ev.st === 2 ? 'objective.complete' : ev.st === 3 ? 'cue.buzzer' : 'objective.new');
        break;
      case 'msg':
        this.audio.play('message');
        break;
      case 'spawn':
        break;
    }
  }

  /** Someone else's gun going off (`now`, ms), and its pump or bolt after it: as they are heard from where they are (audio/farShots.ts). */
  private report(ev: Extract<GameEvent, { e: 'shot' }>, now: number): void {
    const def = getWeapon(ev.w);
    const r = this.far.next;
    r.x = ev.from[0];
    r.y = ev.from[1];
    r.z = ev.from[2];
    r.by = ev.s;
    r.caption = 'fire.shot';
    r.after = 0;
    // A melee weapon's own barrel (the Battle Axe's blunderbuss) has its own report; a second trigger that launches
    // something sounds like a launcher.
    const own = ev.alt ? def.view.altShot : undefined;
    r.id = own ? own.sound : ev.alt && def.alt?.kind === 'projectile' && def.alt.ammo === 'own' ? 'fire.launcher' : fireSound(ev.w);
    const mods = ev.alt ? null : attachmentModsFor(def, ev.s);
    const charge = ev.alt ? null : chargeVoice(ev.c);
    r.gain = own ? 1.15 : (charge?.gain ?? mods?.loud ?? 1);
    r.rate = own ? (own.rate ?? 1) : (charge?.rate ?? 1);
    r.muffle = !!mods?.muffled;
    r.reach = mods?.heard ?? 1;
    r.far = farGunFor(def, r.id);
    this.far.shot(now);
    const cycle = def.view.cycle;
    if (!cycle) return;
    r.id = cycle.sound;
    r.caption = 'fire.cycle';
    r.after = cycle.at;
    r.gain = r.rate = r.reach = 1;
    r.muffle = false;
    r.far = null;
    this.far.shot(now);
  }

  /** The heads on this screen, alive, into `heads`: yours, and on a shared one every local player's; how many. */
  private headsNow(poses: readonly RemotePose[], me: number): number {
    let n = 0;
    for (let i = 0; i < poses.length; i++) {
      const p = poses[i]!;
      if (!p.alive || !this.localOf(p.slot, me)) continue;
      const h = (this.heads[n] ??= { slot: 0, x: 0, y: 0, z: 0, feet: 0 });
      n++;
      h.slot = p.slot;
      h.x = p.x;
      h.y = p.y + STANCES[p.stance === 1 || p.stance === 2 ? p.stance : 0].eye;
      h.z = p.z;
      h.feet = p.y;
    }
    return n;
  }

  /**
   * A kill for the announcer: yours (multi-kills, streaks, special kills), your death, and everyone's streaks. On a
   * shared screen each player's own announcer hears it too, for their own kills and deaths.
   */
  private announceKill(ev: Extract<GameEvent, { e: 'kill' }>, poses: () => readonly RemotePose[], now: number): void {
    this.announceKillTo(this.announcer, this.localSlot(), this.myPos, ev, poses, now);
    for (const s of this.seats) if (s.announcer) this.announceKillTo(s.announcer, s.slot(), () => s.where(), ev, poses, now);
  }

  private announceKillTo(announcer: Announcer, me: number, myPos: () => Vec3 | undefined, ev: Extract<GameEvent, { e: 'kill' }>, poses: () => readonly RemotePose[], now: number): void {
    const mine = ev.killer === me && ev.victim !== me;
    let distance: number | null = null;
    let blast: string | null = null;
    if (mine) {
      const from = myPos();
      const p = poses().find((q) => q.slot === ev.victim);
      if (from && p) distance = Math.hypot(p.x - from.x, p.y - from.y, p.z - from.z);
      blast = this.blasts.find((b) => b.s === ev.killer && b.w === ev.weapon && now - b.at < BLAST_KILL_MS)?.key ?? null;
    }
    const melee = ev.weapon === UNARMED.punch.id || ev.weapon === UNARMED.kick.id || CORE_WEAPONS[ev.weapon]?.kind === 'melee';
    announcer.kill(
      { killer: ev.killer, victim: ev.victim, tk: !!ev.tk, headshot: !!ev.hs, distance, melee, explosive: blast !== null, blast, health: mine ? this.healthOf(me) : null, victimAnimal: mine && lookGroup(this.lookOf(ev.victim)) === 'animals' },
      now / 1000,
    );
  }

  /** Door `i` starts to open or to shut (ScenarioState.onDoorShuts), by what it is made of. */
  door(i: number, way: 'open' | 'close'): void {
    const e = this.entities[i];
    this.audio.play(doorSound(e?.kind === 'door' ? e.style : undefined)[way], { at: this.entityAt(i, 1.5) });
  }

  private entityAt(i: number, lift: number): Vec3 | undefined {
    const e = this.entities[i];
    return e && { x: e.position[0], y: e.position[1] + lift, z: e.position[2] };
  }
}

/** A gun's report with its attachments (game/attachments.ts): a suppressor's quieter, muffled and shorter-carrying, a muzzle brake's louder. */
function shotVoice(m: AttachmentMods): { gain?: number; muffle?: boolean; reach?: number } {
  return { ...(m.loud !== undefined ? { gain: m.loud } : {}), ...(m.muffled ? { muffle: true } : {}), ...(m.heard !== undefined ? { reach: m.heard } : {}) };
}
