// Ordinary doors are opened and shut by hand (owner, 2026-12-30, MODULAR-DOORS): every way MapMaker makes a new door gives
// one that waits for Use. What a map already has stays as it is, saved, reopened, rebuilt.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  applyCommand, builtInSetPieces, doorCommand, invertCommand, loadMap, newMapDocument, newScenarioEntities, openingCommand, placeSetPieceCommand, placementWithOption, roomCommand, serializeMap, updateSetPieceCommand,
  type EditCommand, type MapDocument, type MapEntity,
} from '../src/index.ts';
import { deriveBuilding } from '../src/editor/building.ts';
import { MapActions } from '../src/editor/mapActions.ts';
import { DOORS_OPEN, setPieceParts } from '../src/map/setPieces.ts';
import { initPhysics } from '../src/index.ts';

const library = builtInSetPieces();
const blank = (): MapDocument => {
  const d = newMapDocument('Doors', new Date(0));
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, entities: [{ id: 'spawn', kind: 'spawn', position: [40, 0.1, 40], yaw: 0, faction: null }] };
};
const run = (d: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => {
  if ('error' in r) throw new Error(r.error);
  return applyCommand(d, r.command);
};
type Door = Extract<MapEntity, { kind: 'door' }>;
const played = (d: MapDocument): Door[] => {
  const r = loadMap(serializeMap(d));
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map.entities.filter((e): e is Door => e.kind === 'door');
};
/** Saved and opened again in MapMaker. */
const reopened = (d: MapDocument): MapDocument => {
  const r = loadMap(serializeMap(d), undefined, { forEditing: true });
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
};
const south = { bay: [1, 0] as [number, number], side: 'S' as const };

beforeAll(() => initPhysics());

describe('a new door waits for Use', () => {
  it('from MapMaker’s own list, every kind', () => {
    const auto = (['door', 'door_locked', 'door:blast', 'door:saloon', 'door:vault', 'door:oak', 'door:arched', 'door:portcullis'] as const).filter((k) => (newScenarioEntities(k, [0, 0, 0], 0)[0] as Door).auto);
    expect(auto).toEqual([]);
  });

  it('in a building: a new doorway, on a wall, in a room and on open ground; saved, reopened and rebuilt it stays by hand', () => {
    let d = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 2, y1: 2 }, 0));
    d = run(d, openingCommand(d, south, 0, 'door'));
    d = run(d, openingCommand(d, { bay: [1, 1], side: 'E' }, 0, 'door'));
    d = run(d, openingCommand(d, { bay: [9, 9], side: 'N' }, 0, 'door_round'));
    expect(played(d).map((x) => x.auto)).toEqual([false, false, false]);
    d = reopened(d);
    // Rebuilt by another edit, and from its own data.
    d = run(d, openingCommand(d, { bay: [2, 0], side: 'S' }, 0, 'window'));
    expect(played(d).map((x) => x.auto)).toEqual([false, false, false]);
    for (const def of d.setPieceDefs!) expect(deriveBuilding(def.building!).parts.filter((p) => p.kind === 'door' && p.auto)).toEqual([]);
    // Its shape changed, it is still by hand; made to open by itself, that stays too.
    d = run(d, openingCommand(d, south, 0, 'door_gothic'));
    expect(played(d).filter((x) => x.auto)).toEqual([]);
    d = run(d, doorCommand(d, south, 0, { kind: 'oak' }));
    d = run(reopened(d), openingCommand(d, south, 0, 'door_round'));
    expect(played(d).filter((x) => x.auto)).toHaveLength(1);
  });

  it('a built-in piece placed now has its doors by hand, the doors made to open by themselves aside; told otherwise, it opens as told', () => {
    let tried = 0;
    for (const def of library.pieces.values()) {
      const itself = ['sliding', 'blast', 'vault'];
      const wants = def.parts.some((p) => p.kind === 'door' && p.auto && !itself.includes(p.style as string));
      expect(!!def.options?.some((o) => o.name === DOORS_OPEN), def.id).toBe(wants);
      if (!wants) continue;
      tried++;
      const r = placeSetPieceCommand(blank(), def.id, 4, 4, 0);
      if ('error' in r) throw new Error(`${def.id}: ${r.error}`);
      const doors = (p: typeof r.placement) => setPieceParts(p, def, 'core.prototype', library).entities.filter((e): e is Door => e.kind === 'door');
      const sensors = def.parts.filter((p) => p.kind === 'door' && p.auto && p.style === 'sliding').length;
      expect(doors(r.placement).filter((e) => e.auto).length, def.id).toBe(sensors);
      // The first choice is what every copy placed before says: nothing.
      const old = placementWithOption(r.placement, def, DOORS_OPEN, 'near');
      expect(old.overrides?.options?.[DOORS_OPEN]).toBeUndefined();
      const as = (e: Door) => ({ ...e, auto: null });
      expect(doors(old).map(as)).toEqual(doors(r.placement).map(as));
      // In a look whose door is a blast door they open by themselves, chosen or not.
      const steel = setPieceParts({ ...r.placement, overrides: { ...r.placement.overrides, roles: { door: 'blast' } } }, def, 'core.prototype', library).entities.filter((e): e is Door => e.kind === 'door' && e.style === 'blast');
      expect(steel.every((e) => e.auto), def.id).toBe(true);
      const told = placeSetPieceCommand(blank(), def.id, 4, 4, 0, 0, { overrides: { options: { [DOORS_OPEN]: 'near' } } });
      if ('error' in told) throw new Error(told.error);
      expect(doors(told.placement)).toHaveLength(doors(old).length);
      expect(doors(told.placement).filter((e) => e.auto)).toHaveLength(doors(old).filter((e) => e.auto).length);
    }
    expect(tried).toBeGreaterThan(15);
  });

  it('a step list that hangs a door without saying how: by hand where there was none, else as it was', () => {
    const m = new MapActions(blank());
    m.step({ op: 'room', rect: [0, 0, 2, 2] });
    m.step({ op: 'opening', edge: [1, 0, 'S'], style: 'door' });
    m.step({ op: 'door', edge: [1, 0, 'S'], kind: 'oak' });
    expect(played(m.doc)[0]).toMatchObject({ style: 'oak', auto: false });
    m.step({ op: 'door', edge: [1, 0, 'S'], kind: 'oak', opens: 'near' });
    m.step({ op: 'door', edge: [1, 0, 'S'], kind: 'dorm' });
    expect(played(m.doc)[0]).toMatchObject({ style: 'dorm', auto: true });
  });
});

describe('what a map has already stays', () => {
  it('a loose door told by a step list only how it opens stays where it stands, its wall uncut', () => {
    const d = blank();
    const door = { id: 'loose', kind: 'door', position: [4.25, 0, 0], yaw: Math.PI / 2, startOpen: false, locked: false, auto: true, style: 'oak' } as Door;
    const m = new MapActions({ ...d, entities: [...d.entities, door], classicStructure: { ...d.classicStructure, tiles: [{ id: 'room', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 } as MapDocument['classicStructure']['tiles'][number]] } });
    const tiles = m.doc.classicStructure.tiles;
    m.step({ op: 'set', id: 'loose', door: { opens: 'press' } });
    expect(m.doc.entities.find((e) => e.id === 'loose')).toEqual({ ...door, auto: false });
    expect(m.doc.classicStructure.tiles).toEqual(tiles);
  });

  it('a loose door given another look by a step list keeps its lock and how it opens', () => {
    const d = blank();
    for (const [locked, auto, startOpen] of [[true, true, false], [true, false, false], [false, true, true], [false, false, false]] as const) {
      const door = { id: 'loose', kind: 'door', position: [60, 0, 60], yaw: 0, startOpen, locked, auto } as Door;
      const m = new MapActions({ ...d, entities: [...d.entities, door] });
      m.step({ op: 'set', id: 'loose', door: { kind: 'gym', parts: { finish: 'maroon' } } });
      expect(m.doc.entities.find((e) => e.id === 'loose')).toMatchObject({ style: 'gym', locked, auto, startOpen });
    }
  });

  it('a doorway, a door and a piece saved before 30 December open by themselves, also after other edits and an undo', () => {
    let d = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 2, y1: 2 }, 0));
    d = run(d, openingCommand(d, south, 0, 'door'));
    const piece = placeSetPieceCommand(d, 'setpiece.casemate', 6, 6, 0);
    d = run(d, piece);
    // As they were saved: the doorway a bare word, the door by the rule of the format, the piece without the option.
    const raw = JSON.parse(serializeMap(d)) as { setPieceDefs: { building?: { storeys: { edges?: Record<string, unknown> }[] }; parts: { kind: string; auto?: boolean }[] }[]; setPieces: { overrides?: unknown }[]; entities: unknown[] };
    for (const def of raw.setPieceDefs) {
      for (const st of def.building?.storeys ?? []) for (const [k, v] of Object.entries(st.edges ?? {})) if (typeof v === 'object') st.edges![k] = 'door';
      for (const p of def.parts) if (p.kind === 'door') p.auto = true;
    }
    for (const p of raw.setPieces) delete p.overrides;
    raw.entities.push({ id: 'old_door', kind: 'door', position: [60, 0, 60], yaw: 0 });
    const r = loadMap(JSON.stringify(raw), undefined, { forEditing: true });
    if (!r.ok) throw new Error(JSON.stringify(r.issues));
    const before = played(r.map);
    expect(before).toHaveLength(4);
    expect(before.every((x) => x.auto)).toBe(true);
    // The doorway clicked again, another shape, a window beside it; then undone.
    const c = openingCommand(r.map, south, 0, 'door_round');
    let e = run(r.map, c);
    e = run(e, openingCommand(e, { bay: [0, 0], side: 'S' }, 0, 'window'));
    expect(played(reopened(e)).every((x) => x.auto)).toBe(true);
    expect(played(applyCommand(run(r.map, c), invertCommand((c as { command: EditCommand }).command)))).toEqual(before);
  });
});

describe('a door that opened by itself, switched to by hand in MapMaker', () => {
  const step = (d: MapDocument, r: { command: EditCommand } | { error: string }): { after: MapDocument; undo: EditCommand } => {
    if ('error' in r) throw new Error(r.error);
    return { after: applyCommand(d, r.command), undo: invertCommand(r.command) };
  };
  const autos = (d: MapDocument) => played(d).map((x) => x.auto);

  it('in a building: undone it opens by itself again, redone and reopened it waits for Use, and so through every rebuild', () => {
    let d = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 2, y1: 2 }, 0));
    d = run(d, openingCommand(d, south, 0, 'door'));
    d = run(d, doorCommand(d, south, 0, { kind: 'oak' }));
    expect(autos(d)).toEqual([true]);
    const { after, undo } = step(d, doorCommand(d, south, 0, { kind: 'oak', press: true }));
    expect(autos(after)).toEqual([false]);
    const back = applyCommand(after, undo);
    expect(serializeMap(back)).toBe(serializeMap(d));
    expect(autos(applyCommand(back, invertCommand(undo)))).toEqual([false]);
    // Reopened, then built on: larger, a storey over it, a window and a second door beside it, the building turned.
    let e = reopened(after);
    e = run(e, roomCommand(e, { x0: 3, y0: 0, x1: 4, y1: 2 }, 0));
    e = run(e, roomCommand(e, { x0: 0, y0: 0, x1: 2, y1: 2 }, 1));
    e = run(e, openingCommand(e, { bay: [0, 0], side: 'S' }, 0, 'window'));
    e = run(e, openingCommand(e, { bay: [2, 0], side: 'S' }, 0, 'door'));
    expect(autos(reopened(e))).toEqual([false, false]);
    for (const def of e.setPieceDefs!) for (const p of deriveBuilding(def.building!).parts) if (p.kind === 'door') expect(p.auto).toBe(false);
    e = { ...e, setPieces: e.setPieces!.map((p) => ({ ...p, rotation: 1 as const })) };
    expect(autos(reopened(e))).toEqual([false, false]);
  });

  it('a loose one and a piece’s: undone as they were, reopened as they were set', () => {
    const base = blank();
    const door = { id: 'loose', kind: 'door', position: [60, 0, 60], yaw: 0, startOpen: false, locked: false, auto: true, style: 'oak' } as Door;
    const d = run({ ...base, entities: [...base.entities, door] }, placeSetPieceCommand(base, 'setpiece.casemate', 6, 6, 0, 0, { overrides: { options: { [DOORS_OPEN]: 'near' } } }));
    expect(autos(d)).toEqual([true, true, true]);
    const loose = step(d, { command: { kind: 'updateEntities', before: [door], after: [{ ...door, auto: false }] } });
    expect(played(reopened(loose.after)).filter((x) => !x.auto).map((x) => x.id)).toEqual(['loose']);
    expect(applyCommand(loose.after, loose.undo).entities).toEqual(d.entities);
    const p = d.setPieces![0]!;
    const set = updateSetPieceCommand(d, p, placementWithOption(p, library.pieces.get(p.piece)!, DOORS_OPEN, 'hand'));
    const piece = step(d, 'error' in set ? set : { command: set });
    expect(played(reopened(piece.after)).filter((x) => x.auto).map((x) => x.id)).toEqual(['loose']);
    expect(applyCommand(piece.after, piece.undo).setPieces).toEqual(d.setPieces);
  });
});
