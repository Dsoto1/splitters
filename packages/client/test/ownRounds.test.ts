/**
 * One shot, one hole (owner, 2026-12-05: "Heavy Revolver sometimes leaves two bullet holes for one shot", two holes
 * 3 cm apart on a wall). The cause: your page drew each round from its own cosmetic spread roll and kept that hole,
 * and also drew the match's mark where the match's round (its own roll) went through the wall: a revolver round
 * (1800 energy) goes through most walls, and fired before the last one's spray settled its cone is about 0.02 rad, so
 * the two holes landed centimetres apart. Now the host and the prediction roll the same (gunplay.ts shotRoll, seeded
 * by the input that fired), and the match's word settles the rounds already drawn (ownRounds.ts).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_FIRE, DEFAULT_DEATHMATCH_RULES, PhysicsWorld, getWeapon, initPhysics, shotRoll, shotSpreadDir, weaponCode, type GameEvent, type MapDocument, type PlayerInput, type PlayerSnapshot, type PrivateState, type Vec3 } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { LocalPlayer, type PredictedShot } from '../src/game/prediction.ts';
import { OwnRounds, landed, shotStops, type HoleEditor } from '../src/game/ownRounds.ts';
import type { HoleRef } from '../src/game/impactVisuals.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const EAST = Math.PI / 2;
const dist = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const v = (t: [number, number, number]) => ({ x: t[0], y: t[1], z: t[2] });

/** A deck with a 0.2 m wall across it, `at` metres east of the spawn. */
function range(at: number): MapDocument {
  const tiles = [];
  for (let x = -2; x <= 4; x++) for (let y = -2; y <= 2; y++) tiles.push({ id: `p_${x}_${y}`, tile: 'core.platform', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 0]]);
  map.entities.push({ id: 'wall', kind: 'block', position: [at, 0, 0], size: [0.2, 4, 8], yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8 } as MapDocument['entities'][number]);
  return map;
}

/** The host and your prediction `lag` ticks apart each way, you holding `id` and firing as `fire(t)` says. */
function shoot(id: string, o: { lag: number; ticks: number; fire: (t: number) => boolean; wall?: number; pitch?: number }) {
  const match = new Match(range(o.wall ?? 3), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
  const me = match.addHuman('me')!;
  match.step();
  me.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
  const def = getWeapon(id);
  me.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 });
  me.current = weaponCode(def);
  me.raiseTicks = 0;
  match.step();
  const local = new LocalPlayer(new PhysicsWorld(match.geometry));
  const snap = () => match.playerSnapshots().find((p) => p.s === me.slot)!;
  local.reconcile(snap(), me.lastSeq, match.privateState(me.slot));
  const up: { at: number; input: PlayerInput }[] = [];
  const down: { at: number; snap: PlayerSnapshot; ack: number; priv: PrivateState | undefined }[] = [];
  const predicted: PredictedShot[] = [];
  const events: GameEvent[] = [];
  for (let t = 0; t < o.ticks; t++) {
    const { input, shot } = local.tick({ forward: 0, right: 0, buttons: o.fire(t) ? BUTTON_FIRE : 0 }, EAST, o.pitch ?? 0, 0, 0);
    if (shot) predicted.push(shot);
    up.push({ at: t + o.lag, input });
    while (up.length && up[0]!.at <= t) match.queueInputs(me.slot, [up.shift()!.input]);
    events.push(...match.step().filter((e) => (e.e === 'shot' || e.e === 'impact') && e.s === me.slot));
    down.push({ at: t + o.lag, snap: snap(), ack: me.lastSeq, priv: match.privateState(me.slot) });
    while (down.length && down[0]!.at <= t) {
      const d = down.shift()!;
      local.reconcile(d.snap, d.ack, d.priv);
    }
  }
  match.destroy();
  return { predicted, events };
}

/** A hole editor that only counts: holes are numbered refs. */
function fakeHoles() {
  const live = new Set<HoleRef>();
  let n = 0;
  const make = (): HoleRef => {
    const ref = { slot: n++ } as unknown as HoleRef;
    live.add(ref);
    return ref;
  };
  const editor: HoleEditor = { removeHole: (r) => void live.delete(r), moveHole: () => true };
  return { live, make, editor };
}

describe('your rounds land where the match says they went', () => {
  it('the host and the prediction roll the same cone, round by round', () => {
    const dir = { x: 1, y: 0, z: 0 };
    const a = shotSpreadDir(dir, 0.05, shotRoll(1234, 0, 0));
    expect(shotSpreadDir(dir, 0.05, shotRoll(1234, 0, 0))).toEqual(a);
    // Another input, pellet or trigger: another roll, within the cone.
    for (const roll of [shotRoll(1235, 0, 0), shotRoll(1234, 1, 0), shotRoll(1234, 0, 1)]) {
      const b = shotSpreadDir(dir, 0.05, roll);
      expect(b).not.toEqual(a);
      expect(Math.acos(Math.min(1, b.x))).toBeLessThanOrEqual(0.05 + 1e-9);
    }
  });

  for (const id of ['core.revolver', 'core.pistol', 'core.rifle', 'core.smg', 'core.shotgun']) {
    it(`${id}: under latency, firing as fast as it goes, every round's first surface is where the prediction drew it`, () => {
      const { predicted, events } = shoot(id, { lag: 6, ticks: 300, fire: (t) => t % 4 < 2 });
      const shots = events.filter((e): e is Extract<GameEvent, { e: 'shot' }> => e.e === 'shot');
      expect(shots.length).toBeGreaterThan(3);
      let compared = 0;
      for (const ev of shots) {
        expect(ev.q, 'the match names the input that fired').toBeTypeOf('number');
        // (Across a reload the two sides can disagree on a round, in this harness as in play: those are left to the old drawing.)
        const mine = predicted.find((p) => p.seq === ev.q);
        if (!mine) continue;
        expect(mine.ends.length).toBe(ev.to.length);
        const surfaces = [...(ev.pn ?? []).map(v), ...ev.to.map(v)];
        for (const end of mine.ends) {
          const near = Math.min(...surfaces.map((s) => dist(s, end)));
          expect(near, `${id} q ${ev.q}: predicted ${JSON.stringify(end)} vs the match's ${JSON.stringify(surfaces)}`).toBeLessThan(0.01);
          compared++;
        }
      }
      expect(compared).toBeGreaterThan(shots.length / 2);
    });
  }

  it('the Heavy Revolver through a wall: the match marks the entry, and your page keeps one hole a shot', () => {
    const { predicted, events } = shoot('core.revolver', { lag: 6, ticks: 240, fire: (t) => t % 4 < 2 });
    const shots = events.filter((e): e is Extract<GameEvent, { e: 'shot' }> => e.e === 'shot');
    // The round goes through (its entry is a `pn` mark): the case that drew the second hole.
    expect(shots.filter((e) => e.pn?.length).length).toBeGreaterThan(2);
    const holes = fakeHoles();
    const own = new OwnRounds(holes.editor);
    let legacy = 0;
    let drawn = 0;
    // Where the round landed behind the wall the page draws nothing (seen from the eye the wall is in the way:
    // ImpactVisuals.surfaceHit); the holes that count are on the wall's face.
    const onFace = (list: Vec3[] | null) => (list ?? []).filter((p) => p.x < 3).length;
    const both = predicted.filter((p) => shots.some((e) => e.q === p.seq));
    expect(both.length).toBeGreaterThan(3);
    for (const p of both) {
      const rounds = own.fired(p.seq!, 0, p.ends, 0);
      // Your round lands before the match's word (it's a few metres away): its hole.
      rounds.forEach((r) => landed(r, holes.make()));
      legacy += p.ends.length;
    }
    for (const ev of events) {
      if ((ev.e !== 'shot' && ev.e !== 'impact') || !both.some((p) => p.seq === ev.q)) continue;
      if (ev.e === 'shot') {
        legacy += ev.pn?.length ?? 0;
        drawn += onFace(own.shot(ev.q, 0, shotStops(ev), (ev.pn ?? []).map(v), 0));
      } else if (ev.e === 'impact') drawn += onFace(own.impact(ev.q, ev.gone ? { kind: 'gone' } : ev.hit !== null ? { kind: 'body' } : { kind: 'surface', at: v(ev.to) }, (ev.pn ?? []).map(v), 0));
    }
    // Before: a hole per round and another per mark; now one per shot.
    expect(legacy).toBeGreaterThan(both.length);
    expect(holes.live.size + drawn).toBe(both.length);
    expect(own.waiting).toBe(0);
  });
});

describe('the match settles your drawn rounds', () => {
  const at = (x: number, y = 1.5, z = 0) => ({ x, y, z });

  it('a mark on your hole is your hole: nothing more drawn', () => {
    const h = fakeHoles();
    const own = new OwnRounds(h.editor);
    const [r] = own.fired(10, 0, [at(3, 1.5, 0.01)], 0);
    landed(r!, h.make());
    expect(own.shot(10, 0, [{ kind: 'surface', at: at(6) }], [at(3)], 10)).toEqual([at(6)]);
    expect(h.live.size).toBe(1);
    expect(own.tally).toMatchObject({ kept: 1, dropped: 0 });
  });

  it('the match put it elsewhere: your hole goes, the match\'s is drawn', () => {
    const h = fakeHoles();
    const own = new OwnRounds(h.editor);
    const [r] = own.fired(11, 0, [at(3, 1.5, 0)], 0);
    landed(r!, h.make());
    expect(own.shot(11, 0, [{ kind: 'surface', at: at(3, 2.2, 0) }], [], 10)).toEqual([at(3, 2.2, 0)]);
    expect(h.live.size).toBe(0);
  });

  it('into a body: no hole in the wall behind (and one still in the air lands with nothing)', () => {
    const h = fakeHoles();
    const own = new OwnRounds(h.editor);
    const [a] = own.fired(12, 0, [at(9)], 0);
    landed(a!, h.make());
    expect(own.shot(12, 0, [{ kind: 'body' }], [], 10)).toEqual([]);
    expect(h.live.size).toBe(0);
    const [b] = own.fired(13, 0, [at(9)], 0);
    own.shot(13, 0, [{ kind: 'body' }], [], 10);
    expect(b!.dropped).toBe(true);
  });

  it('still flying at the shot: its impact settles it', () => {
    const h = fakeHoles();
    const own = new OwnRounds(h.editor);
    const [r] = own.fired(14, 0, [at(40)], 0);
    expect(own.shot(14, 0, [{ kind: 'flying' }], [], 10)).toEqual([]);
    expect(r!.settled).toBe(false);
    landed(r!, h.make());
    expect(own.impact(14, { kind: 'surface', at: at(40.02) }, [], 200)).toEqual([]);
    expect(r!.settled && !r!.dropped).toBe(true);
    expect(h.live.size).toBe(1);
  });

  it('the match fired it on another input (the gun ready a little later there): still that shot; one it never fired leaves no hole', () => {
    const h = fakeHoles();
    const own = new OwnRounds(h.editor);
    const [a] = own.fired(100, 0, [at(3, 1.5, 0)], 0);
    landed(a!, h.make());
    const [b] = own.fired(140, 0, [at(3, 1.6, 0)], 500);
    landed(b!, h.make());
    // The match fired at 111 (not 100, rolled from 111: another spot), and never at 140 but at 182 for the next pull.
    expect(own.shot(111, 0, [{ kind: 'surface', at: at(3, 1.52, 0.04) }], [], 600)).toEqual([]);
    expect(a!.settled && !a!.dropped).toBe(true);
    const [c] = own.fired(180, 0, [at(3, 1.4, 0)], 1000);
    landed(c!, h.make());
    expect(own.shot(182, 0, [{ kind: 'surface', at: at(3, 1.4, 0.01) }], [], 1100)).toEqual([]);
    expect(b!.dropped).toBe(true);
    expect(h.live.size).toBe(2);
    // A shot left unanswered for 2 s: the match never fired it.
    const [d] = own.fired(300, 0, [at(3)], 2000);
    landed(d!, h.make());
    expect(own.waitingAt(4500)).toBe(0);
    expect(d!.dropped).toBe(true);
    expect(h.live.size).toBe(2);
  });

  it('an answer that comes late (a stalled page, a slow machine running every seat) still settles its own shot: one hole, kept', () => {
    const h = fakeHoles();
    const own = new OwnRounds(h.editor);
    const [a] = own.fired(100, 0, [at(3, 1.5, 0)], 0);
    landed(a!, h.make());
    // Past ANSWER_S (2 s): the answer comes with the time it is handled; aging the shots first dropped this one.
    expect(own.shot(100, 0, [{ kind: 'surface', at: at(3, 1.5, 0) }], [], 3200)).toEqual([]);
    expect(a!.settled && !a!.dropped).toBe(true);
    expect(own.tally).toEqual({ kept: 1, slid: 0, dropped: 0, drawn: 0 });
    expect(h.live.size).toBe(1);
    // A round still flying when the late answer came, and its impact later still (past KEEP_S): its own round.
    const [b] = own.fired(200, 0, [at(40, 1.5, 0)], 4000);
    expect(own.shot(200, 0, [{ kind: 'flying' }], [], 6500)).toEqual([]);
    expect(own.impact(200, { kind: 'surface', at: at(40, 1.5, 0) }, [], 11000)).toEqual([]);
    expect(b!.settled && !b!.dropped).toBe(true);
  });

  it('a shot with no rounds of its own (a projectile gun, the Repulsion Cannon) answers none of yours: the last gun\'s hole stays', () => {
    // Nailgun, swap, Pistol: the Nailgun's word comes back when the Pistol has already fired (150 and 250 ms of delay: 9 and 15 ticks).
    for (const lag of [9, 15]) {
      const h = fakeHoles();
      const own = new OwnRounds(h.editor);
      const [r] = own.fired(100, 0, [at(3)], 0);
      landed(r!, h.make());
      expect(own.shot(100 - lag, 0, shotStops({ to: [], hit: [] }), [], 10), `${lag}`).toEqual([]);
      expect(h.live.size, `${lag}`).toBe(1);
      // The Pistol's own word still settles it.
      expect(own.shot(100, 0, [{ kind: 'surface', at: at(3) }], [], 20), `${lag}`).toEqual([]);
      expect(h.live.size, `${lag}`).toBe(1);
      expect(own.tally, `${lag}`).toMatchObject({ kept: 1, dropped: 0, drawn: 0 });
    }
  });

  it('and old shots still age on it', () => {
    const h = fakeHoles();
    const own = new OwnRounds(h.editor);
    own.fired(10, 0, [at(3)], 0);
    expect(own.waiting).toBe(1);
    own.shot(5000, 0, [], [], 60_000);
    expect(own.waiting).toBe(0);
  });

  it("with no `q` the old drawing stands; a shot of yours this page never drew is drawn whole", () => {
    const own = new OwnRounds(fakeHoles().editor);
    expect(own.shot(undefined, 0, [], [at(3)], 0)).toBeNull();
    expect(own.shot(99, 0, [{ kind: 'surface', at: at(5) }], [at(3)], 0)).toEqual([at(3), at(5)]);
    expect(own.impact(99, { kind: 'surface', at: at(7) }, [], 0)).toEqual([at(7)]);
    expect(own.impact(undefined, { kind: 'gone' }, [], 0)).toBeNull();
  });
});
