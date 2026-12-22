// MapMaker's redraw after an edit (EditorView.setMap; docs/perf/2026-12-22-mapmaker-save.md): whatever edits came
// before, the view shows exactly what a fresh one shows of the same map, and only what the edit changed is made again.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { AssetContainer } from '@babylonjs/core/assetContainer';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Scene } from '@babylonjs/core/scene';
import {
  EditHistory,
  applyBrush,
  applyCommand,
  buildMapGeometry,
  buildingDefinition,
  builtInSetPieces,
  deckPartLevels,
  expandSetPieces,
  newMapDocument,
  newTerrain,
  placeStructureCommand,
  saveStructureCommand,
  type BuildingData,
  type EditCommand,
  type MapDocument,
  type MapEntity,
  type SetPieceDefinition,
  type SetPiecePlacement,
} from '@tiletrigger/shared';

// Names drawn on canvases (the bays' names, the build limit's, the small icons) go to do-nothing canvases under Node.
const noop2d = (): unknown => new Proxy(() => noop2d(), { get: (_t, k) => (k === 'then' ? undefined : k === 'measureText' ? () => ({ width: 100 }) : noop2d()), set: () => true });
class NoCanvas {
  constructor(
    public width = 1,
    public height = 1,
  ) {}
  getContext(): unknown {
    return noop2d();
  }
}
vi.stubGlobal('OffscreenCanvas', NoCanvas);
vi.stubGlobal('document', { createElement: () => new NoCanvas(), getElementById: () => null, hasFocus: () => true, addEventListener: () => undefined, removeEventListener: () => undefined });
// Every model file is one box.
vi.mock('@babylonjs/core/Loading/sceneLoader', async (orig) => ({
  ...((await orig()) as object),
  LoadAssetContainerAsync: async (_url: string, scene: Scene) => {
    const c = new AssetContainer(scene);
    const box = CreateBox('box', { size: 1 }, scene);
    c.meshes.push(box);
    scene.removeMesh(box);
    return c;
  },
}));
const { EditorView } = await import('../src/editor/editorView.ts');
type View = InstanceType<typeof EditorView>;

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
const newView = (): View => {
  const engine = new NullEngine();
  engines.push(engine);
  return new EditorView(engine);
};

const lib = builtInSetPieces();
/** What the view is asked to show (the level strip, Show all levels, Edit in place). */
interface Show {
  level: number;
  showAll: boolean;
  /** Edit in place: the copy being edited (every other box half see-through). */
  inPlace?: string;
}

/** Draw `doc` as MapMaker does after an edit (EditorApp.refresh), its models and plants in. */
async function draw(view: View, doc: MapDocument, show: Show): Promise<void> {
  const map = expandSetPieces(doc, lib).map;
  const mine = `sp_${show.inPlace ?? ''}_`;
  view.seeThrough = show.inPlace ? (b) => !b.sourceId.startsWith(mine) : null;
  view.seeThroughKey = show.inPlace ?? '';
  view.deckLevels = deckPartLevels(doc);
  view.setMap(map, show.level, show.showAll, buildMapGeometry(map));
  for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0));
}

const hash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h;
};
const r3 = (v: number) => Math.round(v * 1e3) / 1e3 + 0;
/**
 * A mesh as it is drawn: its name, material, visibility and place, how many corners and triangles, a sum over its
 * corners (place, normal, texture place, colour) and its triangles' area, whatever order they come in (a mesh with
 * faces put in place of others holds the same faces in another order).
 */
function shape(m: AbstractMesh): string {
  const kinds = ['position', 'normal', 'uv', 'color'].map((k) => (m.isVerticesDataPresent(k) ? m.getVerticesData(k) : null));
  const n = m.getTotalVertices();
  const width = kinds.map((k) => (k && n ? k.length / n : 0));
  let sum = 0;
  for (let i = 0; i < n; i++) {
    let h = 2166136261;
    kinds.forEach((data, k) => {
      for (let j = 0; j < width[k]!; j++) h = Math.imul(h ^ Math.round(data![i * width[k]! + j]! * 1000), 16777619);
    });
    sum = (sum + h) | 0;
  }
  const at = kinds[0];
  const idx = m.getIndices() ?? [];
  let area = 0;
  if (at && idx.length % 3 === 0)
    for (let i = 0; i < idx.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => idx[i + k]! * 3) as [number, number, number];
      const [ux, uy, uz, vx, vy, vz] = [at[b]! - at[a]!, at[b + 1]! - at[a + 1]!, at[b + 2]! - at[a + 2]!, at[c]! - at[a]!, at[c + 1]! - at[a + 1]!, at[c + 2]! - at[a + 2]!];
      area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    }
  const own = m instanceof Mesh && m.thinInstanceCount > 0 ? `${m.thinInstanceCount}:${m.thinInstanceGetWorldMatrices().map((x) => hash(x.asArray().map(r3).join(','))).reduce((a, b) => (a + b) | 0, 0)}` : '';
  // (Meshes numbered in the order they were made: the same whatever the number.)
  const name = m.name.replace(/^(glass_panes|glass_bars)_\d+$/, '$1');
  return `${name}|${m.material?.name ?? ''}|${r3(m.visibility)}|${m.computeWorldMatrix(true).asArray().map(r3).join(',')}|${n}|${idx.length}|${sum}|${area.toFixed(1)}|${own}`;
}
/** Every mesh the view shows, as text (what is switched off, such as the markers kept for an undo, left out). */
const shown = (view: View): string[] => view.scene.meshes.filter((m) => m.isEnabled() && m.getTotalVertices() > 0).map(shape).sort();

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error((r as { error: string }).error);
  return r as T;
};

type Built = SetPieceDefinition & { building: BuildingData };
const house = (): Built => {
  const building: BuildingData = { roof: 'flat', rev: 1, storeys: [{ z: 0, bays: ['0,0'], edges: { '0,0:S': 'window' } }] };
  return { ...buildingDefinition('local.house', 'House', building), category: 'My structures', building };
};

/**
 * A small campus: hills with a painted patch and paths, rooms placed by hand (windows with glass, one upstairs), kit set
 * pieces, turned blocks, props on the ground and on each other, and four linked copies of a house seated on the ground.
 */
function campus(): MapDocument {
  const d = newMapDocument('Redraw');
  const t0 = newTerrain(200, 2.5);
  const heights = t0.heights.map((_, i) => Math.round(60 * Math.sin((i % t0.cols) * 0.23) + 40 * Math.cos(Math.floor(i / t0.cols) * 0.31)) - 20);
  const terrain = applyBrush({ ...t0, baseY: -0.15, heights }, { brush: 'paint', x: 20, z: -18, radius: 9, strength: 1, ground: 'core.pbr_rock' });
  const tiles = [
    { id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0, edges: { '0,0,0:S': 'window', '0,0,0:E': 'door' }, glass: { '0,0,0:S': true } },
    { id: 'room_b', tile: 'core.room', x: 0, y: 0, z: 1, rotation: 0, edges: { '0,0,0:N': 'window' } },
    { id: 'room_c', tile: 'core.room', x: -4, y: 2, z: 0, rotation: 1, edges: { '0,0,0:N': 'window' }, glass: { '0,0,0:N': true } },
  ] as unknown as MapDocument['classicStructure']['tiles'];
  const block = (id: string, position: [number, number, number], size: [number, number, number], yaw = 0, material: string | null = null): MapEntity => ({ id, kind: 'block', position, size, yaw, material, tint: null, behaviour: 'solid' }) as unknown as MapEntity;
  const prop = (id: string, model: string, position: [number, number, number], yaw = 0): MapEntity => ({ id, kind: 'prop', model, position, yaw, scale: 1, solid: true }) as unknown as MapEntity;
  let doc: MapDocument = {
    ...d,
    classicStructure: { ...d.classicStructure, tiles },
    entities: [
      ...d.entities,
      block('blk_a', [14, 0, 10], [4, 1, 2], 0.4, 'core.pbr_brick_red'),
      block('blk_b', [18, 0, 10], [4, 3, 0.4], 0, 'core.pbr_brick_red'),
      block('blk_c', [18, 3, 10], [4, 0.3, 4]),
      prop('crate_a', 'prop.crate_large', [-10, 0, -6]),
      prop('crate_b', 'prop.crate_large', [-10, 1, -6], 0.3),
      prop('crate_c', 'prop.crate_large', [30, 0, 30], 1),
    ],
    terrain,
    bounds: { min: [-96, -96], max: [96, 96], style: 'invisible', height: 8 },
    paths: [
      { id: 'walk', points: [[-90, 0, -60], [0, 0, -56], [90, 0, -64]], closed: false, uses: ['road'], width: 3, style: 'cobble', lay: true },
      { id: 'road', points: [[-90, 0, 82], [0, 0, 80], [90, 0, 84]], closed: false, uses: ['road'], width: 6, style: 'asphalt', lay: true },
    ],
    setPieces: [
      { id: 'dorm_one', piece: 'setpiece.dorm_bay', x: 4, y: 4, z: 0, rotation: 0, mirror: false },
      { id: 'dorm_two', piece: 'setpiece.dorm_bay', x: 5, y: 4, z: 0, rotation: 0, mirror: false },
      { id: 'locker', piece: 'setpiece.pool_locker_wing', x: -6, y: -3, z: 0, rotation: 0, mirror: false },
    ],
    setPieceDefs: [house()],
  };
  for (const [x, y] of [[-4, 6], [3, -3], [8, -2], [-8, 3]] as const) {
    doc = applyCommand(doc, ok(placeStructureCommand(doc, doc.setPieceDefs![0]!, { x, y, rotation: 0, seat: { mode: 'snap', at: 'average' }, ground: 'fit' }, lib)).command);
  }
  return doc;
}
const piece = (doc: MapDocument, id: string): SetPiecePlacement => doc.setPieces!.find((p) => p.id === id)!;
const update = (doc: MapDocument, id: string, change: Partial<SetPiecePlacement>): EditCommand => ({ kind: 'updateSetPieces', before: [piece(doc, id)], after: [{ ...piece(doc, id), ...change }] });
/** The house saved from the designer with a basement, a door and a room upstairs: every copy of it changes. */
const save = (doc: MapDocument): EditCommand =>
  saveStructureCommand(
    doc,
    { building: { roof: 'flat', storeys: [{ z: -1, bays: ['0,0'] }, { z: 0, bays: ['0,0'], edges: { '0,0:S': 'door' } }, { z: 1, bays: ['0,0'], edges: { '0,0:N': 'window' } }] } },
    { id: 'local.house', displayName: 'House', prev: doc.setPieceDefs![0]! as Built, moved: [0, 0] },
  ).command;
const aHouse = (doc: MapDocument): string => doc.setPieces!.find((p) => p.piece === 'local.house')!.id;

/** One view through a run of steps, each compared with a fresh view of the map as it is then. */
async function run(steps: [string, (h: EditHistory, show: Show) => Show | void][]): Promise<void> {
  const h = new EditHistory(campus());
  let show: Show = { level: 0, showAll: false };
  const view = newView();
  await draw(view, h.doc, show);
  for (const [name, step] of steps) {
    show = step(h, show) ?? show;
    await draw(view, h.doc, show);
    const fresh = newView();
    await draw(fresh, h.doc, show);
    expect(shown(view), name).toEqual(shown(fresh));
  }
}

describe('the view after edits is what a fresh view draws', () => {
  it('a set piece moved, turned, deleted; each undone and done again', () =>
    run([
      ['move', (h) => h.execute('Move', update(h.doc, 'locker', { x: -5 }))],
      ['undo the move', (h) => void h.undo()],
      ['redo the move', (h) => void h.redo()],
      ['turn', (h) => h.execute('Turn', update(h.doc, 'locker', { rotation: 1 }))],
      ['undo the turn', (h) => void h.undo()],
      ['delete', (h) => h.execute('Delete', { kind: 'removeSetPieces', setPieces: [piece(h.doc, 'locker')] })],
      ['undo the delete', (h) => void h.undo()],
      ['redo the delete', (h) => void h.redo()],
    ]), 120_000);

  it('a structure saved with its linked copies, undone and done again; a copy moved, turned and deleted', () =>
    run([
      ['save', (h) => h.execute('Save', save(h.doc))],
      ['undo the save', (h) => void h.undo()],
      ['redo the save', (h) => void h.redo()],
      ['move a copy', (h) => h.execute('Move', update(h.doc, aHouse(h.doc), { x: -3 }))],
      ['turn it', (h) => h.execute('Turn', update(h.doc, aHouse(h.doc), { rotation: 1 }))],
      ['delete it', (h) => h.execute('Delete', { kind: 'removeSetPieces', setPieces: [piece(h.doc, aHouse(h.doc))] })],
      ['undo the delete', (h) => void h.undo()],
    ]), 120_000);

  it('a style changed, a level changed, every level shown, a copy edited in place', () =>
    run([
      ["one copy's style", (h) => h.execute('Style', update(h.doc, aHouse(h.doc), { pack: 'collegiate' }))],
      ["a set piece's style", (h) => h.execute('Style', update(h.doc, 'dorm_one', { pack: 'gothic' }))],
      ['undo it', (h) => void h.undo()],
      ['up a level', () => ({ level: 1, showAll: false })],
      ['an edit there', (h) => h.execute('Move', update(h.doc, 'dorm_two', { x: 6 }))],
      ['below ground', () => ({ level: -1, showAll: false })],
      ['a save there', (h) => h.execute('Save', save(h.doc))],
      ['back at ground', () => ({ level: 0, showAll: false })],
      ['every level', () => ({ level: 0, showAll: true })],
      ['an edit with every level', (h) => h.execute('Move', update(h.doc, 'dorm_two', { x: 5 }))],
      ['one level again', () => ({ level: 0, showAll: false })],
      ['a copy edited in place', (h) => ({ level: 0, showAll: false, inPlace: aHouse(h.doc) })],
      ['an edit in place', (h, show) => (h.undo(), show)],
      ['done editing in place', () => ({ level: 0, showAll: false })],
    ]), 180_000);
});
