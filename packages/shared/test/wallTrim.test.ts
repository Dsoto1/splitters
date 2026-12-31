// STYLE-TRIM F1 (docs/design/art/2026-12-29-style-trim/FORMAT.md): an upright block of a set piece of your own, marked as a
// wall, wears its copy's style's trim on the faces chosen. Drawn only: what is stood on, walked round and shot at stays.
import { describe, expect, it } from 'vitest';
import {
  MAX_TRIM_PIECES,
  MapActions,
  SetPieceBlockPart,
  SetPieceDefinition,
  applyCommand,
  builtInSetPieces,
  buildMapGeometry,
  expandSetPieces,
  explodeSetPieceCommand,
  setPieceFromSelection,
  wallSidesOf,
  invertCommand,
  loadMap,
  markWallsCommand,
  newMapDocument,
  serializeMap,
  setPieceTrim,
  wallMarkIdle,
  wallTrim,
  type BuildingTrimStyle,
  type MapDocument,
  type SetPieceLibrary,
  type SetPiecePart,
  type SetPieceRolePack,
  type WallFace,
  type WorldBox,
} from '../src/index.ts';

const shipped = builtInSetPieces();
const D: BuildingTrimStyle = { frieze: { material: 'core.jade_band' }, damp: { role: 'stone' }, cornice: { role: 'trim' } };
const jade: SetPieceRolePack = { ...shipped.packs.get('imperial')!, id: 'test_jade', themes: [], building: { trim: D } };
const lib: SetPieceLibrary = { ...shipped, packs: new Map([...shipped.packs, [jade.id, jade]]) };
type Wall = Partial<Extract<SetPiecePart, { kind: 'block' }>> & { faces?: WallFace[] };
const wall = ({ faces = ['front', 'back'], ...o }: Wall = {}): SetPiecePart => ({ kind: 'block', position: [0, 0, 0], yaw: 0, size: [6, 4, 0.5], material: { role: 'stone' }, ...(faces.length ? { wall: { faces } } : {}), ...o }) as SetPiecePart;
/** The parts as a file's are read (what is left out at its default). */
const dressed = (parts: SetPiecePart[], trim: BuildingTrimStyle, max: number) => wallTrim(parts.map((q) => SetPieceBlockPart.parse(q)) as SetPiecePart[], trim, max);
const piece = (parts: SetPiecePart[], extra: object = {}): SetPieceDefinition => SetPieceDefinition.parse({ id: 'local.wall', displayName: 'Wall', category: 'Walls', family: 'custom', footprint: { cells: [[0, 0]], levels: [0, 1] }, parts, ...extra });
const map = (def: SetPieceDefinition, copy: object = {}): MapDocument => {
  const d = newMapDocument('walls', new Date(0));
  const r = loadMap({ ...d, terrain: null, classicStructure: { ...d.classicStructure, tiles: [] }, setPieceDefs: [def], setPieces: [{ id: 'copy', piece: def.id, x: 2, y: 3, z: 0, rotation: 0, mirror: false, pack: 'test_jade', ...copy }] } as never, undefined, { forEditing: true, openWithErrors: true });
  if (!r.ok) throw new Error(r.issues[0]!.message);
  return r.map;
};
const trimOf = (doc: MapDocument, i = 0): WorldBox[] => setPieceTrim(doc.setPieces![i]!, doc.setPieceDefs![0]!, doc.classicStructure.theme, lib);
const kinds = (parts: SetPiecePart[], trim = D) => {
  const out: Record<string, number> = {};
  for (const t of dressed(parts, trim, MAX_TRIM_PIECES)) out[t.kind] = (out[t.kind] ?? 0) + 1;
  return out;
};
const round = (b: WorldBox) => [...b.min, ...b.max].map((v) => Math.round(v * 1000) / 1000);

describe('a block marked as a wall', () => {
  it('wears band, damp and cornice on the faces chosen, in the same sizes as a building, and never what needs rooms', () => {
    expect(kinds([wall({ faces: ['front'] })])).toEqual({ damp: 4, frieze: 1, cornice: 2 });
    expect(kinds([wall()])).toEqual({ damp: 8, frieze: 2, cornice: 5 });
    expect(kinds([wall({ faces: [] })])).toEqual({});
    const all = Object.fromEntries(['course', 'plinth', 'skirting', 'sills', 'lintels', 'cornice', 'pilasters', 'damp', 'salt', 'frieze'].map((k) => [k, { role: 'trim' }])) as BuildingTrimStyle;
    expect(Object.keys(kinds([wall({ faces: ['front'] })], all)).sort()).toEqual(['cornice', 'damp', 'frieze', 'plinth', 'salt']);
    const [band] = dressed([wall({ faces: ['front'] })], D, 99).filter((t) => t.kind === 'frieze');
    expect([band!.block.position, band!.block.size].flat().map((v) => Math.round(v * 1000) / 1000)).toEqual([0, 3.004, 0.26, 5.996, 0.492, 0.04]);
  });

  it('what is stood on, walked round and shot at is the same with and without the mark', () => {
    const [marked, plain] = [map(piece([wall()])), map(piece([wall({ faces: [] })]))];
    const solid = (m: MapDocument) => buildMapGeometry(expandSetPieces(m, lib).map).filter((b) => b.kind !== 'trim');
    expect(solid(marked)).toEqual(solid(plain));
    expect(solid(marked).length).toBeGreaterThan(0);
    const played = expandSetPieces(marked, lib).map;
    expect(played.entities.filter((e) => e.kind === 'block').map((e) => Object.keys(e))).toEqual([expect.not.arrayContaining(['wall'])]);
    expect(trimOf(marked).every((b) => b.kind === 'trim' && b.sourceId === 'sp_copy_0')).toBe(true);
    // The played map carries it, as a building's.
    const carried = (m: MapDocument) => (expandSetPieces(m, lib).map as MapDocument & { setPieceTrim?: WorldBox[] }).setPieceTrim ?? [];
    expect(carried(marked)).toEqual(trimOf(marked));
    expect([trimOf(plain), carried(plain)]).toEqual([[], []]);
  });

  it("the copy's style decides: a shipped trim style its own kinds, one without trim nothing", () => {
    const def = piece([wall()]);
    expect(trimOf(map(def, { pack: 'suburban' }))).toEqual([]);
    const imperial = trimOf(map(def, { pack: 'imperial' }));
    expect(imperial.length).toBe(7); // plinth and a cornice of two, both faces, and the coping between them
    // Its band is in the style's material; the damp in the wall's own, darkened.
    const own = map(piece([wall({ material: 'core.pbr_brick_red', tint: '#ffffff' })]));
    const stuff = new Set(trimOf(own).map((b) => b.surface?.material));
    expect(stuff).toContain('core.jade_band');
    expect(stuff).toContain('core.pbr_brick_red');
  });

  it('turned and mirrored copies wear it on the same faces, the band’s pattern from its own foot', () => {
    // One face, to the piece's east, off its middle.
    const def = piece([wall({ faces: ['right'], position: [1, 0, 0], size: [0.5, 4, 6] })]);
    const outer = (copy: object) => {
      const doc = map(def, copy);
      const [block] = expandSetPieces(doc, lib).map.entities.filter((e) => e.kind === 'block');
      const band = trimOf(doc).find((b) => b.surface?.material === 'core.jade_band')!;
      expect(band.texOrigin![1]).toBeCloseTo(3, 6);
      const [cx, cz] = [(band.min[0] + band.max[0]) / 2 - block!.position[0], (band.min[2] + band.max[2]) / 2 - block!.position[2]];
      return [Math.sign(Math.round(cx * 100)) + 0, Math.sign(Math.round(cz * 100)) + 0];
    };
    expect([0, 1, 2, 3].map((rotation) => outer({ rotation }))).toEqual([[1, 0], [0, -1], [-1, 0], [0, 1]]);
    expect([0, 1, 2, 3].map((rotation) => outer({ rotation, mirror: true }))).toEqual([[-1, 0], [0, 1], [1, 0], [0, -1]]);
  });

  it('round a corner where both faces are chosen, and just short of the end where only one is', () => {
    const at = (faces: WallFace[], kind: string, f: 'x' | 'z') => dressed([wall({ faces })], D, 99).filter((t) => t.kind === kind && (f === 'x') === t.block.size[0] > t.block.size[2]).map((t) => Math.round(t.block.size[f === 'x' ? 0 : 2] * 1000) / 1000);
    expect(at(['front'], 'frieze', 'x')).toEqual([5.996]);
    expect(at(['front', 'right'], 'frieze', 'x')).toEqual([6.028]);
    expect(at(['front', 'back', 'left', 'right'], 'frieze', 'x')).toEqual([6.06, 6.06]);
    // No two boxes share space, but for the centimetre each is let into the wall.
    const boxes = trimOf(map(piece([wall({ faces: ['front', 'back', 'left', 'right'] })]))).map(round);
    for (let i = 0; i < boxes.length; i++) for (let j = 0; j < i; j++) {
      const [a, b] = [boxes[i]!, boxes[j]!];
      const over = [0, 1, 2].map((k) => Math.min(a[k + 3]!, b[k + 3]!) - Math.max(a[k]!, b[k]!));
      expect(over.every((v) => v > 0.0005), `${i} and ${j}: ${over}`).toBe(false);
    }
  });

  it('goes on without a gap where one marked wall ends in the next; no foot and no cornice between two stacked', () => {
    const two = dressed([wall({ faces: ['front'], position: [-3, 0, 0] }), wall({ faces: ['front'], position: [3, 0, 0] })], D, 99).filter((t) => t.kind === 'frieze').map((t) => [t.block.position[0] - t.block.size[0] / 2, t.block.position[0] + t.block.size[0] / 2]);
    expect(two.map((e) => e.map((v) => Math.round(v * 1000) / 1000))).toEqual([[-5.998, 0], [0, 5.998]]);
    const stacked = dressed([wall({ faces: ['front'], size: [6, 4, 0.5] }), wall({ faces: ['front'], position: [0, 4, 0], size: [6, 4, 0.5] })], D, 99);
    expect(stacked.filter((t) => t.kind === 'damp').every((t) => t.part === 0)).toBe(true);
    expect(stacked.filter((t) => t.kind === 'cornice').every((t) => t.part === 1)).toBe(true);
  });

  it('a coping right across the top where both long faces are chosen, level with the caps; none under a block on all of it', () => {
    const top = (parts: SetPiecePart[]) => dressed(parts, D, 99).filter((t) => t.kind === 'cornice' && t.part === 0 && t.block.size[1] < 0.03).map((t) => [...t.block.position, ...t.block.size].map((v) => Math.round(v * 1000) / 1000 + 0));
    expect(top([wall()])).toEqual([[0, 3.99, 0, 5.996, 0.02, 0.48]]);
    expect(top([wall({ faces: ['front', 'back', 'left', 'right'] })])).toEqual([[0, 3.99, 0, 5.98, 0.02, 0.48]]);
    expect(top([wall({ faces: ['left', 'right'], size: [0.5, 4, 6] })])).toEqual([[0, 3.99, 0, 0.48, 0.02, 5.996]]);
    for (const faces of [['front'], ['left', 'right'], ['front', 'left']] as WallFace[][]) expect(top([wall({ faces })])).toEqual([]);
    const over = (size: [number, number, number]) => wall({ faces: [], position: [0, 4, 0], size });
    expect(top([wall(), over([6, 0.5, 2])])).toEqual([]);
    expect(top([wall(), over([1, 0.5, 0.5])])).toHaveLength(1);
    // Under a roof, 3.5 m high: no cornice, so no coping. On into the next wall without a gap.
    expect(top([wall({ size: [6, 3.5, 0.5] })])).toEqual([]);
    expect(top([wall({ position: [-3, 0, 0] }), wall({ position: [3, 0, 0] })])).toEqual([[-2.999, 3.99, 0, 5.998, 0.02, 0.48]]);
  });

  it('by its height: no band under 3.5 m, the band before the cornice at 3.5 m, nothing under 1.5 m', () => {
    const of = (h: number) => Object.keys(kinds([wall({ faces: ['front'], size: [6, h, 0.5] })])).sort();
    expect([1.4, 1.5, 3, 3.5, 4].map(of)).toEqual([[], ['cornice', 'damp'], ['cornice', 'damp'], ['damp', 'frieze'], ['cornice', 'damp', 'frieze']]);
  });

  it('one that is tilted, open, glass, a field, breakable or hidden takes none, and says why', () => {
    const q = (o: Wall) => wall(o) as Extract<SetPiecePart, { kind: 'block' }>;
    const odd: [Wall, string][] = [[{ pitch: 0.1 }, 'tilted'], [{ doorways: [{ style: 'door', at: 0 }] }, 'openings'], [{ glass: 'reinforced' }, 'glass'], [{ field: true }, 'force field'], [{ behaviour: 'breakable' }, 'breaks'], [{ startHidden: true }, 'hidden'], [{ size: [6, 1, 0.5] }, 'under 1.5 m']];
    for (const [o, why] of odd) {
      const b = SetPieceDefinition.parse(piece([q(o)])).parts[0] as Extract<SetPiecePart, { kind: 'block' }>;
      expect(wallMarkIdle(b)).toContain(why);
      expect(dressed([b], D, 99)).toEqual([]);
    }
    expect(wallMarkIdle(piece([q({})]).parts[0] as never)).toBeNull();
  });

  it('a part left out of a copy, or out by its options, draws none; a copy draws 2,048 pieces at most', () => {
    expect(trimOf(map(piece([wall(), wall({ position: [0, 0, 2] })]), { overrides: { hide: [0] } })).every((b) => b.sourceId === 'sp_copy_1')).toBe(true);
    const opt = piece([wall({ when: { side: 'b' } } as never)], { options: [{ name: 'side', label: 'Side', choices: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] }] });
    expect(trimOf(map(opt))).toEqual([]);
    expect(trimOf(map(opt, { overrides: { options: { side: 'b' } } })).length).toBe(15);
    const many = Array.from({ length: 200 }, (_, i) => wall({ position: [0, 0, i * 0.01], faces: ['front', 'back', 'left', 'right'] }));
    expect(dressed(many, D, MAX_TRIM_PIECES).length).toBe(MAX_TRIM_PIECES);
  });

  it('is the same after Save and reopen', () => {
    const doc = map(piece([wall({ yaw: Math.PI / 4 })]));
    const r = loadMap(serializeMap(doc), undefined, { forEditing: true });
    expect(r.ok && trimOf(r.map)).toEqual(trimOf(doc));
    expect(trimOf(doc).every((b) => Math.abs(Math.abs(b.yaw ?? 0) - Math.PI / 4) < 1e-6)).toBe(true);
  });
});

describe('Mark as walls, on the piece’s card and in a step list', () => {
  const faces = (doc: MapDocument) => doc.setPieceDefs![0]!.parts.map((q) => (q.kind === 'block' ? (q.wall?.faces ?? null) : undefined));
  const def = () => piece([wall({ faces: [] }), wall({ faces: [], size: [0.5, 4, 6], position: [2.75, 0, 0] }), wall({ faces: [], size: [6, 0.5, 6], position: [0, 4, 0] }), { kind: 'prop', model: 'kit.crate.wood', position: [0, 0, 1], yaw: 0, scale: 1 } as SetPiecePart]);
  const ok = <T,>(r: T | { error: string }): T => {
    if (r && typeof r === 'object' && 'error' in r) throw new Error((r as { error: string }).error);
    return r as T;
  };

  it('marks every block that can be a wall, or the ticked ones, by their long sides; one step back takes it all', () => {
    const doc = map(def());
    const r = ok(markWallsCommand(doc, 'local.wall', 'both'));
    expect([r.marked, r.left]).toEqual([2, []]);
    const after = applyCommand(doc, r.command);
    expect(faces(after)).toEqual([['front', 'back'], ['right', 'left'], null, undefined]);
    expect(serializeMap(applyCommand(after, invertCommand(r.command)))).toBe(serializeMap(doc));
    // Again: nothing to do. The other side of one; then the mark off.
    expect(markWallsCommand(after, 'local.wall', 'both')).toEqual({ error: 'no block here to mark that isn’t already' });
    const one = applyCommand(after, ok(markWallsCommand(after, 'local.wall', 'other', [1])).command);
    expect(faces(one)).toEqual([['front', 'back'], ['left'], null, undefined]);
    const off = applyCommand(one, ok(markWallsCommand(one, 'local.wall', null)).command);
    expect(serializeMap(off)).toBe(serializeMap(doc));
  });

  it('says why a ticked block can’t be one, and refuses a shipped piece', () => {
    const doc = map(def());
    expect(markWallsCommand(doc, 'local.wall', 'all', [2])).toEqual({ error: "it can't be a wall: it is under 1.5 m high" });
    const r = ok(markWallsCommand(doc, 'local.wall', 'all', [0, 2]));
    expect([r.marked, r.left]).toEqual([1, ['it is under 1.5 m high']]);
    expect(markWallsCommand(doc, 'local.wall', null)).toEqual({ error: 'nothing here is marked as a wall' });
    expect(markWallsCommand(doc, 'setpiece.cage_block', 'all')).toHaveProperty('error');
  });

  it('in a step list, with the same refusals', () => {
    const m = new MapActions(map(def()));
    expect(m.step({ op: 'walls', id: 'copy' })).toBe('2 walls marked, both long sides');
    expect(m.step({ op: 'walls', id: 'copy', parts: [0], sides: 'all' })).toBe('1 wall marked, all round');
    expect(m.step({ op: 'walls', id: 'copy', sides: 'off' })).toBe('2 walls unmarked');
    expect(() => m.step({ op: 'walls', id: 'copy', sides: 'north' })).toThrow('no sides north (both, one, other, all, off)');
    expect(() => m.step({ op: 'walls', id: 'copy', sides: 'off' })).toThrow('nothing here is marked');
  });
});

describe('a piece with marked walls, saved as another or exploded', () => {
  const yard = piece([wall({ position: [0, 0, 3.75], size: [8, 4, 0.5], faces: ['front'] }), wall({ position: [3.75, 0, 0], size: [0.5, 4, 7], faces: ['left'] }), wall({ position: [-2, 0, -2], size: [3, 4, 0.5], yaw: 0.6, faces: ['back'] })]);
  const drawn = (doc: MapDocument, def = doc.setPieceDefs![0]!, p = doc.setPieces![0]!) => setPieceTrim(p, def, doc.classicStructure.theme, lib).map((b) => round(b).concat(Math.round((b.yaw ?? 0) * 1000))).map(String).sort();
  for (const mirror of [false, true])
    for (const rotation of [0, 1, 2, 3])
      it(`Save as set piece keeps the marks, turned ${rotation * 90}°${mirror ? ' and mirrored' : ''}: placed again it draws the same trim`, () => {
        const doc = map(yard, { rotation, mirror, pack: jade.id });
        const was = drawn(doc);
        expect(was.length).toBeGreaterThan(10);
        const saved = setPieceFromSelection(doc, { tiles: [], entities: [], setPieces: ['copy'] }, [2, 3, 0], { library: lib });
        if ('error' in saved) throw new Error(saved.error);
        expect(saved.problems).toEqual([]);
        expect(drawn(doc, saved.definition, { ...doc.setPieces![0]!, rotation: 0, mirror: false })).toEqual(was);
      });

  it('a corner: both its sides are kept, as the block then lies', () => {
    const doc = map(piece([wall({ size: [0.5, 4, 7], faces: ['left', 'back'] })]), { rotation: 1, pack: jade.id });
    const saved = setPieceFromSelection(doc, { tiles: [], entities: [], setPieces: ['copy'] }, [2, 3, 0], { library: lib });
    // (A quarter turn to the right: what looked west looks north, what looked south looks west; the block lies along x now.)
    expect('error' in saved ? saved.error : saved.definition.parts[0]).toMatchObject({ size: [7, 4, 0.5], wall: { faces: ['front', 'left'] } });
  });

  it('exploded, it says that the trim goes; a style without trim has none to lose', () => {
    const note = (pack: string) => {
      const r = explodeSetPieceCommand(map(yard, { pack }), 'copy', undefined, lib);
      return 'error' in r ? r.error : r.note;
    };
    expect(note(jade.id)).toBe('The trim of its style (its band, cornice and such) goes: only a set piece’s walls wear it');
    expect(note('civic')).toBeUndefined();
  });

  it('says which sides its walls are marked on, where all are alike', () => {
    const blocks = (...f: WallFace[][]) => f.map((faces, i) => SetPieceBlockPart.parse(wall({ faces, size: i ? [0.5, 4, 6] : [6, 4, 0.5] })));
    expect(wallSidesOf(blocks(['front', 'back'], ['left', 'right']))).toBe('both');
    expect([wallSidesOf(blocks(['front'], ['right'])), wallSidesOf(blocks(['back'], ['left'])), wallSidesOf(blocks(['front', 'back', 'left', 'right']))]).toEqual(['one', 'other', 'all']);
    expect([wallSidesOf(blocks([])), wallSidesOf(blocks(['front'], ['left']))]).toEqual([null, null]);
  });
});
