/**
 * BOLT-MARKER (GUNPLAY_SPEC §21): a bolt, an arrow or a nail that hurts somebody tells its shooter as a bullet does, by
 * the same marker and the same sound. Before, a hit that didn't kill gave neither (12 of 12 on land and in water,
 * docs/coordination/2027-01-02-water-fight.md): the marks and the cues never read the `land` event.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { BUTTON_ALT, BUTTON_FIRE, DEFAULT_DEATHMATCH_RULES, getWeapon, initPhysics, weaponCode, type GameEvent, type MapDocument, type ServerMessage } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import type { AudioSystem, PlayOptions } from '../src/audio/audio.ts';
import { HitMarks, type HitMark } from '../src/game/hitMarks.ts';
import { Hud } from '../src/game/hud.ts';
import { SessionAudio } from '../src/game/sessionAudio.ts';
import { SnapshotCoalescer } from '../src/game/snapshotMerge.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const [ME, A, B] = [0, 3, 4];
const nobody = () => false;
type Land = Extract<GameEvent, { e: 'land' }>;
const land = (hit: number | null, more: Partial<Land> = {}): GameEvent => ({ e: 'land', s: ME, w: 'core.nailgun', v: 0, from: [0, 1, 0], to: [0, 1, 5], hit, ...(hit === null ? {} : { z: 0 }), ...more }) as GameEvent;
const kill = (victim: number): GameEvent => ({ e: 'kill', killer: ME, victim, weapon: 'core.nailgun' });

/** What a player in slot `me` sees and hears of each message: the mark, and the hit sounds. */
function page(me = ME, guarded: (s: number) => boolean = nobody) {
  const played: { id: string; run?: number }[] = [];
  const audio = { play: (id: string, o: PlayOptions = {}) => void played.push({ id, ...(o.run !== undefined ? { run: o.run } : {}) }), speak: () => {}, duration: () => null } as unknown as AudioSystem;
  const sfx = new SessionAudio(audio, () => me);
  const marks = new HitMarks();
  return (now: number, ...msg: GameEvent[]): { mark: HitMark | null; hits: string[]; runs: (number | undefined)[] } => {
    played.length = 0;
    for (const ev of msg) {
      marks.event(ev, me, guarded);
      sfx.event(ev, () => [], now);
    }
    sfx.settle(now);
    const hits = played.filter((p) => p.id.startsWith('ui.hit'));
    return { mark: marks.take(now), hits: hits.map((p) => p.id), runs: hits.map((p) => p.run) };
  };
}

describe('a landed bolt, arrow or nail, to its shooter', () => {
  it('a body, armour, the face of a shield, spawn protection: the mark and the sound of a bullet there', () => {
    const say = page();
    expect(say(0, land(A))).toMatchObject({ mark: { hit: 'body', kill: 0 }, hits: ['ui.hit'] });
    expect(say(1000, land(A, { ar: 1 }))).toMatchObject({ mark: { hit: 'armor' }, hits: ['ui.hit.armor'] });
    expect(say(2000, land(A, { z: 4 })).mark).toMatchObject({ hit: 'shield' });
    expect(page(ME, (s) => s === A)(0, land(A)).mark).toMatchObject({ hit: 'shield' });
  });
  it('the last of their armour: the break, as a bullet tells it', () => {
    expect(page()(0, { e: 'hurt', a: 'armor', s: A, p: [0, 1, 5] } as GameEvent, land(A, { ar: 1 })).mark).toMatchObject({ hit: 'armor', broke: true });
  });
  it('none with a kill, whichever is told first; the next one on somebody else shows', () => {
    for (const msg of [[land(A), kill(A)], [kill(A), land(A)]]) {
      const r = page()(0, ...msg);
      expect(r.mark).toMatchObject({ hit: null, kill: 1 });
      expect(r.hits).toEqual([]);
    }
    expect(page()(0, kill(A), land(A), land(B)).mark).toMatchObject({ hit: 'body', kill: 1 });
  });
  it('nothing for a wall, a strike that hurts nobody (a heal, a frost), somebody else’s, nobody’s, or your own flak on you', () => {
    const say = page();
    for (const ev of [land(null), land(A, { z: undefined }), land(A, { s: B }), land(A, { s: -1 }), land(ME)]) expect(say(0, ev)).toMatchObject({ mark: null, hits: [] });
  });
  it('the shards of one blast are one hit, in one message or several; the next blast is another', () => {
    const say = page();
    expect(say(0, land(A, { n: 100 }), land(A, { n: 100 })).hits).toEqual(['ui.hit']);
    expect(say(50, land(A, { n: 100 }))).toMatchObject({ mark: null, hits: [] });
    expect(say(100, land(A, { n: 100, ar: 1 })).mark).toMatchObject({ hit: 'armor' });
    expect(say(200, land(A, { n: 150 })).hits).toEqual(['ui.hit']);
  });
  it('a burst of nails, twelve a second: one tick each, going up and down the takes as automatic fire does, never one twice running', () => {
    const say = page();
    const runs: (number | undefined)[] = [];
    for (let i = 0; i < 24; i++) {
      const r = say((i * 5 * 1000) / 60, land(A, { n: i * 5 }));
      expect(r.hits).toEqual(['ui.hit']);
      runs.push(r.runs[0]);
    }
    expect(runs).toEqual([...Array(24).keys()]);
  });
});

describe('where markers are hidden', () => {
  it('an EMP on your display: a nail’s mark is not drawn; after it, it is', () => {
    const on = new Set<string>();
    const el = { offsetWidth: 0, dataset: {}, classList: { add: (...c: string[]) => c.forEach((x) => on.add(x)), remove: (...c: string[]) => c.forEach((x) => on.delete(x)), contains: (c: string) => on.has(c) } };
    const h = Object.create(Hud.prototype) as Hud;
    const emp = { out: true };
    for (const [k, value] of Object.entries({ marks: new HitMarks(), hitmarker: el, killmarker: el, breakmarker: el, emp })) Object.defineProperty(h, k, { value, writable: true });
    vi.stubGlobal('window', globalThis);
    vi.useFakeTimers();
    h.hitEvent(land(A), ME, nobody);
    h.settleHits(0);
    expect(on.has('on')).toBe(false);
    emp.out = false;
    h.hitEvent(land(A), ME, nobody);
    h.settleHits(500);
    expect(on.has('on')).toBe(true);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
});

type Entity = MapDocument['entities'][number];
const block = (id: string, position: number[], size: number[]) => ({ id, kind: 'block', position, size, yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8 }) as unknown as Entity;

/** A real match: twelve shots of `gun` at somebody 6 m off. Each message as the match sends it (every second tick), and the damage done. */
function fight(gun: string, alt = false, armor = 0, shield = false) {
  const map = makeMap([], [[-30, 0, 0], [-30, 0, 15]]);
  map.entities.push(block('floor', [0, -1, 0], [120, 1, 60]));
  const match = new Match(map, { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 }, 7);
  const me = match.addHuman('me')!;
  const them = match.addHuman('them')!;
  const def = getWeapon(gun);
  const messages: GameEvent[][] = [];
  let hurt = 0;
  let seq = 0;
  let pending: GameEvent[] = [];
  const spec = alt ? def.alt! : def;
  const ticks = 430 + 12 * (spec.fireIntervalTicks + 8) + 60;
  for (let t = 0; t < ticks; t++) {
    me.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true } as never;
    them.move = { pos: { x: 6, y: 0, z: 0 }, velY: 0, grounded: true } as never;
    them.health = 10_000;
    them.armor = armor;
    if (shield) {
      const riot = getWeapon('core.riot_shield');
      them.weapons.set(weaponCode(riot), { def: riot, mag: 0, reserve: 0 } as never);
      them.current = weaponCode(riot);
      them.yaw = -Math.PI / 2;
      them.raiseTicks = 0;
    }
    me.weapons.set(weaponCode(def), { def, mag: Math.max(1, def.magazine), reserve: 99, alt: 99 } as never);
    me.current = weaponCode(def);
    me.raiseTicks = 0;
    const pull = t >= 430 && (t - 430) % (spec.fireIntervalTicks + 8) === 0 && t < 430 + 12 * (spec.fireIntervalTicks + 8);
    match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: Math.PI / 2, pitch: -0.06, buttons: pull ? (alt ? BUTTON_ALT : BUTTON_FIRE) : 0 } as never]);
    pending.push(...(match.step() as GameEvent[]));
    // (The strike itself, not the Hornet's poison after it.)
    if (10_000 - them.health + armor - them.armor >= 8) hurt++;
    if (t % 2 === 1) {
      if (t >= 430) messages.push(JSON.parse(JSON.stringify(pending)) as GameEvent[]);
      pending = [];
    }
  }
  match.destroy();
  return { me: me.slot, messages, hurt };
}

const BOLTS: [string, boolean][] = [['core.crossbow', false], ['core.scorpio_carbine', false], ['core.harpoon_bolter', false], ['core.blaster_x42', false], ['core.hornet', false], ['core.nailgun', false], ['core.spear', true]];

describe('in a real match', () => {
  for (const [gun, alt] of BOLTS) {
    it(`${gun}: as many marks and sounds as hits that hurt`, () => {
      const { me, messages, hurt } = fight(gun, alt);
      expect(hurt).toBeGreaterThan(5);
      const say = page(me);
      let marks = 0;
      let sounds = 0;
      messages.forEach((m, i) => {
        const r = say(i * 33, ...m);
        if (r.mark?.hit) marks++;
        sounds += r.hits.length;
      });
      expect([marks, sounds]).toEqual([hurt, hurt]);
    });
  }
  for (const gun of ['core.flak', 'core.frost_bore', 'core.flechette_launcher', 'core.stormvolt']) {
    it(`${gun}: one a blast at the most (a burst's bolts each their own)`, () => {
      const { me, messages } = fight(gun);
      const say = page(me);
      const marks = messages.filter((m, i) => say(i * 33, ...m).mark?.hit).length;
      expect(marks).toBeGreaterThan(5);
      expect(marks).toBeLessThanOrEqual(gun === 'core.stormvolt' ? 36 : 12);
    });
  }
  it('on armour: the armour mark', () => {
    const { me, messages } = fight('core.nailgun', false, 100);
    const say = page(me);
    const kinds = new Set(messages.map((m, i) => say(i * 33, ...m).mark?.hit).filter(Boolean));
    expect([...kinds]).toEqual(['armor']);
  });
  it('on the face of a raised shield, armour behind it: the ring', () => {
    const { me, messages } = fight('core.crossbow', false, 100, true);
    const say = page(me);
    const kinds = new Set(messages.map((m, i) => say(i * 33, ...m).mark?.hit).filter(Boolean));
    expect([...kinds]).toEqual(['shield']);
  });
  it('the Freeze Ray’s blast, which takes no health: no mark', () => {
    const { me, messages } = fight('core.freeze_ray', true);
    const say = page(me);
    expect(messages.some((m) => m.some((e) => e.e === 'land' && e.hit !== null))).toBe(true);
    expect(messages.every((m, i) => !say(i * 33, ...m).mark)).toBe(true);
  });
  it('for a player who joined, with lag: messages held up and told together lose no hit’s word and say none twice', () => {
    const { me, messages, hurt } = fight('core.crossbow');
    for (const held of [1, 3, 7]) {
      const say = page(me);
      let marks = 0;
      let now = 0;
      const due: (() => void)[] = [];
      const line = new SnapshotCoalescer((m: ServerMessage) => m.t === 'snapshot' && say((now += 33), ...m.ev).mark?.hit && marks++, (fn) => due.push(fn));
      messages.forEach((ev, i) => {
        line.push({ t: 'snapshot', tick: i * 2, ev, players: [] } as unknown as ServerMessage);
        if (i % held === held - 1) for (const fn of due.splice(0)) fn();
      });
      for (const fn of due.splice(0)) fn();
      expect(marks).toBe(hurt);
    }
  });
});
