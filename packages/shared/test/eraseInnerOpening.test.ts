// Erase (and Delete on a part picked with Alt-click) on an opening in a wall inside a building puts the wall back, as it does
// in an outer wall and as its comment says; a second Erase takes the wall. Until 2026-12-27 the first took both: inside a
// building a wall is a stored choice, there is none by itself, so taking the choice off left a gap a bay wide.
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  builtInSetPieces,
  edgeStyleAt,
  eraseCommand,
  newMapDocument,
  openingCommand,
  roomCommand,
  rotateSetPieceCommand,
  wallAt,
  wallCommand,
  type BuildingEdgeStyle,
  type EditCommand,
  type MapDocument,
  type MapEdge,
} from '../src/index.ts';

const lib = builtInSetPieces();
const run = (doc: MapDocument, r: { command: EditCommand } | EditCommand | { error: string }): MapDocument => {
  if ('error' in r) throw new Error(r.error);
  return applyCommand(doc, 'command' in r ? r.command : r);
};
/** A room of 4 by 4 bays with a wall down its middle, north to south, and an opening in that wall; turned. */
const room = (quarters: number, style: BuildingEdgeStyle, corner = false): MapDocument => {
  const d = newMapDocument('Inner wall');
  const blank: MapDocument = { ...d, terrain: null, classicStructure: { ...d.classicStructure, tiles: [] } };
  let doc = run(blank, roomCommand(blank, { x0: 0, y0: 0, x1: 3, y1: 3 }, 0, 'room', lib));
  doc = run(doc, wallCommand(doc, [0, 1, 2, 3].map((y): MapEdge => ({ bay: [1, y], side: 'E' })), 0, 'wall', lib));
  doc = run(doc, openingCommand(doc, { bay: [1, 1], side: 'E' }, 0, style, corner, lib));
  return quarters ? run(doc, rotateSetPieceCommand(doc, doc.setPieces![0]!.id, quarters)) : doc;
};
const edges = (doc: MapDocument) => doc.setPieceDefs![0]!.building!.storeys[0]!.edges;
const WALL = { '1,0:E': 'wall', '1,1:E': 'wall', '1,2:E': 'wall', '1,3:E': 'wall' };
const sides = (['N', 'E', 'S', 'W'] as const).flatMap((side) => Array.from({ length: 256 }, (_, i): MapEdge => ({ bay: [(i % 16) - 8, Math.floor(i / 16) - 8], side })));
/** The sides of the map the opening stands on, each named from both bays. */
const at = (doc: MapDocument): MapEdge[] => sides.filter((e) => wallAt(doc, e, 0, lib)?.style !== 'wall' && wallAt(doc, e, 0, lib)?.style && wallAt(doc, e, 0, lib)!.style !== 'none');
const erase = (doc: MapDocument, edge: MapEdge) => run(doc, eraseCommand(doc, { kind: 'edge', edge }, 0, lib));

describe.each([0, 1, 2, 3])('the room turned %i quarters', (quarters) => {
  it.each(['door', 'window', 'window_sash', 'arch', 'half'] as const)('Erase on a %s in an inner wall puts the wall back, again takes the wall', (style) => {
    const doc = room(quarters, style);
    const two = at(doc);
    expect(two).toHaveLength(2);
    for (const edge of two) {
      const once = erase(doc, edge);
      expect([edges(once), edgeStyleAt(once, edge, 0, lib)]).toEqual([WALL, 'wall']);
      const { '1,1:E': _gone, ...left } = WALL;
      void _gone;
      expect(edges(erase(once, edge))).toEqual(left);
    }
  });

  it('a wide one, by either half: both halves are wall', () => {
    const doc = room(quarters, 'windows', true);
    const four = at(doc);
    expect(four).toHaveLength(4);
    for (const edge of four) expect(edges(erase(doc, edge))).toEqual(WALL);
  });
});
