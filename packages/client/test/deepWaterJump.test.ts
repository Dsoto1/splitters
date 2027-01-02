import { beforeAll, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { BUTTON_JUMP, PhysicsWorld, environmentShapes, initPhysics, loadMap, mapLadders, mapLiquids, mapTerrainMesh, type PlayerInput, type PlayerSnapshot, type PrivateState } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { LocalPlayer } from '../src/game/prediction.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/**
 * STJ-DEEP-JUMP's control: Iron Tide's open sea, 7.5 m deep, 30 m from anything built and over 100 m from any ladder,
 * so nothing but the jump can take a player off its floor. Page and host, ~100 ms each way: held 5 s, let go 2 s.
 */
it('in open water, far from any ladder, a held jump alone brings a player up from the sea floor, predicted exactly', () => {
  const loaded = loadMap(readFileSync(new URL('../../../maps/iron_tide.json', import.meta.url), 'utf8'));
  if (!loaded.ok) throw new Error('map invalid');
  const at = { x: 90, z: 0 };
  const match = new Match(loaded.map, undefined, 5);
  const me = match.addHuman('me')!;
  const local = new LocalPlayer(new PhysicsWorld(match.geometry, mapTerrainMesh(loaded.map), environmentShapes(loaded.map)));
  local.ladders = mapLadders(loaded.map.entities);
  local.liquids = mapLiquids(loaded.map.entities);
  expect(Math.min(...local.ladders.map((l) => Math.hypot(l.pos.x - at.x, l.pos.z - at.z)))).toBeGreaterThan(100);
  const sea = local.liquids.find((w) => at.x > w.min.x && at.x < w.max.x && at.z > w.min.z && at.z < w.max.z)!;
  const latency = 6;
  const toServer: { at: number; input: PlayerInput }[] = [];
  const toClient: { at: number; snap: PlayerSnapshot; ack: number; priv: PrivateState | undefined }[] = [];
  const snap = (): PlayerSnapshot => match.playerSnapshots().find((p) => p.s === me.slot)!;
  match.step();
  me.move = { ...me.move, pos: { x: at.x, y: -8.98, z: at.z }, velY: 0, grounded: true };
  match.step();
  const floor = me.move.pos.y;
  local.reconcile(snap(), 0, match.privateState(me.slot));
  let up = -1;
  let climbed = false;
  let still = 0;
  for (let t = 0; t < 480; t++) {
    const { input } = local.tick({ forward: 0, right: 0, buttons: t >= 60 && t < 360 ? BUTTON_JUMP : 0 }, 0, 0, 0, 0);
    toServer.push({ at: t + latency, input });
    while (toServer.length && toServer[0]!.at <= t) match.queueInputs(me.slot, [toServer.shift()!.input]);
    match.step();
    climbed ||= !!me.move.climb;
    // Without jump: standing on the floor.
    if (t < 60) still = Math.max(still, Math.abs(me.move.pos.y - floor));
    // The eyes out of the water.
    if (up < 0 && me.move.pos.y + 1.6 > sea.max.y) up = t - 60;
    if (t % 2 === 0) toClient.push({ at: t + latency, snap: snap(), ack: me.lastSeq, priv: match.privateState(me.slot) });
    while (toClient.length && toClient[0]!.at <= t) {
      const s = toClient.shift()!;
      local.reconcile(s.snap, s.ack, s.priv);
    }
  }
  const seen = JSON.stringify({ floor, up, still, y: me.move.pos.y, surface: sea.max.y });
  expect(still, seen).toBeLessThan(0.03);
  expect(up, seen).toBeGreaterThan(60);
  expect(up, seen).toBeLessThan(300);
  expect(climbed, seen).toBe(false);
  // Let go at the surface, it lies there (people float since 2027-01-02, the owner's word; before, it sank again).
  expect(me.move.pos.y + 1.6, seen).toBeGreaterThan(sea.max.y);
  expect(Math.abs(me.move.velY), seen).toBeLessThan(0.05);
  expect(local.corrections, seen).toBe(0);
  match.destroy();
});
