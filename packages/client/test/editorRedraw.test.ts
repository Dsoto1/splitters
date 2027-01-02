// MapMaker's redraw after an edit (EditorView.setMap; docs/perf/2026-12-22-mapmaker-save.md): whatever edits came
// before, the view shows exactly what a fresh one shows of the same map, and only what the edit changed is made again.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import type { PointLight } from '@babylonjs/core/Lights/pointLight';
import { InternalTexture, InternalTextureSource } from '@babylonjs/core/Materials/Textures/internalTexture';
import { AssetContainer } from '@babylonjs/core/assetContainer';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import type { Material } from '@babylonjs/core/Materials/material';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Logger } from '@babylonjs/core/Misc/logger';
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
  mapAsPlayed,
  newMapDocument,
  newTerrain,
  placeStructureCommand,
  saveStructureCommand,
  setPathsCommand,
  setThemeCommand,
  withPathPoint,
  type BuildingData,
  type EditCommand,
  type MapDocument,
  type MapEntity,
  type MapPath,
  type SetPieceDefinition,
  type SetPiecePlacement,
  type WorldBox,
} from '@tiletrigger/shared';
import type { ScenarioVisuals } from '../src/game/scenarioVisuals.ts';
import { handLevel } from '../src/levelDrawing.ts';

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
// (A match's view asks the page for its size and hangs a test's switch on it.)
const noQuery = { matches: false, addEventListener: () => undefined, removeEventListener: () => undefined };
vi.stubGlobal('window', { devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720, location: { search: '', href: 'http://localhost/' }, addEventListener: () => undefined, removeEventListener: () => undefined, matchMedia: () => noQuery, setTimeout, clearTimeout });
// (The built-in maps' index is made by the client's build.)
vi.mock('../src/mapIndex.ts', () => ({ MAP_INDEX: [], loadBuiltInMap: async () => null, isBuiltInMap: () => false }));
vi.mock('../src/publishedMaps.ts', () => ({ publishedMaps: async () => new Map(), builtInNewerThanPublished: async () => false }));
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
const { STARTER_TERRAIN, starterMap } = await import('../src/editor/newMapSetup.ts');
const { GameView } = await import('../src/game/view.ts');
const { MapStyler } = await import('../src/mapMeshes.ts');
type View = InstanceType<typeof EditorView>;

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
/**
 * Node's engine says it has no clustered lights, and a view without them has no lamps at all: this one says it has, so
 * the view keeps its lamps in Babylon's own container (scenarioVisuals.ts), as in a browser.
 */
const newView = (): View => {
  const engine = new NullEngine();
  Object.assign(engine.getCaps(), { texelFetch: true, colorBufferFloat: true, blendFloat: true, shaderFloatPrecision: 23 });
  Object.assign(engine, { _webGLVersion: 2, createRawTexture: () => new InternalTexture(engine, InternalTextureSource.Raw), updateRawTexture: () => undefined });
  engines.push(engine);
  return new EditorView(engine);
};
/** The lamps in a view's container. */
const lamps = (view: View) => ((view as unknown as { scenario: ScenarioVisuals }).scenario.lightContainer?.lights ?? []) as readonly PointLight[];

const lib = builtInSetPieces();
/** What the view is asked to show (the level strip, Show all levels, Edit in place). */
interface Show {
  level: number;
  showAll: boolean;
  /** Edit in place: the copy being edited (every other box half see-through). */
  inPlace?: string;
  /** The outliner's eye: the thing it hides. */
  eye?: string;
}

const settle = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0));
};
/** Draw `doc` as MapMaker does after an edit (EditorApp.refresh), its models and plants in. */
async function draw(view: View, doc: MapDocument, show: Show): Promise<void> {
  const map = expandSetPieces(doc, lib).map;
  const mine = `sp_${show.inPlace ?? ''}_`;
  view.seeThrough = show.inPlace ? (b) => !b.sourceId.startsWith(mine) : null;
  view.seeThroughKey = show.inPlace ?? '';
  view.deckLevels = deckPartLevels(doc);
  view.outlinerHidden = (id) => id === show.eye;
  view.setMap(map, show.level, show.showAll, buildMapGeometry(map));
  await settle();
}
/**
 * A Test from MapMaker (EditorApp.test): the map as played, its parts the document's own, drawn by a match's own view on
 * the same engine from the faces MapMaker hands over, until the match is over and its scene goes.
 */
async function playTest(view: View, doc: MapDocument): Promise<number> {
  const played = mapAsPlayed(doc);
  handLevel(null);
  const game = new GameView(view.scene.getEngine());
  game.buildMap(played, buildMapGeometry(played));
  await settle();
  const meshes = game.scene.meshes.length;
  game.dispose();
  return meshes;
}

const hash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h;
};
const r3 = (v: number) => Math.round(v * 1e3) / 1e3 + 0;
/** A material: its name, or its colours where the name is a number or chance (the parts of lamps, doors, switches). */
const look = (m: Material | null): string => (m instanceof StandardMaterial && /^sc(mat|own)_/.test(m.name) ? `${[m.diffuseColor, m.specularColor, m.emissiveColor].map((c) => c.toHexString()).join(' ')} ${m.alpha}` : (m?.name ?? ''));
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
  const name = m.name.replace(/^(glass_panes|glass_bars|backdrop_blocks_-?\d+_-?\d+)_\d+$/, '$1');
  return `${name}|${look(m.material)}|${r3(m.visibility)}|${m.computeWorldMatrix(true).asArray().map(r3).join(',')}|${n}|${idx.length}|${sum}|${area.toFixed(1)}|${own}`;
}
/** A lamp as it lights the map: where, how far, how bright, in which colour. */
function lampShape(l: PointLight): string {
  l.parent?.computeWorldMatrix(true);
  l.computeTransformedInformation();
  return `lamp|${l.transformedPosition.asArray().map(r3).join(',')}|${r3(l.range)}|${r3(l.intensity)}|${l.diffuse.toHexString()}`;
}
/**
 * Every mesh the view shows, as text (what is switched off, such as the markers kept for an undo, left out, and the
 * double that stands in for a new ground until its pictures are in: they never are, here), and every lamp in its
 * container, switched off or not: the container never asks, and lights the map with it.
 */
const shown = (view: View): string[] => [...view.scene.meshes.filter((m) => m.isEnabled() && m.getTotalVertices() > 0 && !m.name.includes('_terrainwait_')).map(shape), ...lamps(view).map(lampShape)].sort();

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

const pathOf = (id: string, points: [number, number][], style: MapPath['style'], width: number): MapPath => ({ id, points: points.map(([x, z]) => [x, 0, z]), closed: false, uses: ['road'], width, style, lay: true });
/** A street and a trail that end on the campus's road, and a path that goes on from its walk. */
const morePaths = (paths: readonly MapPath[]): MapPath[] => [...paths, pathOf('street', [[60, 40], [62, 80]], 'asphalt', 6), pathOf('trail', [[20, 44], [24, 79]], 'dirt', 3), pathOf('on', [[-90, -60], [-92, -34]], 'cobble', 3)];
const editPaths = (doc: MapDocument, edit: (paths: readonly MapPath[]) => MapPath[]): EditCommand => ok(setPathsCommand(doc, edit(doc.paths!)));
/** One of a path's points put elsewhere, as the Paths tool does (`k` -1: its last). */
const pathPoint = (doc: MapDocument, id: string, k: number, x: number, z: number): EditCommand => editPaths(doc, (l) => l.map((p) => (p.id === id ? withPathPoint(p, k < 0 ? p.points.length - 1 : k, [x, 0, z]) : p)));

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

  it('paths put on the road and by one another, an end moved, the road bent under them, one wider, one gone; undone and done again; the road a race track, whose kerbs stop where they come in', () =>
    run([
      ['three more', (h) => h.execute('Paths', editPaths(h.doc, morePaths))],
      ["the trail's end along the road", (h) => h.execute('Move', pathPoint(h.doc, 'trail', -1, 36, 79))],
      ['undone', (h) => void h.undo()],
      ["the trail's far end by the street's", (h) => h.execute('Move', pathPoint(h.doc, 'trail', 0, 59, 39))],
      ['the road bent', (h) => h.execute('Move', pathPoint(h.doc, 'road', 1, 0, 74))],
      ['the street wider', (h) => h.execute('Width', editPaths(h.doc, (l) => l.map((p) => (p.id === 'street' ? { ...p, width: 9 } : p))))],
      ['the street gone', (h) => h.execute('Delete', editPaths(h.doc, (l) => l.filter((p) => p.id !== 'street')))],
      ['back again', (h) => void h.undo()],
      ['the road a race track', (h) => h.execute('Race', editPaths(h.doc, (l) => l.map((p) => (p.id === 'road' ? { ...p, uses: ['road', 'race'] } : p))))],
      ["the trail's end along it", (h) => h.execute('Move', pathPoint(h.doc, 'trail', -1, 30, 74))],
    ]), 180_000);

  it('from the level below: a long house over it turned about its middle; the wash on the floor being edited turns with it', () => {
    const building: BuildingData = { roof: 'flat', rev: 1, storeys: [{ z: 0, bays: [0, 1, 2, 3, 4, 5].flatMap((x) => [`${x},0`, `${x},1`]) }] };
    const long = { ...buildingDefinition('local.long', 'Long house', building), category: 'My structures', building } as Built;
    const its = (doc: MapDocument) => doc.setPieces!.find((p) => p.piece === 'local.long')!;
    const turn = (rotation: 0 | 1, x: number, y: number) => (h: EditHistory) => h.execute('Turn', update(h.doc, its(h.doc).id, { rotation, x, y }));
    return run([
      ['a long house', (h) => (h.execute('Structure', { kind: 'setSetPieceDefs', before: h.doc.setPieceDefs!, after: [...h.doc.setPieceDefs!, long] }), h.execute('Place', ok(placeStructureCommand(h.doc, long, { x: 8, y: 6, rotation: 0, seat: { mode: 'snap', at: 'average' }, ground: 'fit' }, lib)).command), { level: -1, showAll: false })],
      ['turned about its middle', turn(1, 9, 7)],
      ['turned back', turn(0, 8, 6)],
    ]);
  }, 120_000);

  it('from the level below: a wall over it moved 12 m along and 7 m across; its outline goes with it', () => {
    const move = (dx: number, dz: number) => (h: EditHistory) => {
      const e = h.doc.entities.find((x) => x.id === 'blk_b')! as MapEntity & { position: [number, number, number] };
      h.execute('Move', { kind: 'updateEntities', before: [e], after: [{ ...e, position: [e.position[0] + dx, e.position[1], e.position[2] + dz] } as MapEntity] });
    };
    return run([
      ['below ground', () => ({ level: -1, showAll: false })],
      ['moved', move(12, -7)],
      ['undone', (h) => void h.undo()],
      ['moved by half', move(6, -3.5)],
    ]);
  }, 120_000);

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

/**
 * A road through a buried road tunnel ends at its mouths (map/pathTunnels.ts), and those move with the tunnel's tiles:
 * the ground's heights often stay as they are, only what is cut out of it changes.
 */
describe('what the rooms are painted, as they come, go and are painted over', () => {
  const room = (doc: MapDocument, id: string) => doc.classicStructure.tiles.find((t) => t.id === id)!;
  const paint = (walls: string, floor = 'core.concrete') => ({ walls: { material: walls, tint: null }, floor: { material: floor, tint: null } });
  const painted = (doc: MapDocument, id: string, walls: string): EditCommand => ({ kind: 'updateTiles', before: [room(doc, id)], after: [{ ...room(doc, id), surfaces: paint(walls) }] });
  const gone = (doc: MapDocument, id: string): EditCommand => ({ kind: 'removeSetPieces', setPieces: [piece(doc, id)] });

  it('a room painted; a set piece with rooms put in, taken out, and in the same step as a room is painted; each undone and done again', () =>
    run([
      ['paint', (h) => h.execute('Paint', painted(h.doc, 'room_a', 'core.red_brick'))],
      ['undo the paint', (h) => void h.undo()],
      ['redo the paint', (h) => void h.redo()],
      ['a set piece out', (h) => h.execute('Delete', gone(h.doc, 'dorm_one'))],
      ['and in again', (h) => void h.undo()],
      ['and out', (h) => void h.redo()],
      ['another out, and a room painted over with it', (h) => h.execute('Both', { kind: 'batch', commands: [gone(h.doc, 'dorm_two'), painted(h.doc, 'room_c', 'core.oak_planks')] })],
      ['both undone', (h) => void h.undo()],
      ['both done again', (h) => void h.redo()],
      ['the paint gone', (h) => h.execute('Plain', { kind: 'updateTiles', before: [room(h.doc, 'room_a')], after: [{ ...room(h.doc, 'room_a'), surfaces: undefined }] })],
    ]), 120_000);

  it('a room in the very place of another, painted otherwise: under a name of its own, and under the same name in two steps', () =>
    run([
      ['paint', (h) => h.execute('Paint', painted(h.doc, 'room_c', 'core.red_brick'))],
      ['swapped for one painted otherwise', (h) => h.execute('Swap', { kind: 'batch', commands: [{ kind: 'removeTiles', tiles: [room(h.doc, 'room_c')] }, { kind: 'addTiles', tiles: [{ ...room(h.doc, 'room_c'), id: 'room_d', surfaces: paint('core.oak_planks', 'core.red_brick') }] }] })],
      ['undone', (h) => void h.undo()],
      ['taken away', (h) => h.execute('Delete', { kind: 'removeTiles', tiles: [room(h.doc, 'room_c')] })],
      ['put back, painted otherwise', (h) => h.execute('Place', { kind: 'addTiles', tiles: [{ ...room(campus(), 'room_c'), surfaces: paint('core.oak_planks') }] })],
    ]), 120_000);
});

describe('a road through a tunnel, as the tunnel is edited', () => {
  /** An 8 m hill, a road through it (laid into the ground or not) in a tunnel over cells -3 to 2 (8 m each), and a road up on it. */
  const hill = (lay: boolean): MapDocument => {
    const d = newMapDocument('Tunnel');
    const terrain = newTerrain(160, 2);
    terrain.heights.fill(800);
    const path = (id: string, points: [number, number, number][], lay: boolean) => ({ id, points, closed: false, uses: ['road'], width: 6, style: 'asphalt', lay });
    return {
      ...d,
      terrain,
      paths: [path('road', [[0, 0, -60], [0, 0, 60]], lay), path('over', [[-60, 8, 40], [60, 8, 40]], true)] as MapDocument['paths'],
      classicStructure: { ...d.classicStructure, tiles: tunnel(-3, 2) },
    };
  };
  const tunnel = (south: number, north: number) =>
    Array.from({ length: north - south + 1 }, (_, i) => ({ id: `tile_${i}`, tile: `core.tunnel_road_wide_${i && south + i !== north ? 'straight' : 'portal'}`, x: 0, y: south + i, z: 0, rotation: south + i === north ? 2 : 0 }) as MapDocument['classicStructure']['tiles'][number]);
  /** Where the road is drawn along it: [from, to] for each stretch. */
  const stretches = (view: View): number[][] => {
    const m = view.scene.meshes.find((x) => x.name === 'edpath_road')!;
    const at = m.getVerticesData('position') ?? [];
    const rows = [...new Set(Array.from({ length: at.length / 3 }, (_, i) => Math.round(at[i * 3 + 2]! * 100) / 100))].sort((a, b) => a - b);
    const out: number[][] = [];
    for (const z of rows) out.length && z - out[out.length - 1]![1]! < 4 ? (out[out.length - 1]![1] = z) : out.push([z, z]);
    return out;
  };

  it.each([true, false])('moved, a piece out of its middle, its far end off, all of it gone, each undone: the road ends where the tunnel does (laid into the ground: %s)', async (lay) => {
    const h = new EditHistory(hill(lay));
    const view = newView();
    const ground: Show = { level: 0, showAll: false };
    await draw(view, h.doc, ground);
    expect(stretches(view)).toEqual([[-60, -28], [20, 60]]);
    const tiles = () => h.doc.classicStructure.tiles;
    const steps: [string, () => void, number[][]][] = [
      ['one cell on', () => h.execute('Move', { kind: 'updateTiles', before: tiles(), after: tiles().map((x) => ({ ...x, y: x.y + 1 })) }), [[-60, -20], [28, 60]]],
      ['undone', () => void h.undo(), [[-60, -28], [20, 60]]],
      // (Under a road that isn't laid no height changes here, only what is cut out of the ground.)
      ['a piece taken out of its middle', () => h.execute('Delete', { kind: 'removeTiles', tiles: tiles().slice(2, 3) }), [[-60, -28], [-12, -4], [20, 60]]],
      ['undone too', () => void h.undo(), [[-60, -28], [20, 60]]],
      ['its far end taken off', () => h.execute('Delete', { kind: 'removeTiles', tiles: tiles().slice(-2) }), [[-60, -28], [4, 60]]],
      ['undone again', () => void h.undo(), [[-60, -28], [20, 60]]],
      ['all of it gone', () => h.execute('Delete', { kind: 'removeTiles', tiles: tiles() }), [[-60, 60]]],
      ['and back', () => void h.undo(), [[-60, -28], [20, 60]]],
    ];
    for (const [name, step, want] of steps) {
      step();
      await draw(view, h.doc, ground);
      expect(stretches(view), name).toEqual(want);
      const fresh = newView();
      await draw(fresh, h.doc, ground);
      expect(shown(view), name).toEqual(shown(fresh));
    }
  }, 120_000);
});

describe('what a thing is drawn from', () => {
  const thing = (e: object): MapEntity => ({ yaw: 0, ...e }) as unknown as MapEntity;
  const things = [
    thing({ id: 'cover', kind: 'block', position: [12, 0, 22], size: [2, 1, 2], material: null, tint: null, behaviour: 'breakable' }),
    thing({ id: 'lamp', kind: 'light', position: [16, 2.4, 22], color: '#fff1d6', intensity: 1, range: 10, fixture: 'bulb' }),
    thing({ id: 'gate_in', kind: 'portal', position: [20, 0, 22], size: [2.4, 3.2], pair: 'p', startEnabled: true, swirl: 'painted', color: '#ff8030' }),
    thing({ id: 'gate_out', kind: 'portal', position: [26, 0, 22], size: [2.4, 3.2], pair: 'p', startEnabled: true, swirl: 'painted', color: '#ff8030' }),
  ];
  const side = (id: string, color: string) => ({ id, name: id, color, relations: {} });
  const change = (id: string, to: object) => (h: EditHistory) => {
    const e = h.doc.entities.find((x) => x.id === id)!;
    h.execute('Change', { kind: 'updateEntities', before: [e], after: [{ ...e, ...to } as MapEntity] });
  };

  it('a breakable block with no material of its own takes the Structure theme; a light and a portal show their own colour as it changes', () =>
    run([
      ['placed', (h) => h.execute('Place', { kind: 'addEntities', entities: things })],
      ['another theme', (h) => h.execute('Theme', setThemeCommand(h.doc, 'core.factory'))],
      ['undone', (h) => void h.undo()],
      ['done again', (h) => void h.redo()],
      ["the light's colour", change('lamp', { color: '#3060ff' })],
      ["a portal's colour", change('gate_in', { color: '#30ff60' })],
    ]), 120_000);

  it("a side's vehicle is drawn again when the side's colour changes, and nothing else is", async () => {
    const d = newMapDocument('Sides');
    const h = new EditHistory({
      ...d,
      factions: [side('red', '#d04a3a'), side('blue', '#3a6ad0')],
      entities: [
        ...d.entities,
        thing({ id: 'ours', kind: 'mount', model: 'troop_buggy', position: [10, 0, 0], faction: 'red', respawnSeconds: 20 }),
        thing({ id: 'theirs', kind: 'mount', model: 'troop_buggy', position: [16, 0, 0], faction: 'blue', respawnSeconds: 20 }),
        thing({ id: 'nobodys', kind: 'mount', model: 'troop_buggy', position: [22, 0, 0], faction: null, respawnSeconds: 20 }),
      ],
    } as MapDocument);
    const view = newView();
    await draw(view, h.doc, { level: 0, showAll: false });
    const before = view.redraws.nodes;
    h.execute('Colour', { kind: 'setFactions', before: h.doc.factions, after: [side('red', '#20c060'), h.doc.factions[1]!] });
    await draw(view, h.doc, { level: 0, showAll: false });
    expect(view.redraws.nodes - before).toBe(1);
  }, 60_000);
});

/**
 * A lamp lights the map from Babylon's container, which never asks whether its fixture is switched off, so one kept for
 * an undo went on shining (until 2026-12-23: a lamp turned down lit its room with the old light and the new). Each step
 * is compared with a fresh view, lamps too (`shown`). Without the fix all of these fail but "tells no mesh", which holds
 * the price down, and so do five of the runs above.
 */
describe("the map's things, asked for right after the map (EditorApp.refresh)", () => {
  it('are not gone through again with the same selection, and are with another, or when something else asks', async () => {
    const view = newView();
    const d = campus();
    const lamp = { id: 'lamp', kind: 'light', position: [16, 2.4, 22], color: '#fff1d6', intensity: 1, range: 10, fixture: 'bulb' } as unknown as MapEntity;
    const doc: MapDocument = { ...d, entities: [...d.entities, lamp] };
    const map = expandSetPieces(doc, lib).map;
    await draw(view, doc, { level: 0, showAll: false });
    const hidden = vi.fn(() => false);
    view.outlinerHidden = hidden;
    const asked = (selected: readonly string[], afterMap?: boolean): number => {
      hidden.mockClear();
      view.setEntities(map, 0, false, new Set(selected), afterMap);
      return hidden.mock.calls.length;
    };
    view.setMap(map, 0, false, buildMapGeometry(map));
    expect(asked([], true), 'the same selection').toBe(0);
    expect(asked([], true), 'a second time, no map drawn since').toBeGreaterThan(0);
    view.setMap(map, 0, false, buildMapGeometry(map));
    expect(asked(['lamp'], true), 'another selection').toBeGreaterThan(0);
    view.setMap(map, 0, false, buildMapGeometry(map));
    expect(asked(['lamp'], true), 'the one the map was drawn with').toBe(0);
    view.setMap(map, 0, false, buildMapGeometry(map));
    expect(asked(['lamp']), 'not right after the map').toBeGreaterThan(0);
  });
});

describe('a lamp kept for an undo gives no light', () => {
  const light = (e: object) => ({ kind: 'light', yaw: 0, color: '#fff1d6', intensity: 0.8, range: 10, fixture: 'ceiling', ...e });
  const place = (h: EditHistory) =>
    h.execute('Place', {
      kind: 'addEntities',
      entities: [
        // (In a room of two storeys, over it, under it, and in the open.)
        light({ id: 'lamp', position: [4, 3.3, 4] }),
        light({ id: 'lamp_up', position: [4, 7.3, 4] }),
        light({ id: 'lamp_down', position: [4, -0.9, 4], fixture: 'bulb' }),
        light({ id: 'lamp_out', position: [16, 2.4, 22], fixture: 'bulb' }),
      ] as unknown as MapEntity[],
    });
  const its = (h: EditHistory) => h.doc.entities.find((e) => e.id === 'lamp')!;
  const change = (to: object) => (h: EditHistory) => h.execute('Change', { kind: 'updateEntities', before: [its(h)], after: [{ ...its(h), ...to } as MapEntity] });
  const undo = (h: EditHistory) => void h.undo();
  const redo = (h: EditHistory) => void h.redo();
  const at = (level: number, showAll = false, eye?: string) => () => ({ level, showAll, eye });
  const ground: Show = { level: 0, showAll: false };
  /** A view of the campus with the lamps. */
  const lit = async () => {
    const h = new EditHistory(campus());
    place(h);
    const view = newView();
    await draw(view, h.doc, ground);
    return { h, view };
  };

  it('turned down, another colour, switched off; each undone and done again', () =>
    run([
      ['placed', place],
      ['turned down', change({ intensity: 0.2 })],
      ['undone', undo],
      ['done again', redo],
      ['another colour', change({ color: '#3060ff' })],
      ['undone', undo],
      ['switched off', change({ off: true })],
      ['undone', undo],
      ['and the first', undo],
    ]), 120_000);

  it('deleted; undone and done again', () =>
    run([
      ['placed', place],
      ['deleted', (h) => h.execute('Delete', { kind: 'removeEntities', entities: [its(h)] })],
      ['undone', undo],
      ['done again', redo],
      ['undone again', undo],
    ]), 120_000);

  it('on another level, and back', () =>
    run([
      ['placed', place],
      ['below ground', at(-1)],
      ['back at Ground', at(0)],
      ['up a level', at(1)],
      ['every level', at(0, true)],
      ['one level again', at(0)],
      ['turned down there', change({ intensity: 0.2 })],
      ['below ground again', at(-1)],
      ['undone from there', undo],
      ['back at Ground again', at(0)],
    ]), 120_000);

  it("hidden by the outliner's eye, and shown again", () =>
    run([
      ['placed', place],
      ['the eye', at(0, false, 'lamp')],
      ['shown again', at(0)],
    ]), 120_000);

  it("in a structure saved with its linked copies; undone and done again, each copy's lamp comes back once", () => {
    const saved = (...things: object[]) => (h: EditHistory) => {
      const prev = h.doc.setPieceDefs![0]! as Built;
      h.execute('Save', saveStructureCommand(h.doc, { building: { ...prev.building, things: things as BuildingData['things'] } }, { id: prev.id, displayName: prev.displayName, prev, moved: [0, 0] }).command);
    };
    return run([
      ['a lamp in it', saved(light({ position: [2, 3, 2] }))],
      ['turned down', saved(light({ position: [2, 3, 2], intensity: 0.2 }))],
      ['undone', undo],
      ['done again', redo],
      ['taken out', saved()],
      ['undone', undo],
      ['done again', redo],
    ]);
  }, 120_000);

  it('of a map left for another (a structure being designed), and back', async () => {
    const { h, view } = await lit();
    for (const doc of [newMapDocument('Another'), h.doc]) {
      await draw(view, doc, ground);
      const fresh = newView();
      await draw(fresh, doc, ground);
      expect(shown(view), doc.metadata.name).toEqual(shown(fresh));
    }
  }, 120_000);

  it('however long a slider is dragged: what is let go leaves nothing in the lights, nor in the scene', async () => {
    const { h, view } = await lit();
    const held = () => [lamps(view).length, view.scene.lights.length];
    const before = held();
    for (let i = 1; i <= 12; i++) {
      change({ intensity: 0.8 - i / 20 })(h);
      await draw(view, h.doc, ground);
      expect(held(), `after ${i} steps`).toEqual(before);
    }
  }, 120_000);

  it('going and coming back it tells no mesh that its lights changed (9 ms a lamp on St. Jasper\'s, and a shader asked for again)', async () => {
    const { h, view } = await lit();
    const below: Show = { level: -1, showAll: false };
    // (Every lamp of both levels made once, then kept.)
    for (const show of [below, ground]) await draw(view, h.doc, show);
    const box = view.scene.meshes.find((m) => m.name === 'backdrop_floor') ?? view.scene.meshes[0]!;
    const told = vi.spyOn(box, '_markSubMeshesAsLightDirty');
    for (const show of [below, ground]) await draw(view, h.doc, show);
    expect(box.isDisposed(), 'the mesh asked stays').toBe(false);
    expect(told).not.toHaveBeenCalled();
  }, 120_000);

  it('nor does a lamp made anew (some 25 ms each on St. Jasper\'s, 1.6 of the 4.2 s of a change of level): the map\'s meshes hear of the first, whose container lights them, and of none after it', async () => {
    const h = new EditHistory(campus());
    const view = newView();
    await draw(view, h.doc, ground);
    const map = view.scene.meshes.filter((m) => m.isEnabled() && m.getTotalVertices() > 0);
    const heard = () => map.filter((m) => !m.isDisposed() && m.lightSources.includes((view as unknown as { scenario: ScenarioVisuals }).scenario.lightContainer!)).length;
    place(h);
    await draw(view, h.doc, ground);
    expect(heard(), 'the container lights the map').toBeGreaterThan(10);
    const box = map.find((m) => m.name === 'backdrop_floor') ?? map[0]!;
    const told = vi.spyOn(box, '_markSubMeshesAsLightDirty');
    const [lamps0, lights0] = [lamps(view).length, view.scene.lights.length];
    for (let i = 1; i <= 3; i++) {
      h.execute('One more', { kind: 'addEntities', entities: [light({ id: `more_${i}`, position: [4 + i, 3.3, 4] }) as unknown as MapEntity] });
      change({ intensity: 0.8 - i / 10 })(h);
      await draw(view, h.doc, ground);
    }
    expect(box.isDisposed(), 'the mesh asked stays').toBe(false);
    expect(told).not.toHaveBeenCalled();
    // They shine all the same, their fixtures stand in the scene, and nothing is left among the scene's own lights.
    expect([lamps(view).length, view.scene.lights.length]).toEqual([lamps0 + 3, lights0]);
    const fresh = newView();
    await draw(fresh, h.doc, ground);
    expect(shown(view)).toEqual(shown(fresh));
  }, 120_000);

  it('switched off in the View menu it shines on, as it always has: the menu hides its fixture, not its light', async () => {
    const { h, view } = await lit();
    const shine = async (show: Show) => (await draw(view, h.doc, show), lamps(view).map(lampShape).sort());
    const before = await shine(ground);
    view.hiddenLayers.add('logic');
    expect(await shine(ground), 'its layer hidden').toEqual(before);
    await shine({ level: -1, showAll: false });
    expect(await shine(ground), 'back from another level').toEqual(before);
  }, 120_000);
});

/**
 * A tool's preview is only put away, not thrown away, as the pointer leaves the map or another tool is taken; its lamp
 * shone on where it was last (until 2026-12-23, LAMP-PREVIEW: a hall in a slightly wrong light).
 */
describe("a preview's lamp lights only while the preview is shown", () => {
  const lamp = (at: number, e: object = {}) => ({ id: 'new', kind: 'light', position: [at, 3.3, 4], yaw: 0, color: '#fff1d6', intensity: 0.8, range: 10, fixture: 'ceiling', ...e }) as unknown as MapEntity;
  /** How far east a lamp stands (worked out from its topmost parent down, as a frame drawn does it). */
  const east = (l: PointLight): number => {
    const over: TransformNode[] = [];
    for (let n = l.parent as TransformNode | null; n; n = n.parent as TransformNode | null) over.unshift(n);
    for (const n of over) n.computeWorldMatrix(true);
    l.computeTransformedInformation();
    return Math.round(l.transformedPosition.x);
  };
  /** Each step's lamps on top of the map's own, by how far east they stand. */
  const steps = async (tool: (view: View, doc: MapDocument, key: string | null, at: number) => void) => {
    const doc = campus();
    const view = newView();
    await draw(view, doc, { level: 0, showAll: false });
    const own = new Set(lamps(view));
    const inScene = view.scene.lights.length;
    const step = (what: string | null, act: () => void) => {
      act();
      expect(view.scene.lights.length, 'none is left to the scene').toBe(inScene);
      return [what, ...lamps(view).filter((l) => !own.has(l)).map(east)];
    };
    const show = (key: string | null, at = 0) => step(key, () => tool(view, doc, key, at));
    const photo = (on: boolean) => step(`photo ${on}`, () => view.photoMode(on));
    return [
      ...[show('first', 4), show('first', 8), show(null), show(null), show('first', 12), show('first', 12), show('another', 16), show(null), show('another', 20)],
      // (A picture of the map, for its thumbnail, is without them too; a tool may show its preview again meanwhile.)
      ...[photo(true), photo(false), photo(true), show('another', 24), photo(false), show(null), photo(true), photo(false), show('third', 28), show(null)],
    ];
  };
  const expected = [
    ...[['first', 4], ['first', 8], [null], [null], ['first', 12], ['first', 12], ['another', 16], [null], ['another', 20]],
    ...[['photo true'], ['photo false', 20], ['photo true'], ['another', 24], ['photo false', 24], [null], ['photo true'], ['photo false'], ['third', 28], [null]],
  ];

  it("the Light tool's", async () => {
    expect(await steps((view, doc, key, at) => view.setEntityGhost(doc, key, key ? [lamp(at)] : []))).toEqual(expected);
  }, 120_000);

  it('a set piece’s or a structure’s with a lamp in it', async () => {
    // (Moved by whole cells of 8 m, the lamp 4 m into its own.)
    const cell = (view: View, doc: MapDocument, key: string | null, at: number) => view.setPieceGhost(doc, key, () => ({ tiles: [], entities: [lamp(4)] }), key ? [(at - 4) / 8, 0, 0] : null, true, null);
    expect(await steps(cell)).toEqual(expected);
  }, 120_000);
});

describe('with the levels above hidden', () => {
  /** Whether the level being edited draws a wall's street side (facing south) solid at a point on it: not see-through, no hole. */
  const solidAt = (view: View, [x, y, z]: readonly [number, number, number]): boolean =>
    view.scene.meshes.some((m) => {
      const at = /^edmap(?!dim)/.test(m.name) && m.isEnabled() && m.visibility === 1 ? m.getVerticesData('position') : null;
      const idx = m.getIndices() ?? [];
      if (at)
        for (let i = 0; i < idx.length; i += 3) {
          const t = [0, 1, 2].map((k) => idx[i + k]! * 3);
          if (t.some((c) => Math.abs(at[c + 2]! - z) > 0.01)) continue;
          // (Inside the triangle: on the same side of all three edges.)
          const turns = t.map((a, k) => ((b) => (at[b]! - at[a]!) * (y - at[a + 1]!) - (at[b + 1]! - at[a + 1]!) * (x - at[a]!))(t[(k + 1) % 3]!));
          if (turns.every((v) => v >= 0) || turns.every((v) => v <= 0)) return true;
        }
      return false;
    });

  it('the wall over a window, a door and an arch is drawn with the storey it belongs to', async () => {
    const edges = { '0,0:S': 'window', '1,0:S': 'door', '2,0:S': 'arch' } as const;
    const building = { roof: 'flat', rev: 1, storeys: [0, 1].map((z) => ({ z, bays: ['0,0', '1,0', '2,0'], edges })) } as unknown as BuildingData;
    const def = { ...buildingDefinition('local.row', 'Row', building), category: 'My structures', building } as Built;
    const blank = newMapDocument('Storeys');
    const doc: MapDocument = { ...blank, classicStructure: { ...blank.classicStructure, tiles: [] }, terrain: null, setPieceDefs: [def], setPieces: [{ id: 'row', piece: def.id, x: 0, y: 0, z: 0, rotation: 0, mirror: false }] };
    const walls = expandSetPieces(doc, lib).map.entities.flatMap((e) => (e.kind === 'block' && e.doorways?.length ? [e] : []));
    expect(walls).toHaveLength(6);
    const view = newView();
    for (const level of [0, 1])
      for (const showAll of [false, true]) {
        await draw(view, doc, { level, showAll });
        const over = walls.filter((w) => Math.floor(w.position[1] / 4) === level).map((w) => solidAt(view, [w.position[0], w.position[1] + w.size[1] - 0.05, w.position[2] - w.size[2] / 2]));
        expect(over, `level ${level}, every level ${showAll ? 'shown' : 'not shown'}`).toEqual([true, true, true]);
      }
  });
});

/** The parts of the map as drawn, by their meshes' names. */
const PARTS: readonly (readonly [string, RegExp])[] = [
  ['ground', /^edmap_terrain(?!.*_cut$)/],
  ['cuts', /^edmap_terrain.*_cut$/],
  ['level', /^edmap(dim)?_/],
  ['around', /^(buildLimit|bounds|sceneryBand|edLabel_|edBayNames)/],
  ['plants', /^foliage_/],
  ['paths', /^(edpath|edroad|edguide)/],
];
/** How many meshes of each part a step makes. */
async function made(view: View, step: () => Promise<void>): Promise<Record<string, number>> {
  const n: Record<string, number> = {};
  const seen = view.scene.onNewMeshAddedObservable.add((m) => {
    const part = PARTS.find(([, re]) => re.test(m.name))?.[0] ?? 'things';
    n[part] = (n[part] ?? 0) + 1;
  });
  await step();
  view.scene.onNewMeshAddedObservable.remove(seen);
  return n;
}

describe('a Test and back', () => {
  it('leaves the view as a fresh one draws the map, round after round of an edit, its undo and a Test after each', async () => {
    const h = new EditHistory(campus());
    const show: Show = { level: 0, showAll: false };
    const view = newView();
    await draw(view, h.doc, show);
    const { scene } = view;
    const holds = () => ({ meshes: scene.meshes.length, nodes: scene.transformNodes.length, geometries: scene.geometries.length, materials: scene.materials.length, textures: scene.textures.length });
    const edits: [string, (doc: MapDocument) => EditCommand][] = [
      ['a save', save],
      ['a set piece moved', (doc) => update(doc, 'locker', { x: -5 })],
      ['a copy turned', (doc) => update(doc, aHouse(doc), { rotation: 1 })],
      ['a save again', save],
    ];
    for (const [name, edit] of edits) {
      h.execute(name, edit(h.doc));
      for (const undone of [false, true]) {
        const at = `${name}${undone ? ', undone' : ''}`;
        if (undone) h.undo();
        await draw(view, h.doc, show);
        const before = holds();
        expect(await playTest(view, h.doc), `${at}: the match drew the map`).toBeGreaterThan(50);
        const { things: _things, ...parts } = await made(view, () => draw(view, h.doc, show));
        expect(parts, `${at}: parts of the map made again on the way back`).toEqual({});
        expect(holds(), `${at}: what MapMaker's scene holds after the Test`).toEqual(before);
        const fresh = newView();
        await draw(fresh, h.doc, show);
        expect(shown(view), `${at}, a Test and back`).toEqual(shown(fresh));
      }
    }
  }, 240_000);
});

describe('only what an edit changed is made again', () => {
  const show: Show = { level: 0, showAll: false };
  /** A view of the campus after `first`, which is undone and done again; what each of the three made, and a fresh view. */
  const thrice = async (first: (doc: MapDocument) => EditCommand, name: string, start = campus()) => {
    const h = new EditHistory(start);
    const view = newView();
    await draw(view, h.doc, show);
    h.execute(name, first(h.doc));
    const once = await made(view, () => draw(view, h.doc, show));
    h.undo();
    const undone = await made(view, () => draw(view, h.doc, show));
    h.redo();
    const redone = await made(view, () => draw(view, h.doc, show));
    const fresh = newView();
    const all = await made(fresh, () => draw(fresh, h.doc, show));
    return { once, undone, redone, all };
  };

  it("a structure saved with its linked copies: the ground, the roads and the map's outlines stay, and the plants away from it; undone and done again, its parts come back as they were", async () => {
    const { once, undone, redone, all } = await thrice(save, 'Save');
    for (const [name, n] of Object.entries({ once, undone, redone })) {
      expect(n.ground ?? 0, `${name}: the ground`).toBe(0);
      expect(n.paths ?? 0, `${name}: the roads`).toBe(0);
      expect(n.around ?? 0, `${name}: the outlines round the map`).toBe(0);
      expect(n.plants ?? 0, `${name}: the plants`).toBeLessThan(all.plants! / 2);
      expect(n.level ?? 0, `${name}: the level's meshes`).toBeLessThan(all.level! / 2);
    }
    expect(undone.things ?? 0, 'undone: parts').toBeLessThan(all.things! / 10);
    expect(redone.things ?? 0, 'done again: parts').toBeLessThan(all.things! / 10);
  }, 120_000);

  it('a set piece with rooms, and a room, put in or taken out: only the faces it touches are styled, not the map\'s (MM-EDIT-DRAWN)', async () => {
    const styled = vi.spyOn(MapStyler.prototype as unknown as { infoOf: (...a: unknown[]) => unknown }, 'infoOf');
    try {
      const faces = async (step: () => Promise<void>): Promise<number> => (styled.mockClear(), await step(), styled.mock.calls.length);
      // (The bays in a role pack's own materials: their rooms come painted, as all of St. Jasper's do.)
      const start = campus();
      const h = new EditHistory({ ...start, setPieces: start.setPieces!.map((p) => (p.piece === 'setpiece.dorm_bay' ? { ...p, pack: 'collegiate' } : p)) });
      expect(expandSetPieces(h.doc, lib).map.classicStructure.tiles.some((t) => t.id.startsWith('sp_dorm_two_') && t.surfaces)).toBe(true);
      const view = newView();
      const all = await faces(() => draw(view, h.doc, show));
      const room = h.doc.classicStructure.tiles.find((t) => t.id === 'room_c')!;
      for (const [name, edit] of [
        ['dorm bay', { kind: 'removeSetPieces', setPieces: [piece(h.doc, 'dorm_two')] }],
        ['room', { kind: 'removeTiles', tiles: [room] }],
      ] as [string, EditCommand][]) {
        const own = all - (await faces(() => draw(newView(), applyCommand(h.doc, edit), show)));
        for (const [way, step] of [['out', () => h.execute('Delete', edit)], ['in', () => h.undo()], ['out again', () => h.redo()], ['and back', () => h.undo()]] as [string, () => void][]) {
          step();
          // (Its own, and those of what it touches.)
          expect(await faces(() => draw(view, h.doc, show)), `${name} ${way}: ${own} faces of its own, of ${all}`).toBeLessThan(own + all / 10);
        }
      }
    } finally {
      styled.mockRestore();
    }
  }, 120_000);

  it("a path's end moved: only that path is drawn again, and what it is joined with", async () => {
    const campusPaths = (): MapDocument => ({ ...campus(), paths: morePaths(campus().paths!) });
    const paths = async (edit: (doc: MapDocument) => EditCommand) => {
      const { once, undone, redone, all } = await thrice(edit, 'Move', campusPaths());
      return [once, undone, redone, all].map((n) => n.paths);
    };
    // (A trail is one ribbon, a road one and three lines of paint; the road's edge line opens for the street, not for the trail.)
    expect(await paths((doc) => pathPoint(doc, 'trail', -1, 36, 79))).toEqual([1, 1, 1, 11]);
    expect(await paths((doc) => pathPoint(doc, 'street', 0, 64, 36))).toEqual([8, 8, 8, 11]);
  }, 180_000);

  it('a set piece moved: the ground, the roads and the outlines stay, and the plants away from it', async () => {
    const { once, undone, redone, all } = await thrice((doc) => update(doc, 'locker', { x: -5 }), 'Move');
    for (const [name, n] of Object.entries({ once, undone, redone })) {
      expect(n.ground ?? 0, `${name}: the ground`).toBe(0);
      expect(n.paths ?? 0, `${name}: the roads`).toBe(0);
      expect(n.around ?? 0, `${name}: the outlines round the map`).toBe(0);
      expect(n.plants ?? 0, `${name}: the plants`).toBeLessThan(all.plants! / 2);
      expect(n.things ?? 0, `${name}: parts`).toBeLessThan(all.things! / 10);
    }
  }, 120_000);
});

describe('the map put away while a structure is designed (EditorView.park)', () => {
  it('comes back as a fresh view draws it, its things and most of its faces as they were: untouched, after a Save, after the Save undone', async () => {
    const show: Show = { level: 0, showAll: false };
    const start = campus();
    // (More things than are kept for an undo, as a big map has: without `park` the oldest of them were made again.)
    const crates = Array.from({ length: 1100 }, (_, i) => ({ id: `crate_${i}`, kind: 'prop', model: 'prop.crate_large', position: [-90 + (i % 40) * 2, 0, 84 - Math.floor(i / 40) * 1.2], yaw: 0, scale: 1, solid: true }) as unknown as MapEntity);
    const h = new EditHistory({ ...start, entities: [...start.entities, ...crates] });
    const view = newView();
    await draw(view, h.doc, show);
    const all = view.redraws.nodes;
    expect(all).toBeGreaterThan(1100);
    const scratch = newMapDocument('A structure on its own ground');
    // (The same rooms, some 40 m further on, painted alike: they'd stay standing if the map's own walls weren't made anew.)
    const { tiles, ...rest } = h.doc.classicStructure;
    const alike = { ...h.doc, entities: [], classicStructure: { ...rest, tiles: tiles.map((t) => ({ ...t, x: t.x + 5 })) } };
    const paintRoom = (walls: string): void => {
      const t = h.doc.classicStructure.tiles.find((x) => x.id === 'room_a')!;
      h.execute('Paint', { kind: 'updateTiles', before: [t], after: [{ ...t, surfaces: { walls: { material: walls, tint: null } } }] });
    };
    for (const [name, other, meanwhile, again] of [
      ['untouched', scratch, () => undefined, 0],
      ['untouched, from rooms like its own', alike, () => undefined, 0],
      ['after a Save', scratch, () => h.execute('Save', save(h.doc)), 100],
      ['after the Save undone', scratch, () => h.undo(), 0],
      ['a room painted meanwhile', scratch, () => paintRoom('core.red_brick'), 0],
      ['painted over, from rooms like its own', alike, () => paintRoom('core.oak_planks'), 0],
    ] as const) {
      const kept = view.park();
      await draw(view, other, show);
      meanwhile();
      view.unpark(kept);
      const nodes = view.redraws.nodes;
      await draw(view, h.doc, show);
      const fresh = newView();
      await draw(fresh, h.doc, show);
      expect(shown(view), name).toEqual(shown(fresh));
      expect(view.redraws.nodes - nodes, `${name}: things made again`).toBeLessThanOrEqual(again);
      expect((view as unknown as { faceCache: { full: boolean } }).faceCache.full, `${name}: the whole map's faces worked out again`).toBe(false);
    }
  }, 180_000);
});

describe('what is kept for an undo', () => {
  it('stays the same however long a slider is dragged or the ground beside a lake is sculpted', async () => {
    const d = newMapDocument('Lake');
    const t0 = newTerrain(120, 2.5);
    // A basin 3 m deep about (20, 20), filled to a metre under its rim.
    const at = (i: number) => Math.hypot(t0.origin[0] + (i % t0.cols) * t0.spacing - 20, t0.origin[1] + Math.floor(i / t0.cols) * t0.spacing - 20);
    let doc: MapDocument = {
      ...d,
      terrain: { ...t0, heights: t0.heights.map((_, i) => (at(i) < 14 ? -300 : 0)) },
      entities: [
        ...d.entities,
        { id: 'lake', kind: 'water', position: [20, -3, 20], size: [2, 2, 2], liquid: 'water', lake: true } as unknown as MapEntity,
        { id: 'crate', kind: 'prop', model: 'prop.crate_large', position: [-10, 0, -6], yaw: 0, scale: 1, solid: true } as unknown as MapEntity,
      ],
    };
    const view = newView();
    await draw(view, doc, { level: 0, showAll: false });
    const things = () => view.scene.meshes.length + view.scene.transformNodes.length + view.scene.geometries.length;
    /** How many things the scene holds after each of 24 steps. */
    const drag = async (step: (n: number) => MapDocument): Promise<number[]> => {
      const out: number[] = [];
      for (let n = 1; n <= 24; n++) {
        doc = step(n);
        await draw(view, doc, { level: 0, showAll: false });
        out.push(things());
      }
      return out;
    };
    // The lake's bed, a centimetre lower each stroke: its water is drawn again from the ground each time.
    const middle = doc.terrain!.heights.findIndex((_, i) => at(i) < 2);
    const lake = view.redraws.nodes;
    const strokes = await drag((n) => ({ ...doc, terrain: { ...doc.terrain!, heights: doc.terrain!.heights.map((h, i) => (i === middle ? -300 - n : h)) } }));
    expect(view.redraws.nodes - lake, 'the lake drawn again each stroke').toBe(24);
    expect(strokes[23], 'things after 24 strokes').toBe(strokes[3]);
    const steps = await drag((n) => ({ ...doc, entities: doc.entities.map((e) => (e.id === 'crate' ? ({ ...e, scale: 1 + n / 50 } as MapEntity) : e)) }));
    expect(steps[23], 'things after 24 steps of a slider').toBe(steps[3]);
  }, 120_000);

  // Undo starts anew with another map (MapSaving.replaceDocument: New, Open, coming back to MapMaker from the menu), so
  // nothing of the last one can be put back: it lets go of what is kept (mapRecovery.test.ts holds that it does).
  it('goes when another map is opened: a blank map after a blank map, a small one after a big one', async () => {
    const view = newView();
    /** Pieces and nodes in the scene once `doc` is shown, the ones switched off too (not the flowers: each map strews its own). */
    const opened = async (doc: MapDocument): Promise<number> => {
      await draw(view, doc, { level: 0, showAll: false });
      view.dropRetired();
      return [...view.scene.meshes, ...view.scene.transformNodes].filter((m) => !m.name.startsWith('foliage_')).length;
    };
    const blank = () => opened(starterMap(STARTER_TERRAIN));
    const first = await blank();
    expect([await blank(), await blank(), await blank()], 'three more blank maps, one after another').toEqual([first, first, first]);

    const d = newMapDocument('Big');
    const crate = (i: number) => ({ id: `crate_${i}`, kind: 'prop', model: 'prop.crate_large', position: [(i % 20) * 3, 0, Math.floor(i / 20) * 3], yaw: 0, scale: 1, solid: true }) as unknown as MapEntity;
    const big = await opened({ ...d, entities: [...d.entities, ...Array.from({ length: 300 }, (_, i) => crate(i))] });
    expect(big, 'a map of 300 crates').toBeGreaterThan(300);
    expect(await blank(), 'a blank map after it').toBe(first);
  }, 120_000);
});

describe("the Build tool's ghost", () => {
  it('is no mesh where the click would add nothing (over the door just put in): Babylon warned of an empty one each time', () => {
    const view = newView();
    const warned = vi.spyOn(Logger, 'Warn');
    const wall = { min: [0, 0, 0], max: [4, 3, 0.2], kind: 'wall', sourceId: 'sp_house_0' } as unknown as WorldBox;
    let made = 0;
    /** The ghosts in the scene once the tool asks for `key`, with what it would add. */
    const ghosts = (key: string, adds: WorldBox[]): number => {
      view.setBuildGhost(key, () => (made++, adds), true);
      return view.scene.meshes.filter((m) => m.name === 'buildGhost' && m.isEnabled()).length;
    };
    expect(ghosts('a door in this wall', [wall]), 'before the click').toBe(1);
    expect([ghosts('it is in', []), ghosts('it is in', []), ghosts('it is in', [])], 'the pointer still there, three frames').toEqual([0, 0, 0]);
    expect(made, 'worked out once for each').toBe(2);
    expect(ghosts('a door in the next wall', [wall]), 'over the next wall').toBe(1);
    expect(warned.mock.calls.flat()).toEqual([]);
    warned.mockRestore();
  });
});
