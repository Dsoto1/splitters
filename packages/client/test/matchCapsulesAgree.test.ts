// The match and the page walk alike with their capsules switched on (packages/shared/test/matchCapsules.test.ts): the
// page never needs putting right, over real maps, with a tenth of a second each way.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_CROUCH, BUTTON_JUMP, DEFAULT_DEATHMATCH_RULES, PhysicsWorld, buildMapGeometry, environmentShapes, initPhysics, isPhysicalBarrel, loadMap, mapGravityZones, mapLadders, mapLiquids, mapPads, mapTerrainMesh, mapZiplines, type PlayerInput, type PlayerSnapshot, type PrivateState } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { LocalPlayer } from '../src/game/prediction.ts';
import { ScenarioState } from '../src/game/scenarioState.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const LATE = 6;

function walk(id: string, start: number, ticks: number): { corrections: number; far: number } {
  const r = loadMap(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8'));
  if (!r.ok) throw new Error(id);
  // (No speed boosts to pick up and nobody shooting, no barrel to push: what a page can't know before the match says so.)
  r.map.entities = r.map.entities.filter((e) => e.kind !== 'pickup' && e.kind !== 'encounter' && !isPhysicalBarrel(e));
  const match = new Match(r.map, { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0, timeLimitSeconds: 0 }, 5);
  const me = match.addHuman('me')!;
  const page = new PhysicsWorld(buildMapGeometry(r.map), mapTerrainMesh(r.map), environmentShapes(r.map));
  const local = new LocalPlayer(page);
  // (As the session sets it up: doors, crates and lifts, ladders, water.)
  local.pads = mapPads(r.map.entities, 1);
  local.ladders = mapLadders(r.map.entities);
  local.ziplines = mapZiplines(r.map.entities);
  local.liquids = mapLiquids(r.map.entities, r.map.terrain, r.map.paths);
  local.gravityZones = mapGravityZones(r.map.entities);
  const scenario = new ScenarioState(r.map, page);
  if (scenario.movers.defs.length) local.platforms = scenario;
  scenario.apply(match.scenario.fullState());
  match.step();
  const starts = r.map.entities.filter((e) => e.kind === 'spawn');
  const sp = starts[Math.floor((start * starts.length) / 6) % starts.length]!;
  me.move = { ...me.move, pos: { x: sp.position[0]!, y: sp.position[1]!, z: sp.position[2]! }, velY: 0 };
  match.step();
  const own = (): PlayerSnapshot => match.playerSnapshots().find((p) => p.s === me.slot)!;
  local.reconcile(own(), 0, match.privateState(me.slot));
  const before = local.corrections;
  const from = { ...me.move.pos };
  let far = 0;
  const toHost: { at: number; input: PlayerInput }[] = [];
  const toPage: { at: number; snap: PlayerSnapshot; ack: number; priv: PrivateState | undefined; sc: ReturnType<Match['snapshot']>['sc'] }[] = [];
  for (let t = 0; t < ticks; t++) {
    const buttons = (t % 70 === 0 ? BUTTON_JUMP : 0) | (t % 240 > 200 ? BUTTON_CROUCH : 0);
    toHost.push({ at: t + LATE, input: local.tick({ forward: 1, right: Math.sin(t / 25 + start) * 0.6, buttons }, start + Math.sin(t / 90) * 2.5, 0, 0, 0).input });
    while (toHost.length && toHost[0]!.at <= t) match.queueInputs(me.slot, [toHost.shift()!.input]);
    match.step();
    if (t % 2 === 0) toPage.push({ at: t + LATE, snap: own(), ack: me.lastSeq, priv: match.privateState(me.slot), sc: match.snapshot([]).sc });
    while (toPage.length && toPage[0]!.at <= t) {
      const s = toPage.shift()!;
      scenario.apply(s.sc);
      local.reconcile(s.snap, s.ack, s.priv);
    }
    far = Math.max(far, Math.hypot(me.move.pos.x - from.x, me.move.pos.z - from.z));
  }
  const corrections = local.corrections - before;
  match.destroy();
  page.free();
  return { corrections, far };
}

describe('the match and the page walk alike, capsules on in both', () => {
  it.each(['phase0_arena', 'st_johns', 'm4_outpost'])('%s: six walks, never put right', (id) => {
    const runs = [0, 1, 2, 3, 4, 5].map((s) => walk(id, s, 600));
    expect(runs.map((r) => r.corrections)).toEqual([0, 0, 0, 0, 0, 0]);
    expect(Math.max(...runs.map((r) => r.far))).toBeGreaterThan(5);
  }, 120_000);
});
