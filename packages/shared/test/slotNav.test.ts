// What only the navmesh knows of a new version for an official map's place (sim/slotNav.ts): the bots' map as CI asks
// it of our own maps, told as what the new version brings.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics, loadMap, type MapDocument, type MapEntity } from '../src/index.ts';
import { initNavigation, slotNavCheck, validateMapNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const block = (id: string, x: number, z: number, size: [number, number, number], y = 0) =>
  ({ id, kind: 'block', position: [x, y, z], size, yaw: 0, material: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: null, health: 100 }) as unknown as MapEntity;
/** An open yard (x and z from -4 to 20) with two starts, under `id`, with what `change` adds. */
function yard(id: string, change?: (m: MapDocument) => void): MapDocument {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) tiles.push({ id: `yard_${x}${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 });
  const m = makeMap(tiles, [[0, 0, 0], [16, 0, 16]]);
  m.metadata.id = id;
  change?.(m);
  return m;
}
/** A plaza 3 m up round a pit nobody gets out of. */
const pit = (m: MapDocument): void => {
  m.entities = [];
  [[-1, 3, 8], [17, 3, 8]].forEach((position, i) => m.entities.push({ id: `spawn_${i}`, kind: 'spawn', position, yaw: 0, faction: null } as MapEntity));
  m.entities.push(block('west', -1, 8, [6, 3, 24]), block('east', 17, 8, [6, 3, 24]), block('north', 8, -1, [12, 3, 6]), block('south', 8, 17, [12, 3, 6]));
};
const check = (change: (m: MapDocument) => void, old = yard('old_yard')) => slotNavCheck(old, yard('map_q7wz2k9xh4', change)).map((i) => [i.severity, i.code, i.targetId ?? '']);

describe("a slot's bots", () => {
  it('a sound version: nothing to say', () => {
    expect(check((m) => void m.entities.push(block('crate_1', 8, 8, [2, 1, 2])))).toEqual([]);
  });

  it('one fault each: a trap, a start cut off, a start in something solid, a start off the ground, a jump pad that throws into a beam', () => {
    expect(check(pit)).toEqual([['error', 'nav.trap', '']]);
    // Walled in on all four sides, 6 m high.
    const cell = (m: MapDocument) => void m.entities.push(block('wall_n', 16, 12, [8, 6, 0.5]), block('wall_w', 12, 16, [0.5, 6, 8]), block('wall_s', 16, 20, [8, 6, 0.5]), block('wall_e', 20, 16, [0.5, 6, 8]));
    expect(check(cell)).toContainEqual(['error', 'nav.disconnected', expect.stringMatching(/^spawn_[01]$/)]);
    expect(check((m) => void m.entities.push(block('rock_1', 16, 16, [3, 3, 3])))).toContainEqual(['error', 'spawn.blocked', 'spawn_1']);
    expect(check((m) => void ((m.entities[1] as { position: number[] }).position = [60, 0, 60]))).toContainEqual(['error', 'nav.spawn_off_mesh', 'spawn_1']);
    // (A beam with a slot on the arc: the predicted line passes it, a body doesn't.)
    const pad = { id: 'pad_1', kind: 'pad', position: [2, 0, 10], yaw: Math.PI / 2, power: 14, push: 6 } as unknown as MapEntity;
    expect(check((m) => void m.entities.push(pad))).toEqual([]);
    expect(check((m) => void m.entities.push(pad, block('beam_a', 5, 7.925, [1, 8, 3.85], 1.5), block('beam_b', 5, 12.075, [1, 8, 3.85], 1.5)))).toContainEqual(['error', 'pad.flight', 'pad_1']);
  });

  it('tells only what is new, and lets a slot keep what is known of it: a map of ours under a private ID', () => {
    expect(check(pit, yard('old_yard', pit))).toEqual([]);
    // Skyward's one-way towers are left as they are, by its ID (nav/auditKnown.ts): under a private one they'd be errors.
    const r = loadMap(readFileSync(new URL('../../../maps/skyward.json', import.meta.url), 'utf8'), undefined, { forEditing: true });
    if (!r.ok) throw new Error('does not load');
    const own = { ...r.map, metadata: { ...r.map.metadata, id: 'map_q7wz2k9xh4' } };
    expect(validateMapNavigation(own, true).issues.some((i) => i.severity === 'error')).toBe(true);
    expect(slotNavCheck(r.map, own)).toEqual([]);
  });
});
