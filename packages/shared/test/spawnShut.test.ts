// The house walkthrough (2026-12-12): a wall drawn through a spawn point said nothing until Validation did. The Build
// tool now says so before the click and after it (client editor/buildTool.ts), from what the build adds as played:
// editor/spawnShut.ts.
import { describe, expect, it } from 'vitest';
import {
  SPAWN_BODY,
  applyCommand,
  buildMapGeometry,
  builtInSetPieces,
  expandSetPieces,
  mapBayEdgeAt,
  newMapDocument,
  roomCommand,
  shortList,
  spawnsShutIn,
  stairCommand,
  wallCommand,
  type EditCommand,
  type MapDocument,
  type WorldBox,
} from '../src/index.ts';

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const blank = (): MapDocument => {
  const d = newMapDocument('Spawns');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, entities: [] };
};
/** What a build adds, as played: the buildings' boxes after it that weren't there before (as the Build tool's ghost works them out). */
const added = (doc: MapDocument, cmd: EditCommand): WorldBox[] => {
  const boxes = (d: MapDocument) => buildMapGeometry(expandSetPieces({ ...d, entities: [], terrain: null }, builtInSetPieces()).map).filter((b) => b.sourceId?.startsWith('sp_') && b.kind !== 'barrier');
  const key = (b: WorldBox) => `${b.min.map((v) => v.toFixed(2))}|${b.max.map((v) => v.toFixed(2))}`;
  const there = new Set(boxes(doc).map(key));
  return boxes(applyCommand(doc, cmd)).filter((b) => !there.has(key(b)));
};
const spawn = (id: string, x: number, y: number, z: number): MapDocument['entities'][number] => ({ id, kind: 'spawn', position: [x, y, z], yaw: 0, faction: null });
const withSpawns = (doc: MapDocument, ...s: MapDocument['entities']): MapDocument => ({ ...doc, entities: [...doc.entities, ...s] });

describe('a spawn point in what the Build tool builds', () => {
  it('a wall through a spawn point names it; one a step beside the wall is left alone', () => {
    const doc = blank();
    // The bay edge nearest (10, 10.2) on the ground level, wherever the grid puts it.
    const e = mapBayEdgeAt(10, 10.2);
    const cmd = ok(wallCommand(doc, [{ bay: e.bay, side: e.side }], 0)).command;
    const boxes = added(doc, cmd);
    expect(boxes.length).toBeGreaterThan(0);
    // The wall itself: the tallest upright box it adds.
    const wall = [...boxes].filter((b) => !b.yaw && !b.pitch && !b.roll).sort((a, b) => b.max[1] - b.min[1] - (a.max[1] - a.min[1]))[0]!;
    const cx = (wall.min[0] + wall.max[0]) / 2;
    const cz = (wall.min[2] + wall.max[2]) / 2;
    const thin = wall.max[0] - wall.min[0] < wall.max[2] - wall.min[2] ? 'x' : 'z';
    const beside = thin === 'x' ? [cx + 1.5, cz] : [cx, cz + 1.5];
    const map = withSpawns(doc, spawn('in_wall', cx, wall.min[1], cz), spawn('beside', beside[0]!, wall.min[1], beside[1]!));
    expect(spawnsShutIn(map, boxes)).toEqual(['in_wall']);
    // (Only spawn points: a pickup in the wall is another check's business.)
    expect(spawnsShutIn({ entities: [{ id: 'p', kind: 'pickup', item: 'core.health_small', position: [cx, wall.min[1], cz] } as MapDocument['entities'][number]] }, boxes)).toEqual([]);
  });

  it('a room drawn round a spawn point leaves it be: it stands on the new floor, clear of the walls', () => {
    const doc = blank();
    const cmd = ok(roomCommand(doc, { x0: 2, y0: 2, x1: 4, y1: 4 }, 0, 'room')).command;
    const boxes = added(doc, cmd);
    // The room's middle: over its floor slab, away from every wall.
    const xs = boxes.flatMap((b) => [b.min[0], b.max[0]]);
    const zs = boxes.flatMap((b) => [b.min[2], b.max[2]]);
    const mid = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2] as const;
    expect(spawnsShutIn(withSpawns(doc, spawn('inside', mid[0], 0, mid[1])), boxes)).toEqual([]);
    // On its outline, a spawn point is in a wall.
    expect(spawnsShutIn(withSpawns(doc, spawn('on_line', Math.min(...xs) + 0.1, 0, mid[1])), boxes)).toEqual(['on_line']);
  });

  it('a spawn point on the storey below or above the new wall is not in it', () => {
    const doc = blank();
    const e = mapBayEdgeAt(10, 10.2);
    const boxes = added(doc, ok(wallCommand(doc, [{ bay: e.bay, side: e.side }], 0)).command);
    const wall = [...boxes].sort((a, b) => b.max[1] - b.min[1] - (a.max[1] - a.min[1]))[0]!;
    const cx = (wall.min[0] + wall.max[0]) / 2;
    const cz = (wall.min[2] + wall.max[2]) / 2;
    // Standing on the wall's top (its body starts half a metre over it), and a storey under its foot.
    expect(spawnsShutIn(withSpawns(doc, spawn('on_top', cx, wall.max[1], cz), spawn('below', cx, wall.min[1] - 4, cz)), boxes)).toEqual([]);
    // The box asked clear is the validator's: from half a metre to a metre and a half over the feet.
    expect(SPAWN_BODY).toEqual({ up: 1, half: { x: 0.25, y: 0.5, z: 0.25 } });
  });

  it('tilted and turned boxes never warn: their bounds would take in a spawn point beside or under them', () => {
    const doc = withSpawns(blank(), spawn('s', 0, 0, 0));
    const box = (extra: Partial<WorldBox>): WorldBox => ({ min: [-1, 0, -1], max: [1, 3, 1], kind: 'wall', sourceId: 'sp_x_0', ...extra });
    expect(spawnsShutIn(doc, [box({})])).toEqual(['s']);
    expect(spawnsShutIn(doc, [box({ pitch: 0.5 })])).toEqual([]);
    expect(spawnsShutIn(doc, [box({ roll: 0.5 })])).toEqual([]);
    expect(spawnsShutIn(doc, [box({ yaw: 0.4 })])).toEqual([]);
    expect(spawnsShutIn(doc, [])).toEqual([]);
  });

  it('a stair’s steps over a spawn point name it; its lowest step does not', () => {
    const doc = blank();
    const room = applyCommand(doc, ok(roomCommand(doc, { x0: 2, y0: 2, x1: 5, y1: 4 }, 0, 'room')).command);
    const boxes = added(room, ok(stairCommand(room, 3, 3, 0, 'straight', 'E')).command);
    // The flight: the boxes it stands on the storey's floor, each a step higher than the last.
    const floorY = Math.min(...boxes.map((b) => b.min[1]));
    const steps = boxes.filter((b) => Math.abs(b.min[1] - floorY) < 0.01 && b.max[1] - floorY <= 4.01).sort((a, b) => a.max[1] - b.max[1]);
    expect(steps.length).toBeGreaterThan(4);
    const mid = (b: WorldBox) => [(b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2] as const;
    const [lowX, lowZ] = mid(steps[0]!);
    const [highX, highZ] = mid(steps[steps.length - 1]!);
    // Half-way up the flight a spawn point on the floor is inside the steps; at its foot the first step (a quarter of
    // a metre) is under the box its player needs clear.
    expect(steps[0]!.max[1] - floorY).toBeLessThan(SPAWN_BODY.up - SPAWN_BODY.half.y);
    expect(spawnsShutIn(withSpawns(room, spawn('foot', lowX, floorY, lowZ), spawn('in_steps', highX, floorY, highZ)), boxes)).toEqual(['in_steps']);
  });
});

describe('a short list of names', () => {
  it('one, two with "and", more than two counted', () => {
    expect(shortList([])).toBe('');
    expect(shortList(['Spawn 1'])).toBe('Spawn 1');
    expect(shortList(['Spawn 1', 'Spawn 2'])).toBe('Spawn 1 and Spawn 2');
    expect(shortList(['Spawn 1', 'Spawn 2', 'Spawn 3'])).toBe('Spawn 1, Spawn 2 and 1 more');
    expect(shortList(['a', 'b', 'c', 'd', 'e'])).toBe('a, b and 3 more');
    expect(shortList(['a', 'b', 'c'], 3)).toBe('a, b and c');
  });
});
