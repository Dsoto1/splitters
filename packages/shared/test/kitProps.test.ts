// Kit props (docs/PROCEDURAL_ENVIRONMENT.md §11 Phase 6; content/kitProps.ts): the generated families are catalogue
// props whose collision is their box, their variants only change what is drawn, and the load-time aliases give a
// retired prop's placements the family without changing anything gameplay sees: collision boxes, breakable health,
// ballistic class, footing and paths. Every official map that places a retired prop plays with the same prop
// collision as before.
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BODY_SIZES,
  CORE_PROPS,
  KIT_ALIASES,
  KIT_FAMILIES,
  KIT_PROPS,
  PhysicsWorld,
  PropShotShapes,
  aliasedProp,
  breakableOf,
  buildMapGeometry,
  builtInSetPieces,
  coreCatalog,
  emptyInput,
  expandSetPieces,
  getKitFamily,
  getProp,
  glbShotMesh,
  initPhysics,
  isKitModel,
  kitModelFile,
  loadMap,
  mapTerrainMesh,
  newTerrain,
  propAlias,
  propBoxes,
  propSurface,
  stepMovement,
  withGroundAsPlayed,
  withPropAliases,
  withTileAliases,
  type MapDocument,
  type MoveState,
  type PropEntity,
} from '../src/index.ts';
import { propMaterial } from '../src/sim/gunplay.ts';
import { makeMap } from './helpers.ts';

const MAPS = new URL('../../../maps/', import.meta.url);
const mapIds = readdirSync(MAPS).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
const prop = (over: Partial<PropEntity> = {}): PropEntity => ({ kind: 'prop', id: 'p1', name: '', position: [1, 0, 2], yaw: 0.5, scale: 1, solid: true, tint: null, model: 'prop.crate_small', ...over }) as PropEntity;

/** Families with no collision: the cones replace props that had none (kit props part 10); the dome kit's trims are mouldings on a wall. */
const NO_COLLISION = new Set(['kit.manor.library_ladder', 'kit.manor.chandelier', 'kit.manor.curtains', 
  'kit.sign.cone', 'kit.sign.cone_slim',
  // A door's hardware: parts of a door made of parts, whose leaf does the colliding (tools/content/kit/doors.mjs).
  'kit.hardware.straps', 'kit.hardware.straps_chapel', 'kit.hardware.knob', 'kit.hardware.lever', 'kit.hardware.ring', 'kit.hardware.pull', 'kit.hardware.push_bar',
  // St. Jasper's cairn step: the walk's post-and-chain edging is stepped over (it edges a walk; it is not cover).
  'kit.monument.chain_posts',
  // St. Jasper's step 8b (tools/content/kit/library.mjs): roofs set on walls, windows drawn on a wall, an arch in a wall
  // that is stepped behind it, a lantern hung overhead, rugs lying on the floor.
  // (The library's roofs collide since step 9: as steps of slabs inside the walls' line, so a player stands on them.)
  'kit.window.leaded', 'kit.window.leaded_band', 'kit.wall.arch_parabola', 'kit.lamp.lantern_hanging', 'kit.library.rug', 'kit.library.runner',
  // St. Jasper's steps 7-10 (tools/content/kit/campus.mjs): drawn on a wall or a floor, or hung high (the wall, floor or
  // water does the colliding).
  'kit.window.stained', 'kit.window.rose', 'kit.sign.crest_floor', 'kit.sign.crest_wall', 'kit.sign.honours', 'kit.sport.court_lines', 'kit.sport.hoop_wall', 'kit.sport.pool_lanes',
  // St. Jasper's step 14: the gym and pool's fittings collide as nothing (the set pieces lay a block where a body should
  // stop: a locker bank, the diving board).
  'kit.sport.fittings',
  // St. Jasper's rooms (2026-12): what hangs on a wall (a map, the keys, a portrait, the flag in its stand), and an
  // indoor plant, as the houseplant it stands for.
  'kit.school.wall', 'kit.plant.potted',
  // The great chapel's roof timbers hang above head height; its door leaves lie folded back against the wall.
  'kit.roof.truss_bay', 'kit.door.arched_leaves',
  // The same chapel's rose window in its arch: drawn on both faces of the end wall, which is what collides.
  'kit.window.rose_arch',
  // The dome kit's ring trims: mouldings 0.2 m proud of the drum's wall, which is what collides.
  'kit.dome.trim_top', 'kit.dome.trim_middle', 'kit.dome.trim_bottom',
  // The built-in closet's front: the wall it is set in is the closet, and collides.
  'kit.cabinet.closet_front',
  // St. Jasper's washrooms: a wall mirror hangs on the wall (the household pack's mirror it stands in for collided as nothing too).
  'kit.cabinet.mirror_wall',
  // The two either side of a doorway as one prop (St. Jasper's step 4: lighter dorm rooms).
  'kit.cabinet.closet_front_pair',
  // Tileset 11 (Urban & Civilian): the Shop Awning hangs on a wall above head height, as the game's other awnings
  // (prop.awning, prop.mv_awning: no collision). (The doors standing open collide as their leaf since 2026-11-19.)
  'kit.shop.awning',
  // The Wall Shelf hangs on a wall above the floor, as the Quaternius piece it replaces (no collision).
  'kit.shelf.wall',
  // St. Jasper's step 4b: the Sand Court is walked on as the ground under it.
  'kit.sport.court_sand',
  // St. Jasper's step 5: the wall boards hang on a wall, thinner than it (the wall collides).
  'kit.board.chalk', 'kit.board.screen',
  // St. Jasper's step 5b: a pennant string hangs under the ceiling.
  'kit.board.pennants',
  // St. Jasper's step 6: the tower's clock face hangs on its wall, thinner than the wall's dressing.
  'kit.sign.clock_face',
  // St. Jasper's step 7d (the mess hall's kit): hung pieces and pieces drawn on a wall's face.
  'kit.roof.timber_bay',
  'kit.lamp.chandelier_bowl',
  'kit.board.flags',
  'kit.wall.banner', 'kit.wall.panel_window',
  'kit.door.walk_in',
  // St. Jasper's step 84: the iron sign between the parade field's gate piers, its lower edge 2.35 m over the ground.
  'kit.sign.gateway',
  // The camp and vessel kit (2026-12-27): the old pieces they are made to take over from collided with nobody either.
  'kit.camp.fire', 'kit.camp.lantern', 'kit.camp.banner', 'kit.camp.awning', 'kit.plant.small',
  'kit.tomb.coins', 'kit.tomb.coin_bag', 'kit.tomb.skull', 'kit.tomb.candles',
  // The station's floors and cables (2026-12-28): walked over, as the old pieces were.
  'kit.hull.floor_plate', 'kit.hull.floor_vent', 'kit.hull.cables_floor', 'kit.hull.cables_long', 'kit.hull.cables_hanging', 'kit.hull.viewport', 'kit.house.desk_lamp', 'kit.house.floor_lamp', 'kit.house.plant_column', 'kit.house.plant_leafy', 'kit.house.chandelier_glass',
  // The home interiors (2026-12-28): walked through, as the old pieces were.
  'kit.home.candles', 'kit.home.coat_rack', 'kit.home.first_aid', 'kit.home.palm', 'kit.home.rug_round', 'kit.home.rug_round_large',
  // Its rug, its high stool and its pail, as the old ones (docs/coordination/2026-12-29-living.md).
  'kit.house.rug_wide', 'kit.house.bar_stool_high', 'kit.house.pail',
  // Both heaps and the moss, as the old ones (docs/coordination/2026-12-29-ruins.md).
  'kit.garden.rubble', 'kit.garden.rubble_brick', 'kit.garden.moss_hanging',
  // What hangs from eaves, beams and lines (docs/coordination/2026-12-30-hangings.md): leaves, cloth and vines, walked and shot through as the old Vine Curtain is.
  'kit.hanging.leaf_edge', 'kit.hanging.leaf_edge_wide', 'kit.hanging.cloth', 'kit.hanging.cloth_wide', 'kit.hanging.vines', 'kit.hanging.vines_wide',
  // The railway's track (2026-12-28) is stepped over, as the old track was: a rail's head stands 0.26 m over the ballast.
  'kit.train.track', 'kit.train.track_narrow', 'kit.train.rails',
  // Supplies one walks through, as through the old ones.
  'kit.supply.rucksack', 'kit.supply.radio', 'kit.supply.fire_ring', 'kit.supply.shovel', 'kit.supply.cook_pot',
  'kit.hall.wall_torch', 'kit.hall.sword_rack',
  // What lies on a prep table (2026-12-29): the cabinets under it collide.
  'kit.kitchen.prep_things',
  // Oddments (2026-12-29): walked through, as the old mound, pumpkin and shield were.
  'kit.oddments.grave_mound', 'kit.oddments.pumpkin', 'kit.oddments.round_shield',
  // What hangs on a door's leaf (2026-12-28): the leaf collides, not its straps and handles.
  'kit.hardware.straps', 'kit.hardware.straps_chapel', 'kit.hardware.straps_gothic', 'kit.hardware.knob', 'kit.hardware.lever', 'kit.hardware.ring', 'kit.hardware.pull', 'kit.hardware.push_bar',
  // Scenery past a map's boundary (2026-12-30): nobody reaches it.
  'kit.planet.far',
]);

describe('kit families', () => {
  it('are catalogue props, found by getProp, each colliding as its box', () => {
    expect(KIT_PROPS.length).toBe(KIT_FAMILIES.length);
    for (const p of KIT_PROPS) {
      expect(isKitModel(p.id), p.id).toBe(true);
      expect(CORE_PROPS).toContain(p);
      expect(getProp(p.id)).toBe(p);
      // Every variant fills the family's bounds (tools/content/kitprops.mjs checks the models): the box is the shape,
      // or, for a piece you can see through (a rail fence, railings, a wall fallen away), its own finer boxes inside it.
      // (A family that replaces a prop nothing collided with has no collision either: the traffic cones.)
      if (NO_COLLISION.has(p.id)) expect(p.collision, p.id).toBeNull();
      else expect(p.collision).toEqual(p.size);
      for (const b of p.boxes ?? []) for (let k = 0; k < 3; k++) expect(b[k + 3]!, p.id).toBeGreaterThan(b[k]!);
      expect(getKitFamily(p.id)?.variants[0]?.file).toBe(p.file);
    }
  });

  it('draw their variant\'s own file, and the first for a variant they lack', () => {
    for (const f of KIT_FAMILIES) {
      expect(new Set(f.variants.map((v) => v.file)).size, f.id).toBe(f.variants.length);
      for (const v of f.variants) expect(kitModelFile(f.id, v.index)).toBe(v.file);
      expect(kitModelFile(f.id, 250)).toBe(f.variants[0]!.file);
      expect(kitModelFile(f.id)).toBe(f.variants[0]!.file);
      // Lighter levels of detail further away.
      for (let i = 1; i < f.lods.length; i++) {
        expect(f.lods[i]!, f.id).toBeGreaterThan(f.lods[i - 1]!);
        expect(f.triangles[i]!, f.id).toBeLessThan(f.triangles[i - 1]!);
      }
    }
    expect(kitModelFile('prop.crate_small', 1)).toBeUndefined();
  });

  it('collide the same whatever their variant (gameplay never reads it)', () => {
    const map = { entities: [0, 1, 2, 3].map((v) => prop({ id: `p${v}`, model: 'kit.crate.wood', variant: v || undefined, position: [0, 0, 0] })) } as unknown as MapDocument;
    const boxes = propBoxes(map, true).map(({ sourceId: _, ...b }) => b);
    expect(boxes.length).toBe(4);
    for (const b of boxes) expect(b).toEqual(boxes[0]);
  });
});

/** Ours is fired clay where the old one was a brown jug, and its shards are that clay's colour (2026-12-28): only drawn. */
const RECOLOURED_SHARDS = new Map<string, string>([['prop.rn_urn', '#8a5638'], ['prop.dg_vase', '#8a5638'],
  // (2026-12-29: the stone urn's and the station chair's are their own material's too.)
  ['prop.urn', '#6d7078'], ['prop.space_chair', '#7a8088']]);

/** Why a swap is not box for box what it replaces: written beside the alias itself (content/kitprops.json, `why`). */
const WHY = new Map(Object.entries((JSON.parse(readFileSync(new URL('../../../content/kitprops.json', import.meta.url), 'utf8')) as { aliases: Record<string, { why?: string }> }).aliases)
  .flatMap(([from, a]) => (a.why ? [[from, a.why] as const] : [])));

/** Retired props whose family is another ballistic class on purpose (owner, 2026-11-10: the iron fences are iron), and the class it has. */
const REMATERIALLED = new Map<string, string>([
  ['prop.iron_fence', 'thin_metal'], ['prop.iron_fence_damaged', 'thin_metal'],
  // Wooden furniture that played as concrete by an accident of its name (owner, 2026-11-11: make it wood; the bin thin metal).
  ['prop.desk', 'wood'], ['prop.bench', 'wood'], ['prop.bookcase', 'wood'], ['prop.bookcase_wide', 'wood'],
  ['prop.stall', 'wood'], ['prop.stall_green', 'wood'], ['prop.stall_bench', 'wood'], ['prop.trashcan', 'thin_metal'],
  // Part 5, by the same rule: the sofa (concrete by the guess) is upholstery over a wooden frame, like the armchair
  // (wood already); the cabinets (thin metal, by the word "cabinet") are wooden; the white goods (concrete) are sheet steel.
  ['prop.sofa', 'wood'], ['prop.kitchen_cabinet', 'wood'], ['prop.tv_cabinet', 'wood'],
  ['prop.fridge', 'thin_metal'], ['prop.stove', 'thin_metal'], ['prop.washer', 'thin_metal'],
  // Part 6, by the same rule: the beds and the long sofa (concrete by the guess) are wooden frames under bedding and
  // upholstery. (The office chair and the round table were wood already.)
  ['prop.bed', 'wood'], ['prop.bunk_bed', 'wood'], ['prop.sofa_long', 'wood'],
  // Part 8, by the same rule: the warning sign and the shop freezers (concrete by the guess) are sheet steel. (The
  // factory crates were wood already and stay wood; the conveyor stays concrete, solid cover as it was.)
  ['prop.warning_sign', 'thin_metal'], ['prop.freezers_upright', 'thin_metal'],
  // Part 9, by the same rule: the bakery and produce stands and the checkout (concrete by the guess) are wood (boards,
  // or laminate on board); the chest freezer and the bottle-return machine (concrete by the guess) and the control
  // console (glass, by the word "screen") are sheet steel. (The cart was thin metal already; the pipe valve stays metal.)
  ['prop.bread_display', 'wood'], ['prop.fruit_display', 'wood'], ['prop.checkout', 'wood'],
  ['prop.freezer', 'thin_metal'], ['prop.bottle_return', 'thin_metal'], ['prop.screen_panel', 'thin_metal'],
  // Part 10, by the same rule: the window machine (glass, by the word "window") is metal, as the heavy machine is;
  // the workbench (concrete by the guess) is wood; the lever panel (concrete by the guess) is sheet steel; the traffic
  // cones (concrete by the guess; nothing collides with them) are plastic. (The heavy machine, the riser and the glass
  // pipe keep their classes: metal, metal, glass. The hoppers, the piston, the scanner gate and the cog stay concrete,
  // solid cover as they were, like the conveyor.)
  ['prop.machine_window', 'metal'], ['prop.workbench', 'wood'], ['prop.lever', 'thin_metal'],
  ['prop.cone', 'drywall'], ['prop.nc_cone', 'drywall'],
  // Part 11, by the same rule: the anvil (concrete by the guess, so it rang as stone) is iron on a timber block:
  // metal, hard cover as it was. (The coolant pipe and the pipe junction keep their class: metal.)
  ['prop.anvil', 'metal'],
  // The camp, tomb and vessel pieces (2026-12-28): ten that nothing collides with, before or after, so no round ever meets their class. It was
  // concrete by the guess; now it is what each is made of. (The fourteen that collide keep theirs: owner, 2026-12-22, "Retain current penetration".)
  ['prop.plant_small', 'foliage'], ['prop.lantern', 'metal'], ['prop.campfire', 'stone'], ['prop.banner', 'drywall'], ['prop.awning', 'drywall'],
  ['prop.rn_candles', 'drywall'], ['prop.dg_coin_pile', 'metal'], ['prop.dg_coin_bag', 'drywall'], ['prop.dg_skull', 'stone'], ['prop.dg_banner', 'drywall'],
  // The big swap (2026-12-29, docs/coordination/2026-12-29-kit-swap.md): all that collide keep the old class, or stop every round where the old one did
  // (`cast_iron`, 'energy': the station's walls), but for the obelisk, which is stone on St. Jasper's already.
  ['prop.obelisk', 'stone'], ['prop.sf_wall_astra_tall', 'energy'], ['prop.sf_wall_cables_tall', 'energy'], ['prop.sf_wall_band_tall', 'energy'], ['prop.sf_wall_plastic_tall', 'energy'],
  ['prop.sf_low_wall_plates', 'energy'], ['prop.sf_low_wall_triangles', 'energy'], ['prop.sf_low_wall_band', 'energy'],
  // Of the same swap: nothing collides with these, before or after, so no round ever meets their class.
  ['prop.rail_track', 'metal'], ['prop.hm_desk_lamp', 'metal'], ['prop.hm_floor_lamp', 'metal'], ['prop.dg_wall_torch', 'metal'],
  ['prop.railroad', 'metal'], ['prop.floor_lamp', 'metal'], ['prop.hm_chandelier', 'metal'], ['prop.os_floor_cables', 'metal'],
  ['prop.sf_cable_long', 'metal'], ['prop.sf_hanging_cables', 'metal'], ['prop.sf_floor_squares', 'metal'], ['prop.sf_vent', 'metal'],
  ['prop.sv_cook_pot', 'metal'], ['prop.sv_shovel', 'metal'], ['prop.mine_rails', 'metal'], ['prop.sf_floor_center', 'metal'],
  ['prop.hm_houseplant_tall', 'drywall'], ['prop.hm_rug', 'drywall'], ['prop.hm_potted_palm', 'drywall'], ['prop.candles', 'drywall'],
  ['prop.sv_backpack', 'drywall'], ['prop.hm_houseplant', 'drywall'], ['prop.rug_round', 'drywall'], ['prop.sv_radio', 'drywall'],
  ['prop.sv_medkit_case', 'drywall'], ['prop.hm_rug_round', 'drywall'], ['prop.coat_rack', 'wood'], ['prop.shield', 'wood'],
  ['prop.dg_sword_mount', 'wood'], ['prop.grave', 'soil'], ['prop.pumpkin', 'foliage'],
  ['prop.rug', 'drywall'], ['prop.bucket', 'metal'], ['prop.hanging_moss', 'foliage'],
]);

describe('kit aliases', () => {
  it('name catalogue props, families and variants that exist', () => {
    expect(KIT_ALIASES.length).toBeGreaterThan(0);
    for (const a of KIT_ALIASES) {
      expect(getProp(a.from), a.from).toBeDefined();
      expect(isKitModel(a.from)).toBe(false);
      const f = getKitFamily(a.model);
      expect(f, a.model).toBeDefined();
      expect(f!.variants.some((v) => v.index === a.variant)).toBe(true);
      expect(propAlias(a.from)).toBe(a);
    }
    expect(propAlias('prop.sandbag_wall')).toBeUndefined();
  });

  it('keep what gameplay sees: size, collision, breakable health, debris, ballistic class and category of play', () => {
    for (const a of KIT_ALIASES) {
      const was = getProp(a.from)!;
      const now = getProp(a.model)!;
      // A family of its own size only where nothing collides, before or after (the Wall Shelf).
      if (a.ownSize) expect([was.collision, now.collision], a.from).toEqual([null, null]);
      // (A swap with its reason beside it may differ by a hand; people must stand and pass as before: compare-pieces.mts.)
      else for (let k = 0; k < 3; k++) expect(Math.abs(now.size[k]! * a.scale - was.size[k]!), a.from).toBeLessThanOrEqual(WHY.has(a.from) ? 0.2 : 0.0005);
      expect(!!now.collision, a.from).toBe(!!was.collision);
      if (!a.ownSize && !WHY.has(a.from)) for (let k = 0; k < 3; k++) expect(Math.abs((now.collision?.[k] ?? 0) * a.scale - (was.collision?.[k] ?? 0)), a.from).toBeLessThanOrEqual(0.0005);
      // A piece that collided as finer boxes (a fence's posts and rails) is replaced by a family with its own finer
      // boxes (owner, 2026-11-10: kit pieces collide as their own posts and rails; the gaps differ a little from the
      // Kenney ones'), inside the same bounds; a piece that was one box stays one box.
      if (!WHY.has(a.from)) expect(!!now.boxes, `${a.from}: one box stays one box, finer boxes stay finer`).toBe(!!was.boxes);
      for (const b of now.boxes ?? []) {
        // (A seventh number turns the box about its own middle: how far its corners reach then.)
        const [cos, sin] = [Math.abs(Math.cos(b[6] ?? 0)), Math.abs(Math.sin(b[6] ?? 0))];
        const [w, d] = [(b[3]! - b[0]!) / 2, (b[5]! - b[2]!) / 2];
        const reach = [w * cos + d * sin, 0, w * sin + d * cos];
        for (let k = 0; k < 3; k++) {
          const half = k === 1 ? now.size[1] : now.size[k]! / 2;
          const mid = (b[k]! + b[k + 3]!) / 2;
          expect(k === 1 ? b[1]! : mid - reach[k]!, a.model).toBeGreaterThanOrEqual(k === 1 ? 0 : -half - 0.001);
          expect(k === 1 ? b[4]! : mid + reach[k]!, a.model).toBeLessThanOrEqual(half + 0.001);
        }
      }
      expect(now.breakable?.health, a.from).toBe(was.breakable?.health);
      expect(now.breakable?.blast, a.from).toEqual(was.breakable?.blast);
      expect(now.breakable?.debris, a.from).toBe(RECOLOURED_SHARDS.get(a.from) ?? was.breakable?.debris);
      expect(now.conceals, a.from).toBe(was.conceals);
      // What rounds do (gunplay's ballistic class); the impact's sound family too.
      // (The Kenney iron fences played as thin wood, by their name; ours are thin metal: REMATERIALLED.)
      if (!REMATERIALLED.has(a.from)) expect(propMaterial(a.model), a.from).toBe(propMaterial(a.from));
      else expect(propMaterial(a.model), a.from).toBe(REMATERIALLED.get(a.from));
      expect(propSurface(a.model), a.from).toBeDefined();
    }
  });

  it('name a version that is out: the fixture of the pieces it has is no newer than the newest version in CHANGELOG', () => {
    // Red on a branch that waits for a version, so that it can't land before it (docs/coordination/2026-12-31-kit-swap-2.md).
    const named = readdirSync(new URL('./fixtures/', import.meta.url)).flatMap((f) => /^aliased-in-(\d+\.\d+\.\d+)\.json$/.exec(f)?.[1] ?? []);
    const released = [...readFileSync(new URL('../../../CHANGELOG.md', import.meta.url), 'utf8').matchAll(/^## (\d+\.\d+\.\d+) \(/gm)].map((m) => m[1]!);
    expect(named).toHaveLength(1);
    const order = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true });
    const newest = released.sort(order).at(-1)!;
    expect(order(named[0]!, newest), `version ${named[0]} isn't out yet: the newest in CHANGELOG is ${newest}`).toBeLessThanOrEqual(0);
  });

  it('point at pieces the last version has: a page of that version can join a map played with them', () => {
    // A family ships one version before an old id points at it, or an older page meets a piece it doesn't know (docs/CONTENT_PIPELINE.md, "Aliases"). The
    // fixture names the aliased families version 0.14.0 has. A new alias: once its family is in a released version, add it there.
    const has = JSON.parse(readFileSync(new URL('./fixtures/aliased-in-0.14.0.json', import.meta.url), 'utf8')) as Record<string, string[]>;
    const known = new Set(Object.entries(has).flatMap(([type, names]) => names.map((n) => `kit.${type}.${n}`)));
    expect(KIT_ALIASES.filter((a) => !known.has(a.model)).map((a) => `${a.from} -> ${a.model}`)).toEqual([]);
  });

  it('give a placement the family and variant, keeping its id, place, facing, scale, solid flag and tint', () => {
    for (const a of KIT_ALIASES) {
      const e = prop({ model: a.from, scale: 1.3, tint: '#aabbcc', solid: false });
      const out = aliasedProp(e);
      expect(out).toEqual({ ...e, model: a.model, variant: a.variant, scale: Math.round(1.3 * a.scale * 1e4) / 1e4 });
      // Breakable data: the same box and health as the retired prop's.
      const before = breakableOf({ ...e, solid: true });
      const after = breakableOf({ ...out, solid: true });
      // (Its parts are the family's own finer boxes when the retired prop had finer ones.)
      // (With its reason beside the alias, its outline may differ too.)
      const whole = <T>(b: T): T => ((getProp(a.from)!.boxes || WHY.has(a.from)) && b ? ({ ...b, parts: undefined, ...(WHY.has(a.from) ? { box: undefined } : {}) } as T) : b);
      expect(whole(after)).toEqual(whole(before));
    }
    const other = prop({ model: 'prop.sandbag_wall' });
    expect(aliasedProp(other)).toBe(other);
    const doc = { entities: [other] } as unknown as MapDocument;
    expect(withPropAliases(doc)).toBe(doc);
  });

  it('upgrade a map as played; MapMaker opens it as made', () => {
    // An older file: the official maps name the kit families themselves since MapMaker's Replace all (2026-11-10), so
    // Bunker Cross's are put back to the retired props they were made with.
    const back = new Map(KIT_ALIASES.map((a) => [a.model, a.from]));
    const doc = JSON.parse(readFileSync(new URL('bunker_cross.json', MAPS), 'utf8')) as { entities: { kind: string; model?: string }[] };
    for (const e of doc.entities) if (e.kind === 'prop' && e.model && back.has(e.model)) e.model = back.get(e.model)!;
    const json = JSON.stringify(doc);
    const made = loadMap(json, coreCatalog, { forEditing: true });
    const played = loadMap(json);
    expect(made.ok && played.ok).toBe(true);
    if (!made.ok || !played.ok) return;
    const retired = made.map.entities.filter((e) => e.kind === 'prop' && propAlias(e.model));
    expect(retired.length).toBeGreaterThan(0);
    for (const e of retired) {
      const p = played.map.entities.find((x) => x.id === e.id) as PropEntity | undefined;
      expect(p?.model, e.id).toBe(propAlias((e as PropEntity).model)!.model);
    }
    expect(played.map.entities.some((e) => e.kind === 'prop' && propAlias(e.model))).toBe(false);
  });

  // The whole suite: as played, every map's prop collision (static and breakable boxes, footing) is what it was with
  // the retired props. The maps and the set pieces name the families themselves now, so each placement of a family
  // variant that replaces a retired prop is put back to that prop first (the file as it was made); maps that place
  // none are untouched.
  const retiredOf = new Map(KIT_ALIASES.map((a) => [`${a.model}#${a.variant}`, a.from]));
  const asMade = (m: MapDocument): MapDocument => ({
    ...m,
    entities: m.entities.map((e) => {
      const from = e.kind === 'prop' ? retiredOf.get(`${e.model}#${e.variant ?? 0}`) : undefined;
      if (e.kind !== 'prop' || !from) return e;
      const { variant: _variant, ...rest } = e;
      return { ...rest, model: from };
    }),
  });
  let mapsWithRetired = 0;
  it.each(mapIds)('leave %s\'s prop collision as it was', (id) => {
    const made = loadMap(readFileSync(new URL(`${id}.json`, MAPS), 'utf8'), coreCatalog, { forEditing: true, openWithErrors: true });
    if (!made.ok) return;
    const library = builtInSetPieces();
    const expanded = asMade(expandSetPieces(withTileAliases(made.map), library, coreCatalog).map);
    if (!expanded.entities.some((e) => e.kind === 'prop' && propAlias(e.model))) return;
    mapsWithRetired++;
    // Putting the retired props back and upgrading them again gives the map as it is played.
    expect(withPropAliases(expanded).entities.some((e) => e.kind === 'prop' && propAlias(e.model))).toBe(false);
    const before = withGroundAsPlayed(expanded, coreCatalog);
    const after = withGroundAsPlayed(withPropAliases(expanded), coreCatalog);
    // (A family of its own size, the Wall Shelf, settles on the ground by its own footprint: within 5 cm, checked apart.)
    const own = new Set(expanded.entities.filter((e) => e.kind === 'prop' && propAlias(e.model)?.ownSize).map((e) => e.id));
    const strip = (m: MapDocument) => m.entities.map((e) => (e.kind === 'prop' && !own.has(e.id) ? { id: e.id, position: e.position, yaw: e.yaw } : { id: e.id }));
    expect(strip(after)).toEqual(strip(before));
    const was = new Map(before.entities.map((e) => [e.id, e]));
    for (const e of after.entities) {
      if (!own.has(e.id) || e.kind !== 'prop') continue;
      const b = was.get(e.id) as PropEntity;
      expect([e.position[0], e.position[2], e.yaw], e.id).toEqual([b.position[0], b.position[2], b.yaw]);
      expect(Math.abs(e.position[1] - b.position[1]), e.id).toBeLessThanOrEqual(0.05);
    }
    // (Placements of a prop that collided as finer boxes take the family's own, inside the same bounds: left out here.)
    const reshaped = new Set(expanded.entities.filter((e) => e.kind === 'prop' && (getProp(e.model)?.boxes || WHY.has(e.model)) && propAlias(e.model)).map((e) => e.id));
    const same = (boxes: ReturnType<typeof propBoxes>) => boxes.filter((b) => !reshaped.has(b.sourceId));
    expect(same(propBoxes(after))).toEqual(same(propBoxes(before)));
    expect(same(propBoxes(after, true))).toEqual(same(propBoxes(before, true)));
    // (A reshaped placement that collided still does; one placed as decoration, not solid, still doesn't.)
    const count = (m: MapDocument, id: string) => propBoxes(m).filter((b) => b.sourceId === id).length + propBoxes(m, true).filter((b) => b.sourceId === id).length;
    for (const id of reshaped) expect(count(after, id) > 0, id).toBe(count(before, id) > 0);
  });
  it('checks collision on maps that do place the replaced props', () => {
    expect(mapsWithRetired).toBeGreaterThan(10);
  });
});

describe("the gym's curved roof (kit.roof.vault_bay) is solid where it is drawn", () => {
  // St. Jasper's, 2026-12-24: it was only drawn, so shots, falling bodies and a bot's sight went through it. Three bays in a
  // row over plain ground, their foot 6.4 m up as the gym has them (the vault springs from the walls' top at 8 m). What is
  // drawn is read from the models themselves.
  const FOOT = 6.4;
  const VARIANTS = getKitFamily('kit.roof.vault_bay')!.variants;
  const bytes = (file: string): Uint8Array => readFileSync(new URL(`../../client/public/${file}`, import.meta.url));
  const bays = (variant: number): MapDocument => {
    const map = makeMap([]);
    map.terrain = newTerrain(120, 2, [0, 0], 'grass');
    map.entities = [-8, 0, 8].map((z, i) => prop({ id: `bay${i}`, model: 'kit.roof.vault_bay', variant: variant || undefined, position: [0, FOOT, z], yaw: 0 }));
    return map;
  };
  /** The heights of the boards and of the sheet over them at (x, z): the two highest faces a plumb line meets in the model. */
  const drawnAt = (file: string): ((x: number, z: number) => [number, number]) => {
    const { positions: p, indices } = glbShotMesh(bytes(file))!;
    return (x, z) => {
      const lz = z - 8 * Math.round(z / 8);
      const ys: number[] = [];
      for (let i = 0; i < indices.length; i += 3) {
        const [a, b, c] = [indices[i]! * 3, indices[i + 1]! * 3, indices[i + 2]! * 3] as [number, number, number];
        const area = (p[b]! - p[a]!) * (p[c + 2]! - p[a + 2]!) - (p[c]! - p[a]!) * (p[b + 2]! - p[a + 2]!);
        if (Math.abs(area) < 1e-9) continue;
        const u = ((x - p[a]!) * (p[c + 2]! - p[a + 2]!) - (p[c]! - p[a]!) * (lz - p[a + 2]!)) / area;
        const w = ((p[b]! - p[a]!) * (lz - p[a + 2]!) - (x - p[a]!) * (p[b + 2]! - p[a + 2]!)) / area;
        if (u < -1e-6 || w < -1e-6 || u + w > 1 + 1e-6) continue;
        ys.push(FOOT + p[a + 1]! + u * (p[b + 1]! - p[a + 1]!) + w * (p[c + 1]! - p[a + 1]!));
      }
      const sheet = Math.max(...ys);
      return [Math.max(...ys.filter((y) => y < sheet - 0.03)), sheet];
    };
  };
  beforeAll(() => initPhysics());

  it('a body of each size dropped on it stands on its sheet, and walks over the crown and off the far edge', () => {
    const map = bays(2);
    const world = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
    const at = drawnAt(VARIANTS[2]!.file);
    for (const [size, { scale }] of Object.entries(BODY_SIZES)) {
      const body = world.createPlayerCollider();
      const go = (s: MoveState, ticks: number, input: Partial<ReturnType<typeof emptyInput>>): MoveState => {
        for (let i = 0; i < ticks; i++) s = stepMovement(world, body, s, { ...emptyInput(i), ...input }, 1, undefined, 1, { scale });
        return s;
      };
      for (let x = -11.2; x < 11.3; x += 0.7) {
        const s = go({ pos: { x, y: 12, z: x / 2 }, velY: 0, grounded: false }, 100, {});
        const over = s.pos.y - at(s.pos.x, s.pos.z)[1];
        // (A slab's step, 0.1 m, and what a foot 0.4 m wide leans over the edge of the next one.)
        expect(over, `${size} dropped at x ${x.toFixed(1)}: feet over the sheet`).toBeGreaterThan(-0.03);
        expect(over, `${size} dropped at x ${x.toFixed(1)}: feet over the sheet`).toBeLessThan(0.17);
      }
      const end = go(go({ pos: { x: 11, y: 9, z: 1 }, velY: 0, grounded: false }, 60, {}), 600, { forward: 1, yaw: -Math.PI / 2 });
      expect(end.pos.x, `${size} walks off the far edge`).toBeLessThan(-12);
      expect(end.pos.y, `${size} is on the ground`).toBeLessThan(0.5);
      world.removeCollider(body);
    }
    world.free();
  });

  it.each(VARIANTS.map((v) => [v.name, v] as const))('%s: shots from above, below, aslant and level stop on the boards as drawn, and none stops beside them', (_, v) => {
    const map = bays(v.index);
    const world = new PhysicsWorld(buildMapGeometry(map), mapTerrainMesh(map));
    const shapes = PropShotShapes.build(map, bytes);
    world.usePropShots(shapes, map); // as a match does: a round that strikes a prop's box is tested against its model
    const at = drawnAt(v.file);
    type P = readonly [number, number, number];
    const shoot = (a: P, b: P, sight = false): P | null => {
      const d = b.map((q, k) => q - a[k]!) as unknown as P;
      const len = Math.hypot(...d);
      const dir = { x: d[0] / len, y: d[1] / len, z: d[2] / len };
      const from = { x: a[0], y: a[1], z: a[2] };
      const t = sight ? world.raycastWorld(from, dir, len) : (world.raycastHit(from, dir, len)?.dist ?? null);
      return t === null ? null : [a[0] + dir.x * t, a[1] + dir.y * t, a[2] + dir.z * t];
    };
    const wrong: string[] = [];
    const on = (what: string, a: P, b: P, off = 0.01, sight = false): void => {
      const hit = shoot(a, b, sight);
      const [boards, sheet] = hit ? at(hit[0], hit[2]) : [0, 0];
      if (!hit || hit[1] < boards - off || hit[1] > sheet + off) wrong.push(`${what} from (${a}) to (${b}): ${hit ? `stops at (${hit.map((q) => q.toFixed(3))}), boards ${boards.toFixed(3)}, sheet ${sheet.toFixed(3)}` : 'goes through'}`);
    };
    const free = (what: string, a: P, b: P): void => {
      const hit = shoot(a, b);
      if (hit) wrong.push(`${what} from (${a}) to (${b}) stops at (${hit.map((q) => q.toFixed(3))})`);
    };
    // (Clear of the ribs and trusses, which hang under the boards in each bay's middle: z -8, 0 and 8.)
    for (const z of [-11.6, -9.3, -6.7, -4.1, -2.9, -1.2, 1.4, 3.7, 5.1, 6.6, 9.7, 11.6]) {
      for (let x = -11.4; x < 11.5; x += 0.3) {
        on('down', [x, 14, z], [x, 2, z]);
        on('up', [x, 2, z], [x, 14, z]);
        on('aslant', [x * 0.6, 2, z], [x * 0.6 + 6, 14, z]);
        on("a bot's sight down", [x, 14, z], [x, 2, z], 0.12, true);
        on("a bot's sight up", [x, 2, z], [x, 14, z], 0.12, true);
      }
      for (let y = FOOT + 1.65; y < FOOT + 3.88; y += 0.06) {
        for (const side of [-1, 1]) {
          on('level, from inside', [0, y, z], [14 * side, y, z]);
          on('level, from outside', [14 * side, y, z], [0, y, z]);
        }
      }
    }
    for (let x = -11.4; x < 11.5; x += 0.3) {
      const [boards, sheet] = at(x, 2);
      free('4 cm over the sheet', [x, sheet + 0.04, -3.9], [x, sheet + 0.04, 3.9]);
      free('4 cm under the boards', [x, boards - 0.04, 1], [x, boards - 0.04, 3.9]);
    }
    free('over the crown', [-14, FOOT + 4, 2], [14, FOOT + 4, 2]);
    shapes.free();
    world.free();
    expect(wrong.length, wrong.slice(0, 5).join('\n')).toBe(0);
  });
});
