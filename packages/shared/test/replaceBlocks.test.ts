// DYERS-TOOLS B (docs/design/art/2026-12-30-dyers-tools): "Put it here, in place of the blocks". It takes a map maker's own
// blocks away, so what it leaves alone, that one Undo brings all back, and that the file keeps it are tested first.
import { describe, expect, it } from 'vitest';
import { EditHistory, applyCommand, SetPieceLookDef, applyLookCommand, buildMapGeometry, dampLook, expandSetPieces, builtInSetPieces, loadMap, markWallsCommand, newMapDocument, replaceBlocksCommand, replaceableBlocks, serializeMap, type MapDocument, type MapEntity, type WorldBox } from '../src/index.ts';

type Block = Extract<MapEntity, { kind: 'block' }>;
const block = (id: string, x: number, o: object = {}) => ({ id, kind: 'block', position: [x, -0.4, 9.13], size: [1.56, 2.4, 0.5], yaw: 0, material: 'core.pbr_opus_incertum', tint: '#ffe4bc', ...o });
const LOOK = SetPieceLookDef.parse({ id: 'my_wet', displayName: 'Wet', roles: { stone: { material: 'core.pbr_limestone', tint: null } }, building: { trim: { damp: dampLook('strong'), plinth: { role: 'stone' } } } });
const open = (raw: object): MapDocument => {
  const r = loadMap(raw as never, undefined, { forEditing: true, openWithErrors: true });
  if (!r.ok) throw new Error(r.issues[0]!.message);
  return r.map;
};
const made = (): MapDocument => {
  const d = newMapDocument('foot', new Date(0));
  return open({
    ...d, terrain: null, classicStructure: { ...d.classicStructure, tiles: [] }, lookDefs: [LOOK],
    entities: [...d.entities, block('foot_a', 0), block('named', 2, { name: 'Landing' }), block('foot_b', 4, { yaw: 0.37, tint: null, size: [1.2, 1.9, 0.6] }), block('ridden', 6), block('shut', 8), block('foot_c', 10, { behaviour: 'breakable', health: 300, material: 'core.pbr_brick_red' }), block('bare', 12, { material: null, tint: null }), { id: 'jar1', kind: 'prop', model: 'kit.vessel.urn', position: [3, 0, 3], yaw: 0, scale: 1 }, { id: 'lift', kind: 'mover', position: [6, 0, 9], blocks: ['ridden'], points: [[6, 0, 9], [6, 3, 9]] }],
    groups: [{ id: 'base1', name: 'West foot', members: ['foot_a', 'jar1', 'foot_b'] }, { id: 'base2', members: ['foot_c', 'shut'] }],
  });
};
const IDS = ['foot_a', 'named', 'foot_b', 'ridden', 'shut', 'foot_c', 'bare', 'jar1'];
const LOCKED = new Set(['shut']);
const replace = (doc: MapDocument, ids = IDS) => {
  const r = replaceBlocksCommand(doc, ids, [0, 1, -1], { defId: 'local.foot', displayName: 'Foot', locked: LOCKED });
  if ('error' in r) throw new Error(r.error);
  return r;
};
const solid = (doc: MapDocument) => (buildMapGeometry(expandSetPieces(doc, builtInSetPieces()).map) as WorldBox[]).map(({ sourceId: _s, ...b }) => JSON.stringify(b, (_k, v: unknown) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 + 0 : v))).sort();

describe('blocks replaced by a set piece of them', () => {
  it('takes only plain blocks: what is named, used elsewhere or locked stays, and so does what is no block', () => {
    const doc = made();
    const r = replaceableBlocks(doc, IDS, LOCKED);
    expect(r.blocks.map((b) => b.id)).toEqual(['foot_a', 'foot_b', 'foot_c', 'bare']);
    expect({ named: r.stay.named.map((b) => b.id), used: r.stay.used.map((b) => b.id), locked: r.stay.locked.map((b) => b.id) }).toEqual({ named: ['named'], used: ['ridden'], locked: ['shut'] });
    // One a rule speaks of, and one a door or a note does, wherever the map says so.
    const ruled = { ...doc, logic: { ...doc.logic, rules: [{ id: 'rule1', when: { event: 'round_start' }, do: [{ action: 'destroy', target: 'foot_a' }] }] } } as unknown as MapDocument;
    expect(replaceableBlocks(ruled, IDS, LOCKED).stay.used.map((b) => b.id)).toEqual(['foot_a', 'ridden']);
    const h = new EditHistory(doc);
    h.execute('Replace', replace(doc).command);
    for (const id of ['named', 'ridden', 'shut', 'jar1', 'lift']) expect(h.doc.entities.find((e) => e.id === id)).toEqual(doc.entities.find((e) => e.id === id));
    expect(h.doc.entities.filter((e) => ['foot_a', 'foot_b', 'foot_c', 'bare'].includes(e.id))).toEqual([]);
  });

  it('the copy stands where they stood, and is walked on, shot at and seen the same', () => {
    const doc = made();
    const h = new EditHistory(doc);
    const r = replace(doc);
    h.execute('Replace', r.command);
    expect([r.replaced, h.doc.setPieces?.length, r.definition.parts.length]).toEqual([4, 1, 4]);
    expect(solid(h.doc)).toEqual(solid(doc));
  });

  it('one Undo brings back every block with its own id, finish, place in the list and groups, whatever was done to the piece after', () => {
    const doc = made();
    const h = new EditHistory(doc);
    const r = replace(doc);
    h.execute('Replace', r.command);
    expect(serializeMap(h.doc)).not.toBe(serializeMap(doc));
    h.undo();
    expect(serializeMap(h.doc)).toBe(serializeMap(doc));
    h.redo();
    // Marked as walls and dressed: the trim a style gives, then all of it back, step by step.
    const mark = markWallsCommand(h.doc, r.definition.id, 'both');
    if ('error' in mark) throw new Error(mark.error);
    h.execute('Mark', mark.command);
    const look = applyLookCommand(h.doc, [r.placement], 'my_wet', { look: LOOK, library: builtInSetPieces() });
    if ('error' in look) throw new Error(look.error);
    h.execute('Style', look);
    const trim = (expandSetPieces(h.doc, builtInSetPieces()).map as { setPieceTrim?: WorldBox[] }).setPieceTrim ?? [];
    expect(trim.filter((b) => b.lit).length).toBeGreaterThan(3);
    expect(h.doc.entities.length).toBe(doc.entities.length - 4);
    h.undo(), h.undo(), h.undo();
    expect(serializeMap(h.doc)).toBe(serializeMap(doc));
  });

  it('saved, closed and opened again it is the same map', () => {
    const doc = made();
    const h = new EditHistory(doc);
    h.execute('Replace', replace(doc).command);
    const text = serializeMap(h.doc);
    const again = open(JSON.parse(text));
    expect(serializeMap(again)).toBe(text);
    expect(solid(again)).toEqual(solid(doc));
    expect(again.setPieceDefs).toEqual(h.doc.setPieceDefs);
  });

  it('the groups keep their names and the rest of what they hold, the piece in the place of the blocks', () => {
    const doc = made();
    const h = new EditHistory(doc);
    const r = replace(doc);
    h.execute('Replace', r.command);
    expect(h.doc.groups).toEqual([{ id: 'base1', name: 'West foot', members: [r.placement, 'jar1'] }, { id: 'base2', members: ['shut'] }]);
  });

  it('does nothing at all where it can take none', () => {
    const doc = made();
    expect(replaceBlocksCommand(doc, ['named', 'ridden', 'jar1'], [0, 1, 0], { defId: 'local.foot', displayName: 'Foot' })).toEqual({ error: expect.stringContaining('none of the selected blocks can be replaced') });
    expect((made().entities.find((e) => e.id === 'foot_a') as Block).position).toEqual([0, -0.4, 9.13]);
  });

  it("says whose cells they are where a set piece holds them, and leaves the blocks", () => {
    const doc = made();
    const first = applyCommand(doc, replace(doc, ['foot_a']).command);
    const r = replaceBlocksCommand(first, ['foot_b', 'foot_c'], [0, 1, -1], { defId: 'local.more', displayName: 'More' });
    expect(r).toEqual({ error: expect.stringMatching(/^the blocks stand in grid cells that "Foot" holds, .*they stay as they are/) });
  });
});
