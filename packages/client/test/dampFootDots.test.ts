// DAMP-FOOT-DOTS (docs/QUEUE.md): damp and salt are stains 12 and 16 mm thick. Their top edge is thinner than a pixel from
// a few metres; lit as a floor it was a row of dots along the wall, bright at noon and dark at evening. It takes the wall's light.
import { describe, expect, it } from 'vitest';
import { SetPieceDefinition, SetPieceLookDef, builtInSetPieces, dampLook, expandSetPieces, loadMap, mapAsPlayed, newMapDocument, visibleFaces, type WallFace, type WorldBox } from '@tiletrigger/shared';
import { faceArrays, levelPrint } from '../src/levelDrawing.ts';

const played = (copy: object = {}, yaw = 0, faces: WallFace[] = ['front', 'back', 'left', 'right']) => {
  const def = SetPieceDefinition.parse({ id: 'local.wall', displayName: 'Wall', category: 'Walls', family: 'custom', footprint: { cells: [[0, 0]], levels: [0, 1] }, parts: [{ kind: 'block', position: [0, 0, 0], yaw, size: [6, 4, 5], material: { role: 'stone' }, wall: { faces } }] });
  const look = SetPieceLookDef.parse({ id: 'my_wet', displayName: 'Wet', roles: { stone: { material: 'core.pbr_plaster_white', tint: '#c98f3f' } }, building: { trim: { damp: dampLook('medium'), salt: { material: 'core.paint_matte' }, cornice: { role: 'stone' }, frieze: { material: 'core.jade_band' } } } });
  const d = newMapDocument('wet', new Date(0));
  const r = loadMap({ ...d, terrain: null, classicStructure: { ...d.classicStructure, tiles: [] }, setPieceDefs: [def], lookDefs: [look], setPieces: [{ id: 'copy', piece: def.id, x: 2, y: 3, z: 0, rotation: 0, mirror: false, pack: 'my_wet', ...copy }] } as never, undefined, { forEditing: true, openWithErrors: true });
  if (!r.ok) throw new Error(r.issues[0]!.message);
  const map = expandSetPieces(r.map, builtInSetPieces()).map as typeof r.map & { setPieceTrim?: WorldBox[] };
  const wall = map.entities.find((e) => e.id.startsWith('sp_copy'))! as Extract<(typeof map.entities)[number], { kind: 'block' }>;
  return { doc: r.map, map, trim: map.setPieceTrim!, middle: [wall.position[0], wall.position[2]] as const };
};
/** Thin enough to be a stain (damp 22 mm with what is let into the wall, salt 26). */
const thin = (b: WorldBox) => Math.min(b.max[0] - b.min[0], b.max[2] - b.min[2]) < 0.03;
/** Every flat edge of the trim as it is drawn: its box and the normal its vertices carry. */
const edges = (trim: WorldBox[]) => visibleFaces(trim).filter((f) => Math.abs(f.normal[1]) > 0.5).map((f) => ({ box: trim[f.box]!, up: f.normal[1], drawn: [...faceArrays([f], 1).normals.slice(0, 3)] }));

describe('the top edge of a damp foot', () => {
  it.each([['as made', {}, 0], ['a quarter turned', { rotation: 1 }, 0], ['mirrored', { mirror: true }, 0], ['mirrored and turned', { rotation: 3, mirror: true }, 0], ['a wall turned in its piece', { rotation: 1 }, 0.4], ['the same mirrored', { mirror: true }, 0.4]] as const)('is lit as the wall it lies on, %s', (_n, copy, yaw) => {
    const { trim, middle } = played(copy, yaw);
    const stains = edges(trim).filter((e) => thin(e.box));
    expect(stains.length).toBeGreaterThan(8);
    for (const { box, drawn } of stains) {
      expect(drawn[1]).toBeCloseTo(0, 5);
      expect(Math.hypot(...drawn)).toBeCloseTo(1, 4);
      // Out of the wall: straight away from the block's middle, across the box's thin side.
      const c = [(box.min[0] + box.max[0]) / 2 - middle[0], (box.min[2] + box.max[2]) / 2 - middle[1]];
      const out = c[0]! * drawn[0]! + c[1]! * drawn[2]!;
      expect(Math.min(Math.abs(out - 2.5), Math.abs(out - 3))).toBeLessThan(0.02);
    }
  });

  it('leaves mouldings as they were: a cornice and a band are lit from above on top', () => {
    const others = edges(played().trim).filter((e) => !thin(e.box));
    expect(others.length).toBeGreaterThan(4);
    for (const { up, drawn } of others) expect(drawn[1]).toBe(up);
  });

  it('reaches a joining player, and counts as another drawing', () => {
    const { map, trim } = played();
    const r = loadMap(JSON.parse(JSON.stringify(map)), undefined, { played: true });
    if (!r.ok) throw new Error(r.issues[0]!.message);
    const got = (r.map as typeof map).setPieceTrim ?? [];
    expect(got.map((b) => b.lit ?? null)).toEqual(trim.map((b) => b.lit ?? null));
    const plain = trim.map(({ lit: _lit, ...b }) => b);
    expect(levelPrint(map, trim)).not.toBe(levelPrint(map, plain));
  });

  it('is worked out as the map is played, never saved', () => {
    const { doc } = played();
    expect(JSON.stringify(doc)).not.toContain('"lit"');
    expect((mapAsPlayed(doc) as { setPieceTrim?: WorldBox[] }).setPieceTrim!.some((b) => b.lit)).toBe(true);
  });
});
