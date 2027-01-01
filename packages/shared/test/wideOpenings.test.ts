// A wide opening on a bay corner stands in two bays of wall (windows, a wide arch: docs/MAPMAKER_BUILD_TOOL.md, question 2a).
// It is stored on one of the two, and what was done on the other half (Erase, Wall, No wall, another opening) showed
// nothing, but stayed stored under the window, to come out when the window went. Now either half is the opening.
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  builtInSetPieces,
  edgeStyleAt,
  eraseCommand,
  expandSetPieces,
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
/** A room of 4 by 2 bays with a pair of windows in its south wall, on the corner between the second and the third bay; turned. */
const room = (quarters: number, style: BuildingEdgeStyle = 'windows'): MapDocument => {
  const d = newMapDocument('Wide openings');
  const blank: MapDocument = { ...d, terrain: null, classicStructure: { ...d.classicStructure, tiles: [] } };
  const doc = run(blank, roomCommand(blank, { x0: 0, y0: 0, x1: 3, y1: 1 }, 0, 'room', lib));
  const wide = run(doc, openingCommand(doc, { bay: [1, 0], side: 'S' }, 0, style, true, lib));
  return quarters ? run(wide, rotateSetPieceCommand(wide, wide.setPieces![0]!.id, quarters)) : wide;
};
const sides = (['N', 'E', 'S', 'W'] as const).flatMap((side) => Array.from({ length: 144 }, (_, i): MapEdge => ({ bay: [(i % 12) - 6, Math.floor(i / 12) - 6], side })));
/** The two sides of the map the windows stand on, as the wall's card has them: the one they are stored on, and the other. */
const halves = (doc: MapDocument): [MapEdge, MapEdge] => {
  const wall = sides.map((e) => wallAt(doc, e, 0, lib)).find((w) => w?.corner)!;
  return [wall.edge, wall.span!];
};
/** The openings in the walls, and every choice stored for them. */
const has = (doc: MapDocument) => ({
  seen: expandSetPieces(doc, lib).map.entities.flatMap((e) => (e.kind === 'block' ? (e.doorways ?? []).map((w) => w.style) : [])),
  open: expandSetPieces(doc, lib).map.entities.filter((e) => e.kind === 'block' && e.size[1] > 2 && Math.max(e.size[0], e.size[2]) > 1).reduce((n, e) => n + (e.kind === 'block' ? Math.round(Math.max(e.size[0], e.size[2])) : 0), 0),
  stored: doc.setPieceDefs![0]!.building!.storeys[0]!.edges ?? {},
});

describe.each([0, 1, 2, 3])('a wide window, the room turned %i quarters', (quarters) => {
  it('is one opening from either half: on the card, and by name', () => {
    const doc = room(quarters);
    const [one, other] = halves(doc);
    expect(wallAt(doc, other, 0, lib)).toEqual(wallAt(doc, one, 0, lib));
    expect([one, other].map((e) => edgeStyleAt(doc, e, 0, lib))).toEqual(['windows', 'windows']);
  });

  it('Erase on either half takes it out, and nothing stays stored', () => {
    const doc = room(quarters);
    for (const edge of halves(doc)) expect(has(run(doc, eraseCommand(doc, { kind: 'edge', edge }, 0, lib)))).toMatchObject({ seen: [], stored: {} });
  });

  it('a wall, no wall and another opening on either half show there', () => {
    const doc = room(quarters);
    const whole = has(run(doc, wallCommand(doc, [halves(doc)[0]], 0, 'wall', lib)));
    for (const edge of halves(doc)) {
      expect(has(run(doc, wallCommand(doc, [edge], 0, 'wall', lib)))).toEqual(whole);
      const open = has(run(doc, wallCommand(doc, [edge], 0, 'none', lib)));
      expect([open.seen, Object.values(open.stored)]).toEqual([[], ['open']]);
      expect(open.open).toBeLessThan(whole.open - 2);
      const slit = run(doc, openingCommand(doc, edge, 0, 'slit', false, lib));
      expect([has(slit).seen, Object.values(has(slit).stored), wallAt(slit, edge, 0, lib)!.style]).toEqual([['slit'], ['slit'], 'slit']);
    }
  });
});

it('a choice left under a wide window by an older map: the card and Erase go by the window one sees, and it goes with it', () => {
  const doc = room(0);
  const old: MapDocument = { ...doc, setPieceDefs: doc.setPieceDefs!.map((d) => ({ ...d, building: { ...d.building!, storeys: [{ ...d.building!.storeys[0]!, edges: { ...d.building!.storeys[0]!.edges, '2,0:S': 'open' } }] } })) };
  const [, other] = halves(doc);
  expect(has(old).seen).toEqual(['windows']);
  expect(wallAt(old, other, 0, lib)).toMatchObject({ style: 'windows', corner: true });
  expect(has(run(old, eraseCommand(old, { kind: 'edge', edge: other }, 0, lib)))).toMatchObject({ seen: [], stored: {} });
});
