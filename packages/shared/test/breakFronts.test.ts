// Breakable walls behind a front (BREAK-FRONTS; the owner, 2026-11-29: "i set a classroom wall to destructible and shot
// explosives at it and nothing happened"): a facade built of boxes breaks with its wall, one hole through both.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  FACADES,
  MAX_BREAK_WALLS,
  MODEL_FACADES,
  breakWallIssues,
  buildMapDecor,
  buildMapGeometry as solidBoxes,
  initPhysics,
  loadMap,
  validateMap,
  wallSectionIndex,
  wallSections,
  type Facade,
  type MapDocument,
  type TilePlacement,
  type WorldBox,
} from '../src/index.ts';
import { FACADE_EDGE_STYLES } from '../src/content/edgeStyles.generated.ts';
import { Match, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const BOXED = FACADES.filter((f) => f !== 'none' && !MODEL_FACADES.has(f));
const room = (id: string, x: number, more: Partial<TilePlacement> = {}): TilePlacement => ({ id, tile: 'core.room', x, y: 0, z: 0, rotation: 0, ...more });
/** One room about the origin, its south wall (z = -4) marked, wearing `facade`. */
const fronted = (facade: Facade, more: Partial<TilePlacement> = {}): MapDocument => makeMap([room('room_a', 0, { options: { facade }, edges: { '0,0,0:S': 'wall' }, breakWalls: { sides: ['0,0,0:S'] }, ...more })], [[0, 0, 0]]);

const play = (map: MapDocument) => {
  const loaded = loadMap(map);
  if (!loaded.ok) throw new Error(JSON.stringify(loaded.issues));
  const match = new Match(loaded.map, undefined, 3);
  match.addHuman('me');
  match.step();
  const stands = (k: number) => (match.scenario.fullState().es?.find((s) => s[0] === wallSectionIndex(loaded.map, k))?.[1] ?? -1) > 0;
  /** Whether a ray from outside, straight in through the south wall at (x, y), reaches the room. */
  const through = (x: number, y: number) => match.physics.raycastWorld({ x, y, z: -7 }, { x: 0, y: 0, z: 1 }, 5) === null;
  return { match, map: loaded.map, stands, through };
};
const blast = (match: Match, at: { x: number; y: number; z: number }) => match.scenario.splash(at, 4, 100, 20, null, match.physics);
const covers = (b: WorldBox, x: number, y: number) => b.min[0] < x && b.max[0] > x && b.min[1] < y && b.max[1] > y;
const bare = ({ breakWall: _, front: __, ...b }: WorldBox) => b;

describe('breakable walls behind a front', () => {
  it('a blast outside opens the wall and the front before it; the ends stand, and it is whole again next round', () => {
    const { match, stands, through } = play(fronted('collegiate_fieldstone'));
    expect(stands(0)).toBe(true);
    // The plinth stops a round low down, the wall one higher up.
    expect(through(0, 0.3)).toBe(false);
    expect(through(0, 1.4)).toBe(false);
    for (let n = 0; n < 5; n++) blast(match, { x: 0, y: 1, z: -6 });
    expect(stands(0)).toBe(false);
    expect(through(0, 0.3)).toBe(true);
    expect(through(0, 1.4)).toBe(true);
    expect(through(3.6, 1.4)).toBe(false);
    expect(through(0, 3.7)).toBe(false);
    match.scenario.reset();
    expect(stands(0)).toBe(true);
    expect(through(0, 0.3)).toBe(false);
  });

  it('a blast inside opens it too', () => {
    const { match, stands, through } = play(fronted('temple'));
    for (let n = 0; n < 4; n++) blast(match, { x: 0, y: 1, z: -2.5 });
    expect(stands(0)).toBe(false);
    expect(through(0, 0.7)).toBe(true);
  });

  it('every front built of boxes is cut by the hole of its wall, and stands beside it and over it', () => {
    for (const facade of BOXED) for (const style of FACADE_EDGE_STYLES) {
      const [s] = wallSections(fronted(facade, { edges: { '0,0,0:S': style } }));
      const label = `${facade} ${style}`;
      expect(s, label).toBeDefined();
      expect(s!.trim.some((b) => b.front === 'face'), label).toBe(true);
      const wall = s!.remains.filter((b) => b.kind === 'wall');
      const head = Math.max(...s!.boxes.filter((b) => b.kind === 'wall').map((b) => b.max[1]));
      const front = [...s!.front!, ...s!.remains.filter((b) => b.kind === 'prop')];
      // (Its own drawn boxes, not the wall's: nothing of it carries the section any more.)
      expect(front.every((b) => b.breakWall === undefined && b.front === undefined), label).toBe(true);
      for (let x = -3; x <= 3; x += 0.25) for (let y = 0.15; y < head; y += 0.2) {
        const open = !wall.some((b) => covers(b, x, y));
        const clad = s!.front!.some((b) => b.surface && covers(b, x, y));
        if (!open) expect(clad, `${label}: the front is missing before the wall at ${x}, ${y}`).toBe(true);
        else if (Math.abs(x) < 2.5) expect(front.some((b) => covers(b, x, y)), `${label}: something hangs in the hole at ${x}, ${y}`).toBe(false);
      }
    }
  });

  it('a buttress beside the hole stays whole, and stops you as before', () => {
    const [s] = wallSections(fronted('gothic_stone'));
    const deep = (list: readonly WorldBox[]) => list.filter((b) => b.kind === 'prop' && b.max[2] - b.min[2] > 0.5 && b.min[1] < 0.1).map(bare);
    expect(deep(s!.boxes)).toHaveLength(2);
    expect(deep(s!.remains)).toEqual(deep(s!.boxes));
  });

  it("a window's frame, jambs, sill and head go with it: nothing of them hangs on the wall over the hole", () => {
    // (Each facade's stuff round its windows, which nothing else of it is made of.)
    for (const [facade, of] of [['collegiate_stone', 'core.pbr_brick_red'], ['harbour_render', 'core.harbour_paint'], ['prefab', 'core.drift_snow'], ['desert_ashlar', 'core.mashrabiya']] as const) {
      const [s] = wallSections(fronted(facade, { edges: { '0,0,0:S': 'windows_school' } }));
      expect(s!.trim.some((b) => b.surface?.material === of), facade).toBe(true);
      expect(s!.front!.some((b) => b.surface?.material === of || !b.surface), facade).toBe(false);
    }
  });

  it('a wall clad twice looks broken in what shows (a half-timbered house stands on a stone storey)', () => {
    const [s] = wallSections(fronted('timber_frame'));
    const looks = new Set(s!.front!.filter((b) => b.max[1] - b.min[1] > 0.3).map((b) => b.surface?.material));
    expect([...looks]).toEqual(['core.pbr_castle_stone']);
  });

  it('what stands over the roof line, lies on the ground or fills a corner stays with the level', () => {
    const map = fronted('false_front', { edges: { '0,0,0:S': 'door', '0,0,0:E': 'wall' } });
    const decor = buildMapDecor(map);
    const left = decor.filter((b) => b.breakWall === undefined && b.surface && b.max[2] < -3.85);
    expect(left.some((b) => b.max[1] > 5)).toBe(true);
    expect(left.some((b) => b.max[1] < 0.1 && b.min[2] < -5)).toBe(true);
    expect(left.some((b) => b.min[0] >= 4 && b.max[1] === 4), 'the corner').toBe(true);
    // And none of its cladding: it would stand before the hole.
    expect(left.some((b) => covers(b, 0, 1.5) || covers(b, -3, 1.5))).toBe(false);
  });

  it('marking a wall changes none of the boxes MapMaker, the checks and the bots go by', () => {
    for (const facade of FACADES) {
      const marked = fronted(facade);
      const plain = fronted(facade);
      delete plain.classicStructure.tiles[0]!.breakWalls;
      expect(solidBoxes(marked).map(bare), facade).toEqual(solidBoxes(plain));
      expect(buildMapDecor(marked).map(bare), facade).toEqual(buildMapDecor(plain));
      expect([...solidBoxes(plain), ...buildMapDecor(plain)].some((b) => b.breakWall !== undefined || b.front), facade).toBe(false);
    }
  });

  it('the walls older builds know keep their numbers when one with a front is marked too', () => {
    const tiles = (front: boolean) => [room('front', 0, { options: { facade: 'concrete' }, ...(front ? { breakWalls: {} } : {}) }), room('plain_a', 4, { breakWalls: {} }), room('plain_b', 8, { breakWalls: { sides: ['0,0,0:N'] } })];
    const before = wallSections(makeMap(tiles(false)));
    const after = wallSections(makeMap(tiles(true)));
    expect(before).toHaveLength(5);
    expect(after).toHaveLength(9);
    expect(after.slice(0, 5)).toEqual(before);
    expect(after.slice(5).every((s) => s.edge.sourceId === 'front')).toBe(true);
    // The most a map plays: the plain ones first.
    const many = [room('front', 0, { options: { facade: 'concrete' }, breakWalls: {} }), ...Array.from({ length: 16 }, (_, k) => room(`r${k}`, 4 + k * 2, { breakWalls: {} }))];
    const full = wallSections(makeMap(many));
    expect(full).toHaveLength(MAX_BREAK_WALLS);
    expect(full.some((s) => s.edge.sourceId === 'front')).toBe(false);
    expect(breakWallIssues(makeMap(many)).map((i) => i.code)).toEqual(['breakwall.budget']);
  });

  it('a wall behind a front drawn from models stays solid, and the checker names the front; the other walls of that piece break', () => {
    for (const facade of MODEL_FACADES) {
      const map = makeMap([room('faced', 0, { options: { facade }, breakWalls: {} }), room('next', 1, { options: { facade } })]);
      const sections = wallSections(map);
      // Only the wall between the two rooms wears no front.
      expect(sections.map((s) => s.edge.edge), facade).toEqual(['1,0,0:W']);
      const issues = breakWallIssues(map);
      expect(issues.map((i) => [i.code, i.targetId]), facade).toEqual([['breakwall.facade', 'faced']]);
    }
    expect(breakWallIssues(fronted('brick'))[0]!.message).toContain('"City brick"');
    for (const facade of BOXED) expect(breakWallIssues(fronted(facade)), facade).toEqual([]);
  });

  it('a set piece without a wall that can break says so, once, and only when marked', () => {
    const map = makeMap([], [[0, 0, 0]]);
    const at = (id: string, piece: string, x: number, marked = true) => ({ id, piece, x, y: 0, z: 0, rotation: 0 as const, mirror: false, ...(marked ? { breakWalls: {} } : {}) });
    map.setPieces = [at('annex', 'setpiece.gable_annex', 0), at('porch', 'setpiece.entrance_porch', 8), at('plain', 'setpiece.gable_annex', 16, false), at('class', 'setpiece.classroom_bay', 24)];
    const said = validateMap(map).filter((i) => i.code.startsWith('breakwall'));
    expect(said.map((i) => [i.code, i.severity, i.targetId])).toEqual([['breakwall.none', 'warning', 'annex'], ['breakwall.none', 'warning', 'porch']]);
  });

  it("the owner's case: a classroom's wall in fieldstone", () => {
    const map = makeMap([], [[0, 0, 0]]);
    map.setPieces = [{ id: 'bay_1', piece: 'setpiece.classroom_bay', x: 2, y: 0, z: 0, rotation: 0, mirror: false, overrides: { roles: { facade: 'collegiate_fieldstone' } }, breakWalls: {} }] as MapDocument['setPieces'];
    const loaded = loadMap(map);
    if (!loaded.ok) throw new Error(JSON.stringify(loaded.issues));
    const before = wallSections(loaded.map).filter((s) => s.front?.length);
    expect(before.length).toBeGreaterThan(0);
    const match = new Match(loaded.map, undefined, 3);
    match.addHuman('me');
    match.step();
    const s = before[0]!;
    const at = { ...s.bounds.center };
    const across = s.bounds.half.x > s.bounds.half.z ? 'z' : 'x';
    const face = s.trim.find((b) => b.front === 'face')!;
    const c = across === 'z' ? 2 : 0;
    at[across] += Math.sign((face.min[c]! + face.max[c]!) / 2 - at[across]) * 2;
    for (let n = 0; n < 6; n++) blast(match, at);
    expect(match.scenario.fullState().es?.find((e) => e[0] === wallSectionIndex(loaded.map, s.k))?.[1]).toBe(0);
  });
});
