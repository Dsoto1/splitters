// A structure's own props and lights go by numbers of their own (map format v80; docs/MAPMAKER_BLOCKS.md 1.3): what a
// rule or a copy says of one stays with it when walls come and go beside it, and old saves mean the same ones as before.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  DEFAULT_RULES,
  LIGHT_ON,
  MAP_FORMAT_VERSION,
  applyCommand,
  buildingDefinition,
  builtInSetPieces,
  designedStructure,
  designerMap,
  expandSetPieces,
  explodeSetPieceCommand,
  initPhysics,
  loadMap,
  migrateMapDocument,
  moveSetPieceCommand,
  newMapDocument,
  openingCommand,
  releaseCurrent,
  saveStructureCommand,
  serializeMap,
  thingNumbers,
  type BuildingData,
  type EditCommand,
  type MapDocument,
  type MapEntity,
  type SetPieceDefinition,
  type SetPiecePlacement,
} from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const lib = builtInSetPieces();
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const file = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8')) as Record<string, unknown>;
const opened = (raw: unknown, forEditing = true): MapDocument => {
  const r = loadMap(JSON.stringify(raw), undefined, { forEditing });
  if (!r.ok) throw new Error(r.issues.map((i) => i.message).join('; '));
  return r.map;
};
const cm = (v: number) => Math.round(v * 100) / 100 + 0;
const spot = (e: MapEntity) => e.position.map(cm).join(' ');

type Things = NonNullable<BuildingData['things']>;
const lamp = (x: number, color: string): Things[number] => ({ kind: 'light', position: [x, 3, -2], yaw: 0, color, range: 8, intensity: 1 }) as Things[number];
const crate: Things[number] = { kind: 'prop', model: 'prop.cargo_wooden_crate', position: [2, 0, 2], yaw: 0, scale: 1 } as Things[number];
/** A hall of 2 by 2 bays with a lamp, a crate and another lamp. */
const HALL: BuildingData = { roof: 'flat', storeys: [{ z: 0, bays: ['0,0', '1,0', '0,1', '1,1'], edges: { '0,0:S': 'door' } }], things: [lamp(-2, '#ffd98a'), crate, lamp(2, '#8ad9ff')] };
const hall = (b: BuildingData = HALL): SetPieceDefinition & { building: BuildingData } => ({ ...buildingDefinition('local.hall', 'Hall', b), category: 'My structures', building: b });
const copy = (id: string, x: number, more: Partial<SetPiecePlacement> = {}): SetPiecePlacement => ({ id, piece: 'local.hall', x, y: 0, z: 0, rotation: 0, mirror: false, seat: { mode: 'free' }, ...more });
/** Two halls side by side: the second leaves the wall between them to the first, so its parts count otherwise. */
const pair = (more: Partial<SetPiecePlacement> = {}): MapDocument => {
  const d = newMapDocument('Lamps');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, setPieceDefs: [hall()], setPieces: [copy('west', 0), copy('east', 1, more)] };
};
/** The props and lights of a copy as played: name → what it is and where. */
const things = (doc: MapDocument, id: string): Record<string, string> =>
  Object.fromEntries(
    expandSetPieces(doc, lib)
      .map.entities.filter((e) => e.id.startsWith(`sp_${id}_`) && (e.kind === 'light' || e.kind === 'prop'))
      .map((e) => [e.id, `${e.kind === 'light' ? e.color : 'crate'} ${spot(e)}`]),
  );
const run = (doc: MapDocument, r: EditCommand | { command: EditCommand } | { error: string }): MapDocument => {
  const c = ok(r) as EditCommand | { command: EditCommand };
  return applyCommand(doc, 'command' in c ? c.command : c);
};

describe('a structure’s own props and lights keep their names', () => {
  it('whatever walls a copy has: a neighbour that takes the shared wall away, a window in every copy', () => {
    const doc = pair();
    const names = { sp_east_t1: '#ffd98a 6 3 -2', sp_east_t2: 'crate 10 0 2', sp_east_t3: '#8ad9ff 10 3 -2' };
    expect(things(doc, 'east')).toEqual(names);
    // Its neighbour moved away it has all its walls again: until v80 the lamp that was number 19 was 23 then.
    expect(things(run(doc, moveSetPieceCommand(doc, 'west', 0, 4, 0)), 'east')).toEqual(names);
    expect(things(run(doc, openingCommand(doc, { bay: [0, 1], side: 'N' }, 0, 'window')), 'east')).toEqual(names);
  });

  it('one left out of a copy stays left out, and no other instead', () => {
    const doc = pair({ overrides: { hide: ['0:thing:3'] } });
    for (const d of [doc, run(doc, moveSetPieceCommand(doc, 'west', 0, 4, 0))]) expect(Object.keys(things(d, 'east'))).toEqual(['sp_east_t1', 'sp_east_t2']);
    expect(Object.keys(things(opened(JSON.parse(serializeMap(doc))), 'east'))).toEqual(['sp_east_t1', 'sp_east_t2']);
  });

  it('through the Structure Designer: one deleted leaves the others their numbers, and a new one never takes a number that was used', () => {
    const save = (def: SetPieceDefinition & { building: BuildingData }, edit: (d: MapDocument) => MapDocument): SetPieceDefinition & { building: BuildingData } => {
      const start = designerMap(def);
      const made = designedStructure(edit(start.doc))!;
      return saveStructureCommand({ ...pair(), setPieceDefs: [def] }, made, { id: def.id, displayName: def.displayName, prev: def, moved: [0, 0] }).def as SetPieceDefinition & { building: BuildingData };
    };
    const without = (n: number) => (d: MapDocument): MapDocument => {
      const own = d.entities.filter((e) => e.kind === 'light' || e.kind === 'prop');
      return { ...d, entities: d.entities.filter((e) => e !== own[n]) };
    };
    const added = (d: MapDocument): MapDocument => ({ ...d, entities: [...d.entities, { ...(lamp(0, '#ffffff') as object), id: 'light_new1' } as MapEntity] });
    const numbers = (def: { building: BuildingData }) => thingNumbers(def.building.things);
    const plain = save(hall(), (d) => d);
    expect([plain.building.things, plain.building.lastThing]).toEqual([HALL.things, undefined]);
    const first = save(hall(), without(0));
    expect(numbers(first)).toEqual([2, 3]);
    // The last one goes, the structure is saved and opened again, another comes: number 3 was somebody's.
    const last = save(hall(), without(2));
    expect([numbers(last), last.building.lastThing]).toEqual([[1, 2], 3]);
    const next = save(last, added);
    expect([numbers(next), next.building.lastThing]).toEqual([[1, 2, 4], undefined]);
    // On a copy: the same names for the same things.
    expect(things({ ...pair(), setPieceDefs: [first] }, 'east')).toEqual({ sp_east_t2: 'crate 10 0 2', sp_east_t3: '#8ad9ff 10 3 -2' });
  });

  it('exploded, a copy’s things keep them', () => {
    const doc = pair();
    const alone = run(doc, explodeSetPieceCommand(doc, 'east'));
    expect(alone.entities.map((e) => e.id).filter((id) => /_t\d+$/.test(id))).toEqual(['sp_east_t1', 'sp_east_t2', 'sp_east_t3']);
  });

  it('no two share a number, whatever a file made by hand says', () => {
    const of = (...refs: (number | undefined)[]) => thingNumbers(refs.map((ref) => ({ ...crate, ...(ref ? { ref } : {}) })));
    expect(of(undefined, undefined, undefined)).toEqual([1, 2, 3]);
    expect(of(2, 3)).toEqual([2, 3]);
    expect(of(2, undefined)).toEqual([2, 3]);
    expect(of(5, 5, undefined, 1)).toEqual([5, 6, 3, 1]);
  });
});

describe('an old save (format v79) means the same props and lights', () => {
  // Written by the game of v79: halls alone, side by side, turned and mirrored, one with a lamp left out by its number, a
  // shed whose first lamp is left out of every copy, a lamp that kept its name since a hall was exploded; and a rule for
  // each lamp that switches it off by the name it had, called by where it stands.
  const v79 = file('things-v79.json') as unknown as MapDocument;

  it('each rule still switches the lamp that stood there; the lamps left out stay out', () => {
    const doc = opened(v79);
    const lamps = expandSetPieces(doc, lib).map.entities.filter((e) => e.kind === 'light');
    expect(lamps).toHaveLength(13);
    const at = new Map(lamps.map((e) => [e.id, spot(e)]));
    expect(doc.logic.rules.map((r) => [r.name, at.get(r.do[0]!.target!)])).toEqual(doc.logic.rules.map((r) => [r.name, r.name]));
    expect(new Set(doc.logic.rules.map((r) => r.do[0]!.target)).size).toBe(13);
    expect(doc.setPieces!.find((p) => p.id === 'dark')!.overrides).toEqual({ hide: ['0:thing:1'] });
    expect(doc.setPieceDefs!.find((d) => d.id === 'local.shed')!.building!.hide).toEqual(['0:thing:1']);
    // (The exploded hall's lamp is a thing of the map's own: its name stays.)
    expect(doc.logic.rules.map((r) => r.do[0]!.target)).toContain('sp_gone_9');
  });

  it('and does so in a match, also after the neighbour is gone; saved and opened again nothing changes', () => {
    const doc = opened(v79);
    const again = opened(JSON.parse(serializeMap(doc)));
    expect(again).toEqual(doc);
    // One rule alone, for the lamp of the hall that leaves a wall to its neighbour.
    const rule = doc.logic.rules.find((r) => r.name === '10 3 -2')!;
    const one: MapDocument = { ...doc, logic: { ...doc.logic, rules: [rule] } };
    for (const d of [one, { ...one, setPieces: one.setPieces!.filter((p) => p.id !== 'west') }]) {
      const m = new Match(opened(JSON.parse(serializeMap(d)), false), { ...DEFAULT_RULES['core.tdm']!, scoreLimit: 0, timeLimitSeconds: 0 }, 1);
      m.addHuman('p');
      for (let i = 0; i < 5; i++) m.step();
      const off = m.map.entities.filter((e) => e.kind === 'light' && !(m.scenario.lightState(e.id)![0] & LIGHT_ON)).map(spot);
      expect(off).toEqual(['10 3 -2']);
      m.destroy();
    }
  });

  it('a map whose structures have no things of their own is as it was: its release stamp still describes it', () => {
    // (Jungle Steps, fifteen structures, saved in v79. St. Jasper's stood here until it was saved anew in v80.)
    const raw = JSON.parse(readFileSync(new URL('../../../maps/jungle_steps.json', import.meta.url), 'utf8')) as Record<string, unknown>;
    expect(raw.formatVersion).toBe(79);
    const { doc } = migrateMapDocument(raw);
    expect(doc).toEqual({ ...raw, formatVersion: MAP_FORMAT_VERSION });
    expect(releaseCurrent(opened(raw))).toBe(true);
  });
});
