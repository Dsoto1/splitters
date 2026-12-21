// Edits to a map's own set piece definition (editor/setPieceAuthor.ts; docs/BUILDING_KIT.md, "Edit the piece:
// every copy"): Use style role turns a literal material into a role in the definition (every copy follows its style,
// paint on one part of one copy still wins), Make option from parts puts parts under a new option, on by default (a
// copy that says nothing keeps its look, one switched off loses the group). Both are one undo step, last through save
// and reopen, and refuse shipped pieces and buildings. No map format change.
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  builtInSetPieces,
  checkSetPieceDefinition,
  definitionEditRefusal,
  definitionMaterials,
  expandSetPieces,
  invertCommand,
  loadMap,
  makeOptionCommand,
  optionNameFor,
  placementWithOption,
  serializeMap,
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
