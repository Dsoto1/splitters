// A fitted panel and hung pieces with everything a map maker does next: Settle, Undo and Redo, save and reopen, together.
import { describe, expect, it } from 'vitest';
import { EditHistory, buildMapGeometry, expandSetPieces, builtInSetPieces, fitToPatternCommand, hangAt, hangRow, hangsThere, loadMap, newMapDocument, newTerrain, serializeMap, settlePropsCommand, type MapDocument, type MapEntity } from '../src/index.ts';

const block = (id: string, position: number[], size: number[], material: string | null) => ({ id, kind: 'block', position, size, yaw: 0, material, tint: null, behaviour: 'solid' });
const open = (raw: object): MapDocument => {
  const r = loadMap(raw as never, undefined, { forEditing: true, openWithErrors: true });
  if (!r.ok) throw new Error(r.issues[0]!.message);
  return r.map;
};
/** Rolling ground, a wall and a carved panel on it, put down by eye; a loose jar in the air by the wall. */
const scene = (): MapDocument => {
  const d = newMapDocument('fitted', new Date(0));
  const flat = newTerrain(48);
  const terrain = { ...flat, heights: flat.heights.map((_, i) => Math.round(Math.sin(i % flat.cols) * 30)) };
  return open({ ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain, entities: [...d.entities, block('wall1', [0, 0, 20.25], [14, 5, 0.5], null), block('panel', [-3.8, 0.9, 19.95], [2.3, 2.1, 0.1], 'core.relief_stone'), { id: 'jar1', kind: 'prop', model: 'kit.vessel.urn', position: [3, 2.5, 15], yaw: 0, scale: 1, solid: true, tint: null }] });
};
const at = (doc: MapDocument, id: string) => doc.entities.find((e) => e.id === id)! as MapEntity & { position: number[]; size: number[] };

describe('a fitted panel and hung pieces, settled, undone and opened again', () => {
  it.each(['kit.wall.banner', 'kit.shop.awning', 'prop.jg_vine_curtain'])('%s', (model) => {
    const h = new EditHistory(scene());
    const states = [serializeMap(h.doc)];
    const step = (label: string, command: Parameters<EditHistory['execute']>[1]) => (h.execute(label, command), states.push(serializeMap(h.doc)));
    const fit = fitToPatternCommand(h.doc, 'panel');
    if ('error' in fit) throw new Error(fit.error);
    step('Fit', fit.command);
    // Hung along the wall, right of the panel.
    const boxes = () => buildMapGeometry(expandSetPieces(h.doc, builtInSetPieces()).map);
    const eye = { x: 0, y: 3, z: 10 };
    const dir = (x: number) => { const [dy, dz] = [0.4, 10]; const l = Math.hypot(x, dy, dz); return { x: x / l, y: dy / l, z: dz / l }; };
    const prop = { model, scale: 1, turn: 0 };
    const row = hangRow(hangAt(eye, dir(-0.5), boxes(), h.doc.terrain, prop)!, eye, dir(5), boxes(), prop);
    const hung = row.at.map((p, i) => ({ id: `hung${i}`, kind: 'prop', model, position: p.position, yaw: p.yaw, scale: 1, solid: true, tint: null }) as MapEntity);
    expect(hung.length).toBeGreaterThan(1);
    step('Hang', { kind: 'addEntities', entities: hung });
    expect(hung.every((e) => hangsThere(boxes(), e as never))).toBe(true);
    // Settle all: the jar comes down; what hangs and the panel stay where they are.
    const before = h.doc;
    step('Settle', settlePropsCommand(h.doc));
    expect(at(h.doc, 'jar1').position[1]).toBeLessThan(1);
    for (const e of [...hung, at(before, 'panel')]) expect(h.doc.entities.find((x) => x.id === e.id)).toEqual(before.entities.find((x) => x.id === e.id));
    // Settled again nothing moves, and the panel fits still.
    expect((settlePropsCommand(h.doc) as { after: unknown[] }).after).toEqual([]);
    expect(fitToPatternCommand(h.doc, 'panel')).toEqual({ error: 'It fits its pattern already' });
    // Saved, closed and opened: the same map, and all of it still so.
    const again = open(JSON.parse(states.at(-1)!));
    expect(JSON.parse(serializeMap(again))).toEqual(JSON.parse(states.at(-1)!));
    expect((settlePropsCommand(again) as { after: unknown[] }).after).toEqual([]);
    expect(fitToPatternCommand(again, 'panel')).toEqual({ error: 'It fits its pattern already' });
    // Undo step by step gives back each state, and Redo the last.
    for (let i = states.length - 2; i >= 0; i--) expect((h.undo(), serializeMap(h.doc))).toBe(states[i]);
    for (let i = 1; i < states.length; i++) h.redo();
    expect(serializeMap(h.doc)).toBe(states.at(-1));
  });
});
