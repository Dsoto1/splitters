// Designing a floor (MapMaker 1d, docs/MAPMAKER_BUILD_TOOL.md section 12): a Room drawn inside a storey walls a room
// in it, a stair can't stand in the stairwell of the stair below, and the guides each level draws (the stairs arriving
// and leaving it, the level below's walls traced).
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  buildMapGeometry,
  buildingsOn,
  builtInSetPieces,
  expandSetPieces,
  invertCommand,
  newMapDocument,
  roomCommand,
  roomInside,
  stairCommand,
  stairLinks,
  stairsArriving,
  stairsLeaving,
  wallCommand,
  wallTraces,
  wellAt,
  type EditCommand,
  type MapDocument,
} from '../src/index.ts';

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const blank = (): MapDocument => {
  const d = newMapDocument('Floors');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] } };
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
const err = (r: object): string => ('error' in r ? String((r as { error: string }).error) : '');

/** A 4 × 3-bay room (map bays 0..3, 0..2) with a stair in its south-west bay climbing east to Level 1. */
function withStair(): MapDocument {
  let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 3, y1: 2 }, 0));
  doc = run(doc, stairCommand(doc, 0, 0, 0, 'straight', 'E'));
  return doc;
}

describe('a Room drawn inside a storey (designing a floor)', () => {
  it('walls a room inside the building, its walls kept as they were around it; one undo step', () => {
    const doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 3, y1: 2 }, 0));
    expect(roomInside(doc, { x0: 2, y0: 1, x1: 3, y1: 2 }, 0)?.placement.id).toBe(buildingsOn(doc)[0]!.placement.id);
    const r = ok(roomCommand(doc, { x0: 2, y0: 1, x1: 3, y1: 2 }, 0));
    const next = applyCommand(doc, r.command);
    expect(buildingsOn(next)).toHaveLength(1);
    const walls = Object.entries(buildingsOn(next)[0]!.def.building.storeys[0]!.edges ?? {}).filter(([, v]) => v === 'wall');
    // The room's west side (two bay edges) and south side (two), inside the building; its north and east are the outline.
    expect(walls).toHaveLength(4);
    expect(applyCommand(next, invertCommand(r.command))).toEqual(doc);
    // Drawn again: nothing to wall.
    expect(err(roomCommand(next, { x0: 2, y0: 1, x1: 3, y1: 2 }, 0))).toMatch(/Already a room/);
    // A Floor there: there is floor already.
    expect(err(roomCommand(next, { x0: 2, y0: 1, x1: 2, y1: 1 }, 0, 'floor'))).toMatch(/floor here already/);
  });

  it('on the storey a stair brought: the floor designed there, a wall never across the flight below’s top or a flight', () => {
    let doc = withStair();
    // Level 1: the stair's landing (bays (0..2, 0)); the rest of the level drawn as a room joining it (a wall between, 3 bay edges).
    doc = run(doc, roomCommand(doc, { x0: 0, y0: 1, x1: 3, y1: 2 }, 1));
    const walls = () => Object.values(buildingsOn(doc)[0]!.def.building.storeys.find((s) => s.z === 1)!.edges ?? {}).filter((v) => v === 'wall');
    expect(walls()).toHaveLength(3);
    // A room inside it, in its east half: walled on its west (two bay edges); its south is the landing's wall and the outline.
    doc = run(doc, roomCommand(doc, { x0: 2, y0: 1, x1: 3, y1: 2 }, 1));
    expect(walls()).toHaveLength(5);
    // On the ground floor a room across the stair's two bays would cut the flight.
    expect(err(roomCommand(doc, { x0: 1, y0: 0, x1: 3, y1: 2 }, 0))).toMatch(/across the stair/);
  });

  it('closes a terrace side left open, and a Room over a Floor walls it in', () => {
    let doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 0 }, 0, 'floor'));
    doc = run(doc, roomCommand(doc, { x0: 0, y0: 0, x1: 1, y1: 0 }, 0));
    expect(buildingsOn(doc)[0]!.def.building.storeys[0]!.edges ?? {}).toEqual({});
  });
});

describe('stairs and the storeys they join', () => {
  it('no stair in the stairwell of the stair from below; next to it, one climbs on', () => {
    let doc = withStair();
    doc = run(doc, roomCommand(doc, { x0: 0, y0: 1, x1: 3, y1: 2 }, 1));
    expect(err(stairCommand(doc, 0, 0, 1, 'straight', 'N'))).toMatch(/stairwell/);
    expect(err(stairCommand(doc, 1, 0, 1, 'straight', 'N'))).toMatch(/stairwell/);
    expect('error' in stairCommand(doc, 2, 1, 1, 'straight', 'N')).toBe(false);
  });

  it('a stair links its levels: its stairwell, its top step level with the floor it arrives on; turned buildings too', () => {
    const doc = withStair();
    const links = stairLinks(doc);
    expect(links).toHaveLength(1);
    const l = links[0]!;
    expect([l.from, l.to, l.dir, l.kind]).toEqual([0, 1, 'E', 'straight']);
    expect(l.bays).toEqual([
      [0, 0],
      [1, 0],
    ]);
    expect(l.well).toEqual({ x0: -4, z0: -4, x1: 4, z1: 0 });
    // The top step: the last of 16 treads over 7.5 m, flush with Level 1's floor, 3 m wide across the flight.
    expect(l.top.max[1]).toBe(4);
    expect(l.top.max[0]).toBeCloseTo(4, 2);
    expect(l.top.max[2] - l.top.min[2]).toBeCloseTo(3, 3);
    expect(stairsArriving(links, 1)).toEqual([l]);
    expect(stairsLeaving(links, 0)).toEqual([l]);
    expect(stairsArriving(links, 0)).toEqual([]);
    expect(wellAt(links, 1, 0, 1)).toBe(l);
    expect(wellAt(links, 1, 0, 0)).toBeNull();
    expect(wellAt(links, 2, 0, 1)).toBeNull();
    // The top step is where the stair's own top tread is drawn.
    const boxes = buildMapGeometry(expandSetPieces(doc, builtInSetPieces()).map).filter((b) => b.sourceId?.startsWith('sp_'));
    expect(boxes.some((b) => Math.abs(b.max[1] - 4) < 1e-6 && Math.abs(b.max[0] - l.top.max[0]) < 1e-3 && Math.abs(b.min[0] - l.top.min[0]) < 1e-3)).toBe(true);
    // A building turned a quarter: the link follows it on the map.
    const p = buildingsOn(doc)[0]!.placement;
    const turned = applyCommand(doc, { kind: 'updateSetPieces', before: [p], after: [{ ...p, rotation: 1 }] });
    const t = stairLinks(turned)[0]!;
    expect(t.dir).not.toBe('E');
    const tb = buildMapGeometry(expandSetPieces(turned, builtInSetPieces()).map).filter((b) => b.sourceId?.startsWith('sp_'));
    expect(tb.some((b) => Math.abs(b.max[1] - 4) < 1e-6 && Math.abs((b.min[0] + b.max[0]) / 2 - (t.top.min[0] + t.top.max[0]) / 2) < 1e-3 && Math.abs((b.min[2] + b.max[2]) / 2 - (t.top.min[2] + t.top.max[2]) / 2) < 1e-3)).toBe(true);
  });

  it('the level below’s walls traced: walls and jambs, not floors, roofs or the flight in its stairwell', () => {
    let doc = withStair();
    doc = run(doc, wallCommand(doc, [{ bay: [2, 1], side: 'E' }], 0));
    const boxes = buildMapGeometry(expandSetPieces(doc, builtInSetPieces()).map);
    const links = stairLinks(doc);
    const traces = wallTraces(boxes, 0, 4, stairsLeaving(links, 0).map((l) => l.well));
    expect(traces.length).toBeGreaterThan(4);
    // Every trace is thin (a wall's footprint), none inside the stairwell.
    for (const r of traces) expect(Math.min(r.x1 - r.x0, r.z1 - r.z0)).toBeLessThanOrEqual(1);
    const w = links[0]!.well;
    expect(traces.some((r) => r.x0 >= w.x0 && r.x1 <= w.x1 && r.z0 >= w.z0 && r.z1 <= w.z1)).toBe(false);
    // The inner wall (on the line x = 8, between bays 2 and 3) is traced (v63: between the posts at its ends).
    expect(traces.some((r) => r.x0 < 8 && r.x1 > 8 && r.z1 - r.z0 > 2.5)).toBe(true);
    // Nothing on the level above is traced as the level below.
    expect(wallTraces(boxes, 2, 4)).toEqual([]);
  });
});
