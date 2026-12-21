import { beforeAll, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { PhysicsWorld, initPhysics, loadMap, mapLadders, mapLiquids, type PlayerInput, type PlayerSnapshot, type PrivateState } from '@tiletrigger/shared';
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
  const local = new LocalPlayer(new PhysicsWorld(match.geometry));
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
