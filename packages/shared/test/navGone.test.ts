import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics, loadMap, newMapDocument, rulesForMode, type MapDocument, type Vec3 } from '../src/index.ts';
import { LIFT_FLAG, OPENING_BITS, TICK_RATE } from '../src/sim/constants.ts';
import { Match, initNavigation } from '../src/match.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/**
 * Ground that goes, in routing (docs/BOTS.md, "Ground that goes"): a floor that has gone (a crumbled slab, an open
 * trapdoor) is kept off by every route, however many such floors a map has. Before, each took one of the navmesh's 14
 * opening bits and past the 14th nothing was tracked: Sky Islands has 28, its west bridge none, and bots' routes went on
 * over its fallen slabs (all 848 of its bridge falls in 4 matches; the north and south bridges, tracked, none).
 */

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

function map(id: string): MapDocument {
  const r = loadMap(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8'));
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}

/** Knocks out the crumbling slab whose middle is at (x, z), and lets the match tell its navmesh. */
function knockOut(match: Match, x: number, z: number): { min: Vec3; max: Vec3 } {
  const sc = (match as Any).scenario;
  const d = [...sc.destructibles.values()].find((d: Any) => d.block?.e.behaviour === 'crumble' && Math.abs(d.b.box.center.x - x) < 0.3 && Math.abs(d.b.box.center.z - z) < 0.3);
  if (!d) throw new Error(`no slab at ${x}, ${z}`);
  sc.destroy(d, null);
  match.nav.setGone(sc.surfacesGone());
  const b = d.b.box;
  return { min: { x: b.center.x - b.half.x, y: b.center.y - b.half.y, z: b.center.z - b.half.z }, max: { x: b.center.x + b.half.x, y: b.center.y + b.half.y, z: b.center.z + b.half.z } };
}

/** Whether a route's legs pass over the box's footprint at its height. */
function crosses(path: Vec3[] | null, b: { min: Vec3; max: Vec3 }): boolean {
  if (!path) return false;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const c = path[i]!;
    for (let s = 0; s <= 40; s++) {
      const t = s / 40;
      const p = { x: a.x + (c.x - a.x) * t, y: a.y + (c.y - a.y) * t, z: a.z + (c.z - a.z) * t };
      if (p.x > b.min.x && p.x < b.max.x && p.z > b.min.z && p.z < b.max.z && Math.abs(p.y - b.max.y) < 1) return true;
    }
  }
  return false;
}

describe('a floor that has gone', () => {
  it('no route goes over it, past the 14th such floor too (Sky Islands west bridge)', () => {
    const match = new Match(map('sky_islands'), undefined, 1, {});
    const west = { x: -34, y: 3, z: 0 };
    const middle = { x: -8, y: 3, z: 0 };
    const slab = knockOut(match, -19.333, 0);
    expect(crosses(match.nav.findPath(west, middle), slab)).toBe(false);
    expect(crosses(match.nav.findPath(middle, west), slab)).toBe(false);
  });

  it('nor over one of the first 14 (the north bridge: tracked before too)', () => {
    const match = new Match(map('sky_islands'), undefined, 1, {});
    const slab = knockOut(match, 0, 19.333);
    expect(crosses(match.nav.findPath({ x: 0, y: 3, z: 5 }, { x: 0, y: 4, z: 36 }), slab)).toBe(false);
  });

  it('nor from the island edge beside a fallen end slab (its polygon takes in the strip of island at its foot)', () => {
    // Recast merged the end slab with the island's last 0.3 m: a bot standing there stood on gone ground, its search
    // let gone ground in, and the route went over the gap (most of Sky Islands' remaining bridge falls).
    const match = new Match(map('sky_islands'), undefined, 1, {});
    const slab = knockOut(match, -29.333, 0);
    const edge = { x: -31.05, y: 3, z: 0 };
    const east = { x: -10.95, y: 3, z: 0 };
    expect(crosses(match.nav.findPath(edge, east), slab)).toBe(false);
    expect(crosses(match.nav.findPath(east, edge), slab)).toBe(false);
  });
});

describe('the navmesh flag bits', () => {
  it('gone ground takes the first bit a map\'s openings leave free (Sky Islands)', () => {
    const match = new Match(map('sky_islands'), undefined, 1, {});
    const openings = (match as Any).scenario.openings().length;
    expect(openings).toBeLessThan(OPENING_BITS);
    expect(match.nav.goneFlag).toBe(1 << (openings + 1));
    expect(match.nav.goneFlag & LIFT_FLAG).toBe(0);
  });

  it('a map whose openings take every bit is as before: doors keep theirs, gone ground untracked (Neon Galleria)', () => {
    // (Forty-two of its doors can shut. Iron Coast was the case here until doors that open for everyone took no bit.)
    // Some maps have 14 or more openings (QUEUE GR-B2): no bit is spare, so nothing about their routing changes.
    const match = new Match(map('neon_galleria'), undefined, 1, {});
    const sc = (match as Any).scenario;
    expect(sc.openings().length).toBeGreaterThanOrEqual(OPENING_BITS);
    expect(sc.surfaces().length).toBeGreaterThan(0);
    expect(match.nav.goneFlag).toBe(0);
    const g = (match.nav as Any).graph();
    const before = Array.from(g.flags as ArrayLike<number>);
    // Every opening bit is on some polygon: the 14th door kept its bit.
    let all = 0;
    for (const f of before) all |= f;
    expect(all & (1 << OPENING_BITS)).toBe(1 << OPENING_BITS);
    match.nav.setGone(sc.surfaces().map(() => true));
    expect(match.nav.goneVersion).toBe(0);
    expect(Array.from(g.flags as ArrayLike<number>)).toEqual(before);
  });

  // GLASS-BOT-STICK: two rooms, a sliding bookcase between them and a way round. Its first point is open; shut, the sill that
  // slides with it is gone from the doorway, which is all that keeps routes out of it.
  const bookcase = (panes: number): MapDocument => {
    const d = newMapDocument('case', new Date(0));
    let left = panes;
    const tiles = [0, 1, 2, 3].flatMap((y) => [0, 1].map((x) => {
      const inner = y === 0 || y === 3 ? 'door' : 'wall';
      const edges: Record<string, string> = { [`0,0,0:${x ? 'W' : 'E'}`]: inner, ...(y < 3 ? { '0,0,0:N': 'door' } : {}), ...(y > 0 ? { '0,0,0:S': 'door' } : {}) };
      const glass: Record<string, string> = {};
      for (const side of [x ? 'E' : 'W', ...(y === 0 ? ['S'] : y === 3 ? ['N'] : [])]) {
        edges[`0,0,0:${side}`] = 'windows';
        // (Two panes a side.)
        if (left > 0) glass[`0,0,0:${side}`] = 'reinforced';
        left -= 2;
      }
      return { id: `room_${x}${y}`, tile: 'core.room', x, y, z: 0, rotation: 0, edges, glass };
    }));
    const block = (id: string, position: number[], size: number[]) => ({ id, kind: 'block', position, size, yaw: 0, material: null, tint: null, behaviour: 'solid' });
    const r = loadMap({
      ...d, terrain: null, classicStructure: { ...d.classicStructure, tiles },
      entities: [
        { id: 'spawn_1', kind: 'spawn', position: [-2, 0, 0], yaw: 0, faction: null },
        block('case1', [4, 0, 0], [0.5, 3, 3]), block('sill1', [4, -0.04, 3.7], [1.2, 0.1, 3]),
        { id: 'mover1', kind: 'mover', position: [4, 0, 0], yaw: 0, blocks: ['case1', 'sill1'], points: [[0, 0, -3.7], [0, 0, 0]], mode: 'trigger', speed: 2, wait: 0 },
      ],
      logic: { ...d.logic, rules: [{ id: 'shut1', name: '', when: { event: 'match_start' }, do: [{ type: 'mover_to', target: 'mover1', value: 2, text: '', state: '' }] }] },
    } as never);
    if (!r.ok) throw new Error(r.issues[0]!.message);
    return r.map;
  };

  it.each([0, 12, 14, 18])('a sliding bookcase that has shut is kept off with %s panes in the windows', (panes) => {
    const match = new Match(bookcase(panes), undefined, 1, {});
    const sc = (match as Any).scenario;
    expect([...sc.destructibles.values()].filter((d: Any) => d.b.glass).length).toBe(panes);
    const [west, east] = [{ x: 0, y: 0, z: 0 }, { x: 8, y: 0, z: 0 }];
    const throughIt = () => match.nav.findPath(west, east)!.every((p) => p.z < 4);
    // Open, as the navmesh has it: straight through.
    expect(throughIt()).toBe(true);
    for (let i = 0; i < 4 * TICK_RATE; i++) match.step();
    expect(throughIt()).toBe(false);
    // The windows' flags and that of ground that has gone are never the same bit.
    expect(sc.openingsShut(null) & match.nav.goneFlag).toBe(0);
  });

  it('a floor broken in one round is there again in the next, and its breaking then is seen again', () => {
    const doc = newMapDocument('Rounds');
    const slab = { id: 'slab', kind: 'block', position: [10, 1, 10], yaw: 0, size: [3, 0.3, 3], material: null, tint: null, behaviour: 'breakable', trigger: 'logic', delaySeconds: 0.8, respawnSeconds: null, health: 10 } as Any;
    const sc = (new Match({ ...doc, entities: [...doc.entities, slab] }, rulesForMode(doc, 'core.deathmatch'), 1) as Any).scenario;
    const fall = () => sc.destroy(sc.destructibles.get(doc.entities.length), null);
    fall();
    expect(sc.surfacesGone()).toEqual([true]);
    sc.reset();
    expect(sc.surfacesGone()).toEqual([false]);
    fall();
    expect(sc.surfacesGone()).toEqual([true]);
  });
});
