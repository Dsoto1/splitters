import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { BUTTON_FIRE, BUTTON_MELEE, BUTTON_RELOAD, BUTTON_THROW, CORE_WEAPONS, DEFAULT_DEATHMATCH_RULES, DEFAULT_FORTS_RULES, PhysicsWorld, initPhysics, loadMap, unarmedStrike, weaponCode, type MapDocument, type PlayerInput } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { OwnSwings, eventClip, isSwing } from '../src/game/eventClip.ts';
import { LocalPlayer } from '../src/game/prediction.ts';
import { OwnStar } from '../src/game/muzzleVisuals.ts';
import { GameView } from '../src/game/view.ts';

/**
 * A swing, a punch, a kick, a throw and a shield plant play on the body of whoever did it, once each, whenever that body
 * is drawn for somebody on the screen (CQ01-P1-ACTIONS; owner, 2026-12-22): the first player's own were left out, so a
 * second player beside them saw them do nothing. The real match and prediction, the real rule for the match's events
 * (eventClip.ts) and the real GameView.kick, localStrike and avatarAction on a bare view; avatars that only count.
 */
type Screen = { players: 1 | 2; view: 'first' | 'third' };

/** The view with both players' bodies on it. The first player's is hidden only alone in first person, as GameView has it. */
function rig(own: number, other: number, screen: Screen) {
  const body = (hiddenSelf: boolean) => {
    const clips: string[] = [];
    return { clips, avatar: { anim: { trigger: (c: string) => clips.push(c) }, root: { position: { x: 0, y: 0, z: 0 } }, muzzle: {}, hiddenSelf } };
  };
  const mine = body(screen.players === 1 && screen.view === 'first');
  const theirs = body(false);
  const flash = { scaling: { setAll: () => {} }, rotation: {}, material: {} };
  const seat = { index: 0, firstPersonEye: screen.view === 'first', viewRoot: { isEnabled: () => screen.view === 'first' }, flashGate: { allow: () => true }, kickAmount: 0, kickAmount2: 0, flashRig: { fire: () => true }, flashRig2: { fire: () => true }, flash, flash2: flash, ownStar: new OwnStar(), ownStar2: new OwnStar(), boot: {} };
  const view = Object.create(GameView.prototype) as GameView;
  Object.assign(view, {
    seat, seats: Array.from({ length: screen.players }, (_, index) => (index ? { index } : seat)), seatOfSlot: (s: number) => (s === own ? 0 : -1),
    avatars: new Map([[own, mine.avatar], [other, theirs.avatar]]), scene: { activeCamera: { globalPosition: { x: 0, y: 2, z: -3 } } },
    ownFlashes: { left: 0, right: 0, skipped: 0 }, remoteFlash: vi.fn(), ejectCasingFrom: vi.fn(), pairShown: () => false, strikes: { punch: 0, kick: 0 },
  });
  return { view, mine: mine.clips, theirs: theirs.clips };
}

interface Act {
  weapon: string;
  buttons: number;
  forward?: number;
  /** What it plays, press by press. */
  clips: string[];
  /** Presses, where they aren't one a clip. */
  presses?: number;
  /** Ticks between presses. */
  every: number;
  /** Before each press: what there is to throw or plant. */
  stock?: 'grenade';
}
const ACTS: Record<string, Act> = {
  'knife swing': { weapon: 'core.knife', buttons: BUTTON_FIRE, clips: ['melee', 'melee', 'melee'], every: 90 },
  'knife swing on the quick melee key': { weapon: 'core.knife', buttons: BUTTON_MELEE, clips: ['melee', 'melee', 'melee'], every: 90 },
  'katana swing': { weapon: 'core.katana', buttons: BUTTON_FIRE, clips: ['melee', 'melee', 'melee'], every: 90 },
  punch: { weapon: 'core.rifle', buttons: BUTTON_MELEE, clips: ['jab', 'melee', 'jab'], every: 90 },
  kick: { weapon: 'core.rifle', buttons: BUTTON_MELEE, forward: 1, clips: ['kick', 'kick', 'kick'], every: 90 },
  throw: { weapon: 'core.rifle', buttons: BUTTON_THROW, clips: ['throw', 'throw', 'throw'], every: 120, stock: 'grenade' },
  'shield plant': { weapon: 'core.riot_shield', buttons: BUTTON_RELOAD, clips: ['interact'], every: 120 },
  // (A gun's rounds and what it launches: the shot, once a pull; one press for a gun with one round aboard.)
  rifle: { weapon: 'core.sniper', buttons: BUTTON_FIRE, clips: ['shoot', 'shoot'], every: 150 },
  'rocket launcher': { weapon: 'core.rockets', buttons: BUTTON_FIRE, clips: ['shoot'], every: 200 },
  'swarm of four': { weapon: 'core.swarm', buttons: BUTTON_FIRE, clips: ['shoot', 'shoot'], every: 200 },
  crossbow: { weapon: 'core.crossbow', buttons: BUTTON_FIRE, clips: ['shoot'], every: 200 },
  'arena disc': { weapon: 'core.arena_disc', buttons: BUTTON_FIRE, clips: ['shoot', 'shoot'], every: 200 },
  // (Held like a blade, `kind: 'melee'`, but no swing: the match sends no word of one, so nobody's body moves.)
  grapple: { weapon: 'core.grapple', buttons: BUTTON_FIRE, clips: [], presses: 2, every: 90 },
  medkit: { weapon: 'core.medkit', buttons: BUTTON_FIRE, clips: [], presses: 2, every: 90 },
  'medi-beam': { weapon: 'core.medi_beam', buttons: BUTTON_FIRE, clips: [], presses: 2, every: 90 },
  // (The builder's hammer does swing.)
  builder: { weapon: 'core.builder', buttons: BUTTON_FIRE, clips: ['melee', 'melee'], every: 90 },
};

function deck(): MapDocument {
  const tiles = [];
  for (let x = -1; x <= 13; x++) for (let y = -1; y <= 1; y++) tiles.push({ id: `p_${x}_${y}`, tile: 'core.platform', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 0], [8, 0, 0]]);
}

/** One player acts, by their own prediction beside the real match, as session.ts drives the view: what each body played. */
function play(act: Act, who: 'first' | 'second', screen: Screen, match = new Match(deck(), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 })) {
  const one = match.addHuman('one')!;
  const two = match.addHuman('two')!;
  match.step();
  const actor = who === 'first' ? one : two;
  if (match.rules.mode !== 'core.forts') {
    one.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
    two.move = { pos: { x: 32, y: 0, z: 0 }, velY: 0, grounded: true };
  }
  const def = CORE_WEAPONS[act.weapon]!;
  actor.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0, heat: 0 });
  actor.current = weaponCode(def);
  actor.raiseTicks = 0;
  actor.throwable = null;
  match.step();
  const local = new LocalPlayer(new PhysicsWorld(match.geometry));
  const back = () => local.reconcile(match.playerSnapshots().find((p) => p.s === actor.slot)!, actor.lastSeq, match.privateState(actor.slot));
  back();
  const r = rig(one.slot, two.slot, screen);
  for (const a of (r.view as unknown as { avatars: Map<number, { weaponSlot?: number }> }).avatars.values()) a.weaponSlot = weaponCode(def);
  const punches = new Map<number, boolean>();
  const punch = (slot: number) => {
    const jab = punches.get(slot) ?? true;
    punches.set(slot, !jab);
    return jab ? ('jab' as const) : ('melee' as const);
  };
  const swings = new OwnSwings();
  let events = 0;
  for (let press = 0; press < (act.presses ?? act.clips.length); press++) {
    if (act.stock) actor.throwable = { kind: 'frag', count: 1 };
    for (let t = 0; t < act.every; t++) {
      const down = t >= 30 && t < 33;
      const forward = down ? (act.forward ?? 0) : 0;
      // (The first player's own strike as they press, session.ts localStrike.)
      if (who === 'first' && t === 30 && act.buttons === BUTTON_MELEE) {
        if (local.weapon?.kind === 'melee') r.view.kick(local.weapon);
        else r.view.localStrike(unarmedStrike(forward, 1e9), press % 2 === 0);
      }
      const { input, shot } = local.tick({ forward, right: 0, buttons: down ? act.buttons : 0 }, Math.PI / 2, 0, 0, 0);
      const now = (press * act.every + t) * (1000 / 60);
      if (shot && isSwing(shot.def, shot.alt) && who === 'first') swings.drawn(now);
      if (shot && who === 'first') r.view.kick(shot.def, shot.alt, one.slot, { off: false, tick: input.seq, paired: false });
      match.queueInputs(actor.slot, [input as PlayerInput]);
      for (const e of match.step()) {
        // (The match's word on a shot, as session.ts has it: everyone's but the first player's, on the gun that fired.)
        if (e.e === 'shot' && !CORE_WEAPONS[e.w]?.grapple) {
          events++;
          if (e.s !== one.slot && r.view.holds(e.s, CORE_WEAPONS[e.w]!)) r.view.avatarAction(e.s, 'shoot');
          continue;
        }
        if (e.e !== 'melee' && e.e !== 'throw' && e.e !== 'plant') continue;
        events++;
        const clip = eventClip(e, one.slot, swings, now, punch);
        if (clip) r.view.avatarAction(e.s, clip);
      }
      back();
    }
  }
  match.destroy();
  return { first: r.mine, second: r.theirs, events };
}

describe('a swing, punch, kick, throw and shield plant play on the body of whoever did it, once each', () => {
  beforeAll(async () => void (await Promise.all([initPhysics(), initNavigation()])));

  for (const [name, act] of Object.entries(ACTS)) {
    for (const view of ['third', 'first'] as const) {
      it(`${name}: the first player in ${view} person, seen by the second`, () => {
        expect(play(act, 'first', { players: 2, view })).toEqual({ first: act.clips, second: [], events: act.clips.length });
      });
      it(`${name}: the second player, seen by the first in ${view} person`, () => {
        expect(play(act, 'second', { players: 2, view })).toEqual({ first: [], second: act.clips, events: act.clips.length });
      });
    }
    it(`${name}: alone on the screen, on your own body in third person and on nobody in first`, () => {
      expect(play(act, 'first', { players: 1, view: 'third' })).toEqual({ first: act.clips, second: [], events: act.clips.length });
      expect(play(act, 'first', { players: 1, view: 'first' })).toEqual({ first: [], second: [], events: act.clips.length });
    });
  }

  it('building in Fort Wars is no swing: the click places a piece (the mode takes it)', () => {
    const r = loadMap(readFileSync(new URL('../../../maps/fort_meadow.json', import.meta.url), 'utf8'));
    if (!r.ok) throw new Error('fort_meadow does not load');
    for (const view of ['third', 'first'] as const) {
      expect(play({ ...ACTS.builder!, clips: [], presses: 2 }, 'first', { players: 2, view }, new Match(r.map, { ...DEFAULT_FORTS_RULES, fortBuildSeconds: 60 })), view).toEqual({ first: [], second: [], events: 0 });
    }
  });

  it('a medkit or grapple used just before a real swing takes nothing from it', () => {
    for (const tool of ['core.medkit', 'core.grapple', 'core.medi_beam']) expect(isSwing(CORE_WEAPONS[tool]!), tool).toBe(false);
    // (The builder's click is the mode's in Fort Wars: where it does swing, the match's word plays it.)
    expect(isSwing(CORE_WEAPONS['core.builder']!)).toBe(false);
    for (const blade of ['core.knife', 'core.katana', 'core.riot_shield', 'core.battle_axe']) expect(isSwing(CORE_WEAPONS[blade]!), blade).toBe(true);
    // (A second trigger is no swing: the spear's throws it; a gun never swings.)
    expect([isSwing(CORE_WEAPONS['core.spear']!, true), isSwing(CORE_WEAPONS['core.rifle']!)]).toEqual([false, false]);
  });

  it("a swing the match didn't take leaves the next ones their motion", () => {
    const swings = new OwnSwings();
    const word = (now: number) => eventClip({ e: 'melee', s: 0, hit: null }, 0, swings, now, () => 'jab');
    swings.drawn(0);
    expect(word(80)).toBe(null);
    expect(word(600)).toBe('melee');
    // (Drawn and never taken; the quick melee key's swing two seconds on.)
    swings.drawn(1000);
    expect(word(3000)).toBe('melee');
    // Two on their way at once, over a slow line.
    swings.drawn(4000);
    swings.drawn(4400);
    expect([word(4500), word(4900), word(5300)]).toEqual([null, null, 'melee']);
  });
});
