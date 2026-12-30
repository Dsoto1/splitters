/**
 * Surface types (content/surface-types.json, docs/CONTENT_PIPELINE.md "Surface types"): proof that the job changed
 * nothing it didn't mean to. fixtures/surface-classes-before.json holds every library material's and prop's ballistic
 * class (server) and impact effect (client) on origin/main before surface types existed; it is never regenerated.
 * The ONLY ballistic differences allowed are the owner's fixes (PROCEDURAL_ENVIRONMENT_AUDIT.md Q3, owner decisions
 * 2026-11-04, for props; the material ballistics fixes, owner 2026-11-23, for library materials), listed one by one in
 * INTENDED and INTENDED_MATERIALS below: a change to any other material or prop fails here.
 */
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BUTTON_FIRE,
  CORE_MATERIALS,
  CORE_PROPS,
  DEFAULT_DEATHMATCH_RULES,
  MATERIAL_BALLISTICS,
  PLAYER,
  RICOCHET_MAX_ANGLE,
  SURFACE_TYPES,
  SURFACE_TYPE_IDS,
  entityMaterial,
  getKitFamily,
  getProp,
  getWeapon,
  gunplayOf,
  guessSurface,
  initPhysics,
  isKitModel,
  lookAngles,
  materialSurface,
  penetrate,
  propSurface,
  propSurfaceOf,
  surfaceMaterial,
  type BallisticMaterial,
  type MapDocument,
  type MapEntity,
  type MatchRules,
  type PlayerInput,
  type SurfaceTypeId,
  weaponCode,
} from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

const before = JSON.parse(readFileSync(new URL('./fixtures/surface-classes-before.json', import.meta.url), 'utf8')) as {
  materials: Record<string, { ballistic: BallisticMaterial; effect: string }>;
  props: Record<string, { ballistic: BallisticMaterial; effect: string }>;
};

/**
 * The pack props the fixture holds. Kit families (`kit.*`, content/kitProps.ts) came after it: kitProps.test.ts holds
 * each one to the ballistic class of the prop it replaces.
 */
const PACK_PROPS = CORE_PROPS.filter((p) => !isKitModel(p.id));

const propClass = (model: string) => entityMaterial({ id: 'x', kind: 'prop', model, position: [0, 0, 0], yaw: 0 } as unknown as MapEntity);

/** Every intended ballistic change, by group: [before, after, prop ids]. Nothing else may change. */
const INTENDED: readonly [BallisticMaterial, BallisticMaterial, readonly string[]][] = [
  // Tree trunks, stumps and logs were concrete (no word in materialClass matched): now bark, heavy_wood (full cover).
  ['concrete', 'heavy_wood', [
    'prop.tree', 'prop.tree_tall', 'prop.tree_autumn', 'prop.pine', 'prop.pine_crooked', 'prop.palm', 'prop.palm_bent', 'prop.log', 'prop.stump',
    'prop.oak', 'prop.oak_dark', 'prop.oak_autumn', 'prop.tree_round', 'prop.tree_round_dark', 'prop.tree_round_autumn', 'prop.tree_fat',
    'prop.tree_detailed', 'prop.tree_cone', 'prop.tree_thin', 'prop.tree_blocks', 'prop.tree_small', 'prop.pine_tall', 'prop.pine_tall_b',
    'prop.pine_round', 'prop.pine_small', 'prop.palm_tall', 'prop.palm_short', 'prop.stump_old', 'prop.stump_cut', 'prop.log_big', 'prop.log_stack',
    'prop.jg_bamboo', 'prop.rn_dead_tree', 'prop.eg_palm',
    'prop.mn_oak', 'prop.mn_birch', 'prop.mn_fir', 'prop.mn_banana', 'prop.jt_tree_trunk',
  ]],
  // tree_plateau read as "plate".
  ['metal', 'heavy_wood', ['prop.tree_plateau']],
  // Bushes read as "bus".
  ['thin_metal', 'foliage', ['prop.bush', 'prop.bush_large', 'prop.bush_leafy', 'prop.bush_small', 'prop.bush_cone']],
  // The Meshy shrub (a bush by another name) was concrete.
  ['concrete', 'foliage', ['prop.mn_shrub']],
  // Boulders and cliffs were concrete: now rock, which shoots as stone (like the rocks already were).
  ['concrete', 'stone', ['prop.boulder_round', 'prop.boulder_jagged', 'prop.boulder_flat', 'prop.cliff', 'prop.cliff_corner', 'prop.cliff_steps']],
];

/**
 * Every intended library-material change (owner, 2026-11-23, GUNPLAY_SPEC §8 "material classes fixed"): [before, after,
 * material ids]. Each was a regex accident of materialClass (`panel` read as pane/glass, `light` in lighthouse as energy,
 * `car` in carved as thin metal, `sand` in sandstone as soil) or a class its surface now gives better.
 */
const INTENDED_MATERIALS: readonly [BallisticMaterial, BallisticMaterial, readonly string[]][] = [
  // White Orbital Station / Industrial / sci-fi panels: sheet metal, not glass.
  ['glass', 'thin_metal', ['core.pbr_white_panel', 'core.orbital_panel', 'core.scifi_panel']],
  // Bunker Concrete (Military walls, set-piece stone, MapMaker barrier): concrete, not glass.
  ['glass', 'concrete', ['core.pbr_bunker_panels']],
  // Lights: shoot-through plastic (drywall), not force fields; neon tubes are glass.
  ['energy', 'drywall', ['core.light_strip', 'core.glow_trim', 'core.lamp_glow']],
  ['concrete', 'drywall', ['core.beacon_red']],
  ['energy', 'glass', ['core.neon_tube']],
  // Masonry: the lighthouse wall, carved temple stone, painted hieroglyphs and the sandstones.
  ['energy', 'stone', ['core.lighthouse_bands']],
  ['thin_metal', 'stone', ['core.carved_stone']],
  ['drywall', 'stone', ['core.hieroglyphs_painted']],
  ['soil', 'stone', ['core.sandstone', 'core.sandstone_tiles', 'core.temple_sandstone', 'core.pbr_sandstone_blocks', 'core.pbr_rough_sandstone']],
  // Prefab cladding is sheet metal; wattle and lattice are light screens; adobe is mud.
  ['metal', 'thin_metal', ['core.prefab_red', 'core.prefab_white']],
  ['wood', 'thin_wood', ['core.wattle', 'core.mashrabiya']],
  ['stone', 'soil', ['core.pbr_adobe']],
];

/** The client's old effect words → the surface type that draws them now (stone was the old fallback). */
const OLD_EFFECT: Record<string, string> = { stone: 'concrete', metal: 'metal', wood: 'wood', dirt: 'dirt' };

describe('surface types: nothing changed but the intended fixes', () => {
  it('the fixture covers every material and prop', () => {
    expect(Object.keys(before.materials).sort()).toEqual(CORE_MATERIALS.map((m) => m.id).sort());
    expect(Object.keys(before.props).sort()).toEqual(PACK_PROPS.map((p) => p.id).sort());
  });

  it('library materials change ballistic class only where INTENDED_MATERIALS says (a surface whose class differs otherwise keeps the old one as its `ballistic`)', () => {
    const got: Record<string, string> = {};
    for (const m of CORE_MATERIALS) {
      const was = before.materials[m.id]!.ballistic;
      const now = surfaceMaterial(m.id);
      if (was !== now) got[m.id] = `${was} -> ${now}`;
    }
    const want: Record<string, string> = {};
    for (const [was, now, ids] of INTENDED_MATERIALS) for (const id of ids) want[id] = `${was} -> ${now}`;
    expect(got).toEqual(want);
  });

  it('a material with a surface draws and sounds like it (footsteps by surface, 2026-11-22); one without keeps its old effect', () => {
    for (const m of CORE_MATERIALS) expect(materialSurface(m.id), m.id).toBe(m.surface ?? OLD_EFFECT[before.materials[m.id]!.effect]);
    // tools/content/material-surfaces.mjs placed every one; a new material should get its surface too.
    expect(CORE_MATERIALS.filter((m) => !m.surface).map((m) => m.id)).toEqual([]);
  });

  it('props change ballistic class only where INTENDED says, exactly as it says', () => {
    const got: Record<string, string> = {};
    for (const p of PACK_PROPS) {
      const was = before.props[p.id]!.ballistic;
      const now = propClass(p.id);
      if (was !== now) got[p.id] = `${was} -> ${now}`;
    }
    const want: Record<string, string> = {};
    for (const [was, now, ids] of INTENDED) for (const id of ids) want[id] = `${was} -> ${now}`;
    expect(got).toEqual(want);
  });

  it('a prop with no surface keeps its old impact effect; one with a surface draws that surface', () => {
    const changed: string[] = [];
    for (const p of PACK_PROPS) {
      const own = propSurfaceOf(p.id);
      if (own) expect(propSurface(p.id)).toBe(own);
      else if (propSurface(p.id) !== OLD_EFFECT[before.props[p.id]!.effect]) changed.push(p.id);
    }
    expect(changed).toEqual([]);
  });

  it('every surface type has a ballistic class the server knows', () => {
    for (const id of SURFACE_TYPE_IDS) expect(MATERIAL_BALLISTICS[SURFACE_TYPES[id].ballistic], id).toBeDefined();
    expect(SURFACE_TYPES.bark.ballistic).toBe('heavy_wood');
    expect(SURFACE_TYPES.foliage.ballistic).toBe('foliage');
    expect(SURFACE_TYPES.rock.ballistic).toBe('stone');
    expect(guessSurface('nothing to see')).toBe('concrete');
  });
});

describe('surface types: trunks, bushes and boulders under fire', () => {
  beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

  const rifle = gunplayOf(getWeapon('core.rifle')).ballistic!.energy;
  // The strongest round in the game (the precision family's).
  const precision = Math.max(...['core.sniper', 'core.marksman', 'core.rifle'].map((w) => gunplayOf(getWeapon(w)).ballistic?.energy ?? 0));

  it('by the numbers: a trunk post and a boulder stop a rifle round, a bush lets it through', () => {
    const trunk = getProp('prop.oak')!;
    expect(trunk.collision?.[0]).toBeLessThanOrEqual(0.5);
    expect(penetrate(rifle, propClass('prop.oak'), trunk.collision![0])).toBeNull();
    expect(penetrate(precision, propClass('prop.oak'), 0.5)).toBeNull();
    // Heavy wood is not concrete's twin: bark never ricochets.
    expect(MATERIAL_BALLISTICS.heavy_wood.ricochet).toBe(0);
    expect(penetrate(rifle, propClass('prop.bush_large'), getProp('prop.bush_large')!.size[0])).not.toBeNull();
    const boulder = getProp('prop.boulder_jagged')!;
    expect(penetrate(rifle, propClass('prop.boulder_jagged'), Math.min(boulder.size[0], boulder.size[2]))).toBeNull();
  });

  // A rifle shot from 6 m before a prop to a target 4 m behind it, through the live match (the server's rules).
  const rules: MatchRules = { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 };
  function shootThrough(model: string): number {
    const tiles = [];
    for (let x = 0; x < 3; x++) for (let y = -1; y <= 1; y++) tiles.push({ id: `p_${x}_${y}`, tile: 'core.platform', x, y, z: 0, rotation: 0 as const });
    const base = makeMap(tiles, [[0, 0, 0]]);
    const prop = { id: 'cover', kind: 'prop', model, position: [6, 0, 0], yaw: 0, scale: 1, solid: true, tint: null } as unknown as MapEntity;
    const match = new Match({ ...base, entities: [...base.entities, prop] } as MapDocument, rules);
    const a = match.addHuman('a')!;
    const b = match.addHuman('b')!;
    a.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
    b.move = { pos: { x: 10, y: 0, z: 0 }, velY: 0, grounded: true };
    const def = getWeapon('core.rifle');
    a.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 });
    a.current = weaponCode(def);
    a.raiseTicks = 0;
    a.fireCooldown = 0;
    const eye = { x: 0, y: PLAYER.eyeHeight, z: 0 };
    const chest = { x: 10, y: 1.1, z: 0 };
    let seq = 0;
    const input = (i: Partial<PlayerInput>) => match.queueInputs(a.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: a.yaw, pitch: a.pitch, buttons: 0, ...i }]);
    input({ ...lookAngles(eye, chest), buttons: BUTTON_FIRE });
    match.step();
    for (let i = 0; i < 6; i++) match.step();
    return 100 - b.health;
  }

  it('in a match: nothing between does damage; a trunk and a (chest-high) boulder stop the round; a bush does not', () => {
    const open = shootThrough('prop.grass_tuft');
    expect(open).toBeGreaterThan(0);
    expect(shootThrough('prop.oak')).toBe(0);
    expect(shootThrough('prop.boulder_jagged')).toBe(0);
    expect(shootThrough('prop.bush_large')).toBe(open);
  });
});

/**
 * The two cast-iron lamp posts of our own (kit.lamp.post, kit.lamp.post_double; 27 December 2026) stop a round exactly as
 * the old ones did: those were `energy` by the word "light" in their names, so nothing went through them and nothing
 * glanced off. `cast_iron` keeps that, and gives the hit plate's mark and sound.
 */
describe('surface types: the cast-iron lamp posts under fire', () => {
  beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

  const read = (file: string) => readFileSync(new URL(`../../client/public/${file}`, import.meta.url));
  /** One rifle round from the origin at a post 5 m off, its shaft at z 0, through the live match with the pieces' drawn shapes. */
  function round(model: string, z: number, aim: number, seed: number) {
    const tiles = [];
    for (let x = 0; x < 3; x++) for (let y = -1; y <= 1; y++) tiles.push({ id: `p_${x}_${y}`, tile: 'core.platform', x, y, z: 0, rotation: 0 as const });
    const base = makeMap(tiles, [[0, 0, 0]]);
    const post = { id: 'post', kind: 'prop', model, position: [5, 0, z], yaw: 0, scale: 1, solid: true, tint: null } as unknown as MapEntity;
    const match = new Match({ ...base, entities: [...base.entities, post] } as MapDocument, DEFAULT_DEATHMATCH_RULES, seed, { lean: true, propMeshes: read });
    const a = match.addHuman('a')!;
    a.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
    const def = getWeapon('core.rifle');
    a.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 });
    a.current = weaponCode(def);
    a.raiseTicks = 0;
    a.fireCooldown = 0;
    match.queueInputs(a.slot, [{ seq: 1, forward: 0, right: 0, buttons: BUTTON_FIRE, ...lookAngles({ x: 0, y: PLAYER.eyeHeight, z: 0 }, { x: 5, y: 1.3, z: aim }) }]);
    const shot = [match.step(), match.step(), match.step()].flat().find((e) => e.e === 'shot');
    if (shot?.e !== 'shot') throw new Error(`${model}: no round left the gun`);
    const [from, to] = [shot.from, shot.to[0]!];
    const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]] as const;
    const len = Math.hypot(...d);
    const dir = { x: d[0] / len, y: d[1] / len, z: d[2] / len };
    const n = match.physics.raycastNormal({ x: from[0], y: from[1], z: from[2] }, dir, 7)?.normal;
    // (`pn`: where a round went through something or glanced off it.)
    return { to, struck: to[0] < 6, passed: shot.pn, grazing: n ? Math.asin(Math.min(1, Math.abs(dir.x * n.x + dir.y * n.y + dir.z * n.z))) : Math.PI / 2 };
  }

  // The single post is fluted (kit refresh, wave 6): in its grooves a round ends up to 3.5 cm off, and every face of a flute stands steep to
  // the round, so none grazes it. The double one's shaft is round and plain: that one has the grazing hits.
  it.each([['prop.lightpost', 'kit.lamp.post', 0.3, 0.035, 0], ['prop.lightpost_double', 'kit.lamp.post_double', 0, 0.03, 11]] as const)('%s and %s: straight and grazing rounds end at the same place, none goes through, none glances off', (old, ours, z, apart, grazes) => {
    expect(propClass(ours)).toBe(propClass(old));
    expect(MATERIAL_BALLISTICS[propClass(ours)].ricochet).toBe(0);
    let both = 0;
    let grazed = 0;
    for (const seed of [1, 2, 3]) for (let k = -32; k <= 32; k++) {
      const [a, b] = [round(old, z, k * 0.003, seed), round(ours, z, k * 0.003, seed)];
      const where = `aimed ${(k * 0.3).toFixed(1)} cm beside the middle, seed ${seed}`;
      expect(a.passed, `${old}, ${where}`).toBeUndefined();
      expect(b.passed, `${ours}, ${where}`).toBeUndefined();
      if (b.struck && b.grazing < RICOCHET_MAX_ANGLE) grazed++;
      if (!a.struck || !b.struck) continue;
      both++;
      expect(Math.hypot(a.to[0] - b.to[0], a.to[1] - b.to[1], a.to[2] - b.to[2]), where).toBeLessThan(apart);
    }
    // (As armour plate, one in five of the grazing ones glanced off.)
    expect(both).toBeGreaterThan(120);
    expect(grazed).toBeGreaterThanOrEqual(grazes);
  });

  it('a hit on one leaves the mark, the sparks and the sound of plate, where the old one was drawn as concrete', () => {
    for (const id of ['kit.lamp.post', 'kit.lamp.post_double']) expect(propSurface(id)).toBe('cast_iron');
    for (const id of ['prop.lightpost', 'prop.lightpost_double']) expect(propSurface(id)).toBe('concrete');
    expect(SURFACE_TYPES.cast_iron.impact).toEqual(SURFACE_TYPES.armor.impact);
    expect(SURFACE_TYPES.cast_iron.footstep).toBe('metal');
    // The slim lantern is no post of iron to a round: it keeps its own class.
    expect(propSurface('kit.lamp.lantern_post')).not.toBe('cast_iron');
  });
});

/**
 * Wood that has to stop a round as another class does, because the piece it stands in for did (owner, 2026-12-22, "Retain current penetration"):
 * the hand cart and the cask as thin metal, the rowing boat, coffin, chest and the bedroom's drawers as concrete (2026-12-28). `planks_as_sheet` and `planks_as_concrete` keep the round's part, all of
 * it, and give wood's mark, splinters, sound and steps. A piece of planks that keeps a third class gets a type of its own the same way.
 */
describe('surface types: planks that stop a round as another class does', () => {
  beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

  const read = (file: string) => readFileSync(new URL(`../../client/public/${file}`, import.meta.url));
  /** The same shots at one piece made of `surface`, somebody behind it, through the live match: every event of it, and what the one behind has left. */
  function underFire(model: string, surface: SurfaceTypeId, weapon: string): string[] {
    const family = getKitFamily(model)! as { surface: SurfaceTypeId };
    const its = family.surface;
    family.surface = surface;
    try {
      const events: string[] = [];
      const tiles = [];
      for (let x = 0; x < 3; x++) for (let y = -1; y <= 1; y++) tiles.push({ id: `p_${x}_${y}`, tile: 'core.platform', x, y, z: 0, rotation: 0 as const });
      const base = makeMap(tiles, [[0, 0, 0]]);
      const def = getWeapon(weapon);
      // Its turn, and where on it the shot is aimed: how high, how far to the side.
      for (const [yaw, high, side] of [[0, 0.5, 0], [0, 0.62, 0.4], [0.4, 0.45, -0.3], [0.8, 0.55, 0.2], [1.2, 0.35, 0], [1.5, 0.6, 0.1], [1.57, 0.62, -0.6], [2.2, 0.3, 0.5]] as const) {
        const piece = { id: 'piece', kind: 'prop', model, position: [5, 0, 0], yaw, scale: 1, solid: true, tint: null } as unknown as MapEntity;
        const match = new Match({ ...base, entities: [...base.entities, piece] } as MapDocument, { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 }, 7, { lean: true, propMeshes: read });
        const [a, b] = [match.addHuman('a')!, match.addHuman('b')!];
        a.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
        b.move = { pos: { x: 9.5, y: 0, z: side * 0.5 }, velY: 0, grounded: true };
        a.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 });
        a.current = weaponCode(def);
        a.raiseTicks = 0;
        a.fireCooldown = 0;
        for (let i = 0; i < 24; i++) {
          match.queueInputs(a.slot, [{ seq: i + 1, forward: 0, right: 0, buttons: BUTTON_FIRE, ...lookAngles({ x: 0, y: PLAYER.eyeHeight, z: 0 }, { x: 5, y: high, z: side }) }]);
          events.push(...match.step().map((e) => JSON.stringify(e)));
        }
        events.push(`the one behind has ${b.health} left`);
        match.destroy(); // (some hundreds of matches: their ground would fill the pathfinder's memory)
      }
      return events;
    } finally {
      family.surface = its;
    }
  }

  /** A piece for each of metal's four (2026-12-29, the big swap): what the old one did to a round, metal's mark, sparks and sound. */
  it.each([
    ['kit.station.console', 'metal_as_concrete', 'concrete', 'sheet_metal'], ['kit.depot.guard_frame', 'metal_as_concrete', 'concrete', 'metal'],
    ['kit.house.fridge_slim', 'metal_as_concrete', 'concrete', 'cast_iron'], ['kit.station.globe_table', 'metal_as_wood', 'wood', 'sheet_metal'], ['kit.station.map_table', 'metal_as_wood', 'wood', 'sheet_metal'],
    ['kit.station.cargo_crate', 'metal_as_thin_wood', 'thin_wood', 'metal'], ['kit.supply.gas_bottle', 'metal_as_glass', 'glass', 'sheet_metal'],
  ] as const)('%s of %s: every shot does what it does to %s, not what it does to %s', (model, type, same, plain) => {
    expect(propSurface(model)).toBe(type);
    let told = 0;
    for (const weapon of ['core.smg', 'core.rifle', 'core.sniper']) {
      const now = underFire(model, propSurface(model), weapon);
      expect(now.filter((e) => e.includes('"shot"')).length, `${weapon}: rounds fired`).toBeGreaterThan(7);
      expect(now, weapon).toEqual(underFire(model, same, weapon));
      if (JSON.stringify(underFire(model, plain, weapon)) !== JSON.stringify(now)) told++;
    }
    // (These shots can tell: were it plain metal, some would end elsewhere.)
    expect(told).toBeGreaterThan(0);
  });

  it("a hit on them leaves metal's hole, sparks and ring, and steps on them are steps on metal", () => {
    const four = { metal_as_concrete: 'concrete', metal_as_wood: 'wood', metal_as_thin_wood: 'thin_wood', metal_as_glass: 'glass' } as const;
    for (const id of Object.keys(four) as (keyof typeof four)[]) {
      expect(SURFACE_TYPES[id].impact, id).toEqual(SURFACE_TYPES.metal.impact);
      expect(SURFACE_TYPES[id].footstep, id).toBe('metal');
      expect(SURFACE_TYPES[id].ballistic, id).toBe(four[id]);
    }
  });

  it.each([
    ['kit.camp.cart', 'planks_as_sheet', 'sheet_metal'], ['kit.camp.rowboat', 'planks_as_concrete', 'concrete'], ['kit.vessel.barrel', 'planks_as_sheet', 'sheet_metal'],
    ['kit.tomb.coffin', 'planks_as_concrete', 'concrete'], ['kit.tomb.chest', 'planks_as_concrete', 'concrete'], ['kit.bedroom.nightstand', 'planks_as_concrete', 'concrete'],
    ['kit.bedroom.dresser', 'planks_as_concrete', 'concrete'], ['kit.bedroom.chest_drawers', 'planks_as_concrete', 'concrete'],
    ['kit.fence.palisade', 'planks_as_concrete', 'concrete'],
  ] as const)('%s of %s: every shot does what it does to %s, not what it does to plain wood', (model, planks, same) => {
    expect(propSurface(model)).toBe(planks);
    let wood = 0;
    for (const weapon of ['core.smg', 'core.rifle', 'core.sniper']) {
      const now = underFire(model, propSurface(model), weapon);
      expect(now.filter((e) => e.includes('"shot"')).length, `${weapon}: rounds fired`).toBeGreaterThan(7);
      expect(now, weapon).toEqual(underFire(model, same, weapon));
      if (JSON.stringify(underFire(model, 'wood', weapon)) !== JSON.stringify(now)) wood++;
    }
    // (These shots can tell: were it plain wood, they would end elsewhere.)
    expect(wood).toBeGreaterThan(1);
  });

  it("a hit on them leaves wood's hole, splinters and knock, and steps on them are steps on wood", () => {
    for (const id of ['planks_as_sheet', 'planks_as_concrete'] as const) {
      expect(SURFACE_TYPES[id].impact, id).toEqual(SURFACE_TYPES.wood.impact);
      expect(SURFACE_TYPES[id].footstep, id).toBe('wood');
    }
    expect([SURFACE_TYPES.planks_as_sheet.ballistic, SURFACE_TYPES.planks_as_concrete.ballistic]).toEqual(['thin_metal', 'concrete']);
  });
});
