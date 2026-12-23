// MapMaker makes a styler's meshes again after every edit: a mesh thrown away must not stay in the styler's list of what
// each is styled as (12 wall meshes stayed in the script's memory for each move of a set piece;
// docs/perf/2026-12-22-e07-moved-piece.md).
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { newMapDocument, newTerrain, visibleFaces, type WorldBox } from '@tiletrigger/shared';
import { MapStyler } from '../src/mapMeshes.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

const doc = { ...newMapDocument('Held'), terrain: newTerrain(40, 2, [0, 0], 'grass', 30) };
/** A house wall that is moved, and one that stays, far enough apart to be meshes of their own. */
const walls = (x: number): WorldBox[] => [
  { min: [x, 0, 0], max: [x + 4, 3, 0.3], sourceId: 'moved' } as unknown as WorldBox,
  { min: [300, 0, 300], max: [304, 3, 300.3], sourceId: 'still' } as unknown as WorldBox,
];
const held = (s: MapStyler): Mesh[] => [...(s as unknown as { styleOf: Map<Mesh, unknown> }).styleOf.keys()];

function styler(): MapStyler {
  const engine = new NullEngine();
  engines.push(engine);
  return new MapStyler(new Scene(engine));
}

describe("a styler lets go of the meshes it throws away", () => {
  it('a set piece moved again and again (patchBoxes)', () => {
    const s = styler();
    let faces = visibleFaces(walls(0));
    s.buildBoxes(doc, walls(0), 'm', faces, 'k');
    for (let i = 1; i <= 10; i++) {
      // (Every other move lands on a new ground square: its old mesh goes with nothing in its place.)
      const x = i * 20;
      const next = visibleFaces(walls(x));
      const of = (list: typeof faces, boxes: WorldBox[]) => list.filter((f) => boxes[f.box]!.sourceId === 'moved');
      const now = s.patchBoxes(doc, walls(x), 'm', of(faces, walls(x)), of(next, walls(x)), 'k');
      expect(now).not.toBeNull();
      expect(held(s).filter((m) => m.isDisposed())).toEqual([]);
      expect(new Set(held(s))).toEqual(new Set(now));
      faces = [...of(next, walls(x)), ...faces.filter((f) => walls(x)[f.box]!.sourceId === 'still')];
    }
  });

  it('the level and the ground built whole again (buildBoxes, buildTerrain)', () => {
    const s = styler();
    for (let i = 0; i < 6; i++) {
      s.buildBoxes(doc, walls(i * 3), 'm', visibleFaces(walls(i * 3)), i % 2 ? 'k' : false);
      s.buildTerrain(doc, 'm');
      expect(held(s).filter((m) => m.isDisposed())).toEqual([]);
    }
    expect(held(s).length).toBeGreaterThan(2);
  });
});
