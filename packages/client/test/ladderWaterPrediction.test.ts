import { beforeAll, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { BUTTON_JUMP, PhysicsWorld, environmentShapes, initPhysics, loadMap, mapLadders, mapLiquids, mapTerrainMesh, type PlayerInput, type PlayerSnapshot, type PrivateState } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { LocalPlayer } from '../src/game/prediction.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/**
 * Saltmarsh Harbor's dock ladder in water 2.5 m deep, ~100 ms each way: swum past, swum into and climbed, let go of
 * half way up, down it into the water and away. The client's own steps are the host's: nothing is corrected.
 */
it('a ladder out of deep water is predicted exactly: on it, up it, off it into the water', () => {
  const loaded = loadMap(readFileSync(new URL('../../../maps/saltmarsh_harbor.json', import.meta.url), 'utf8'));
  if (!loaded.ok) throw new Error('map invalid');
  const ladder = mapLadders(loaded.map.entities).find((l) => Math.abs(l.pos.x + 16) < 0.1 && Math.abs(l.pos.y + 4) < 0.1)!;
  expect(mapLiquids(loaded.map.entities).some((w) => ladder.pos.x > w.min.x && ladder.pos.x < w.max.x && w.max.y - ladder.pos.y > 2)).toBe(true);
  const match = new Match(loaded.map, undefined, 5);
  const me = match.addHuman('me')!;
  const local = new LocalPlayer(new PhysicsWorld(match.geometry, mapTerrainMesh(loaded.map), environmentShapes(loaded.map)));
  local.ladders = mapLadders(loaded.map.entities);
  local.liquids = mapLiquids(loaded.map.entities);
  const latency = 6;
  const toServer: { at: number; input: PlayerInput }[] = [];
  const toClient: { at: number; snap: PlayerSnapshot; ack: number; priv: PrivateState | undefined }[] = [];
  const snap = (): PlayerSnapshot => match.playerSnapshots().find((p) => p.s === me.slot)!;
  match.step();
  const fx = Math.sin(ladder.yaw);
  const fz = Math.cos(ladder.yaw);
  // Into the ladder is against its face.
  const into = Math.atan2(-fx, -fz);
  me.move = { ...me.move, pos: { x: ladder.pos.x + fx * 0.5 - fz * 1.5, y: ladder.pos.y + 1.2, z: ladder.pos.z + fz * 0.5 + fx * 1.5 }, velY: 0, grounded: false };
  match.step();
  local.reconcile(snap(), 0, match.privateState(me.slot));
  const seen = { swam: 0, climbed: 0, fellBack: 0 };
  let top = -Infinity;
  const along = Math.atan2(fz, -fx);
  const plan = (t: number): { forward: number; yaw: number } =>
    t < 60 ? { forward: 1, yaw: along } // past it
    : t < 100 ? { forward: 1, yaw: along + Math.PI } // back to it
    : t < 150 ? { forward: 1, yaw: into } // onto it
    : t < 170 ? { forward: 0, yaw: into } // held on the rungs
    : t < 260 ? { forward: -1, yaw: into } // down, into the water and off it
    : { forward: 1, yaw: into }; // and up and out
  for (let t = 0; t < 480; t++) {
    const p = plan(t);
    const { input } = local.tick({ forward: p.forward, right: 0, buttons: 0 }, p.yaw, 0, 0, 0);
    toServer.push({ at: t + latency, input });
    while (toServer.length && toServer[0]!.at <= t) match.queueInputs(me.slot, [toServer.shift()!.input]);
    match.step();
    if (me.move.climb) seen.climbed++;
    if (me.move.swim) seen[seen.climbed ? 'fellBack' : 'swam']++;
    top = Math.max(top, me.move.pos.y);
    if (t % 2 === 0) toClient.push({ at: t + latency, snap: snap(), ack: me.lastSeq, priv: match.privateState(me.slot) });
    while (toClient.length && toClient[0]!.at <= t) {
      const s = toClient.shift()!;
      local.reconcile(s.snap, s.ack, s.priv);
    }
  }
  const at = JSON.stringify({ ...seen, top });
  expect(seen.swam, at).toBeGreaterThan(20);
  expect(seen.climbed, at).toBeGreaterThan(40);
  expect(seen.fellBack, at).toBeGreaterThan(20);
  expect(top, at).toBeGreaterThan(-0.1);
  expect(local.corrections, at).toBe(0);
  match.destroy();
});

/** Iron Tide's sea, 7.5 m deep: a player on its floor by a ship's ladder holds jump, comes up, swims in and climbs out, exactly as the page predicted it (before: never off the floor, and drowned). */
it("a jump from the sea floor swims up, and out by a ship's ladder, predicted exactly", () => {
  const loaded = loadMap(readFileSync(new URL('../../../maps/iron_tide.json', import.meta.url), 'utf8'));
  if (!loaded.ok) throw new Error('map invalid');
  const match = new Match(loaded.map, undefined, 5);
  const me = match.addHuman('me')!;
  const local = new LocalPlayer(new PhysicsWorld(match.geometry, mapTerrainMesh(loaded.map), environmentShapes(loaded.map)));
  local.ladders = mapLadders(loaded.map.entities);
  local.liquids = mapLiquids(loaded.map.entities);
  const ladder = local.ladders.find((l) => Math.abs(l.pos.x + 32.3) < 0.1 && Math.abs(l.pos.z + 110) < 0.1)!;
  const at = { x: ladder.pos.x + Math.sin(ladder.yaw) * 2, z: ladder.pos.z + Math.cos(ladder.yaw) * 2 };
  const into = Math.atan2(-Math.sin(ladder.yaw), -Math.cos(ladder.yaw));
  const sea = local.liquids.find((w) => at.x > w.min.x && at.x < w.max.x && at.z > w.min.z && at.z < w.max.z)!;
  const latency = 6;
  const toServer: { at: number; input: PlayerInput }[] = [];
  const toClient: { at: number; snap: PlayerSnapshot; ack: number; priv: PrivateState | undefined }[] = [];
  const snap = (): PlayerSnapshot => match.playerSnapshots().find((p) => p.s === me.slot)!;
  match.step();
  // Standing on the bottom.
  me.move = { ...me.move, pos: { x: at.x, y: -8.98, z: at.z }, velY: 0, grounded: true };
  match.step();
  const floor = me.move.pos.y;
  expect(sea.max.y - floor).toBeGreaterThan(3);
  local.reconcile(snap(), 0, match.privateState(me.slot));
  let up = -1;
  for (let t = 0; t < 420; t++) {
    const { input } = local.tick({ forward: up < 0 ? 0 : 1, right: 0, buttons: t < 20 ? 0 : BUTTON_JUMP }, into, 0, 0, 0);
    toServer.push({ at: t + latency, input });
    while (toServer.length && toServer[0]!.at <= t) match.queueInputs(me.slot, [toServer.shift()!.input]);
    match.step();
    // The head out of the water: in, to the ladder.
    if (up < 0 && me.move.pos.y + 1.7 > sea.max.y) up = t;
    if (t % 2 === 0) toClient.push({ at: t + latency, snap: snap(), ack: me.lastSeq, priv: match.privateState(me.slot) });
    while (toClient.length && toClient[0]!.at <= t) {
      const s = toClient.shift()!;
      local.reconcile(s.snap, s.ack, s.priv);
    }
  }
  const seen = JSON.stringify({ floor, up, y: me.move.pos.y, surface: sea.max.y });
  expect(up, seen).toBeGreaterThan(60);
  expect(me.move.pos.y, seen).toBeGreaterThan(ladder.pos.y + ladder.height - 0.2);
  expect(me.alive).toBe(true);
  expect(local.corrections).toBe(0);
  match.destroy();
});
