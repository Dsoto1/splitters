// The stair end bays' first-floor window over the lobby's door, which the stair's own steps stand right behind (St. Jasper's step 180; owner,
// 31 December 2026): "Solid wall" closes it with the hall's masonry, for every front that has a window there, and changes nothing else.
import { beforeAll, describe, expect, it } from 'vitest';
import { PhysicsWorld, buildMapDecor, buildMapGeometry, initPhysics, loadMap, serializeMap, type MapDocument } from '../src/index.ts';
import { windowPanes } from '../src/sim/glass.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => initPhysics());

const bay = (piece: string, front: string, overDoor: string): MapDocument => {
  const r = loadMap(serializeMap({ ...makeMap([], [[-60, 0, -60]]), setPieces: [{ id: 'stairs', piece, x: 0, y: 0, z: 0, rotation: 0, mirror: false, pack: 'collegiate', overrides: { options: { front, overDoor } } }] } as MapDocument));
  if (!r.ok) throw new Error(r.issues.filter((i) => i.severity === 'error').map((i) => i.message).join('; '));
  return r.map;
};
type Box = { min: readonly number[]; max: readonly number[] };
const key = (b: Box) => [...b.min, ...b.max].map((v) => v.toFixed(3)).join(' ');
/** Within the end wall over the lobby's door, on the first floor (the wall stands at x -4 to -3.5, z 4 to 12). */
const there = (b: Box) => b.min[0]! < -3.2 && b.max[0]! < -3 && b.min[1]! > 3.95 && b.max[1]! < 8.05 && b.min[2]! > 3.95 && b.max[2]! < 12.05;

describe('the window over the lobby door, behind the steps', () => {
  const FRONTS = { 'setpiece.stair_end_bay_3': ['windows', 'paired', 'over_door'], 'setpiece.stair_end_bay_roof': ['windows', 'arched', 'paired', 'over_door'] };
  for (const [piece, fronts] of Object.entries(FRONTS))
    for (const front of fronts)
      it(`${piece.slice(9)}, ${front}: solid, no frame left, no gap for a round or a body from either side; the rest as it was`, () => {
        const [was, now] = [bay(piece, front, 'window'), bay(piece, front, 'wall')];
        const gone = windowPanes(was).filter((p) => !windowPanes(now).some((q) => q.id.split(':').slice(1).join() === p.id.split(':').slice(1).join() && Math.abs(q.box.center.y - p.box.center.y) + Math.abs(q.box.center.z - p.box.center.z) + Math.abs(q.box.center.x - p.box.center.x) < 0.01));
        expect(gone.length).toBe(front === 'paired' ? 2 : 1);
        expect(windowPanes(now).length).toBe(windowPanes(was).length - gone.length);
        for (const p of gone) expect(p.box.center.x).toBeCloseTo(-3.75, 1);
        // Nothing else moved, in what stands and in what is only drawn.
        const rest = (d: MapDocument) => [...buildMapGeometry(d), ...buildMapDecor(d)].filter((b) => !there(b)).map(key).sort();
        expect(rest(now)).toEqual(rest(was));
        const physics = new PhysicsWorld(buildMapGeometry(now), null);
        for (let z = 5.7; z <= 10.3; z += 0.1)
          for (let y = 4.15; y <= 7.4; y += 0.1) {
            const out = physics.raycastWorld({ x: -5, y, z }, { x: 1, y: 0, z: 0 }, 1.3);
            const back = physics.raycastWorld({ x: -3.75, y, z }, { x: 1, y: 0, z: 0 }, 0.01);
            expect(out, `from outside at ${y.toFixed(2)}, ${z.toFixed(2)}`).not.toBeNull();
            expect(out!).toBeGreaterThan(0.75);
            expect(back, `in the wall at ${y.toFixed(2)}, ${z.toFixed(2)}`).not.toBeNull();
          }
        physics.free();
      });
});
