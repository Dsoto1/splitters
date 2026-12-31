// A new door waits for Use, and goes on doing so whatever is done with it: undone and redone, saved and opened again, saved as a
// set piece and put down again. The three kinds of place a door hangs in: of its own, in a room tile's side, in a building's opening.
import { expect, it } from 'vitest';
import {
  EditHistory, addSetPieceDefCommand, applyCommand, buildingDefinition, builtInSetPieces, fitDoor, loadMap, newMapDocument, newScenarioEntity, openingCommand, piecesFor, placeSetPieceCommand, roomCommand, serializeMap, setPieceFromSelection,
  sizedToWall, tileSideMiddle, withCopyLook, type EditCommand, type MapDocument, type MapEntity, type SetPieceDefinition,
} from '../src/index.ts';

type Door = Extract<MapEntity, { kind: 'door' }>;
const library = builtInSetPieces();
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error((r as { error: string }).error);
  return r as T;
};
const opened = (d: MapDocument, forEditing: boolean): MapDocument => {
  const r = loadMap(serializeMap(d), undefined, forEditing ? { forEditing: true } : undefined);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
};
/** How each door plays. */
const doors = (d: MapDocument) => opened(d, false).entities.filter((e): e is Door => e.kind === 'door').map((e) => ({ auto: e.auto, locked: e.locked, startOpen: e.startOpen }));
const BY_HAND = { auto: false, locked: false, startOpen: false };

const room = { id: 'room', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 as const, edges: { '0,0,0:S': 'door' as const } };
/** (With a room far off: a map needs something to stand on.) */
const start = (tiles: MapDocument['classicStructure']['tiles'] = []): MapDocument => {
  const d = newMapDocument('Kept', new Date(0));
  return { ...d, terrain: null, classicStructure: { ...d.classicStructure, tiles: [...tiles, { id: 'away', tile: 'core.room', x: 12, y: 12, z: 0, rotation: 0 }] } };
};
/** Each: the map before, the edit that makes the door, and what of the map is saved as a set piece after it. */
const PLACES: Record<string, { map: MapDocument; hang: (d: MapDocument) => EditCommand; piece: (d: MapDocument) => SetPieceDefinition }> = {
  'of its own': {
    map: start(),
    hang: (d) => ({ kind: 'addEntities', entities: [newScenarioEntity('door', [4, 0, 4], 0, d) as Door] }),
    piece: (d) => ok(setPieceFromSelection(d, { tiles: [], entities: d.entities.filter((e) => e.kind === 'door').map((e) => e.id) }, [0, 0, 0])).definition,
  },
  'in a room tile’s side': {
    map: start([room]),
    // (As the wall card's "Hang a door".)
    hang: (d) => {
      const m = tileSideMiddle(d, { cell: [0, 0, 0], side: 'S' });
      const fit = fitDoor(d, sizedToWall(d, newScenarioEntity('door', [m.x, m.y, m.z], m.yaw, d) as Door));
      return { kind: 'batch', commands: [{ kind: 'addEntities', entities: [fit.door] }, ...fit.commands] };
    },
    piece: (d) => ok(setPieceFromSelection(d, { tiles: ['room'], entities: d.entities.filter((e) => e.kind === 'door').map((e) => e.id) }, [0, 0, 0])).definition,
  },
  'in a building’s opening': {
    map: applyCommand(start(), ok(roomCommand(start(), { x0: 0, y0: 0, x1: 2, y1: 2 }, 0)).command),
    hang: (d) => ok(openingCommand(d, { bay: [1, 0], side: 'S' }, 0, 'door')).command,
    piece: (d) => {
      const [copy] = d.setPieces!;
      return buildingDefinition('local.house', 'House', withCopyLook(d, piecesFor(d, library).get(copy!.piece) as never, library, [copy!]).building);
    },
  },
};

for (const [where, { map, hang, piece }] of Object.entries(PLACES))
  it(`${where}: by hand after undo and redo, saved and opened again, and saved as a set piece`, () => {
    const history = new EditHistory(map);
    const before = serializeMap(history.doc);
    history.execute('Door', hang(history.doc));
    const made = serializeMap(history.doc);
    expect(doors(history.doc)).toEqual([BY_HAND]);
    history.undo();
    expect(serializeMap(history.doc)).toBe(before);
    history.redo();
    expect(serializeMap(history.doc)).toBe(made);
    const again = opened(history.doc, true);
    expect(JSON.parse(serializeMap(again))).toEqual(JSON.parse(made));
    expect(doors(again)).toEqual([BY_HAND]);
    // Put down on another map, saved there too.
    let other = applyCommand(start(), ok(addSetPieceDefCommand(start(), { ...piece(again), id: 'local.kept' })));
    other = applyCommand(other, ok(placeSetPieceCommand(other, 'local.kept', 5, 5, 0)).command);
    expect(doors(opened(other, true))).toEqual([BY_HAND]);
  });
