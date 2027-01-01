// A loose barrel gives way to the player who walks into it on their own page, ahead of the host (game/barrelGive.ts). It
// stood where the last snapshot had it, a wall, and the player was put right with nearly every snapshot of the push.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_DEATHMATCH_RULES, PLAYER, PhysicsWorld, buildMapGeometry, environmentShapes, initPhysics, isPhysicalBarrel, loadMap, mapLadders, mapPads, mapTerrainMesh, type Rot, type Vec3 } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { BarrelGive, BarrelLead } from '../src/game/barrelGive.ts';
import { LocalPlayer } from '../src/game/prediction.ts';
import { ScenarioState } from '../src/game/scenarioState.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** How far a standing player is into a barrel (m; negative: clear of it). */
function inside(feet: Vec3, b: { pos: Vec3; rot: Rot; half: number; radius: number }): number {
  const { x, y, z, w } = b.rot;
  const a = { x: 2 * (x * y - w * z), y: 1 - 2 * (x * x + z * z), z: 2 * (y * z + w * x) };
  const r = PLAYER.radius;
  let clear = Infinity;
  for (let k = 0; k <= 24; k++) {
    const d = { x: feet.x - b.pos.x, y: feet.y + r + ((1.8 - 2 * r) * k) / 24 - b.pos.y, z: feet.z - b.pos.z };
    const along = d.x * a.x + d.y * a.y + d.z * a.z;
    const off = Math.sqrt(Math.max(0, d.x * d.x + d.y * d.y + d.z * d.z - along * along));
    clear = Math.min(clear, Math.hypot(Math.max(0, Math.abs(along) - b.half), Math.max(0, off - b.radius)) - r);
  }
  return -clear;
}

interface Walked {
  jumps: number;
  worst: number;
  /** Deepest the player was in a barrel on their page; and in the barrel as drawn. */
  deepest: number;
  drawnDeepest: number;
  /** The most the drawn barrel trembled: one way in a picture and back in the next, the shorter of the two (m). */
  turned: number;
  /** Ticks the page's barrel stood in a wall. */
  walled: number;
}

/** Walk into a map's `which`th barrel (Outpost has two) from `a` round it for three seconds, `late` ticks of delay each way. */
function walk(which: number, a: number, late: number, gives: boolean, beside = 0, name = 'm4_outpost'): Walked {
  const r = loadMap(readFileSync(new URL(`../../../maps/${name}.json`, import.meta.url), 'utf8'));
  if (!r.ok) throw new Error('map');
  const map = { ...r.map, entities: r.map.entities.filter((e) => e.kind !== 'pickup' && e.kind !== 'encounter') };
  const match = new Match(map, { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0, timeLimitSeconds: 0 }, 5);
  const me = match.addHuman('me')!;
  const page = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map), environmentShapes(map));
  const state = new ScenarioState(map, page);
  const local = new LocalPlayer(page);
  local.pads = mapPads(map.entities, 1);
  local.ladders = mapLadders(map.entities);
  if (gives) local.barrels = new BarrelGive(state, page);
  state.apply(match.scenario.fullState());
  match.step();
  const id = map.entities.flatMap((e, i) => (isPhysicalBarrel(e) ? [i] : []))[which]!;
  const b = match.scenario.barrels.get(id)!;
  me.move = { ...me.move, pos: { x: b.pos.x + Math.sin(a) * 3, y: b.pos.y - b.half + 0.05, z: b.pos.z + Math.cos(a) * 3 }, velY: 0 };
  match.step();
  const own = () => match.playerSnapshots().find((p) => p.s === me.slot)!;
  local.reconcile(own(), 0, match.privateState(me.slot));
  const lead = new BarrelLead();
  const inputs: { at: number; input: ReturnType<LocalPlayer['tick']>['input'] }[] = [];
  const news: { at: number; run: () => void }[] = [];
  const out: Walked = { jumps: 0, worst: 0, deepest: -9, drawnDeepest: -9, turned: 0, walled: 0 };
  let was: Vec3 | undefined;
  let way = { x: 0, z: 0 };
  for (let t = 0; t < 180; t++) {
    inputs.push({ at: t + late, input: local.tick({ forward: 1, right: 0, buttons: 0 }, Math.PI + a + beside, 0, 0, 0).input });
    while (inputs.length && inputs[0]!.at <= t) match.queueInputs(me.slot, [inputs.shift()!.input]);
    match.step();
    if (t % 2 === 0) {
      const s = match.snapshot([]);
      const [snap, ack, priv] = [own(), me.lastSeq, match.privateState(me.slot)];
      news.push({ at: t + late, run: () => {
        state.apply(s.sc);
        state.applyBarrels(s.bp, s.tick);
        const before = local.corrections;
        local.reconcile(snap, ack, priv);
        if (local.corrections === before) return;
        out.worst = Math.max(out.worst, local.lastCorrection);
        if (local.lastCorrection > 0.1) out.jumps++;
      } });
    }
    while (news.length && news[0]!.at <= t) news.shift()!.run();
    const row = state.barrelRow(id)!;
    const at = local.barrels?.at(id) ?? row.pos;
    out.deepest = Math.max(out.deepest, inside(local.state.pos, { ...row, pos: at }));
    const core = { x: row.radius * 0.65, y: row.half * 0.8, z: row.radius * 0.65 };
    if (page.roomWorld(at, row.rot, core, { x: 1, y: 0, z: 0 }, 0) !== null) out.walled++;
    // (Drawn as in the page: the remote players' clock, a tenth of a second behind the newest snapshot heard.)
    const drawn = lead.apply(state.barrelPoses(match.tick - late - 6), state, [local.barrels], 1 / 60).get(id);
    const seen = drawn?.pos ?? row.pos;
    const now = { x: seen.x - (was ?? seen).x, z: seen.z - (was ?? seen).z };
    if (now.x * way.x + now.z * way.z < 0) out.turned = Math.max(out.turned, Math.min(Math.hypot(way.x, way.z), Math.hypot(now.x, now.z)));
    [was, way] = [{ ...seen }, now];
    if (drawn) out.drawnDeepest = Math.max(out.drawnDeepest, inside(local.state.pos, { ...row, ...drawn }));
  }
  match.destroy();
  page.free();
  return out;
}

const ways = [2, 4, 5, 6, 9, 14, 15].map((k) => [k < 8 ? 0 : 1, ((k % 8) * Math.PI) / 4 + 0.05, k % 2 ? 0.08 : 0] as const);

describe('a barrel gives way to the player pushing it', () => {
  it('hardly ever puts them right by a hand or more, at 67 ms each way; a wall in between did so again and again', () => {
    const sum = (gives: boolean) => ways.reduce((n, [w, a, side]) => n + walk(w, a, 4, gives, side).jumps, 0);
    const [before, now] = [sum(false), sum(true)];
    expect(before).toBeGreaterThan(15);
    expect(now).toBeLessThanOrEqual(3);
  });

  it('lets nobody into it, and goes into no wall, with any delay', () => {
    for (const late of [0, 4, 9]) {
      for (const [w, a, side] of ways) {
        const r = walk(w, a, late, true, side);
        expect(r.deepest, `barrel ${w} from ${a}, ${late} late`).toBeLessThan(0.02);
        expect(r.walled, `barrel ${w} from ${a}, ${late} late`).toBe(0);
      }
    }
  });

  it('is each player’s own on a shared screen: one pushing it leaves it where the other has it', () => {
    const r = loadMap(readFileSync(new URL('../../../maps/m4_outpost.json', import.meta.url), 'utf8'));
    if (!r.ok) throw new Error('map');
    const page = new PhysicsWorld(buildMapGeometry(r.map), mapTerrainMesh(r.map), environmentShapes(r.map));
    const state = new ScenarioState(r.map, page);
    const id = state.barrelIds[1]!;
    const placed = { ...state.barrelRow(id)!.pos };
    const [one, two] = [new BarrelGive(state, page), new BarrelGive(state, page)];
    const where = () => state.barrelCollider(id)!.translation().x;
    const feet = { x: placed.x - 0.75, y: placed.y - state.barrelRow(id)!.half, z: placed.z };
    for (let t = 0; t < 6; t++) {
      one.place();
      one.step(feet, PLAYER.radius, 1.8, { x: 5, z: 0 });
    }
    expect(one.at(id)!.x).toBeGreaterThan(placed.x + 0.1);
    two.place();
    expect(where()).toBeCloseTo(placed.x, 5);
    expect(two.at(id)).toBeUndefined();
    one.place();
    expect(where()).toBeCloseTo(one.at(id)!.x, 5);
    one.rewind();
    one.place();
    expect(where()).toBeCloseTo(placed.x, 5);
    page.free();
  });

  it('is drawn where they push it: they never stand in the picture of it', () => {
    const before = Math.max(...ways.map(([w, a, side]) => walk(w, a, 4, false, side).drawnDeepest));
    const now = Math.max(...ways.map(([w, a, side]) => walk(w, a, 4, true, side).drawnDeepest));
    expect(before).toBeGreaterThan(0.3);
    expect(now).toBeLessThan(0.1);
  });

  it('holds still in the picture when their steps guess it anew with each row', () => {
    // (Two walks in Cinder Foundry: 6 and 11 cm back and forth from one picture to the next.)
    for (const [which, k, late] of [[7, 6, 4], [2, 2, 8]] as const) expect(walk(which, (k * Math.PI) / 4 + 0.05, late, true, 0, 'cinder_foundry').turned).toBeLessThan(0.035);
  });

  it('eases back when the match stopped it sooner than their steps knew (it tipped over), and doesn’t jump', () => {
    const placed = { pos: { x: 0, y: 0.65, z: 0 }, rot: { x: 0, y: 0, z: 0, w: 1 }, vel: { x: 0, y: 0, z: 0 }, half: 0.65, radius: 0.3 };
    const rows = { barrelRow: () => placed } as unknown as ScenarioState;
    let own: Vec3 | undefined = { x: 0.6, y: 0.65, z: 0 };
    const give = { ids: () => (own ? [7] : []), at: () => own, feet: { x: -0.7, z: 0 } } as unknown as BarrelGive;
    const lead = new BarrelLead();
    const drawn = () => lead.apply(new Map(), rows, [give], 1 / 60).get(7)?.pos.x ?? placed.pos.x;
    let x = 0;
    for (let k = 0; k < 40; k++) x = drawn();
    expect(x).toBeGreaterThan(0.55);
    own = undefined;
    let most = 0;
    for (let k = 0; k < 60; k++) {
      const now = drawn();
      most = Math.max(most, x - now);
      x = now;
    }
    expect(most).toBeLessThan(0.021);
    expect(x).toBeCloseTo(0, 2);
  });
});
