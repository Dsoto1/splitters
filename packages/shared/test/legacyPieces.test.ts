/**
 * A piece of the two old asset packs (Kenney and Quaternius, content/legacy-packs.json) that stands on a map is a piece
 * like any other. MapMaker offers none of them for a new placement (packages/client/test/retiredProps.test.ts), and a map
 * that has one opens, is edited, undone, saved, played and sent to a joining player as it always was: here with one of
 * each on it, props and tiles, and with a Steam Train saved before its card put down our own locomotive and wagons
 * (2026-12-28).
 *
 * Copy, paste, duplicate and a player's own set piece still put down another one of a piece that is there already. That is
 * meant, a known exception until each has a piece of ours in its place ("Explode to tiles" of the stock set pieces that
 * hold some is the other one: retiredProps.test.ts names them).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  EditHistory,
  LEGACY_PACK_PROPS,
  LEGACY_PACK_TILES,
  NATURE_PLAYED_AS,
  TICK_RATE,
  addSetPieceDefCommand,
  applyCommand,
  buildMapGeometry,
  builtInSetPieces,
  coreCatalog,
  copySelection,
  deleteCommand,
  duplicateCommand,
  expandSetPieces,
  initPhysics,
  loadMap,
  moverGroupOf,
  newScenarioEntities,
  newTerrain,
  pasteCommand,
  placeSetPieceCommand,
  propAlias,
  serializeMap,
  setPieceFromSelection,
  tileModels,
  transformCommand,
  type EditCommand,
  type MapDocument,
  type MapEntity,
} from '../src/index.ts';
import { initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';
import { start } from './kit20.ts';

type Prop = Extract<MapEntity, { kind: 'prop' }>;
type MoverEntity = Extract<MapEntity, { kind: 'mover' }>;

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error((r as { error: string }).error);
  return r as T;
};
const read = (json: string | unknown, opts: Parameters<typeof loadMap>[2] = {}): MapDocument => {
  const r = loadMap(json, undefined, opts);
  if (!r.ok) throw new Error(r.issues.slice(0, 3).map((i) => `${i.code}: ${i.message}`).join('; '));
  return r.map;
};
/** The map as MapMaker opens a file, a draft or a saved map. */
const open = (text: string) => read(text, { forEditing: true, openWithErrors: true });
/** The map a host plays, as the page of a player who joins reads it. */
const joined = (host: MapDocument) => read(JSON.parse(JSON.stringify(host)), { played: true });
const props = (m: MapDocument) => m.entities.filter((e): e is Prop => e.kind === 'prop');
const byId = <E extends MapEntity = Prop>(m: MapDocument, id: string) => m.entities.find((e) => e.id === id) as E;
const only = (...entities: string[]) => ({ tiles: [], entities });

/** A flat field with a spawn at its edge and `entities` on it, as MapMaker writes it. */
const file = (entities: MapEntity[]): string => {
  const base = makeMap([], [[-140, 0, -140]]);
  return serializeMap(read({ ...base, terrain: newTerrain(300, 4), entities: [...base.entities, ...entities] }, { forEditing: true, openWithErrors: true }));
};
/** One of each, 10 m apart, turned and sized as somebody would leave them. */
const oneOfEach = () =>
  file(
    LEGACY_PACK_PROPS.map((model, i): MapEntity => {
      const position: [number, number, number] = [(i % 24) * 10 - 115, 0, Math.floor(i / 24) * 10 - 115];
      return { kind: 'prop', id: `old_${i}`, name: '', position, yaw: (i % 8) * 0.5, scale: i % 3 ? 1 : 1.2, solid: true, tint: null, model };
    }),
  );

describe('a map with one of each piece of the two old packs', () => {
  const text = oneOfEach();

  it('opens and saves to the same bytes, and plays what it played', () => {
    const map = open(text);
    expect(props(map).map((e) => e.model)).toEqual([...LEGACY_PACK_PROPS]);
    expect(serializeMap(map)).toBe(text);
    // As played each is itself, where nothing of ours took its place before (kit families, species of the environment).
    const host = read(text);
    const own = LEGACY_PACK_PROPS.filter((m) => !propAlias(m) && !NATURE_PLAYED_AS.has(m));
    // (251 since 29 December 2026, when 192 more played as ours: docs/coordination/2026-12-29-kit-swap.md.)
    expect(own.length).toBeGreaterThan(200);
    const playedAs = new Map(props(host).map((e) => [e.id, e.model]));
    LEGACY_PACK_PROPS.forEach((m, i) => expect(playedAs.get(`old_${i}`), m).toBe(propAlias(m)?.model ?? (NATURE_PLAYED_AS.has(m) ? playedAs.get(`old_${i}`) : m)));
  });

  it('sent to a joining player: the same pieces at the same places, the same boxes', () => {
    const host = read(text);
    const page = joined(host);
    expect(page.entities).toEqual(host.entities);
    expect(buildMapGeometry(page)).toEqual(buildMapGeometry(host));
  });

  it('each can be moved, turned, resized and made walk-through, and undone; the edits outlive a save', () => {
    const h = new EditHistory(open(text));
    const edits = (id: string, model: string): [string, () => EditCommand | { error: string }][] => [
      ['Move', () => transformCommand(h.doc, only(id), { by: { metres: [1.5, 0, -2] } })],
      ['Set position', () => transformCommand(h.doc, only(id), { set: { id, axis: 1, value: 0.75 } })],
      ['Face 90°', () => transformCommand(h.doc, only(id), { face: { id, deg: 90 } })],
      ['Set scale', () => ({ kind: 'updateEntities', before: [byId(h.doc, id)], after: [{ ...byId(h.doc, id), scale: 1.75 }] })],
      ['Set solid', () => ({ kind: 'updateEntities', before: [byId(h.doc, id)], after: [{ ...byId(h.doc, id), solid: false, name: model }] })],
    ];
    const after = (e: Prop): Prop => ({ ...e, position: [e.position[0] + 1.5, 0.75, e.position[2] - 2], yaw: Math.PI / 2, scale: 1.75, solid: false, name: e.model });
    const start = props(h.doc);
    for (const e of start) {
      const steps = edits(e.id, e.model);
      for (const [label, cmd] of steps) h.execute(label, ok(cmd()));
      const now = byId(h.doc, e.id);
      expect({ ...now, yaw: 0 }, e.model).toEqual({ ...after(e), yaw: 0 });
      expect(now.yaw, e.model).toBeCloseTo(Math.PI / 2, 2);
      for (const _ of steps) h.undo();
      expect(byId(h.doc, e.id), e.model).toEqual(e);
    }
    expect(serializeMap(h.doc)).toBe(text);

    // Kept this time: saved and opened again, each is where it was put and what it was.
    for (const e of start) for (const [label, cmd] of edits(e.id, e.model)) h.execute(label, ok(cmd()));
    const saved = serializeMap(h.doc);
    const again = open(saved);
    expect(again.entities).toEqual(h.doc.entities);
    expect(props(again).map((e) => e.model)).toEqual([...LEGACY_PACK_PROPS]);
    expect(serializeMap(again)).toBe(saved);
    const host = read(saved);
    expect(joined(host).entities).toEqual(host.entities);
  });

  it('can be duplicated, copied and pasted, deleted, and kept in a set piece of your own (a known exception)', () => {
    const map = open(text);
    const all = props(map).map((e) => e.id);
    const twice = ok(duplicateCommand(map, only(...all)));
    const clip = ok(copySelection(map, only(...all)));
    const pasted = ok(pasteCommand(map, clip, [clip.anchor[0] + 1, clip.anchor[1]], clip.anchor[2]));
    for (const r of [twice, pasted]) {
      const doc = applyCommand(map, r.command);
      expect(r.selection.entities.map((id) => byId(doc, id).model).sort()).toEqual([...LEGACY_PACK_PROPS].sort());
      expect(props(open(serializeMap(doc))).length).toBe(2 * LEGACY_PACK_PROPS.length);
    }
    expect(props(applyCommand(map, deleteCommand(map, only(...all))))).toEqual([]);

    // Four of them saved as a set piece and put down again elsewhere.
    const four = all.slice(0, 4);
    const made = ok(setPieceFromSelection(map, only(...four), [-15, -15, 0], { displayName: 'My corner' }));
    const own = applyCommand(map, ok(addSetPieceDefCommand(map, made.definition)));
    const placed = applyCommand(own, ok(placeSetPieceCommand(own, made.definition.id, 10, 10, 0, 0)).command);
    const again = open(serializeMap(placed));
    const parts = expandSetPieces(again, builtInSetPieces()).map;
    const models = four.map((id) => byId(map, id).model);
    expect(props(parts).filter((e) => !all.includes(e.id)).map((e) => e.model).sort()).toEqual([...models].sort());
  });
});

describe('a map with one of each tile drawn with a model of theirs', () => {
  /** Each in a row of its own, 6 cells apart (the largest is 4 × 4), as the palette put it down. */
  const text = serializeMap(read(makeMap(LEGACY_PACK_TILES.map((tile, i) => ({ id: `old_${i}`, tile, x: (i % 4) * 6, y: Math.floor(i / 4) * 6, z: 0, rotation: 0 as const })), [[-8, 0, -8]]), { forEditing: true, openWithErrors: true }));
  const tiles = (m: MapDocument) => m.classicStructure.tiles;
  const every = (m: MapDocument) => ({ tiles: tiles(m).map((t) => t.id), entities: [] });

  it('opens and saves to the same bytes; played and joined, the same models over the same boxes', () => {
    const map = open(text);
    expect(tiles(map).map((t) => t.tile)).toEqual([...LEGACY_PACK_TILES]);
    expect(serializeMap(map)).toBe(text);
    const host = read(text);
    const page = joined(host);
    expect(tiles(host)).toEqual(tiles(map));
    expect(tileModels(host).map((m) => m.file)).toEqual(LEGACY_PACK_TILES.map((id) => coreCatalog.get(id)!.model!.file));
    expect(tileModels(page)).toEqual(tileModels(host));
    expect(buildMapGeometry(page)).toEqual(buildMapGeometry(host));
  });

  it('can be moved, turned, duplicated, copied and pasted, deleted, and undone', () => {
    const h = new EditHistory(open(text));
    h.execute('Move', ok(transformCommand(h.doc, every(h.doc), { by: { cells: [1, 0, 0] } })));
    expect(tiles(h.doc).map((t) => t.x)).toEqual(tiles(open(text)).map((t) => t.x + 1));
    h.execute('Turn', ok(transformCommand(h.doc, { tiles: ['old_0'], entities: [] }, { turn: Math.PI / 2 })));
    expect(tiles(h.doc)[0]!.rotation).not.toBe(0);
    const saved = serializeMap(h.doc);
    expect(tiles(open(saved))).toEqual(tiles(h.doc));
    h.undo();
    h.undo();
    expect(serializeMap(h.doc)).toBe(text);

    const map = h.doc;
    const clip = ok(copySelection(map, every(map)));
    const pasted = ok(pasteCommand(map, clip, [clip.anchor[0] + 40, clip.anchor[1]], clip.anchor[2]));
    const doc = open(serializeMap(applyCommand(map, pasted.command)));
    expect(tiles(doc).map((t) => t.tile).sort()).toEqual([...LEGACY_PACK_TILES, ...LEGACY_PACK_TILES].sort());
    expect(tiles(applyCommand(map, deleteCommand(map, every(map))))).toEqual([]);
  });
});

describe('a saved Steam Train', () => {
  beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

  // As its card put it down until then: the old pack's locomotive and two flatbed wagons on four blocks, 60 m along the
  // facing (here +X) and back.
  const train = (): MapEntity[] => {
    const yaw = Math.PI / 2;
    const block = (n: number, d: number, y: number, size: [number, number, number], material: string, tint: string | null): Extract<MapEntity, { kind: 'block' }> => ({ id: `block_t${n}`, kind: 'block', position: [-40 + d, y, 0], yaw, size, material, tint, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 });
    const prop = (n: number, d: number, model: string, turn = 0): Prop => ({ id: `prop_t${n}`, kind: 'prop', model, position: [-40 + d, 0, 0], yaw: yaw + turn, scale: 1, solid: false, tint: null });
    const blocks = [block(1, 1.5, 0.6, [2, 2, 3.6], 'core.pbr_steel', '#2e2c2a'), block(2, -1.8, 0.6, [2.9, 3.1, 2.8], 'core.pbr_steel', '#2e2c2a'), block(3, -7.4, 0.55, [2.7, 0.35, 6.6], 'core.pbr_weathered_planks', null), block(4, -14.9, 0.55, [2.7, 0.35, 6.6], 'core.pbr_weathered_planks', null)];
    const drawn = [prop(1, 0, 'prop.locomotive_red', Math.PI), prop(2, -7.4, 'prop.flatbed_wagon'), prop(3, -14.9, 'prop.flatbed_wagon')];
    const card = newScenarioEntities('mover:train', [-40, 0, 0], yaw, makeMap([])).find((e): e is MoverEntity => e.kind === 'mover')!;
    return [...blocks, ...drawn, { ...card, id: 'mover_t1', blocks: blocks.map((b) => b.id), props: drawn.map((p) => p.id) }];
  };
  const mover = (m: MapDocument) => m.entities.find((e): e is MoverEntity => e.kind === 'mover')!;
  const parts = (m: MapDocument) => moverGroupOf(m, mover(m).id)!;
  const models = (m: MapDocument) => props(m).map((e) => e.model);

  it('is selected whole, moved, given another speed and way, undone, saved and opened again', () => {
    const text = file(train());
    const h = new EditHistory(open(text));
    expect(models(h.doc)).toEqual(['prop.locomotive_red', 'prop.flatbed_wagon', 'prop.flatbed_wagon']);
    // A click on the locomotive takes the whole train.
    expect(moverGroupOf(h.doc, props(h.doc)[0]!.id)).toEqual(parts(h.doc));
    expect(parts(h.doc)).toHaveLength(8);
    const update = (patch: Partial<MoverEntity>): EditCommand => ({ kind: 'updateEntities', before: [mover(h.doc)], after: [{ ...mover(h.doc), ...patch }] });
    const before = h.doc;
    h.execute('Move', ok(transformCommand(h.doc, only(...parts(h.doc)), { by: { metres: [0, 0, 12] } })));
    h.execute('Speed', update({ speed: 12, wait: 1 }));
    h.execute('Add mover point', update({ points: [...mover(h.doc).points, [60, 0, 20]] }));
    // 12 m across, all eight together (each beds itself in the ground by a few centimetres, as whatever is moved does).
    for (const id of parts(h.doc)) {
      const was = byId<MapEntity>(before, id).position;
      const now = byId<MapEntity>(h.doc, id).position;
      expect([now[0], now[2]], id).toEqual([was[0], was[2] + 12]);
      expect(Math.abs(now[1] - was[1]), id).toBeLessThan(0.05);
    }
    const saved = serializeMap(h.doc);
    const again = open(saved);
    expect(again.entities).toEqual(h.doc.entities);
    expect(serializeMap(again)).toBe(saved);
    expect([mover(again).speed, mover(again).wait, mover(again).points.length, models(again)]).toEqual([12, 1, 3, models(before)]);
    for (let i = 0; i < 3; i++) h.undo();
    expect(serializeMap(h.doc)).toBe(text);

    // A second one from the first, whole: its own mover carries its own copies.
    const twice = ok(duplicateCommand(again, only(...parts(again))));
    const two = applyCommand(again, twice.command);
    const copy = two.entities.find((e): e is MoverEntity => e.kind === 'mover' && e.id !== mover(again).id)!;
    expect([...copy.blocks, ...copy.props!].every((id) => twice.selection.entities.includes(id))).toBe(true);
    expect(copy.props!.map((id) => byId(two, id).model)).toEqual(models(before));
  });

  it('carries whoever stands on a wagon in a Test, at the speed it was given', () => {
    const map = open(file(train()));
    const m = mover(map);
    const faster = applyCommand(map, { kind: 'updateEntities', before: [m], after: [{ ...m, speed: 12, wait: 1 }] });
    const d = start(read(serializeMap(faster)));
    const movers = d.match.scenario.movers;
    const deck = d.match.map.entities.findIndex((e) => e.id === m.blocks.at(-1));
    const at = () => movers.positionOf(deck, d.match.tick)!;
    const from = at();
    d.place(from.x, from.y + 0.35, from.z);
    d.run(TICK_RATE * 3);
    // Two seconds under way at 12 m/s (it eases in): the wagon is well down the line, and its rider with it.
    expect(at().x - from.x).toBeGreaterThan(10);
    expect(d.me.move.pos.x - from.x).toBeCloseTo(at().x - from.x, 1);
    expect(d.me.move.pos.y).toBeCloseTo(at().y + 0.35, 1);
    expect(d.me.alive).toBe(true);
    // A player who joins now reads the same train.
    expect(joined(d.match.map).entities).toEqual(d.match.map.entities);
  });
});
