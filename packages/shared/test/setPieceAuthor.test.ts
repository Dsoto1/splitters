// Edits to a map's own set piece definition (editor/setPieceAuthor.ts; docs/BUILDING_KIT.md, "Edit the piece:
// every copy"): Use style role turns a literal material into a role in the definition (every copy follows its style,
// paint on one part of one copy still wins), Make option from parts puts parts under a new option, on by default (a
// copy that says nothing keeps its look, one switched off loses the group). Both are one undo step, last through save
// and reopen, and refuse shipped pieces and buildings. Use your library's version puts another version of the piece
// under every copy, each keeping its place and what is its own. Replace puts another prop in the place of one the piece is
// made of. No map format change.
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  builtInSetPieces,
  checkSetPieceDefinition,
  definitionEditRefusal,
  definitionMaterials,
  definitionProps,
  expandSetPieces,
  getProp,
  invertCommand,
  loadMap,
  makeOptionCommand,
  optionNameFor,
  otherInLibrary,
  placementWithOption,
  replacePiecePropsCommand,
  serializeMap,
  setPieceFootprint,
  useLibraryPieceCommand,
  useStyleRoleCommand,
  validateMap,
  type EditCommand,
  type MapDocument,
  type SetPieceDefinition,
} from '../src/index.ts';
import { makeMap } from './helpers.ts';

const library = builtInSetPieces();
const GOLD = { material: 'core.gold_leaf', tint: null };
const BRICK = { material: 'core.pbr_brick_old', tint: null };
const BLUE = { material: 'core.gold_leaf', tint: '#3355aa' };

/** A map's own piece: a room (walls gold, floor brick), two gold blocks, a blue-tinted gold block and a brick one. */
const DEF: SetPieceDefinition = {
  id: 'local.shrine',
  displayName: 'Shrine',
  family: 'custom',
  category: 'My pieces',
  packs: [],
  footprint: { cells: [[0, 0]], levels: [0, 0] },
  mirror: 'free',
  ports: [],
  parts: [
    { kind: 'tile', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0, surfaces: { walls: GOLD, floor: BRICK } },
    { kind: 'block', position: [-2, 0, -2], size: [1, 1, 1], yaw: 0, material: 'core.gold_leaf', tint: null },
    { kind: 'block', position: [2, 0, -2], size: [1, 1, 1], yaw: 0, material: 'core.gold_leaf', tint: null },
    { kind: 'block', position: [2, 0, 2], size: [1, 1, 1], yaw: 0, material: 'core.gold_leaf', tint: '#3355aa' },
    { kind: 'block', position: [-2, 0, 2], size: [1, 1, 1], yaw: 0, material: 'core.pbr_brick_old', tint: null },
  ] as SetPieceDefinition['parts'],
};

/** Two copies of it on the Imperial theme; copy b has paint on part 1 (a gold block) and on the room's walls. */
function scene(): MapDocument {
  const map = makeMap([], [[-60, 0, -60]]);
  return {
    ...map,
    classicStructure: { ...map.classicStructure, theme: 'core.imperial' },
    setPieceDefs: [DEF],
    setPieces: [
      { id: 'copya', piece: 'local.shrine', x: 2, y: 2, z: 0, rotation: 0, mirror: false },
      { id: 'copyb', piece: 'local.shrine', x: 5, y: 2, z: 0, rotation: 1, mirror: false, overrides: { paint: { '1': { material: 'core.pbr_checker', tint: null }, '0': { walls: { material: 'core.pbr_checker', tint: null } } } } },
    ],
  };
}

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error((r as { error: string }).error);
  return r as T;
};
const imperial = library.packs.get('imperial')!.roles;
/** A copy as drawn: its room's surfaces and its blocks' material and tint, by part index. */
const drawn = (doc: MapDocument, id: string) => {
  const ex = expandSetPieces(doc, library).map;
  return {
    room: ex.classicStructure.tiles.find((t) => t.id === `sp_${id}_0`)?.surfaces ?? null,
    blocks: [1, 2, 3, 4].map((i) => {
      const e = ex.entities.find((x) => x.id === `sp_${id}_${i}`);
      return e && e.kind === 'block' ? [e.material, e.tint] : null;
    }),
  };
};
const reopen = (doc: MapDocument): MapDocument => {
  const r = loadMap(serializeMap(doc), undefined, { forEditing: true });
  if (!r.ok) throw new Error(JSON.stringify(r));
  return r.map;
};

describe('the materials of its own a piece wears', () => {
  it('each literal material (and tint) with the parts that wear it, most worn first', () => {
    expect(definitionMaterials(DEF)).toEqual([
      { ...GOLD, parts: [0, 1, 2] },
      { ...BRICK, parts: [0, 4] },
      { ...BLUE, parts: [3] },
    ]);
    expect(checkSetPieceDefinition(DEF)).toEqual([]);
  });

  it('only a map’s own piece the map carries is edited here: not a shipped one, nor a building', () => {
    const doc = scene();
    expect(definitionEditRefusal(doc, 'local.shrine')).toBeNull();
    expect(definitionEditRefusal(doc, 'setpiece.cage_block')).toMatch(/shipped/);
    expect(definitionEditRefusal(doc, 'local.elsewhere')).toMatch(/carries no/);
    const bld = { ...doc, setPieceDefs: [{ ...DEF, family: 'building' }] };
    expect(definitionEditRefusal(bld, 'local.shrine')).toMatch(/Build tool/);
    expect('error' in useStyleRoleCommand(doc, 'setpiece.cage_block', GOLD, 'trim')).toBe(true);
    expect('error' in makeOptionCommand(doc, 'setpiece.cage_block', [1], 'Ornament')).toBe(true);
  });
});

describe('Use style role (AS-E1)', () => {
  it('every part in that material takes the role: every copy follows the style; one undo step', () => {
    const doc = scene();
    const cmd = ok(useStyleRoleCommand(doc, 'local.shrine', GOLD, 'trim'));
    const after = applyCommand(doc, cmd);
    const def = after.setPieceDefs![0]!;
    const parts = def.parts as Array<Record<string, unknown>>;
    expect(parts[0]!.surfaces).toEqual({ walls: { role: 'trim' }, floor: BRICK });
    expect(parts[1]).toMatchObject({ material: { role: 'trim' }, tint: null });
    expect(parts[2]).toMatchObject({ material: { role: 'trim' }, tint: null });
    // A tint is part of the material: the blue-tinted gold is another one, left as it was.
    expect(parts[3]).toMatchObject({ material: 'core.gold_leaf', tint: '#3355aa' });
    expect(parts[4]).toMatchObject({ material: 'core.pbr_brick_old' });
    // Drawn: the copy without paint wears the theme's trim on the room's walls and both blocks.
    const a = drawn(after, 'copya');
    expect(a.room?.walls?.material).toBe(imperial.trim!.material);
    expect(a.blocks[0]).toEqual([imperial.trim!.material, imperial.trim!.tint ?? null]);
    expect(a.blocks[1]).toEqual([imperial.trim!.material, imperial.trim!.tint ?? null]);
    expect(a.blocks[2]).toEqual(['core.gold_leaf', '#3355aa']);
    // A copy in another style follows that style.
    const inCollegiate = { ...after, setPieces: after.setPieces!.map((p) => (p.id === 'copya' ? { ...p, pack: 'collegiate' } : p)) };
    expect(drawn(inCollegiate, 'copya').blocks[0]![0]).toBe(library.packs.get('collegiate')!.roles.trim!.material);
    expect(validateMap(after).filter((i) => i.severity === 'error')).toEqual([]);
    // Undo puts the literal material back.
    expect(applyCommand(after, invertCommand(cmd))).toEqual(doc);
  });

  it('paint on one part of one copy still wins over the new role', () => {
    const doc = scene();
    const before = drawn(doc, 'copyb');
    const after = applyCommand(doc, ok(useStyleRoleCommand(doc, 'local.shrine', GOLD, 'trim')));
    const b = drawn(after, 'copyb');
    expect(after.setPieces![1]!.overrides).toEqual(doc.setPieces![1]!.overrides);
    expect(b.blocks[0]).toEqual(before.blocks[0]);
    expect(b.blocks[0]![0]).toBe('core.pbr_checker');
    expect(b.room?.walls).toEqual(before.room?.walls);
    // Its unpainted gold block did follow.
    expect(b.blocks[1]![0]).toBe(imperial.trim!.material);
  });

  it('only the chosen parts, when some are chosen; none wearing it says so', () => {
    const doc = scene();
    const after = applyCommand(doc, ok(useStyleRoleCommand(doc, 'local.shrine', GOLD, 'metal', [2])));
    const parts = after.setPieceDefs![0]!.parts as Array<Record<string, unknown>>;
    expect(parts[1]).toMatchObject({ material: 'core.gold_leaf' });
    expect(parts[2]).toMatchObject({ material: { role: 'metal' } });
    expect((parts[0]!.surfaces as Record<string, unknown>).walls).toEqual(GOLD);
    expect(useStyleRoleCommand(doc, 'local.shrine', GOLD, 'metal', [4])).toEqual({ error: 'none of the chosen parts wears that material' });
    expect(useStyleRoleCommand(doc, 'local.shrine', { material: 'core.pbr_checker', tint: null }, 'metal')).toEqual({ error: 'no part wears that material' });
    expect('error' in useStyleRoleCommand(doc, 'local.shrine', GOLD, 'facade' as never)).toBe(true);
  });

  it('lasts through save and reopen', () => {
    const doc = scene();
    const after = applyCommand(doc, ok(useStyleRoleCommand(doc, 'local.shrine', BRICK, 'paving')));
    const back = reopen(after);
    expect(back.setPieceDefs).toEqual(after.setPieceDefs);
    expect(drawn(back, 'copya')).toEqual(drawn(after, 'copya'));
    expect(drawn(back, 'copya').room?.floor?.material).toBe(imperial.paving!.material);
  });
});

describe('Make option from parts (AS-E2)', () => {
  it('a name from the label: camelCase, free in the piece', () => {
    expect(optionNameFor('Gold ornament', [])).toBe('goldOrnament');
    expect(optionNameFor('Ornament', ['ornament', 'ornament2'])).toBe('ornament3');
    expect(optionNameFor('3 lamps!', [])).toBe('lamps');
    expect(optionNameFor('???', [])).toBe('option');
    expect(optionNameFor('x'.repeat(60), []).length).toBeLessThanOrEqual(32);
  });

  it('the parts go under a new option, on by default: copies keep their look; one switched off loses them', () => {
    const doc = scene();
    const r = ok(makeOptionCommand(doc, 'local.shrine', [1, 2, 3], '  Ornament '));
    expect(r.option).toEqual({ name: 'ornament', label: 'Ornament', choices: [{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }] });
    const after = applyCommand(doc, r.command);
    const def = after.setPieceDefs![0]!;
    expect(def.options).toEqual([r.option]);
    expect(def.parts.map((p) => p.when ?? null)).toEqual([null, { ornament: 'on' }, { ornament: 'on' }, { ornament: 'on' }, null]);
    // Copies that don't set it look as they did.
    expect(drawn(after, 'copya')).toEqual(drawn(doc, 'copya'));
    expect(drawn(after, 'copyb')).toEqual(drawn(doc, 'copyb'));
    expect(validateMap(after).filter((i) => i.severity === 'error')).toEqual([]);
    // Off on one copy (its inspector's Options row): the group leaves that copy only.
    const a = after.setPieces![0]!;
    const off = { ...after, setPieces: [placementWithOption(a, def, 'ornament', 'off'), after.setPieces![1]!] };
    expect(off.setPieces![0]!.overrides).toEqual({ options: { ornament: 'off' } });
    expect(drawn(off, 'copya').blocks).toEqual([null, null, null, drawn(doc, 'copya').blocks[3]]);
    expect(drawn(off, 'copyb')).toEqual(drawn(doc, 'copyb'));
    // Save and reopen keep it, the copy's choice too.
    const back = reopen(off);
    expect(back.setPieceDefs).toEqual(off.setPieceDefs);
    expect(drawn(back, 'copya')).toEqual(drawn(off, 'copya'));
    // One undo step.
    expect(applyCommand(after, invertCommand(r.command))).toEqual(doc);
  });

  it('a second option next to the first; parts already under one are under both', () => {
    let doc = scene();
    doc = applyCommand(doc, ok(makeOptionCommand(doc, 'local.shrine', [1, 2], 'Ornament')).command);
    const r = ok(makeOptionCommand(doc, 'local.shrine', [2, 3], 'Ornament'));
    expect(r.option.name).toBe('ornament2');
    const def = applyCommand(doc, r.command).setPieceDefs![0]!;
    expect(def.parts[2]!.when).toEqual({ ornament: 'on', ornament2: 'on' });
    expect(def.options!.map((o) => o.name)).toEqual(['ornament', 'ornament2']);
  });

  it('refuses: no name, no parts, every part, a part it lacks, a ninth option', () => {
    const doc = scene();
    expect(makeOptionCommand(doc, 'local.shrine', [1], '  ')).toEqual({ error: 'name the option (for example Ornament)' });
    expect(makeOptionCommand(doc, 'local.shrine', [], 'Ornament')).toEqual({ error: 'choose the parts that go in the option' });
    expect('error' in makeOptionCommand(doc, 'local.shrine', [0, 1, 2, 3, 4], 'Ornament')).toBe(true);
    expect(makeOptionCommand(doc, 'local.shrine', [9], 'Ornament')).toEqual({ error: 'the piece has no part 9' });
    let full = doc;
    for (let i = 0; i < 8; i++) full = applyCommand(full, ok(makeOptionCommand(full, 'local.shrine', [1], `Opt ${i}`)).command as EditCommand);
    expect(makeOptionCommand(full, 'local.shrine', [2], 'More')).toEqual({ error: 'a piece has at most 8 options' });
  });
});

describe('Replace a prop of the piece', () => {
  const vessel = (model: string, x: number, scale: number, yaw: number) => ({ kind: 'prop' as const, model, position: [x, 0.86, 0.5] as [number, number, number], yaw, scale, solid: true, tint: null });
  /** A stall: a table, two clay pots and an urn on it. */
  const STALL: SetPieceDefinition = { ...DEF, id: 'local.stall', displayName: 'Stall', parts: [DEF.parts[1]!, vessel('prop.pot', -1.29, 0.75, 0.12), vessel('prop.rn_urn', 0, 1.41, 0.3), vessel('prop.pot', 0.88, 1.07, -0.08)] };
  /** Two copies of it, the second turned and without the first pot. */
  const stalls = (): MapDocument => ({
    ...makeMap([], [[-60, 0, -60]]),
    setPieceDefs: [STALL],
    setPieces: [
      { id: 'sp_one', piece: STALL.id, x: 0, y: 0, z: 0, rotation: 0, mirror: false },
      { id: 'sp_two', piece: STALL.id, x: 3, y: 0, z: 0, rotation: 1, mirror: false, overrides: { hide: [1] } },
    ],
  });
  const props = (map: MapDocument) => expandSetPieces(map, library).map.entities.flatMap((e) => (e.kind === 'prop' ? [e] : []));
  const large = (e: { model: string; scale: number }) => getProp(e.model)!.collision!.map((v) => v * e.scale);

  it('names the props it is made of, and puts another in the place of each one, in every copy and one undo step', () => {
    expect(definitionProps(STALL)).toEqual([{ model: 'prop.pot', parts: [1, 3] }, { model: 'prop.rn_urn', parts: [2] }]);
    const map = stalls();
    const was = props(map);
    const cmd = ok(replacePiecePropsCommand(map, STALL.id, 'prop.pot', 'prop.jt_pottery'));
    const next = applyCommand(map, cmd);
    const now = props(next);
    // (The second copy leaves its first pot out, before and after.)
    expect(was.map((e) => e.model)).toEqual(['prop.pot', 'prop.rn_urn', 'prop.pot', 'prop.rn_urn', 'prop.pot']);
    expect(now.map((e) => e.model)).toEqual(['prop.jt_pottery', 'prop.rn_urn', 'prop.jt_pottery', 'prop.rn_urn', 'prop.jt_pottery']);
    expect(now.map((e) => [e.id, e.position, e.yaw])).toEqual(was.map((e) => [e.id, e.position, e.yaw]));
    // Keep height, as Replace all on the map has it.
    now.forEach((e, i) => expect(large(e)[1]).toBeCloseTo(large(was[i]!)[1]!, 1));
    expect(applyCommand(next, invertCommand(cmd))).toEqual(map);
    expect(reopen(next).setPieceDefs![0]!.parts).toEqual(next.setPieceDefs![0]!.parts);
  });

  it('Fit inside: nowhere larger than the old one, turned across it too', () => {
    const map = stalls();
    for (const [from, to] of [['prop.pot', 'prop.jt_pottery'], ['prop.pot', 'prop.dc_jars'], ['prop.rn_urn', 'prop.dc_vase']] as const)
      for (const turn of [0, 1]) {
        const next = applyCommand(map, ok(replacePiecePropsCommand(map, STALL.id, from, to, 'fit', turn)));
        const pairs = STALL.parts.flatMap((p, i) => (p.kind === 'prop' && p.model === from ? [[p, next.setPieceDefs![0]!.parts[i] as typeof p] as const] : []));
        for (const [old, now] of pairs) {
          const [w, h, d] = large(now);
          const lies = turn ? [d!, h!, w!] : [w!, h!, d!];
          large(old).forEach((v, i) => expect(lies[i], `${to} for ${from}, turned ${turn}`).toBeLessThanOrEqual(v));
          // As large as that allows: a hundredth more would stand out somewhere.
          expect(Math.max(...large(old).map((v, i) => (lies[i]! * (now.scale + 0.011)) / now.scale / v))).toBeGreaterThan(1);
        }
      }
  });

  it('only the ticked parts, when some are; refuses the same prop, one it hasn’t got, a shipped piece', () => {
    const map = stalls();
    const one = applyCommand(map, ok(replacePiecePropsCommand(map, STALL.id, 'prop.pot', 'prop.dc_vase', 'height', 0, [0, 3])));
    expect(one.setPieceDefs![0]!.parts.map((p) => (p.kind === 'prop' ? p.model : p.kind))).toEqual(['block', 'prop.pot', 'prop.rn_urn', 'prop.dc_vase']);
    for (const r of [
      replacePiecePropsCommand(map, STALL.id, 'prop.pot', 'prop.pot'),
      replacePiecePropsCommand(map, STALL.id, 'prop.barrel', 'prop.dc_vase'),
      replacePiecePropsCommand(map, STALL.id, 'prop.pot', 'prop.dc_vase', 'height', 0, [2]),
      replacePiecePropsCommand(map, 'setpiece.market_stall', 'prop.pot', 'prop.dc_vase'),
    ])
      expect(r).toHaveProperty('error');
  });
});

describe('Use your library’s version', () => {
  const [ROOM, GOLD_A, GOLD_B, BLUE_C, BRICK_D] = DEF.parts as [SetPieceDefinition['parts'][number], ...SetPieceDefinition['parts']];
  const POST = { kind: 'block', position: [0, 0, 0], size: [1, 2, 1], yaw: 0, material: 'core.pbr_brick_old', tint: null } as SetPieceDefinition['parts'][number];
  /** The library's: a brick post more, the first of its parts, one gold block (part 2) less, the rest in another order. */
  const OTHER: SetPieceDefinition = { ...DEF, parts: [POST, BRICK_D!, BLUE_C!, GOLD_A!, ROOM] };
  /** The library's: a second room to the east, so a cell wider. */
  const WIDE: SetPieceDefinition = { ...DEF, footprint: { cells: [[0, 0], [1, 0]], levels: [0, 0] }, parts: [...DEF.parts, { ...ROOM, x: 1 } as typeof ROOM] };
  const lib = (...defs: SetPieceDefinition[]) => new Map(defs.map((d) => [d.id, d]));
  /** What each part of a copy wears, by where it stands on the map. */
  const worn = (doc: MapDocument, id: string): Record<string, unknown> => {
    const ex = expandSetPieces(doc, library);
    const mine = (q: { id: string }) => ex.partOf.get(q.id) === id;
    return Object.fromEntries([
      ...ex.map.classicStructure.tiles.filter(mine).map((t) => [`room ${t.x},${t.y}`, t.surfaces]),
      ...ex.map.entities.filter(mine).map((e) => [e.position.map((v) => Math.round(v * 100) / 100 + 0).join(), e.kind === 'block' ? [e.material, e.tint] : null]),
    ]);
  };
  const problems = (doc: MapDocument) => validateMap(doc).filter((i) => i.code.startsWith('setpiece'));

  it('is offered where the two differ in what they are, not in the order their file is written, nor for a building', () => {
    const doc = scene();
    const turned = Object.fromEntries(Object.entries({ ...DEF, parts: DEF.parts.map((q) => Object.fromEntries(Object.entries(q).reverse())) }).reverse()) as unknown as SetPieceDefinition;
    expect(JSON.stringify(turned)).not.toBe(JSON.stringify(DEF));
    expect([...otherInLibrary(doc, lib(turned))]).toEqual([]);
    expect([...otherInLibrary(doc, lib(OTHER))]).toEqual([[DEF.id, OTHER]]);
    expect([...otherInLibrary(doc, lib({ ...DEF, displayName: 'Chapel' })).keys()]).toEqual([DEF.id]);
    expect([...otherInLibrary(doc, lib({ ...OTHER, id: 'local.elsewhere' }))]).toEqual([]);
    expect([...otherInLibrary({}, lib(OTHER))]).toEqual([]);
    const building = { ...OTHER, building: { storeys: [] } } as unknown as SetPieceDefinition;
    expect([...otherInLibrary(doc, lib(building)), ...otherInLibrary({ setPieceDefs: [building] }, lib(DEF))]).toEqual([]);
  });

  it('every copy takes it, in one undo step; it lasts through save and reopen, and nothing is offered then', () => {
    const doc = scene();
    const cmd = ok(useLibraryPieceCommand(doc, OTHER));
    const after = applyCommand(doc, cmd);
    expect(after.setPieceDefs).toEqual([OTHER]);
    expect([...otherInLibrary(after, lib(OTHER))]).toEqual([]);
    for (const id of ['copya', 'copyb']) expect(Object.keys(worn(after, id))).toHaveLength(OTHER.parts.length);
    const back = reopen(after);
    expect([worn(back, 'copya'), worn(back, 'copyb')]).toEqual([worn(after, 'copya'), worn(after, 'copyb')]);
    expect(applyCommand(after, invertCommand(cmd))).toEqual(doc);
  });

  it('a copy’s paint and the part it leaves out stay with the part they are on, whatever its number is now, and go with one that is gone', () => {
    const doc = scene();
    const paint = { material: 'core.pbr_checker', tint: '#112233' };
    // (Copy a: the gold block that goes painted, and the blue one left out. Copy b: a gold block and the room's walls painted.)
    doc.setPieces![0] = { ...doc.setPieces![0]!, overrides: { hide: [3], paint: { '2': paint, '4': paint }, roles: { trim: BRICK } } };
    const was = { a: worn(doc, 'copya'), b: worn(doc, 'copyb') };
    const after = applyCommand(doc, ok(useLibraryPieceCommand(doc, OTHER)));
    const now = { a: worn(after, 'copya'), b: worn(after, 'copyb') };
    const [gone, post, blue] = ['18,0,14', '16,0,16', '18,0,18'];
    expect([was.a[gone!], now.a[gone!], was.a[blue!], now.a[blue!]]).toEqual([[paint.material, paint.tint], undefined, undefined, undefined]);
    const { [gone!]: _gone, ...stays } = was.a;
    expect(now.a).toEqual({ ...stays, [post!]: ['core.pbr_brick_old', null] });
    expect(after.setPieces![0]!.overrides).toEqual({ hide: [2], paint: { '1': paint }, roles: { trim: BRICK } });
    for (const [at, look] of Object.entries(was.b)) if (at in now.b) expect([at, now.b[at]]).toEqual([at, look]);
    expect(Object.values(now.b).filter((look) => JSON.stringify(look).includes('core.pbr_checker'))).toHaveLength(2);
    expect(problems(after)).toEqual([]);
  });

  it('two blocks on one spot are told apart by their size', () => {
    const at = (size: number[], x = 0) => ({ ...POST, position: [x, 0, 0], size, material: 'core.gold_leaf' }) as typeof POST;
    const [column, plinth, collar] = [at([1, 3, 1]), at([1.4, 0.3, 1.4]), at([1.2, 0.5, 1.2])];
    const paint = { material: 'core.pbr_checker', tint: null };
    const doc: MapDocument = { ...scene(), setPieceDefs: [{ ...DEF, parts: [ROOM, column, plinth] }], setPieces: [{ ...scene().setPieces![0]!, overrides: { hide: [2], paint: { '1': paint } } }] };
    // (A hair off its place, as a piece turned and saved again is.)
    const after = applyCommand(doc, ok(useLibraryPieceCommand(doc, { ...DEF, parts: [plinth, collar, at([1, 3, 1], -1e-9), ROOM] })));
    expect(after.setPieces![0]!.overrides).toEqual({ hide: [0], paint: { '2': paint } });
    // The plinth made higher, and the collar gone: what stands on the spot now takes what was left on it.
    const higher = applyCommand(doc, ok(useLibraryPieceCommand(doc, { ...DEF, parts: [at([1.4, 0.6, 1.4]), column, ROOM] })));
    expect(higher.setPieces![0]!.overrides).toEqual({ hide: [0], paint: { '1': paint } });
  });

  it('a choice of an option the version hasn’t got goes; one it has stays', () => {
    const made = applyCommand(scene(), ok(makeOptionCommand(scene(), DEF.id, [1, 2], 'Ornament')).command);
    const both = applyCommand(made, ok(makeOptionCommand(made, DEF.id, [3], 'Lamp')).command);
    const def = both.setPieceDefs![0]!;
    const off = placementWithOption(placementWithOption(both.setPieces![0]!, def, 'ornament', 'off'), def, 'lamp', 'off');
    const doc = { ...both, setPieces: [off, both.setPieces![1]!] };
    const after = applyCommand(doc, ok(useLibraryPieceCommand(doc, made.setPieceDefs![0]!)));
    expect(after.setPieces![0]!.overrides).toEqual({ options: { ornament: 'off' } });
    expect(problems(after)).toEqual([]);
    const plain = applyCommand(doc, ok(useLibraryPieceCommand(doc, OTHER)));
    expect(plain.setPieces![0]).toEqual({ id: 'copya', piece: DEF.id, x: 2, y: 2, z: 0, rotation: 0, mirror: false });
  });

  it.each([0, 1, 2, 3] as const)('turned %i quarters, a mirrored copy stays where it stands as the piece gets wider and narrower again', (rotation) => {
    const scenes = scene();
    const doc: MapDocument = { ...scenes, setPieces: [{ id: 'copya', piece: DEF.id, x: 2, y: 2, z: 0, rotation, mirror: true }, { id: 'copyb', piece: DEF.id, x: 8, y: 2, z: 0, rotation, mirror: false }] };
    const wide = applyCommand(doc, ok(useLibraryPieceCommand(doc, WIDE)));
    const back = applyCommand(wide, ok(useLibraryPieceCommand(wide, DEF)));
    for (const [i, id] of ['copya', 'copyb'].entries()) {
      const was = worn(doc, id);
      const now = worn(wide, id);
      expect(Object.keys(now)).toHaveLength(6);
      expect(now).toMatchObject(was);
      expect(setPieceFootprint(wide.setPieces![i]!, WIDE)).toEqual(expect.arrayContaining(setPieceFootprint(doc.setPieces![i]!, DEF)));
    }
    expect(back).toEqual(doc);
  });

  it('refused where a copy wouldn’t fit any more, naming it, and what stands in its way', () => {
    const doc = scene();
    const room = { id: 'neighbour', tile: 'core.room', x: 3, y: 2, z: 0, rotation: 0 } as MapDocument['classicStructure']['tiles'][number];
    const beside = { ...doc, classicStructure: { ...doc.classicStructure, tiles: [...doc.classicStructure.tiles, room] } };
    expect(useLibraryPieceCommand(beside, WIDE)).toEqual({ error: "the copy at 2, 2 on Ground wouldn't fit: its footprint overlaps Room on Ground: pick a free spot, or move or delete the Room first" });
    expect(useLibraryPieceCommand({ ...beside, setPieces: [doc.setPieces![0]!] }, WIDE)).toEqual({ error: "its copy wouldn't fit: its footprint overlaps Room on Ground: pick a free spot, or move or delete the Room first" });
    // Two copies in each other's way, and one that is mirrored where the version can't be.
    const close = { ...doc, setPieces: [doc.setPieces![0]!, { ...doc.setPieces![0]!, id: 'copyc', x: 3 }] };
    expect(useLibraryPieceCommand(close, WIDE)).toMatchObject({ error: expect.stringMatching(/^the copy at 2, 2 on Ground wouldn't fit: its footprint overlaps the Shrine set piece on Ground/) });
    const mirrored = { ...doc, setPieces: [{ ...doc.setPieces![0]!, mirror: true }] };
    expect(useLibraryPieceCommand(mirrored, { ...OTHER, mirror: 'none' })).toMatchObject({ error: expect.stringContaining("Shrine can't be mirrored") });
    expect(useLibraryPieceCommand(doc, { ...OTHER, id: 'local.elsewhere' })).toEqual({ error: 'the map carries no set piece local.elsewhere' });
    expect('error' in useLibraryPieceCommand(doc, { ...OTHER, building: { storeys: [] } } as unknown as SetPieceDefinition)).toBe(true);
  });
});
