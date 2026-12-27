import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { PhysicsWorld, SCENARIO_PALETTE, blockBoxes, buildMapDecor, buildMapGeometry, coreCatalog, coreMaterials, coreThemes, getItem, getProp, getStylePack, initPhysics, liftLinks, loadMap, mapTerrainMesh, navLinks, propBoxes, validateMap, type LocalBox, type MapDocument, type Rotation } from '../src/index.ts';
import { NavWorld, initNavigation, validateNavigation } from '../src/match.ts';
import { makeMap, propManifest } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Tile = MapDocument['classicStructure']['tiles'][number];
const t = (id: string, tile: string, x: number, y: number, z = 0, rotation: Rotation = 0, extra: Partial<Tile> = {}): Tile => ({ id, tile, x, y, z, rotation, ...extra });

const read = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url)).toString();

/** The tiles the Jungle Ruins pack had before the refresh: existing maps use them, so they must stay. */
const ORIGINAL_TILES = ['jungle.ziggurat', 'jungle.temple_gate', 'jungle.temple_wall', 'jungle.cliff', 'jungle.cliff_corner', 'jungle.cliff_ramp', 'jungle.cave', 'jungle.cave_mouth', 'jungle.waterfall_basin', 'jungle.river', 'jungle.giant_tree', 'jungle.ruined_court'];
const ORIGINAL_PROPS = ['jg_stone_idol', 'jg_serpent_statue', 'jg_carved_pillar', 'jg_altar_stone', 'jg_stele', 'jg_vine_curtain', 'jg_liana', 'jg_bridge_post', 'jg_waterfall', 'jg_giant_root', 'jg_banana_plant', 'jg_giant_fern', 'jg_monstera', 'jg_bamboo', 'jg_brazier', 'jg_rubble_blocks', 'jg_gold_idol'];

describe('Style Pack 06 Jungle Ruins (refreshed, Ancient Temple folded in)', () => {
  it('keeps every original tile, prop, material and theme, and adds the refresh', () => {
    const pack = getStylePack('jungle')!;
    expect(pack).toMatchObject({ number: '06', displayName: 'Jungle Ruins' });
    expect(pack.themes[0]).toBe('core.jungle_temple');
    for (const id of ['core.jungle_temple', 'core.ancient_temple']) expect(coreThemes.get(id), id).toBeDefined();
    for (const id of ORIGINAL_TILES) {
      expect(coreCatalog.get(id), id).toBeDefined();
      expect(pack.tiles, id).toContain(id);
    }
    for (const id of ORIGINAL_PROPS) {
      expect(getProp(`prop.${id}`), id).toBeDefined();
      expect(pack.props, id).toContain(`prop.${id}`);
    }
    for (const m of ['core.pbr_jungle_rock', 'core.pbr_mossy_cobble']) expect(pack.materials, m).toContain(m);
    const tiles = pack.tiles.filter((x) => x.startsWith('jungle.'));
    expect(tiles.length).toBeGreaterThanOrEqual(ORIGINAL_TILES.length + 18);
    for (const p of pack.props) expect(getProp(p), p).toBeDefined();
    for (const id of pack.tiles) expect(coreCatalog.get(id), id).toBeDefined();
    for (const m of pack.materials) expect(coreMaterials.get(m), m).toBeDefined();
    for (const k of pack.gameplay) expect(SCENARIO_PALETTE.some((e) => e.key === k), k).toBe(true);
    for (const i of pack.pickups) expect(getItem(i), i).toBeDefined();
  });

  it('the owner\'s must-haves are there: carved, relief and window walls, beamed and arch ceilings, a zipline post, a watch tower', () => {
    for (const id of ['jungle.wall_carved', 'jungle.wall_relief', 'jungle.wall_window', 'jungle.beamed_hall', 'jungle.arch_hall', 'jungle.watch_tower']) expect(coreCatalog.get(id), id).toBeDefined();
    expect(getProp('prop.jt_zipline_post')).toBeDefined();
  });

  it('our own new props come from code, licence Owned; the hero stand-ins keep stable ids', () => {
    const manifest = propManifest();
    expect(manifest.packs['tiletrigger-jungle']).toMatchObject({ license: 'Owned', url: 'tools/content/prepare-jungle.mjs' });
    const ours = manifest.props.filter((p) => p.id.startsWith('jt_'));
    expect(ours.length).toBeGreaterThanOrEqual(18);
    for (const p of ours) {
      // The large statue is a Meshy community statue from the owner's Drive now, under the stand-in's id.
      expect(p.pack, p.id).toBe(p.id === 'jt_statue_large' ? 'meshy-community-landmarks' : 'tiletrigger-jungle');
      expect(p.category, p.id).toBe('Jungle Ruins');
    }
    // Simple in-house versions of hero pieces; Meshy versions replace them under the same ids (HANDOFF.md).
    for (const id of ['jt_statue_large', 'jt_zipline_post', 'jt_crane']) expect(ours.some((p) => p.id === id), id).toBe(true);
    expect(read('assets-src/tiletrigger-jungle/License.txt')).toMatch(/no generative AI/);
  });
});

describe('Jungle Ruins refresh tiles', () => {
  it('every tile is in the catalog and validates on its own', () => {
    const ids = coreCatalog.all().filter((d) => d.id.startsWith('jungle.') && !ORIGINAL_TILES.includes(d.id)).map((d) => d.id);
    expect(ids.length).toBeGreaterThanOrEqual(18);
    for (const id of ids) {
      const map = makeMap([t('a', id, 0, 0)], [[0, 0, -20]]);
      expect(validateMap(map).filter((i) => i.severity === 'error'), id).toEqual([]);
    }
  });

  it('the temple keeps its carved and relief stone in any theme', () => {
    const map = makeMap([t('a', 'jungle.temple', 0, 0)]);
    const boxes = [...buildMapGeometry(map), ...buildMapDecor(map)];
    const mats = new Set(boxes.filter((b) => b.sourceId === 'a').map((b) => b.surface?.material));
    for (const m of ['core.carved_stone', 'core.relief_stone', 'core.mossy_stone', 'core.temple_inlay']) expect(mats.has(m), m).toBe(true);
  });

  it.each([
    ['jungle.overgrown_ruin', 1, (b) => b.yaw === -0.7],
    ['jungle.beamed_hall', 8, (b) => b.max[1] === 3.6],
    ['jungle.temple', 7, (b) => b.kind === 'trim' && b.min[1] === 3.4 && b.max[1] === 3.75],
  ] as [string, number, (b: LocalBox) => boolean][])('the beams of %s read as weathered wood, not as black bars', (id, count, isBeam) => {
    const beams = coreCatalog.get(id)!.solids!.filter(isBeam);
    expect(beams).toHaveLength(count);
    const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    for (const beam of beams) {
      const { material, tint } = beam.surface!;
      expect(coreMaterials.get(material)!.surface).toMatch(/wood/);
      const [r, g, b] = rgb(coreMaterials.get(material)!.base).map((v, i) => Math.round((v * rgb(tint!)[i]!) / 255));
      // (As dark oak under a dark tint its brightest part was 26 to 31 of 255.) Darker than the planks it carries, 133.
      expect(r!).toBeGreaterThan(60);
      expect(r!).toBeLessThan(110);
      expect(r! > g! && g! > b!).toBe(true);
    }
  });
  it('terraces stack: a terrace stair and terraces one level up stand on the ones below', () => {
    const map = makeMap([t('s', 'jungle.terrace_stair', 0, 0), t('a', 'jungle.terrace', 0, 2), t('u', 'jungle.terrace_stair', 0, 1, 1)], [[0, 0, -10]]);
    expect(validateMap(map).filter((i) => i.severity === 'error')).toEqual([]);
  });
});

describe('Jungle Ruins refresh navigation', () => {
  const turn = (x: number, z: number, r: number): [number, number] => {
    let [a, b] = [x, z];
    for (let i = 0; i < r; i++) [a, b] = [b, -a];
    return [a + 0, b + 0];
  };
  const yard = (x: number, y: number) => t(`y${x}_${y}`.replace(/-/g, 'm'), 'core.yard', x, y);
  const yards = (x0: number, y0: number, x1: number, y1: number, taken: readonly (readonly [number, number])[]): Tile[] => {
    const out: Tile[] = [];
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) if (!taken.some(([a, b]) => a === x && b === y)) out.push(yard(x, y));
    return out;
  };
  const cases: { name: string; tiles: Tile[]; from: [number, number, number]; to: [number, number, number] }[] = [
    { name: 'terrace stair landing', tiles: [t('m', 'jungle.terrace_stair', 0, 0), ...yards(-1, -1, 1, 2, [[0, 0], [0, 1]])], from: [0, 0, -6], to: [0, 4, 9] },
    {
      name: 'second terrace up a stacked stair',
      tiles: [t('m', 'jungle.terrace_stair', 0, 0), t('a', 'jungle.terrace', 0, 2), t('u', 'jungle.terrace_stair', 0, 1, 1), ...yards(-1, -1, 1, 3, [[0, 0], [0, 1], [0, 2]])],
      from: [0, 0, -6],
      to: [0, 8, 17],
    },
    {
      name: 'stacked stair from the terrace beside its foot',
      tiles: [t('m', 'jungle.terrace_stair', 0, 0), t('w', 'jungle.terrace', -1, 1), t('a', 'jungle.terrace', 0, 2), t('u', 'jungle.terrace_stair', 0, 1, 1), ...yards(-2, -1, 1, 3, [[0, 0], [0, 1], [0, 2], [-1, 1]])],
      from: [-8, 4, 10],
      to: [0, 8, 17],
    },
    { name: 'carved temple roof', tiles: [t('m', 'jungle.temple', 0, 0), ...yards(-1, -1, 2, 1, [[0, 0], [1, 0]])], from: [0, 0, -8], to: [10, 4, 0] },
    { name: 'beamed colonnade roof from the temple roof', tiles: [t('m', 'jungle.temple', 0, 0), t('b', 'jungle.beamed_hall', 2, 0), ...yards(-1, -1, 3, 1, [[0, 0], [1, 0], [2, 0]])], from: [0, 0, -8], to: [16, 4, 0] },
    { name: 'carved temple back door', tiles: [t('m', 'jungle.temple', 0, 0), ...yards(-1, -1, 2, 1, [[0, 0], [1, 0]])], from: [0, 0, -8], to: [10, 0, 6] },
    { name: 'summit shrine altar', tiles: [t('m', 'jungle.shrine', 0, 0), ...yards(-1, -1, 1, 1, [[0, 0]])], from: [0, 0, -8], to: [0, 0, 0] },
    { name: 'watch tower lookout', tiles: [t('m', 'jungle.watch_tower', 0, 0), ...yards(-1, -1, 1, 1, [[0, 0]])], from: [0, 0, -6], to: [0, 7, -2.6] },
    { name: 'arched vault', tiles: [t('m', 'jungle.arch_hall', 0, 0), ...yards(-1, -1, 1, 1, [[0, 0]])], from: [0, 0, -6], to: [0, 0, 6] },
    { name: 'beamed colonnade', tiles: [t('m', 'jungle.beamed_hall', 0, 0), ...yards(-1, -1, 1, 1, [[0, 0]])], from: [0, 0, -6], to: [0, 0, 6] },
    { name: 'way through the arch wall', tiles: [t('m', 'jungle.wall_arch', 0, 0), ...yards(-1, -1, 1, 1, [[0, 0]])], from: [0, 0, -2], to: [0, 0, 6] },
    { name: 'passage behind the falls', tiles: [t('m', 'jungle.waterfall_wall', 0, 0), ...yards(-1, -1, 1, -1, [])], from: [0, 0, -6], to: [0, 0, 3.5] },
    { name: 'rope bridge over a chasm', tiles: [t('m', 'jungle.chasm_bridge', 0, 0), t('a', 'jungle.chasm', -1, 0), t('b', 'jungle.chasm', 1, 0), ...yards(-1, -1, 1, -1, []), ...yards(-1, 1, 1, 1, [])], from: [0, 0, -6], to: [0, 0, 6] },
    { name: 'gorge steps out of the chasm', tiles: [t('m', 'jungle.chasm_steps', 0, 0), t('a', 'jungle.chasm', 1, 0), t('b', 'jungle.chasm', 2, 0), ...yards(-1, -1, -1, 1, []), ...yards(0, -1, 2, -1, []), ...yards(0, 1, 2, 1, [])], from: [16, -4, 0], to: [-8, 0, 0] },
    {
      name: 'rope bridge span between terraces',
      tiles: [t('n', 'jungle.terrace', 0, 2), t('s', 'jungle.terrace', 0, 0), t('c', 'jungle.chasm', 0, 1), t('m', 'jungle.rope_bridge', 0, 1, 1)],
      from: [0, 4, 0],
      to: [0, 4, 16],
    },
    {
      name: 'stone bridge span between terraces',
      tiles: [t('n', 'jungle.terrace', 0, 2), t('s', 'jungle.terrace', 0, 0), t('c', 'core.yard', 0, 1), t('m', 'jungle.stone_bridge', 0, 1, 1)],
      from: [0, 4, 0],
      to: [0, 4, 16],
    },
  ];
  for (const c of cases) {
    it(`bots can reach the ${c.name} in every rotation`, () => {
      for (const r of [0, 1, 2, 3]) {
        const tiles = c.tiles.map((p) => {
          const [x, y] = turn(p.x, p.y, r);
          return { ...p, x, y, rotation: ((p.rotation + r) % 4) as Rotation };
        });
        const [fx, fz] = turn(c.from[0], c.from[2], r);
        const [tx, tz] = turn(c.to[0], c.to[2], r);
        const map = makeMap(tiles, [[fx, c.from[1], fz]]);
        expect(validateMap(map).filter((i) => i.severity === 'error'), `${c.name} r${r}`).toEqual([]);
        const nav = NavWorld.build(buildMapGeometry(map).filter((b) => b.sourceId !== 'ground'));
        const path = nav.findPath({ x: fx, y: c.from[1], z: fz }, { x: tx, y: c.to[1], z: tz });
        expect(path, `${c.name} r${r}`).not.toBeNull();
        const end = path![path!.length - 1]!;
        expect(Math.hypot(end.x - tx, end.y - c.to[1], end.z - tz), `${c.name} r${r}`).toBeLessThan(1.2);
        nav.destroy();
      }
    });
  }
});

/** Every map in maps/ that uses a Jungle Ruins tile, prop or theme. */
const jungleMaps = readdirSync(new URL('../../../maps/', import.meta.url))
  .filter((f) => f.endsWith('.json'))
  .filter((f) => /"jungle\.|prop\.jg_|prop\.jt_|core\.jungle_temple|core\.ancient_temple/.test(read(`maps/${f}`)));

describe('maps using Jungle Ruins pieces still load', () => {
  it('finds them (Verdant Ziggurat, Erosion and the rest)', () => {
    for (const f of ['verdant_ziggurat.json', 'erosion.json', 'sunken_kingdom.json']) expect(jungleMaps, f).toContain(f);
  });
  for (const f of jungleMaps) {
    it(`${f} loads and validates with no errors`, () => {
      const r = loadMap(read(`maps/${f}`));
      if (!r.ok) throw new Error(JSON.stringify(r.issues));
      expect(r.issues.filter((i) => i.severity === 'error')).toEqual([]);
      expect(validateMap(r.map).filter((i) => i.severity === 'error')).toEqual([]);
      for (const e of r.map.entities) if (e.kind === 'prop') expect(getProp(e.model), e.model).toBeDefined();
      for (const tile of r.map.classicStructure.tiles) expect(coreCatalog.get(tile.tile), tile.tile).toBeDefined();
    });
  }
});

describe("the pack's landmarks in one map", () => {
  /** Two sides of eight with a flag each, and between them the stairs up to a rope bridge, the temple, the watch tower, and a gorge with its bridge and the falls. */
  const landmarks = (): MapDocument => {
    const tiles = [
      t('stair', 'jungle.terrace_stair', 1, 1), t('rope', 'jungle.rope_bridge', 1, 3, 1), t('under', 'jungle.chasm', 1, 3), t('terrace', 'jungle.terrace', 1, 4),
      t('temple', 'jungle.temple', 3, 1),
      t('tower', 'jungle.watch_tower', 6, 1),
      t('gorge_w', 'jungle.chasm', 7, 3), t('bridge', 'jungle.chasm_bridge', 8, 3), t('gorge_e', 'jungle.chasm', 9, 3),
      t('falls', 'jungle.waterfall_wall', 8, 5),
    ];
    // (The stair and the temple are two cells each.)
    const taken = new Set([...tiles.map((p) => `${p.x},${p.y}`), '1,2', '4,1']);
    for (let x = 0; x <= 10; x++) for (let y = 0; y <= 5; y++) if (!taken.has(`${x},${y}`)) tiles.push(t(`yard_${x}_${y}`, 'core.yard', x, y));
    const map = makeMap(tiles, []);
    for (const [team, x] of [['embers', 0], ['tide', 80]] as const) {
      for (let i = 0; i < 8; i++) map.entities.push({ id: `${team}_${i}`, kind: 'spawn', position: [x + (i % 2 ? 2 : -2), 0, Math.floor(i / 2) * 8 + 4], yaw: 0, faction: team });
      map.entities.push({ id: `flag_${team}`, kind: 'flag', position: [x, 0, 40], yaw: 0, team });
    }
    map.entities.push({ id: 'health', kind: 'pickup', position: [40, 0, 24], item: 'core.health_small', respawnSeconds: null });
    Object.assign(map.metadata, { supportedModes: ['core.tdm', 'core.ctf'], recommendedPlayers: { min: 2, max: 16 } });
    return map;
  };

  it('has no issues, navigation included, and bots have a way to each', () => {
    const r = loadMap(landmarks());
    if (!r.ok) throw new Error(JSON.stringify(r.issues));
    expect(r.issues).toEqual([]);
    const map = r.map;
    const geometry = buildMapGeometry(map);
    const physics = new PhysicsWorld(geometry, mapTerrainMesh(map));
    const nav = NavWorld.build([...geometry, ...propBoxes(map, true), ...blockBoxes(map, true)], mapTerrainMesh(map), [...navLinks(map.entities, physics), ...liftLinks(map)]);
    physics.free();
    expect(validateNavigation(map, nav)).toEqual([]);
    const spots: Record<string, [number, number, number]> = { 'over the rope bridge': [8, 4, 32], "the temple's roof": [30, 4, 8], "the tower's lookout": [48, 7, 5.4], 'over the gorge': [64, 0, 30], 'behind the falls': [64, 0, 43.5] };
    for (const [what, [x, y, z]] of Object.entries(spots)) {
      const end = nav.findPath({ x: 0, y: 0, z: 4 }, { x, y, z })?.at(-1);
      expect(end && Math.hypot(end.x - x, end.y - y, end.z - z), what).toBeLessThan(1.2);
    }
    nav.destroy();
  });
});

describe("the pack's demo map", () => {
  // (Which map it is, not what is on it: its next version is the owner's.)
  it('is one of ours and opens with no errors', () => {
    const r = loadMap(read(`maps/${getStylePack('jungle')!.demo}.json`));
    expect(r.issues.filter((i) => i.severity === 'error')).toEqual([]);
    expect(r.ok).toBe(true);
  });
});
