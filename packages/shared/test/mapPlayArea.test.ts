// PLAYABLE-AREA (docs/design/2027-01-01-playable-area.md; map format 84): a map's drawn playable area, saved and played.
import { readFileSync, readdirSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_DEATHMATCH_RULES, MAP_FORMAT_VERSION, applyCommand, areaOf, boundaryBoxes, buildMapGeometry, buildZone, initPhysics, invertCommand, issueFix, limitsOf, loadMap, mapFormatRefusal, resizeTerrainCommand, savedArea, serializeMap, validateMap, type DrawnArea, type GameEvent, type MapDocument, type Vec3, type WorldBox } from '../src/index.ts';
import { Match, OUT_OF_BOUNDS, initNavigation, type Combatant } from '../src/match.ts';
import { TICK_RATE } from '../src/sim/constants.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** An L: the 32 m square without its north-east quarter. */
const L: DrawnArea['outline'] = [[-16, -16], [16, -16], [16, 0], [0, 0], [0, 16], [-16, 16]];
/** Flat ground 64 m across, four starts in the L, played in `area`. */
const field = (area?: Partial<DrawnArea>, more: Partial<MapDocument> = {}): MapDocument => {
  const doc = makeMap([], [[-12, 0, -12], [12, 0, -12], [-12, 0, 12], [-8, 0, -8]]);
  const n = 33;
  doc.terrain = { origin: [-32, -32], spacing: 2, cols: n, rows: n, baseY: 0, heights: new Array(n * n).fill(0), materials: new Array((n - 1) * (n - 1)).fill(0), boundary: true, foliage: [] } as unknown as MapDocument['terrain'];
  doc.bounds = { min: [-16, -16], max: [16, 16], style: 'invisible', height: 8 };
  if (area) Object.assign(doc, savedArea(doc, { outline: L, closed: [], ...area }));
  const loaded = loadMap(JSON.stringify({ ...doc, ...more }));
  if (!loaded.ok) throw new Error(loaded.issues.map((i) => i.message).join('; '));
  return loaded.map;
};
const hut = { points: [[-12, -6], [-4, -6], [-4, 2], [-12, 2]] as [number, number][], from: -1, to: 4 };

/** Somebody running from `from` towards `to` for `seconds`. */
function run(map: MapDocument, from: [number, number], to: [number, number], seconds: number) {
  const match = new Match(map, DEFAULT_DEATHMATCH_RULES, 1);
  const me = match.addHuman('me')!;
  for (let i = 0; i < 5; i++) match.step();
  const at = (c: Combatant) => c.move.pos;
  me.move = { pos: { x: from[0], y: 0.05, z: from[1] }, velY: 0, grounded: true };
  const said: string[] = [];
  let far = 0;
  for (let i = 0; i < seconds * TICK_RATE; i++) {
    match.queueInputs(me.slot, [{ seq: i + 1, forward: 1, right: 0, yaw: Math.atan2(to[0] - from[0], to[1] - from[1]), pitch: 0, buttons: 0 }]);
    for (const e of match.step() as GameEvent[]) if (e.e === 'msg' && e.text.includes('play area')) said.push(e.text);
    far = Math.max(far, Math.hypot(at(me).x - from[0], at(me).z - from[1]));
  }
  return { at: at(me), far, said, match };
}
const ray = (m: Match, a: Vec3, b: Vec3) => {
  const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const len = Math.hypot(d.x, d.y, d.z);
  return (m as unknown as { physics: { raycastWorld(o: Vec3, d: Vec3, max: number): number | null } }).physics.raycastWorld(a, { x: d.x / len, y: d.y / len, z: d.z / len }, len);
};
const inPlay = (m: Match, x: number, y: number, z: number) => m.inPlay({ x, y, z });

describe('a drawn playable area in a map', () => {
  it('changes no map without one: the boxes of every built-in map hold exactly the rectangle\'s', () => {
    const dir = new URL('../../../maps/', import.meta.url);
    let seen = 0;
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.json')).slice(0, 12)) {
      const r = loadMap(readFileSync(new URL(f, dir), 'utf8'));
      if (!r.ok || !r.map.bounds) continue;
      const own = buildMapGeometry(r.map).filter((b) => b.sourceId === '__bounds');
      expect(own, f).toHaveLength(boundaryBoxes(r.map.bounds).length);
      const floor = own[0]!.min[1] + 20;
      boundaryBoxes(r.map.bounds, floor).forEach((b, i) => [...b.min, ...b.max].forEach((v, k) => expect([...own[i]!.min, ...own[i]!.max][k]).toBeCloseTo(v, 9)));
      expect(own.some((b) => b.bodyOnly || b.routesOnly || b.yaw)).toBe(false);
      seen++;
    }
    expect(seen).toBeGreaterThan(3);
  });

  it('came with format 84: an older map loads as it was, an older build refuses a newer one by its number', () => {
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(84);
    const old = { ...field(), formatVersion: 83 };
    const r = loadMap(JSON.stringify(old));
    expect(r.ok && r.map.playArea === undefined && r.map.formatVersion === MAP_FORMAT_VERSION).toBe(true);
    expect(mapFormatRefusal(84, 83)).toContain('v84');
  });

  it('is kept by a save, to the centimetre and without fields that say nothing', () => {
    const map = field({ outline: L.map(([x, z]): [number, number] => [x + 0.001, z]), closed: [{ ...hut, name: 'Hut', edge: 'hard' }] });
    expect(map.playArea).toEqual({ outline: L, closed: [{ name: 'Hut', ...hut }] });
    const again = loadMap(serializeMap(map));
    expect(again.ok && again.map.playArea).toEqual(map.playArea);
    expect(again.ok && again.map.bounds).toEqual(map.bounds);
  });

  it('refuses lines that can\'t be used, and says what lies outside it', () => {
    const load = (playArea: unknown) => loadMap(JSON.stringify({ ...field(), playArea })).ok;
    expect(load({ outline: L })).toBe(true);
    expect(load({ outline: [[-16, -16], [16, 16], [16, -16], [-16, 16]] })).toBe(false);
    expect(load({ outline: [[-16, -16], [16, -16]] })).toBe(false);
    expect(load({ outline: L, edge: 'wall' })).toBe(false);
    expect(load({ outline: L, closed: [{ ...hut, to: hut.from + 1 }] })).toBe(false);
    const codes = (map: MapDocument) => validateMap(map).filter((i) => i.code === 'bounds.outside' || i.code === 'playArea.bounds').map((i) => `${i.severity} ${i.code}`);
    expect(codes(field({}))).toEqual([]);
    const map = field({});
    expect(codes({ ...map, bounds: { ...map.bounds!, max: [20, 16] } })).toEqual(['error playArea.bounds']);
    expect(codes({ ...map, entities: map.entities.map((e, i) => (i ? e : { ...e, position: [10, 0, 10] as [number, number, number] })) })).toEqual(['error bounds.outside']);
    expect(codes(field({ closed: [hut] })).length).toBe(0);
    expect(codes({ ...map, playArea: { outline: L.map(([x, z]): [number, number] => [x, z]), closed: [{ ...hut, points: [[-14, -14], [-6, -14], [-6, -6], [-14, -6]] }] } })).toEqual(['error bounds.outside', 'error bounds.outside']);
  });

  it('stops somebody at its line, where the plain rectangle lets them on; shots pass unless it says stop', () => {
    // From the L's inner corner region out over the cut-away quarter.
    const plain = run(field(), [8, -8], [8, 8], 3);
    expect(plain.at.z).toBeGreaterThan(7);
    const drawn = run(field({}), [8, -8], [8, 8], 3);
    expect(drawn.at.z).toBeLessThan(0);
    expect(drawn.at.z).toBeGreaterThan(-1);
    expect(drawn.said).toEqual([]);
    expect(ray(drawn.match, { x: 8, y: 1.5, z: -8 }, { x: 8, y: 1.5, z: 8 })).toBeNull();
    // (The rectangle still stops everything.)
    expect(ray(drawn.match, { x: 8, y: 1.5, z: -8 }, { x: 8, y: 1.5, z: -24 })).toBeCloseTo(8, 1);
    const shut = new Match(field({ shots: 'stop' }), DEFAULT_DEATHMATCH_RULES, 1);
    expect(ray(shut, { x: 8, y: 1.5, z: -8 }, { x: 8, y: 1.5, z: 8 })).toBeCloseTo(8, 1);
    expect([inPlay(drawn.match, 8, 0, -8), inPlay(drawn.match, 8, 0, 8), inPlay(drawn.match, -8, 0, 8)]).toEqual([true, false, true]);
  });

  it('with a soft edge nothing stops them: they are told, then put back, and bots walk round', () => {
    const map = field({ edge: 'soft' });
    const r = run(map, [8, -8], [8, 8], 2);
    expect(r.at.z).toBeGreaterThan(1);
    const back = run(map, [8, -8], [8, 8], OUT_OF_BOUNDS.back + 4);
    expect(back.said[0]).toContain('Outside the play area');
    expect(back.said).toContain('Returned to the play area');
    // Some way past its line the map still ends.
    expect(run(map, [-15, -8], [-60, -8], 5.5).at.x).toBeGreaterThan(-29);
    const way = back.match.nav.findPath({ x: 14, y: 0, z: -2 }, { x: -2, y: 0, z: 14 })!;
    expect(way.length).toBeGreaterThan(2);
    expect(way.every((p) => inPlay(back.match, p.x, p.y, p.z))).toBe(true);
    // (Without the area: straight across.)
    expect(new Match(field(), DEFAULT_DEATHMATCH_RULES, 1).nav.findPath({ x: 14, y: 0, z: -2 }, { x: -2, y: 0, z: 14 })!.length).toBe(2);
  });

  it('closes an area off between two heights, hard or soft', () => {
    const hard = run(field({ closed: [hut] }), [-2, -2], [-14, -2], 3);
    expect(hard.at.x).toBeGreaterThan(-4);
    expect([inPlay(hard.match, -8, 0, -2), inPlay(hard.match, -2, 0, -2)]).toEqual([false, true]);
    expect((hard.match as unknown as { insideBounds(p: Vec3): boolean }).insideBounds({ x: -8, y: 5, z: -2 })).toBe(true);
    const way = hard.match.nav.findPath({ x: -2, y: 0, z: -2 }, { x: -14, y: 0, z: -2 })!;
    expect(way.length).toBeGreaterThan(2);
    const soft = run(field({ closed: [{ ...hut, edge: 'soft' }] }), [-2, -2], [-14, -2], 1);
    expect(soft.at.x).toBeLessThan(-5);
    expect(soft.match.nav.findPath({ x: -2, y: 0, z: -2 }, { x: -14, y: 0, z: -2 })!.length).toBeGreaterThan(2);
  });

  it('a wall or fence follows the outline, every end in a post', () => {
    const drawn = (style: 'wall' | 'fence') => {
      const map = field({});
      return buildMapGeometry({ ...map, bounds: { ...map.bounds!, style, height: 3 } }).filter((b) => b.sourceId === '__bounds' && b.kind === 'wall');
    };
    const wall = drawn('wall');
    expect(wall).toHaveLength(2 * L.length);
    const centre = (b: WorldBox) => [(b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2] as const;
    for (const [x, z] of L) expect(wall.some((b) => Math.hypot(centre(b)[0] - x, centre(b)[1] - z) < 0.01 && b.max[1] > 3), `${x},${z}`).toBe(true);
    // Nothing of it stands along the rectangle's cut-away corner.
    expect([...wall, ...drawn('fence')].some((b) => centre(b)[0] > 1 && centre(b)[1] > 1)).toBe(false);
  });

  it('the one-click fix for too few starts puts none outside it', () => {
    const fixed = (map: MapDocument) => {
      const fix = issueFix({ ...map, entities: [] }, { code: 'spawn.none', message: '', targetId: undefined });
      const made = fix!.run();
      if ('error' in made) throw new Error(made.error);
      return applyCommand({ ...map, entities: [] }, made.command).entities.filter((e) => e.kind === 'spawn').map((e) => e.position);
    };
    // The L turned round: its cut-away quarter is where the first start goes without it.
    const turned = L.map(([x, z]): [number, number] => [-x || 0, -z || 0]);
    const past = (p: readonly number[]) => p[0]! < 0 && p[2]! < 0;
    expect(fixed(field()).some(past)).toBe(true);
    const starts = fixed({ ...field(), playArea: { outline: turned } });
    expect(starts.length).toBe(2);
    expect(starts.some(past)).toBe(false);
  });

  it('goes in and out of a map in one step of undo, and follows a resized ground', () => {
    const plain = field();
    const cmd = { kind: 'setPlayArea' as const, before: limitsOf(plain), after: savedArea(plain, { outline: L, edge: 'soft', closed: [] }) };
    const on = applyCommand(plain, cmd);
    expect(areaOf(on)).toEqual({ outline: L, edge: 'soft', closed: [] });
    expect(applyCommand(on, invertCommand(cmd))).toEqual(plain);
    expect([buildZone(on, 8, -8), buildZone(on, 8, 8), buildZone(plain, 8, 8)]).toEqual(['play', 'scenery', 'play']);
    // The ground cut back to 10 m on the west: the rectangle and the line follow.
    const cut = resizeTerrainCommand(on, { west: -11, east: 0, north: 0, south: 0 } as never);
    if ('error' in cut) throw new Error(cut.error);
    const after = applyCommand(on, cut.command);
    expect(after.bounds!.min[0]).toBe(-10);
    expect(after.playArea!.outline).toEqual(L.map(([x, z]) => [Math.max(-10, x), z]));
    expect(after.playArea!.edge).toBe('soft');
  });
});
