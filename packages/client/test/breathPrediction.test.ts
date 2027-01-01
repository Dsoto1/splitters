import { beforeAll, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { BUTTON_JUMP, PhysicsWorld, TICK_RATE, environmentShapes, initPhysics, loadMap, mapLiquids, mapTerrainMesh, type PlayerInput, type PlayerSnapshot, type PrivateState } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { LocalPlayer } from '../src/game/prediction.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** Iron Tide's sea, ~100 ms each way: on the floor for three seconds, up, treading water, and down again. `old`: a host that doesn't tell your air. */
function dive(old = false, allAnswered = false) {
  const loaded = loadMap(readFileSync(new URL('../../../maps/iron_tide.json', import.meta.url), 'utf8'));
  if (!loaded.ok) throw new Error('map invalid');
  const match = new Match(loaded.map, undefined, 5);
  const me = match.addHuman('me')!;
  const local = new LocalPlayer(new PhysicsWorld(match.geometry, mapTerrainMesh(loaded.map), environmentShapes(loaded.map)));
  local.liquids = mapLiquids(loaded.map.entities);
  const sea = local.liquids.find((w) => -34 > w.min.x && -34 < w.max.x && -110 > w.min.z && -110 < w.max.z)!;
  const latency = 6;
  const toServer: { at: number; input: PlayerInput }[] = [];
  const toClient: { at: number; snap: PlayerSnapshot; ack: number; priv: PrivateState | undefined }[] = [];
  const priv = (): PrivateState | undefined => {
    const p = match.privateState(me.slot);
    if (old && p) delete p.br;
    return p;
  };
  const snap = (): PlayerSnapshot => match.playerSnapshots().find((p) => p.s === me.slot)!;
  match.step();
  me.move = { ...me.move, pos: { x: -34, y: -8.98, z: -110 }, velY: 0, grounded: true };
  match.step();
  local.reconcile(snap(), 0, priv());
  const page = new Map<number, number | null>();
  const host = new Map<number, number>();
  let surfaced = 0;
  const dry: number[] = [];
  let again = 0;
  for (let t = 0; t < 11 * TICK_RATE; t++) {
    const { input } = local.tick({ forward: 0, right: 0, buttons: t < 3 * TICK_RATE || t > 8 * TICK_RATE ? 0 : BUTTON_JUMP }, 0, 0, 0, 0);
    page.set(input.seq, local.breath);
    toServer.push({ at: t + latency, input });
    while (toServer.length && toServer[0]!.at <= t) match.queueInputs(me.slot, [toServer.shift()!.input]);
    match.step();
    host.set(me.lastSeq, me.breath);
    if (t < 9 * TICK_RATE && !me.breath && t > 3 * TICK_RATE) surfaced = t;
    if (surfaced && me.breath) again = me.breath;
    if (t % 2 === 0) toClient.push({ at: t + latency, snap: snap(), ack: me.lastSeq, priv: priv() });
    while (toClient.length && toClient[0]!.at <= t) {
      const s = toClient.shift()!;
      // (Every input answered, none left to play again on top: offline, or a slow page.)
      if (allAnswered) s.ack = input.seq;
      local.reconcile(s.snap, s.ack, s.priv);
      if (t < 3 * TICK_RATE && !local.swimming) dry.push(t);
    }
  }
  match.destroy();
  return { page, host, surfaced, again, sea: sea.max.y - sea.min.y, under: local.under, dry };
}

it('the page counts your air as the host does, down and up again, before the host has said so', () => {
  const { page, host, surfaced, again, sea, under } = dive();
  expect(sea).toBeGreaterThan(3);
  expect(surfaced).toBeGreaterThan(0);
  expect(again).toBeGreaterThan(0);
  expect(under).toBe(true);
  // From the first word of it (about 200 ms), the same number for every input.
  const both = [...host].filter(([seq]) => seq > 20 && page.has(seq));
  expect(both.length).toBeGreaterThan(500);
  const wrong = both.filter(([seq, used]) => page.get(seq) !== used);
  expect(wrong.slice(0, 5).map(([seq, used]) => `${seq}: host ${used}, page ${page.get(seq)}`)).toEqual([]);
});

it("an older host says nothing of your air: none is shown, though the page knows you're under water", () => {
  const { page, under } = dive(true);
  expect([...page.values()].every((b) => b === null)).toBe(true);
  expect(under).toBe(true);
});

it("on the sea's floor you swim right after the host's answer too, which doesn't say so (a phone's Rise)", () => {
  expect(dive(false, true).dry).toEqual([]);
});
