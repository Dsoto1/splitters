// (LONG-BUILDING) A building of more levels or parts than a piece of the map format holds, in sections: together they
// are the building in one piece, each within the format's limits, and an edit makes only what it touches again.
import { afterEach, describe, expect, it } from 'vitest';
import {
  applyCommand,
  asOne,
  BUILDING_LIMITS,
  buildingAt,
  buildingsOn,
  builtInSetPieces,
  ceilingCommand,
  coplanarOverlaps,
  deckCommand,
  derivationOf,
  digBasementCommand,
  dressBuildingCommand,
  EditHistory,
  eraseCommand,
  expandSetPieces,
  flatOf,
  holeCommand,
  inWhole,
  loadMap,
  newMapDocument,
  openingCommand,
  pieceAsItStands,
  piecesFor,
  postCommand,
  roomCommand,
  sectionsWith,
  serializeMap,
  setRoofCommand,
  stairCommand,
  stepsCommand,
  wallCommand,
  type EditCommand,
  type MapDocument,
  type MapEdge,
  type MapEntity,
} from '../src/index.ts';

const lib = builtInSetPieces();
type Block = Extract<MapEntity, { kind: 'block' }>;
type Step = (doc: MapDocument) => { command: EditCommand } | { error: string };
const blank = (): MapDocument => {
  const d = newMapDocument('Long buildings');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] } };
};
const made = (steps: readonly Step[], doc: MapDocument = blank()): MapDocument => {
  for (const [i, step] of steps.entries()) {
    const r = step(doc);
    if ('error' in r) throw new Error(`step ${i + 1}: ${r.error}`);
    doc = applyCommand(doc, r.command);
  }
  return doc;
};
const room = (x: number, y: number, w: number, d: number, level: number, kind: 'room' | 'floor' = 'room'): Step => (doc) => roomCommand(doc, { x0: x, y0: y, x1: x + w - 1, y1: y + d - 1 }, level, kind);
const tower = (x: number, y: number, n: number, from: number, to: number): Step[] => Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => room(x, y, n, n, from < to ? from + i : from - i));
const walled = (x0: number, y0: number, n: number, level: number): Step => (doc) =>
  wallCommand(doc, Array.from({ length: n * (n - 1) }, (_, i): MapEdge[] => [{ bay: [x0 + (i % (n - 1)), y0 + Math.floor(i / (n - 1))], side: 'E' }, { bay: [x0 + Math.floor(i / (n - 1)), y0 + (i % (n - 1))], side: 'N' }]).flat(), level);

// The parts of a map as played: slabs and beams by the metre they cover (a cut divides them), every other part as it is.
const r3 = (v: number) => Math.round(v * 1000) / 1000 + 0;
function asPlayed(doc: MapDocument): { parts: string[]; slabs: Map<string, number> } {
  const slabs = new Map<string, number>();
  const parts: string[] = [];
  const { map } = expandSetPieces(doc, lib);
  for (const e of map.entities) {
    const at = [e.position[0], e.position[1], e.position[2]].map(r3).join();
    if (e.kind === 'block' && e.size[1] <= 0.5 && e.size[0] >= 2 && e.size[2] >= 2 && !e.pitch && !e.roll) {
      const b = e as Block;
      for (let x = b.position[0] - b.size[0] / 2 + 1; x < b.position[0] + b.size[0] / 2; x += 2)
        for (let z = b.position[2] - b.size[2] / 2 + 1; z < b.position[2] + b.size[2] / 2; z += 2) {
          const k = `${r3(x)},${r3(b.position[1])},${r3(z)} ${b.material}`;
          slabs.set(k, (slabs.get(k) ?? 0) + 1);
        }
      continue;
    }
    // (The beam under a hanging floor's edge is as long as the floor: by the metre too.)
    if (e.kind === 'block' && e.size[1] === 0.25 && Math.min(e.size[0], e.size[2]) === 0.3 && Math.max(e.size[0], e.size[2]) % 4 === 0 && !e.pitch && !e.roll) {
      const along = e.size[0] > e.size[2] ? 0 : 2;
      for (let d = -e.size[along] / 2 + 2; d < e.size[along] / 2; d += 4) {
        const at = [...e.position];
        at[along]! += d;
        const k = `beam ${at.map(r3).join()} ${along}`;
        slabs.set(k, (slabs.get(k) ?? 0) + 1);
      }
      continue;
    }
    const { id: _id, position: _p, ...rest } = e as MapEntity & { size?: unknown };
    parts.push(`${at} ${JSON.stringify(Object.fromEntries(Object.entries(rest).sort(([a], [b]) => (a < b ? -1 : 1))))}`);
  }
  return { parts: parts.sort(), slabs };
}
/** Nothing one has that the other hasn't. */
function alike(a: ReturnType<typeof asPlayed>, b: ReturnType<typeof asPlayed>): void {
  const less = (p: readonly string[], q: readonly string[]) => {
    const left = [...q];
    return p.filter((v) => {
      const i = left.indexOf(v);
      if (i >= 0) left.splice(i, 1);
      return i < 0;
    });
  };
  const [sa, sb] = [a, b].map((x) => [...x.slabs].map(([k, n]) => `${k} x${n}`));
  expect({ more: [...less(a.parts, b.parts), ...less(sa!, sb!)], missing: [...less(b.parts, a.parts), ...less(sb!, sa!)] }).toEqual({ more: [], missing: [] });
}
const sections = (doc: MapDocument) => (doc.setPieces ?? []).length;
/** The sections together are the building in one piece, each inside the format's limits; the map saves and opens again. */
function whole(doc: MapDocument): void {
  const [a, b] = [asPlayed(doc), asPlayed(asOne(doc))];
  alike(a, b);
  expect([...a.slabs.values()].every((n) => n === 1)).toBe(true);
  for (const d of doc.setPieceDefs ?? []) for (const l of BUILDING_LIMITS) expect(l.count(d), l.refused).toBeLessThanOrEqual(l.most);
  const back = loadMap(serializeMap(doc));
  expect(back.ok).toBe(true);
  // (Opened again, its sections make the same building.)
  if (back.ok) expect(asPlayed(back.map)).toEqual(a);
}
/** The same steps with a piece holding only so many parts: cuts through all sorts of buildings, not only tall ones. */
const PARTS = BUILDING_LIMITS.find((l) => /parts/.test(l.refused))! as { most: number };
afterEach(() => {
  PARTS.most = 1024;
});
const furnished: Step[] = [
  room(0, 0, 6, 5, 0),
  (d) => wallCommand(d, [0, 1, 2, 3, 4].map((y): MapEdge => ({ bay: [2, y], side: 'E' })), 0),
  (d) => openingCommand(d, { bay: [2, 1], side: 'E' }, 0, 'door'),
  (d) => openingCommand(d, { bay: [1, 0], side: 'S' }, 0, 'windows', true),
  (d) => stairCommand(d, 4, 1, 0, 'straight', 'N'),
  room(0, 0, 6, 5, 1),
  (d) => openingCommand(d, { bay: [5, 2], side: 'E' }, 1, 'arch'),
  (d) => stairCommand(d, 1, 1, 1, 'u', 'N'),
  room(0, 0, 4, 5, 2),
  room(4, 0, 2, 5, 2, 'floor'),
  room(-2, 1, 2, 2, 2),
  (d) => deckCommand(d, { x0: 1, y0: 4, x1: 3, y1: 4 }, 2, 1.5),
  (d) => stepsCommand(d, 0, 4, 2, 'E', 1.5),
  (d) => holeCommand(d, 6, 6, 1),
  (d) => postCommand(d, 2, 3, 2, 'round'),
  room(1, 0, 3, 3, 3),
  (d) => ceilingCommand(d, { x0: 4, y0: 0, x1: 5, y1: 1 }, 2, 'roof'),
];

describe('a building in sections', () => {
  it('a tower from -16 to 16 is built storey by storey, up and down', () => {
    const doc = made([...tower(0, 0, 4, 0, 15), ...tower(0, 0, 4, -1, -16)]);
    expect(buildingsOn(doc)).toHaveLength(1);
    expect(buildingsOn(doc)[0]!.def.building.storeys).toHaveLength(32);
    expect(sections(doc)).toBe(3);
    whole(doc);
  });

  for (const most of [40, 70, 110, 200])
    it(`cut anywhere (${most} parts a section), a furnished house is the same house`, () => {
      const one = made(furnished);
      expect(sections(one)).toBe(1);
      PARTS.most = most;
      let doc = blank();
      for (const step of furnished) {
        doc = made([step], doc);
        whole(doc);
      }
      expect(sections(doc)).toBeGreaterThan(1);
      alike(asPlayed(doc), asPlayed(one));
    });
});
