// Wexcombe's dining hall on St. Jasper's: a player gets through its side aisle, past every small table, whatever their
// size (1 January 2027: each table left 80 cm to the arcade's pier beside it, as wide as a standard body, which stuck
// there as the large one did; step 197 moved the tables towards the outer wall).
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BODY_SIZES, DEFAULT_ELIM_RULES, TICK_RATE, bodySizeOf, emptyInput, initPhysics, loadMap, type MapDocument } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const read = (): MapDocument => {
  const r = loadMap(readFileSync(new URL('../../../maps/st_johns.json', import.meta.url), 'utf8'));
  if (!r.ok) throw new Error(r.issues[0]?.message);
  return r.map;
};
/** The aisle's small tables stand across it, between the outer wall (z -91.4) and the piers (z -88.4). */
const inAisle = (e: MapDocument['entities'][number]) => e.kind === 'prop' && e.model === 'kit.table.mess_small' && e.position[0] > 20 && e.position[0] < 52 && e.position[2] < -89;
const tables = (map: MapDocument) => map.entities.filter(inAisle).map((e) => (e as { position: [number, number, number] }).position).sort((a, b) => a[0] - b[0]);

/** Walks past each table at z, from 1.2 m before its middle to as far beyond, both ways: the tables it does not get past. */
function stuck(map: MapDocument, look: string, z: number): string[] {
  const match = new Match(map, { ...DEFAULT_ELIM_RULES, startingWeapons: ['core.knife'], startingGrenades: 0, timeLimitSeconds: 0 }, 3);
  const h = match.addHuman('walker', look)!;
  for (let t = 0; t < 90 && !h.alive; t++) match.step();
  expect(h.alive).toBe(true);
  expect(BODY_SIZES[bodySizeOf(h.look)].scale, look).toBe({ 'core.goblin': 0.78, 'core.elder': 1, 'core.trex': 1.18 }[look]);
  let seq = h.lastSeq ?? 0;
  const out: string[] = [];
  for (const [x] of tables(map)) {
    // (The hall's first table stands by its end wall: nobody walks on beyond it.)
    if (x < 23) continue;
    for (const way of [1, -1]) {
      Object.assign(h.move.pos, { x: x - 1.2 * way, y: -0.45, z });
      h.move.velY = 0;
      const to = { x: x + 1.2 * way, z };
      let t = 0;
      for (; t < 2 * TICK_RATE && Math.hypot(to.x - h.move.pos.x, to.z - h.move.pos.z) > 0.25; t++) {
        match.queueInputs(h.slot, [{ ...emptyInput(++seq), forward: 1, yaw: Math.atan2(to.x - h.move.pos.x, to.z - h.move.pos.z) }]);
        match.step();
      }
      if (t >= 2 * TICK_RATE) out.push(`x ${x} ${way > 0 ? 'east' : 'west'}`);
    }
  }
  return out;
}

describe("Wexcombe's dining hall: the side aisle", () => {
  it('has its six small tables clear of the piers', () => {
    const at = tables(read());
    expect(at).toHaveLength(6);
    for (const [x, , z] of at) expect(-88.4 - (z + 0.9), `the table at x ${x}`).toBeGreaterThan(1.1);
  });

  for (const look of ['core.goblin', 'core.elder', 'core.trex']) it(`lets ${look} past every table, both ways`, () => expect(stuck(read(), look, -88.97)).toEqual([]));

  it('stopped a standard and a large body at the old places', () => {
    // (The two beside a wall pier were moved along the aisle too.)
    const OLD_X: Record<number, number> = { 21.5: 21.4, 29.5: 28.8, 45.5: 44.8 };
    const map = read();
    const old = { ...map, entities: map.entities.map((e) => (inAisle(e) ? { ...e, position: [OLD_X[(e as { position: number[] }).position[0]!] ?? (e as { position: number[] }).position[0], -0.5, -90.1] } : e)) } as MapDocument;
    // (A standard body is as wide as the gap was: now and then it slips through. The large one never does.)
    expect(stuck(old, 'core.trex', -88.8)).toHaveLength(10);
    expect(stuck(old, 'core.elder', -88.8).length).toBeGreaterThanOrEqual(5);
  });
});
