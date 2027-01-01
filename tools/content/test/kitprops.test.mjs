// The kit-prop generator (tools/content/kitprops.mjs, docs/PROCEDURAL_ENVIRONMENT.md §11 Phase 6): it builds
// byte-identical output twice and matches what is shipped; every level is within its budget, and from the first
// lighter level on no heavier than the prop an alias replaces; every level of every variant stays inside its family's
// box and level 0 fills it (the box is its collision, unless the family has none: a traffic cone; a part of the dome
// kit, drawn where it stands on its drum, stays inside its box and need not fill it); the dome kit's parts share one
// axis, are hollow and keep their openings open (the closed domes are solid all through instead); variants of a family are different models; the aliases keep the
// retired props' sizes; and nothing in it draws from Math.random.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { NodeIO } from '@gltf-transform/core';
import { KHRMeshQuantization } from '@gltf-transform/extensions';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { KINDS, ROOT, budgetProblems, build, load, sizesOf, validate } from '../kitprops.mjs';
import { domeDims } from '../kit/dome.mjs';
import { apart, closeLayers, depthStep, levelReach, levelStarts, onePlane, tinyAt, openEdges, turnedRound } from '../kit/coplanar.mjs';
import { PROP_LOD_HYSTERESIS, propLodEdges } from '../../../packages/client/src/game/propLod.ts';
import { detailCoords } from '../kit/glb.mjs';
import { Mesh, hex, quadN } from '../kit/geom.mjs';
import { castColour, coloursLike, rayTarget } from '../kit/farLook.mjs';
import { loadSurfaces } from '../surfaces.mjs';

const sha = (b) => createHash('sha256').update(b).digest('hex').slice(0, 16);

describe('kit-prop generator', () => {
  const content = load();
  const { problems, families } = validate(content);
  let first;

  it('the content is valid', () => {
    expect(problems).toEqual([]);
    expect(families.map((f) => f.id).sort()).toEqual(['kit.appliance.freezer_chest', 'kit.appliance.freezer_upright', 'kit.appliance.fridge', 'kit.appliance.stove', 'kit.appliance.washer', 'kit.barrier.block', 'kit.barrier.bollard', 'kit.barrier.concrete', 'kit.barrier.concrete_broken', 'kit.barrier.hazard_block', 'kit.barrier.jersey_hazard', 'kit.barrier.road_block', 'kit.barrier.water', 'kit.bed.bunk', 'kit.bed.bunk_chest', 'kit.bed.double', 'kit.bedroom.bed_king', 'kit.bedroom.bed_single', 'kit.bedroom.bunk_bed', 'kit.bedroom.chest_drawers', 'kit.bedroom.crew_bunk', 'kit.bedroom.dresser', 'kit.bedroom.nightstand', 'kit.bin.waste', 'kit.board.chalk', 'kit.board.flags', 'kit.board.notice', 'kit.board.pennants', 'kit.board.screen', 'kit.bookcase.double', 'kit.bookcase.double_tall', 'kit.bookcase.press', 'kit.bookcase.press_tall', 'kit.bookcase.tall', 'kit.bookcase.wide', 'kit.booth.guard_post', 'kit.box.carton', 'kit.boxtruck.delivery', 'kit.cabinet.closet', 'kit.cabinet.closet_front', 'kit.cabinet.closet_front_pair', 'kit.cabinet.kitchen', 'kit.cabinet.media', 'kit.cabinet.mirror_wall', 'kit.cabinet.organ', 'kit.cabinet.sink_mirror', 'kit.cabinet.trophy', 'kit.camp.awning', 'kit.camp.banner', 'kit.camp.bear_trap', 'kit.camp.cart', 'kit.camp.fire', 'kit.camp.frame', 'kit.camp.hay_cart', 'kit.camp.lantern', 'kit.camp.log', 'kit.camp.log_pile', 'kit.camp.raft', 'kit.camp.rowboat', 'kit.camp.shelter', 'kit.camp.stump', 'kit.camp.tent_long', 'kit.camp.water_wheel', 'kit.campus.chain_pad', 'kit.campus.field_gun', 'kit.console.panel', 'kit.container.dry_50', 'kit.container.dry_57', 'kit.container.dry_58', 'kit.container.open_doors', 'kit.container.shipping', 'kit.container.shipping_40', 'kit.container.site_office', 'kit.conveyor.belt', 'kit.crag.boulder', 'kit.crag.corner', 'kit.crag.end', 'kit.crag.face_a', 'kit.crag.face_b', 'kit.crag.tall_a', 'kit.crag.tall_b', 'kit.crag.tall_corner', 'kit.crate.ammo_ww2', 'kit.crate.army', 'kit.crate.bin', 'kit.crate.cargo', 'kit.crate.cargo_cube', 'kit.crate.cargo_low', 'kit.crate.cargo_stack', 'kit.crate.factory', 'kit.crate.factory_long', 'kit.crate.framed', 'kit.crate.wood', 'kit.crate.wood_long', 'kit.depot.flatbed_truck', 'kit.depot.floodlight_mast', 'kit.depot.fuel_tank', 'kit.depot.guard_frame', 'kit.depot.guard_frame_high', 'kit.depot.pallet', 'kit.depot.storage_tank', 'kit.depot.supply_truck', 'kit.depot.water_tower', 'kit.depot.yard_lamp', 'kit.dome.arch_2way', 'kit.dome.arch_3way', 'kit.dome.arch_4way', 'kit.dome.cap', 'kit.dome.closed_12', 'kit.dome.closed_8', 'kit.dome.drum_arch', 'kit.dome.drum_solid', 'kit.dome.drum_window', 'kit.dome.hall_12', 'kit.dome.hall_8', 'kit.dome.hall_ruin_12', 'kit.dome.panel_12', 'kit.dome.panel_12_broken', 'kit.dome.panel_12_window', 'kit.dome.panel_4', 'kit.dome.panel_4_broken', 'kit.dome.panel_4_window', 'kit.dome.panel_6', 'kit.dome.panel_6_broken', 'kit.dome.panel_6_window', 'kit.dome.panel_8', 'kit.dome.panel_8_broken', 'kit.dome.panel_8_window', 'kit.dome.ruin_12', 'kit.dome.ruin_8', 'kit.dome.trim_bottom', 'kit.dome.trim_middle', 'kit.dome.trim_top', 'kit.dome.whole_12', 'kit.dome.whole_8', 'kit.door.arched_leaves', 'kit.door.leaf_chapel', 'kit.door.leaf_dorm', 'kit.door.leaf_entrance', 'kit.door.leaf_gothic', 'kit.door.leaf_gym', 'kit.door.leaf_panel', 'kit.door.leaf_utility', 'kit.door.oak', 'kit.door.oak_ajar', 'kit.door.oak_open', 'kit.door.oak_slim', 'kit.door.oak_slim_ajar', 'kit.door.oak_slim_open', 'kit.door.oak_slim_open_pair', 'kit.door.oak_slim_open_pair_left', 'kit.door.painted', 'kit.door.painted_open', 'kit.door.walk_in', 'kit.drum.steel', 'kit.drum.steel_open', 'kit.fence.board', 'kit.fence.chainlink', 'kit.fence.chainlink_gate', 'kit.fence.iron', 'kit.fence.iron_broken', 'kit.fence.palisade', 'kit.fence.rail', 'kit.fence.site_panel', 'kit.fence.stair_rail', 'kit.fence.tennis_court', 'kit.fence.town', 'kit.garden.arch_round', 'kit.garden.buttress', 'kit.garden.column_round', 'kit.garden.moss_hanging', 'kit.garden.rock_spire', 'kit.garden.rubble', 'kit.garden.rubble_brick', 'kit.garden.signpost', 'kit.garden.statue_fox', 'kit.garden.statue_stag', 'kit.garden.timber_support', 'kit.garden.wall_arched', 'kit.garden.wall_broken', 'kit.garden.wall_half', 'kit.garden.wall_hole', 'kit.garden.wall_whole', 'kit.hall.altar_stone', 'kit.hall.banner_hung', 'kit.hall.bare_tree', 'kit.hall.bench_backed', 'kit.hall.burial_enclosure', 'kit.hall.cask_tall', 'kit.hall.chair_carved', 'kit.hall.coffin_open', 'kit.hall.column_short', 'kit.hall.column_stout', 'kit.hall.crate', 'kit.hall.cross_pillar', 'kit.hall.cross_stone', 'kit.hall.desk_computer', 'kit.hall.fire_bowl', 'kit.hall.floor_spikes', 'kit.hall.hay_bale', 'kit.hall.headstone_broken', 'kit.hall.headstone_round', 'kit.hall.pedestal_cluster', 'kit.hall.pillar_stone', 'kit.hall.sword_rack', 'kit.hall.table_tavern', 'kit.hall.table_trestle', 'kit.hall.wall_torch', 'kit.hall.wood_fire', 'kit.hanging.cloth', 'kit.hanging.cloth_wide', 'kit.hanging.leaf_edge', 'kit.hanging.leaf_edge_wide', 'kit.hanging.vines', 'kit.hanging.vines_wide', 'kit.hardware.knob', 'kit.hardware.lever', 'kit.hardware.pull', 'kit.hardware.push_bar', 'kit.hardware.ring', 'kit.hardware.straps', 'kit.hardware.straps_chapel', 'kit.hardware.straps_gothic', 'kit.home.bottle_crate', 'kit.home.candles', 'kit.home.carton_open', 'kit.home.carton_tall', 'kit.home.coat_rack', 'kit.home.fireplace', 'kit.home.first_aid', 'kit.home.palm', 'kit.home.rug_round', 'kit.home.rug_round_large', 'kit.home.speaker', 'kit.home.table_long', 'kit.hopper.round', 'kit.hopper.tall', 'kit.house.bar_stool', 'kit.house.bar_stool_high', 'kit.house.bin_round', 'kit.house.chair', 'kit.house.chair_padded', 'kit.house.chandelier_glass', 'kit.house.club_chair', 'kit.house.club_sofa', 'kit.house.counter', 'kit.house.desk_corner', 'kit.house.desk_lamp', 'kit.house.floor_lamp', 'kit.house.fridge_slim', 'kit.house.larder', 'kit.house.oven_slim', 'kit.house.pail', 'kit.house.plant_column', 'kit.house.plant_leafy', 'kit.house.rug_wide', 'kit.house.shelf_open', 'kit.house.shelf_open_wide', 'kit.house.sofa_rolled', 'kit.house.table_oval', 'kit.house.table_pedestal', 'kit.house.tv', 'kit.house.washer', 'kit.hull.airlock', 'kit.hull.airlock_gate', 'kit.hull.airlock_shut', 'kit.hull.airlock_window', 'kit.hull.cables_floor', 'kit.hull.cables_hanging', 'kit.hull.cables_long', 'kit.hull.column', 'kit.hull.column_pipes', 'kit.hull.column_round', 'kit.hull.doorway', 'kit.hull.floor_fan', 'kit.hull.floor_light', 'kit.hull.floor_plate', 'kit.hull.floor_vent', 'kit.hull.floor_window', 'kit.hull.frame_module', 'kit.hull.globe', 'kit.hull.item_stand', 'kit.hull.platform_round', 'kit.hull.railing', 'kit.hull.section', 'kit.hull.truss', 'kit.hull.viewport', 'kit.hull.wall_banded', 'kit.hull.wall_ducts', 'kit.hull.wall_half', 'kit.hull.wall_low', 'kit.hull.wall_panelled', 'kit.hull.wall_ribbed', 'kit.hull.wall_window', 'kit.kitchen.cold_room', 'kit.kitchen.cook_line', 'kit.kitchen.delivery', 'kit.kitchen.prep_things', 'kit.kitchen.range_hood', 'kit.kitchen.wash_station', 'kit.lamp.chandelier_bowl', 'kit.lamp.lantern_hanging', 'kit.lamp.lantern_post', 'kit.lamp.post', 'kit.lamp.post_banner', 'kit.lamp.post_double', 'kit.library.globe', 'kit.library.rug', 'kit.library.runner', 'kit.machine.cog', 'kit.machine.heavy', 'kit.machine.lever', 'kit.machine.piston', 'kit.machine.scanner', 'kit.machine.window', 'kit.manor.balustrade', 'kit.manor.balustrade_1m', 'kit.manor.balustrade_2m', 'kit.manor.balustrade_post', 'kit.manor.bookwall', 'kit.manor.chandelier', 'kit.manor.curtains', 'kit.manor.library_ladder', 'kit.manor.longcase_clock', 'kit.manor.willow', 'kit.manor.window_lit', 'kit.manor.window_lit_pointed', 'kit.manor.window_pointed', 'kit.monument.bell_stand', 'kit.monument.bird', 'kit.monument.cairn', 'kit.monument.cairn_arch', 'kit.monument.cannon', 'kit.monument.chain_posts', 'kit.monument.class_bed', 'kit.monument.class_stone', 'kit.monument.flagpole', 'kit.monument.fountain', 'kit.monument.fountain_corner', 'kit.monument.fountain_round', 'kit.monument.headstones', 'kit.monument.island_bed', 'kit.monument.lawn_monument', 'kit.monument.marker', 'kit.monument.mulch_bed', 'kit.monument.obelisk', 'kit.oddments.bookcase_old', 'kit.oddments.canister_rack', 'kit.oddments.flag', 'kit.oddments.generator', 'kit.oddments.grave_mound', 'kit.oddments.pipe_rack', 'kit.oddments.pumpkin', 'kit.oddments.round_shield', 'kit.oddments.skip_sloped', 'kit.oddments.skip_town', 'kit.oddments.station_table', 'kit.pipe.coolant', 'kit.pipe.glass', 'kit.pipe.junction', 'kit.pipe.riser', 'kit.pipe.valve', 'kit.pipebend.floor', 'kit.pipebend.level', 'kit.pipebend.rise', 'kit.pipebend.short', 'kit.pipebend.stand', 'kit.pipebend.straight', 'kit.planet.far', 'kit.plant.potted', 'kit.plant.small', 'kit.rainforest.buttress_root', 'kit.rainforest.canoe', 'kit.rainforest.canoe_loaded', 'kit.rainforest.temple_panel', 'kit.roof.cone', 'kit.roof.gable_swept', 'kit.roof.hip_round', 'kit.roof.ridge_bay', 'kit.roof.spire_faceted', 'kit.roof.spire_round', 'kit.roof.timber_bay', 'kit.roof.truss_bay', 'kit.roof.vault_bay', 'kit.roof.vault_end_tower', 'kit.roof.vault_end_tower_mirrored', 'kit.room.cadet', 'kit.room.cadet_door', 'kit.room.cadet_door_mirrored', 'kit.room.cadet_mirrored', 'kit.room.cadet_pair', 'kit.room.cadet_pair_mirrored', 'kit.room.office', 'kit.room.sink_pair', 'kit.school.cabinet', 'kit.school.desk_chair', 'kit.school.desk_group', 'kit.school.pictures', 'kit.school.table', 'kit.school.table_group', 'kit.school.wall', 'kit.seat.bench', 'kit.seat.bench_stone', 'kit.seat.bleacher', 'kit.seat.chair', 'kit.seat.chair_cushion', 'kit.seat.office', 'kit.seat.pew', 'kit.seat.pew_pair', 'kit.seat.pew_pair_long', 'kit.seat.pew_rows', 'kit.seat.tiers_round', 'kit.shelf.end', 'kit.shelf.gondola', 'kit.shelf.gondola_snack', 'kit.shelf.wall', 'kit.shop.awning', 'kit.shop.bakery_stand', 'kit.shop.bottle_return', 'kit.shop.cart', 'kit.shop.checkout', 'kit.shop.drink_station', 'kit.shop.produce_stand', 'kit.shop.serving_line', 'kit.sign.clock_face', 'kit.sign.cone', 'kit.sign.cone_slim', 'kit.sign.crest_floor', 'kit.sign.crest_wall', 'kit.sign.gateway', 'kit.sign.honours', 'kit.sign.mark_cross', 'kit.sign.mark_dashes', 'kit.sign.mark_emblem', 'kit.sign.mark_warning', 'kit.sign.warning', 'kit.skytrain.beam', 'kit.skytrain.cab', 'kit.skytrain.car', 'kit.skytrain.pier', 'kit.skytrain.pylon', 'kit.skytrain.tail', 'kit.sofa.armchair', 'kit.sofa.corner', 'kit.sofa.two_seat', 'kit.spool.cable', 'kit.sport.court_lines', 'kit.sport.court_sand', 'kit.sport.fittings', 'kit.sport.hoop_wall', 'kit.sport.pool_lanes', 'kit.sport.volleyball_net', 'kit.stall.counter', 'kit.stall.market', 'kit.station.barrel', 'kit.station.canister', 'kit.station.canister_wide', 'kit.station.cargo_crate', 'kit.station.chair', 'kit.station.computer_bank', 'kit.station.console', 'kit.station.corner_console', 'kit.station.desk_terminal', 'kit.station.dish_large', 'kit.station.dish_small', 'kit.station.globe_table', 'kit.station.map_table', 'kit.station.ore_skip', 'kit.station.power_unit', 'kit.station.slot_vent', 'kit.station.supply_chest', 'kit.station.tall_canister', 'kit.station.terminal', 'kit.station.transmitter', 'kit.station.wall_display', 'kit.station.wide_console', 'kit.station.wide_stair', 'kit.street.bike_rack', 'kit.street.bus_stop', 'kit.street.light', 'kit.street.light_double', 'kit.street.mailbox', 'kit.street.name_sign', 'kit.street.newsbox', 'kit.street.power_line', 'kit.street.sign_gantry', 'kit.street.traffic_light', 'kit.street.traffic_light_hanging', 'kit.supply.bound_chest', 'kit.supply.campfire', 'kit.supply.chest', 'kit.supply.cook_pot', 'kit.supply.fallen_log', 'kit.supply.fire_ring', 'kit.supply.gas_bottle', 'kit.supply.iron_sheet', 'kit.supply.jump_pad', 'kit.supply.loose_planks', 'kit.supply.parasol_table', 'kit.supply.petrol_can', 'kit.supply.potted_plant', 'kit.supply.powder_keg', 'kit.supply.radio', 'kit.supply.rucksack', 'kit.supply.shovel', 'kit.supply.torch', 'kit.supply.wheelie_bin', 'kit.table.altar', 'kit.table.console', 'kit.table.desk', 'kit.table.desk_hutch', 'kit.table.desk_hutch_pair', 'kit.table.dining', 'kit.table.lectern', 'kit.table.mess', 'kit.table.mess_small', 'kit.table.round', 'kit.table.school_desks', 'kit.table.school_desks_three_left', 'kit.table.school_desks_three_right', 'kit.table.workbench', 'kit.tomb.candles', 'kit.tomb.chest', 'kit.tomb.coffin', 'kit.tomb.coin_bag', 'kit.tomb.coins', 'kit.tomb.skull', 'kit.tool.anvil', 'kit.train.coal_tub', 'kit.train.container_wagon', 'kit.train.diesel_shunter', 'kit.train.flat_trolley', 'kit.train.flatcar', 'kit.train.hopper_wagon', 'kit.train.locomotive', 'kit.train.log_wagon', 'kit.train.metro_car', 'kit.train.ore_wagon', 'kit.train.passenger_car', 'kit.train.rails', 'kit.train.tank_wagon', 'kit.train.timber_wagon', 'kit.train.track', 'kit.train.track_narrow', 'kit.train.tram', 'kit.vessel.barrel', 'kit.vessel.urn', 'kit.vessel.urn_broken', 'kit.vessel.urn_lidded', 'kit.vessel.vase', 'kit.wall.arcade', 'kit.wall.arch_parabola', 'kit.wall.banner', 'kit.wall.fieldstone', 'kit.wall.fieldstone_short', 'kit.wall.fireplace', 'kit.wall.panel_window', 'kit.wall.parking_row', 'kit.wall.pier', 'kit.wall.pier_lamp', 'kit.wall.stone', 'kit.wall.stone_broken', 'kit.washroom.basin', 'kit.washroom.bathtub', 'kit.washroom.bathtub_long', 'kit.washroom.kitchen_sink', 'kit.washroom.shower', 'kit.washroom.toilet', 'kit.washroom.toilet_long', 'kit.window.great', 'kit.window.great_front', 'kit.window.leaded', 'kit.window.leaded_band', 'kit.window.rose', 'kit.window.rose_arch', 'kit.window.stained', 'kit.works.cargo_case', 'kit.works.control_cabinet', 'kit.works.jerrycan', 'kit.works.smith_bench', 'kit.works.tiled_well']);
  });

  it("fieldstone's middle model has no near-black joints (they flickered from 45 m on); the near one keeps them (JOINTS-FLICKER)", () => {
    const kinds = ['wall.fieldstone', 'wall.fieldstone_short', 'wall.parking_row', 'wall.pier', 'wall.pier_lamp', 'monument.cairn', 'monument.cairn_arch', 'monument.fountain_corner', 'monument.fountain_round', 'booth.guard_post'];
    for (const id of kinds) {
      const f = families.find((x) => x.id === `kit.${id}`);
      for (const v of f.variants) {
        const [near, middle] = [0, 1].map((level) => KINDS[f.generator.kind](v.seed, f.size, { ...f.generator, ...(v.set ?? {}) }, v.look, level));
        const stones = v.look.stones.map(hex);
        const mean = [0, 1, 2].map((k) => stones.reduce((s, c) => s + c[k], 0) / stones.length);
        const has = (m, c) => { for (let i = 0; i < m.C.length; i += 3) if ([0, 1, 2].every((k) => Math.abs(m.C[i + k] - c[k]) < 1e-6)) return true; return false; };
        expect([id, v.name, 'near', has(near, hex(v.look.mortar))]).toEqual([id, v.name, 'near', true]);
        expect([id, v.name, 'middle', has(middle, hex(v.look.mortar))]).toEqual([id, v.name, 'middle', false]);
        expect([id, v.name, 'joint', has(middle, mean.map((c) => c * 0.42))]).toEqual([id, v.name, 'joint', true]);
      }
    }
  });

  it('a willow hides no one: from any side less than half of its breadth is leaves at a fighter\'s height, at every level', async () => {
    const { willowMesh } = await import('../kit/manor.mjs');
    const f = families.find((x) => x.id === 'kit.manor.willow');
    for (const v of f.variants) for (let level = 0; level < 3; level++) {
      const { P, I } = willowMesh(v.seed, f.size, f.generator, v.look, level);
      for (const y of [0.9, 1.5]) for (const a of [0, 0.6, 1.2, 1.8, 2.4]) {
        // Where the level `y` cuts its triangles, seen along direction `a`: which centimetres of its breadth are covered.
        const seen = new Set();
        for (let i = 0; i < I.length; i += 3) {
          const t = [0, 1, 2].map((k) => I[i + k] * 3).map((j) => [P[j] * Math.cos(a) + P[j + 2] * Math.sin(a), P[j + 1]]);
          const cut = [[0, 1], [1, 2], [2, 0]].filter(([p, q]) => (t[p][1] - y) * (t[q][1] - y) < 0).map(([p, q]) => t[p][0] + ((y - t[p][1]) / (t[q][1] - t[p][1])) * (t[q][0] - t[p][0]));
          if (cut.length === 2) for (let c = Math.floor(Math.min(...cut) * 50); c <= Math.max(...cut) * 50; c++) seen.add(c);
        }
        expect(seen.size / 50 / f.size[0], `${v.name}, level ${level}, ${y} m up, side ${a}`).toBeLessThan(0.5);
      }
    }
  });

  it("the balustrade's lengths end in the same half post, and the whole post takes it in", async () => {
    const { balustradeMesh, balustradePostMesh } = await import('../kit/manor.mjs');
    const of = (id) => families.find((f) => f.id === `kit.manor.${id}`);
    const lengths = ['balustrade', 'balustrade_2m', 'balustrade_1m'].map(of);
    const post = of('balustrade_post');
    for (let level = 0; level < 3; level++) {
      // A length's end, measured from its end inwards, up to the half post's inner face.
      const ends = lengths.map((f) => {
        const { P } = balustradeMesh(f.variants[0].seed, f.size, f.generator, f.variants[0].look, level);
        const at = new Set();
        for (let i = 0; i < P.length; i += 3) if (P[i] > f.size[0] / 2 - 0.119) at.add([P[i] - f.size[0] / 2, P[i + 1], P[i + 2]].map((v) => (v + 0).toFixed(4)).join(' '));
        return [...at].sort();
      });
      expect(ends[0].length).toBeGreaterThan(8);
      expect(ends[1]).toEqual(ends[0]);
      expect(ends[2]).toEqual(ends[0]);
    }
    const m = balustradePostMesh(post.variants[0].seed, post.size, post.generator, post.variants[0].look, 0);
    expect(m.boxes).toEqual([[-0.16, 0, -0.16, 0.16, 1.1, 0.16]]);
    expect(post.size[0] / 2 - 0.015).toBeGreaterThan(lengths[0].generator.post / 2 + 0.02); // wider than the half post's cap and its overhang
    for (const f of [...lengths.slice(1), post]) expect(f.variants.map((v) => [v.name, v.look.wood])).toEqual(lengths[0].variants.map((v) => [v.name, v.look.wood]));
  });

  it("a lamp's glass carries its share of the night's light in every level, its iron none; other families have no such notes", async () => {
    first ??= await build(content, families);
    const io = new NodeIO().registerExtensions([KHRMeshQuantization]);
    const lamps = families.filter((f) => f.panes && (f.type === 'lamp' || f.id === 'kit.wall.pier_lamp'));
    expect(lamps.map((f) => f.id).sort()).toEqual(['kit.lamp.lantern_post', 'kit.lamp.post', 'kit.lamp.post_banner', 'kit.lamp.post_double', 'kit.wall.pier_lamp']);
    for (const f of lamps) {
      const street = !['kit.lamp.post_banner', 'kit.wall.pier_lamp'].includes(f.id);
      const lanterns = f.generator.lanterns?.length ?? 1;
      for (const v of f.variants) {
        const doc = await io.readBinary(first.files.get(`kit/${f.type}.${f.id.split('.')[2]}.${v.name}.glb`));
        const meshes = doc.getRoot().listMeshes();
        expect(meshes.length).toBe(f.lods.length);
        for (const mesh of meshes) {
          const where = `${f.id}#${v.name} ${mesh.getName()}`;
          const [prim, ...rest] = mesh.listPrimitives();
          // One material a model, so its lighter levels and its merged squares work.
          expect(rest, where).toEqual([]);
          expect(prim.getMaterial().getExtras().panes, where).toBe(f.panes);
          const [share, normal, colour] = [prim.getAttribute('TEXCOORD_0'), prim.getAttribute('NORMAL'), prim.getAttribute('COLOR_0')];
          expect(share, where).toBeTruthy();
          const sides = new Map([['e', 0], ['n', 0], ['s', 0], ['w', 0]]);
          for (let i = 0; i < share.getCount(); i++) {
            const u = share.getElement(i, [])[0];
            const [r, g, b] = colour.getElement(i, []);
            // (A street lamp's iron is dark, its glass pale; a banner or a stone may be pale too, and has no share.)
            if (street) expect(u > 0, `${where} vertex ${i}`).toBe(r + g + b > 1);
            if (!u) continue;
            expect(r + g + b, where).toBeGreaterThan(1);
            expect(u, where).toBeGreaterThan(0.4);
            const [x, , z] = normal.getElement(i, []);
            const side = Math.abs(x) > Math.abs(z) ? (x > 0 ? 'e' : 'w') : z > 0 ? 'n' : 's';
            sides.set(side, sides.get(side) + 1);
          }
          // Glass on all four sides, whichever way one comes; as many corners on each side of a four-sided lantern.
          expect(Math.min(...sides.values()), where).toBeGreaterThan(0);
          if (f.id === 'kit.wall.pier_lamp') continue;
          expect(new Set(sides.values()).size, where).toBe(1);
          expect(sides.get('e') % lanterns, where).toBe(0);
        }
      }
    }
    const plain = families.find((f) => f.id === 'kit.wall.pier');
    const doc = await io.readBinary(first.files.get(`kit/wall.pier.${plain.variants[0].name}.glb`));
    expect(doc.getRoot().listMaterials()[0].getExtras().panes).toBeUndefined();
    expect(doc.getRoot().listMeshes()[0].listPrimitives()[0].getAttribute('TEXCOORD_0')).toBeNull();
  }, 180000);

  it('a street or yard lamp shines through its glass at every level, brightest where its light is, and nowhere else', async () => {
    first ??= await build(content, families);
    const io = new NodeIO().registerExtensions([KHRMeshQuantization]);
    const lamps = families.filter((f) => f.panes && f.type !== 'lamp' && f.id !== 'kit.wall.pier_lamp'); // (the gate pier's globe: with the street lamps, above)
    expect(lamps.map((f) => f.id).sort()).toEqual(['kit.depot.floodlight_mast', 'kit.depot.yard_lamp', 'kit.hall.desk_computer', 'kit.hall.fire_bowl', 'kit.hall.wall_torch', 'kit.hall.wood_fire', 'kit.house.chandelier_glass', 'kit.house.desk_lamp', 'kit.house.floor_lamp', 'kit.hull.airlock', 'kit.hull.airlock_gate', 'kit.hull.airlock_shut', 'kit.hull.airlock_window', 'kit.hull.column', 'kit.hull.column_round', 'kit.hull.doorway', 'kit.hull.floor_light', 'kit.hull.globe', 'kit.hull.item_stand', 'kit.hull.platform_round', 'kit.hull.section', 'kit.hull.viewport', 'kit.hull.wall_ducts', 'kit.hull.wall_panelled', 'kit.manor.chandelier', 'kit.manor.window_lit', 'kit.manor.window_lit_pointed', 'kit.skytrain.cab', 'kit.skytrain.car', 'kit.skytrain.tail', 'kit.station.barrel', 'kit.station.canister', 'kit.station.cargo_crate', 'kit.station.computer_bank', 'kit.station.console', 'kit.station.corner_console', 'kit.station.desk_terminal', 'kit.station.globe_table', 'kit.station.map_table', 'kit.station.power_unit', 'kit.station.supply_chest', 'kit.station.tall_canister', 'kit.station.terminal', 'kit.station.wall_display', 'kit.station.wide_console', 'kit.street.light', 'kit.street.light_double', 'kit.street.sign_gantry', 'kit.street.traffic_light', 'kit.street.traffic_light_hanging', 'kit.supply.campfire', 'kit.supply.torch']);
    for (const f of lamps) for (const v of f.variants) {
      const doc = await io.readBinary(first.files.get(`kit/${f.type}.${f.id.split('.')[2]}.${v.name}.glb`));
      const meshes = doc.getRoot().listMeshes();
      expect(meshes.length).toBe(f.lods.length);
      for (const mesh of meshes) {
        const where = `${f.id}#${v.name} ${mesh.getName()}`;
        const [prim, ...rest] = mesh.listPrimitives();
        expect(rest, where).toEqual([]);
        expect(prim.getMaterial().getExtras().panes, where).toBe(f.panes);
        const share = prim.getAttribute('TEXCOORD_0').getArray().filter((_, i) => i % 2 === 0);
        const top = Math.max(...share);
        expect(top, where).toBeGreaterThan(0);
        // (The globe of light is drawn in light, and the globe table is mostly its globe: most of them shines.)
        expect(share.filter((u) => u > 0).length, where).toBeLessThan(share.length * ({ 'kit.hull.globe': 0.9, 'kit.station.globe_table': 0.7 }[f.id] ?? 0.5));
      }
    }
  }, 180000);

  it("a lamp's light must be a colour, on a family without weathering", () => {
    const wrong = (change) => validate({ ...content, types: content.types.map((t) => (t.data.type === 'lamp' ? { ...t, data: { ...t.data, props: t.data.props.map((p) => (p.id === 'kit.lamp.post' ? { ...p, ...change } : p)) } } : t)) }).problems;
    expect(wrong({}).length).toBe(0);
    expect(wrong({ panes: 'warm' }).join()).toMatch(/kit\.lamp\.post.*panes/);
    expect(wrong({ wear: 'steel' }).join()).toMatch(/panes.*without wear/);
  });

  // Two whole builds: about 13 s each alone (the far looks remake each baked level from its kept plan), several times
  // that with the whole suite running beside it (205 s on a busy four-core machine, 2026-12-29).
  it('builds byte-identical output twice, the same as is shipped and locked', async () => {
    first = await build(content, families);
    const second = await build(content, families);
    expect([...second.files.keys()]).toEqual([...first.files.keys()]);
    for (const [file, buf] of first.files) expect(sha(second.files.get(file)), file).toBe(sha(buf));
    expect(second.lock).toBe(first.lock);
    expect(second.shared).toBe(first.shared);
    for (const [file, buf] of first.files) expect(sha(readFileSync(join(ROOT, 'packages/client/public', file))), `${file} is out of date (run node tools/content/kitprops.mjs)`).toBe(sha(buf));
    expect(readFileSync(join(ROOT, 'content/kitprops.lock.json'), 'utf8')).toBe(first.lock);
    expect(readFileSync(join(ROOT, 'packages/shared/src/content/kitProps.generated.ts'), 'utf8')).toBe(first.shared);
  }, 360000);

  it('keeps every budget: per level, per file, against the props it replaces, and the aliases keep their sizes', async () => {
    first ??= await build(content, families);
    expect(budgetProblems(content, first)).toEqual([]);
    for (const r of first.render) for (let i = 1; i < r.triangles.length; i++) expect(r.triangles[i], r.id).toBeLessThan(r.triangles[i - 1]);
  }, 180000);

  it('every level of every variant stays inside its family\'s box, and level 0 fills it', () => {
    for (const f of families) {
      const [w, h, d] = f.size;
      for (const v of f.variants) {
        const g = { ...f.generator, ...(v.set ?? {}) };
        f.lods.forEach((_, level) => {
          const [lo, hi] = KINDS[g.kind](v.seed, f.size, g, v.look, level).bounds();
          const where = `${f.id}#${v.name} level ${level}`;
          expect(lo[0], where).toBeGreaterThanOrEqual(-w / 2 - 0.001);
          expect(lo[1], where).toBeGreaterThanOrEqual(-0.001);
          expect(lo[2], where).toBeGreaterThanOrEqual(-d / 2 - 0.001);
          expect(hi[0], where).toBeLessThanOrEqual(w / 2 + 0.001);
          expect(hi[1], where).toBeLessThanOrEqual(h + 0.001);
          expect(hi[2], where).toBeLessThanOrEqual(d / 2 + 0.001);
          // A part drawn where it stands in a larger build (bounds: "within": the dome kit) need not fill its box.
          if (level === 0 && f.bounds !== 'within') for (const [a, b] of [[lo[0], -w / 2], [lo[2], -d / 2], [hi[0], w / 2], [hi[1], h], [hi[2], d / 2], [lo[1], 0]]) expect(Math.abs(a - b), where).toBeLessThan(0.002);
        });
      }
    }
  }, 120000);

  it('the dome kit\'s parts share one axis and one drum: placed at one point they make the whole dome', () => {
    const dome = (name) => families.find((f) => f.id === `kit.dome.${name}`);
    const mesh = (f, level = 0) => KINDS[f.generator.kind](f.variants[0].seed, f.size, f.generator, f.variants[0].look, level);
    const parts = families.filter((f) => f.type === 'dome' && f.bounds === 'within');
    expect(parts.map((f) => f.id)).toEqual(families.filter((f) => f.type === 'dome' && !/\.(arch_|whole_|closed_|hall_|ruin_)/.test(f.id)).map((f) => f.id));
    // Parts collide as their own boxes, or (the trims) not at all; none is breakable.
    for (const f of parts) expect(!!mesh(f).boxes?.length, f.id).toBe(f.collide !== 'none');
    // The whole dome's box holds every part where it stands: no part reaches outside the dome it belongs to.
    const [w, h] = dome('whole_8').size;
    for (const f of parts) {
      const [lo, hi] = mesh(f).bounds();
      expect(Math.hypot(Math.max(-lo[0], hi[0]), 0), f.id).toBeLessThanOrEqual(w / 2 + 0.001);
      expect(Math.max(-lo[2], hi[2]), f.id).toBeLessThanOrEqual(w / 2 + 0.001);
      expect(hi[1], f.id).toBeLessThanOrEqual(h + 0.001);
    }
    // A panel of n segments lies within its own sector (360° / n wide, centred on +z), so n of them, each turned
    // 360° / n on, meet edge to edge; MapMaker turns props in 15° steps, and every sector is a multiple of that.
    for (const n of [4, 6, 8, 12]) {
      expect((360 / n) % 15).toBe(0);
      for (const kind of ['', '_window', '_broken']) {
        const m = mesh(dome(`panel_${n}${kind}`));
        for (let i = 0; i < m.P.length; i += 3) expect(Math.abs(Math.atan2(m.P[i], m.P[i + 2])), `panel_${n}${kind}`).toBeLessThanOrEqual(Math.PI / n + 1e-6);
      }
    }
    // The drum's quarters lie within a quarter turn; the panels spring from the drum's top, the cap sits on the crown.
    for (const kind of ['arch', 'window', 'solid']) {
      const m = mesh(dome(`drum_${kind}`));
      for (let i = 0; i < m.P.length; i += 3) expect(Math.abs(Math.atan2(m.P[i], m.P[i + 2])), kind).toBeLessThanOrEqual(Math.PI / 4 + 0.04);
      expect(m.bounds()[1][1]).toBeCloseTo(dome('drum_arch').size[1], 3);
    }
    expect(mesh(dome('panel_8')).bounds()[0][1]).toBeCloseTo(dome('drum_arch').size[1], 3);
    expect(mesh(dome('cap')).bounds()[1][1]).toBeCloseTo(h, 2);
  });

  it('the dome kit is hollow and its openings are open', () => {
    const boxes = (name) => {
      const f = families.find((x) => x.id === `kit.dome.${name}`);
      return KINDS[f.generator.kind](f.variants[0].seed, f.size, f.generator, f.variants[0].look, 0).boxes ?? [];
    };
    /** Whether a player (0.4 m round, as a square) or a shot (r 0) at the point meets a box (a seventh number turns it about its own middle). */
    const hit = (b, px, y, pz, r = 0) => b.some((q) => {
      const [cx, cz, c, s] = [(q[0] + q[3]) / 2, (q[2] + q[5]) / 2, Math.cos(q[6] ?? 0), Math.sin(q[6] ?? 0)];
      const x = cx + (px - cx) * c - (pz - cz) * s;
      const z = cz + (px - cx) * s + (pz - cz) * c;
      return x > q[0] - r && x < q[3] + r && y > q[1] && y < q[4] && z > q[2] - r && z < q[5] + r;
    });
    const at = (deg, r) => [Math.sin((deg * Math.PI) / 180) * r, Math.cos((deg * Math.PI) / 180) * r];
    for (const name of ['whole_8', 'whole_12', 'hall_8', 'hall_12', 'ruin_8', 'ruin_12', 'hall_ruin_12']) {
      const b = boxes(name);
      const f = families.find((x) => x.id === `kit.dome.${name}`);
      const R = f.size[0] / 2;
      // Room to stand anywhere within 2 m of the axis, and to walk out through the first doorway (bay 0).
      for (const [x, z] of [[0, 0], [1.5, 0], [0, -1.5], [-1.4, 1.4]]) for (const y of [0.05, 0.9, 1.75]) expect(hit(b, x, y, z, 0.4), name).toBe(false);
      const door = 180 / f.generator.bays;
      for (let r = 0; r <= R + 1; r += 0.05) for (const y of [0.05, 0.9, 1.75]) expect(hit(b, ...[at(door, r)[0], y, at(door, r)[1]], 0.4), `${name} doorway at ${r}`).toBe(false);
      // The wall between two doorways is solid, and so is the shell over an unbroken panel (panel 0, on +z).
      const D = domeDims(f.generator);
      expect(hit(b, at(3, D.wallR - D.wallT / 2)[0], 1, at(3, D.wallR - D.wallT / 2)[1]), name).toBe(true);
      expect(hit(b, 0.05, D.drumH + (D.rise - D.shellT / 2) * Math.sin(Math.PI / 4), (D.shellR - D.shellT / 2) * Math.cos(Math.PI / 4)), name).toBe(true);
    }
    // A ruin is open to the sky where its panels are gone (ruin_8: panel 2, at 90°), a whole dome is not.
    const sky = (name) => {
      const f = families.find((x) => x.id === `kit.dome.${name}`);
      const D = domeDims(f.generator);
      const b = boxes(name);
      let open = true;
      for (let y = D.drumH + 0.3; y < f.size[1] + 1; y += 0.05) if (hit(b, D.shellR * 0.55, y, 0)) open = false;
      return open;
    };
    expect(sky('ruin_8')).toBe(true);
    expect(sky('whole_8')).toBe(false);
    // The closed domes (roof domes) are not hollow: solid at the centre and all the way out along every bay and pier,
    // no doorway to walk or shoot into; the same size and looks as the whole dome, in bands of boxes that hold what is drawn
    // (a shot counts only on drawn faces inside a box) and stay close to it (nobody is stopped, or stands, far off it).
    for (const n of [8, 12]) {
      const name = `closed_${n}`;
      const f = families.find((x) => x.id === `kit.dome.${name}`);
      const whole = families.find((x) => x.id === `kit.dome.whole_${n}`);
      const b = boxes(name);
      const D = domeDims(f.generator);
      expect(f.size).toEqual(whole.size);
      expect(f.variants.map((v) => [v.index, v.name, v.look])).toEqual(whole.variants.map((v) => [v.index, v.name, v.look]));
      expect(b.length, name).toBeLessThanOrEqual(90);
      expect(hit(b, 0, 1, 0), name).toBe(true);
      for (const y of [0.05, 0.9, 1.75, D.drumH + 1, D.shellTop - 0.05]) expect(hit(b, 0, y, 0), `${name} centre at ${y}`).toBe(true);
      for (let deg = 0; deg < 360; deg += 7.5) {
        for (let r = 0; r <= D.wallR - D.wallT - 0.02; r += 0.05) for (const y of [0.05, 0.9, 1.75]) expect(hit(b, at(deg, r)[0], y, at(deg, r)[1]), `${name} at ${deg}°, ${r}`).toBe(true);
        // (Solid to where the wall's inner face would be, at the least.) A shot stops within 0.22 m of the wall's face,
        // never outside the trims' reach.
        expect(hit(b, at(deg, D.wallR - 0.22)[0], 0.9, at(deg, D.wallR - 0.22)[1]), `${name} at ${deg}°`).toBe(true);
        expect(hit(b, at(deg, D.R)[0], 0.9, at(deg, D.R)[1]), `${name} at ${deg}°`).toBe(false);
        expect(hit(b, at(deg, D.wallR - D.wallT)[0], 0.9, at(deg, D.wallR - D.wallT)[1], 0.4), `${name} at ${deg}°`).toBe(true);
      }
      // No box's corner is more than a hand's breadth outside the drum's trims or the shell (and its ribs) at the box's foot, and the shell has collision on it and under it.
      for (const q of b) {
        const r = Math.hypot((q[3] - q[0]) / 2, (q[5] - q[2]) / 2);
        const limit = q[4] <= D.drumH + 0.11 ? D.R : q[1] >= D.shellTop - 1e-6 ? D.capR : D.shellR * Math.sqrt(Math.max(0, 1 - ((q[1] - D.drumH) / D.rise) ** 2));
        expect(r, `${name} from ${q[1]}`).toBeLessThanOrEqual((limit + 2 * D.ribH) / Math.cos(Math.PI / (q[1] >= D.shellTop - 1e-6 ? 8 : 12)) + 0.02);
      }
      for (let fdeg = 5; fdeg <= 80; fdeg += 5) for (let deg = 0; deg < 360; deg += 15) {
        const fr = (fdeg * Math.PI) / 180;
        const [x, z] = at(deg, (D.shellR - 0.75) * Math.cos(fr));
        expect(hit(b, x, D.drumH + (D.rise - 0.75) * Math.sin(fr), z), `${name} shell at ${fdeg}°, ${deg}°`).toBe(true);
        const [ox, oz] = at(deg, (D.shellR - 0.01) * Math.cos(fr));
        expect(hit(b, ox, D.drumH + (D.rise - 0.01) * Math.sin(fr), oz), `${name} shell's outside at ${fdeg}°, ${deg}°`).toBe(true);
      }
    }
    // The drum's quarters: doorways a player walks through, windows a shot passes (a player does not), a solid wall.
    for (const [kind, walk, shoot] of [['arch', true, true], ['window', false, true], ['solid', false, false]]) {
      const b = boxes(`drum_${kind}`);
      let walked = true;
      let shot = true;
      for (let r = 2.4; r <= 4.6; r += 0.05) {
        const [x, z] = at(22.5, r);
        if (hit(b, x, 0.9, z, 0.4)) walked = false;
        if (hit(b, x, 1.2, z)) shot = false;
      }
      expect([kind, walked, shot]).toEqual([kind, walk, shoot]);
      expect(hit(b, 0, 1, 0, 0.4), kind).toBe(false);
    }
    // A window panel passes a shot through its window; the plain panel stops it.
    const D = domeDims({});
    const f = (25 * Math.PI) / 180;
    const through = (name) => {
      for (let off = -0.3; off <= 0.6; off += 0.02) if (hit(boxes(name), 0, D.drumH + (D.rise - off) * Math.sin(f), (D.shellR - off) * Math.cos(f))) return false;
      return true;
    };
    expect(through('panel_8_window')).toBe(true);
    expect(through('panel_8')).toBe(false);
    // Arch transitions: walk through every open side, a wall in a closed one, the top solid over all of it.
    for (const [name, open] of [['arch_4way', '1111'], ['arch_3way', '1101'], ['arch_2way', '1010']]) {
      const b = boxes(name);
      [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach(([dx, dz], i) => {
        let clear = true;
        for (let r = 0; r <= 5; r += 0.05) for (const y of [0.05, 0.9, 1.75]) for (const s of [-2, 0, 2]) if (hit(b, dx * r + dz * s, y, dz * r + dx * s, 0.4)) clear = false;
        expect(clear, `${name} side ${i}`).toBe(open[i] === '1');
      });
      for (const [x, z] of [[0, 0], [3.9, 3.9], [-3.9, 0], [2, -3]]) expect(hit(b, x, 3.95, z), name).toBe(true);
    }
  });

  it('dyed cloth with a band: looks after the plain ones, no heavier than they are', () => {
    for (const id of ['kit.hanging.cloth', 'kit.hanging.cloth_wide']) {
      const f = families.find((x) => x.id === id);
      expect(f.variants.map((v) => `${v.index} ${v.name}`)).toEqual(['0 indigo', '1 madder', '2 weld', '3 undyed', '4 indigo_band', '5 madder_band', '6 weld_band']);
      const at = (name) => first.lockFiles.find((x) => x.file === `kit/hanging.${id.split('.')[2]}.${name}.glb`).lodTriangles;
      for (const dye of ['indigo', 'madder', 'weld']) at(`${dye}_band`).forEach((n, i) => expect(n).toBeLessThanOrEqual(at(dye)[i]));
    }
  });

  it('a family\'s variants are different models (structure or look), each seed its own', async () => {
    first ??= await build(content, families);
    for (const r of first.render) expect(new Set(r.variants.map((v) => sha(first.files.get(v.file)))).size, r.id).toBe(r.variants.length);
    const seeds = families.flatMap((f) => f.variants.map((v) => v.seed));
    expect(new Set(seeds).size).toBe(seeds.length);
  });

  it('each alias\'s family has the retired prop\'s size', () => {
    const sizes = sizesOf();
    for (const [from, a] of Object.entries(content.manifest.aliases)) {
      const f = families.find((x) => x.id === a.model);
      // (ownSize: a family of its own size for a prop nothing collided with: the Wall Shelf; validate checks both collide as nothing.)
      if (a.ownSize) expect(f.collide, from).toBe('none');
      // (why: the reason it is not exactly that, beside the alias.)
      else if (!a.why) expect(f.size.map((s) => Math.round(s * a.scale * 1000) / 1000), from).toEqual(sizes.get(from));
    }
  });

  it('the banner lamp post\'s trim is drawn only for a variant that has one (St. Jasper\'s royal purple); the others are unchanged', () => {
    const fam = families.find((f) => f.id === 'kit.lamp.post_banner');
    expect(fam.variants.map((v) => v.name)).toEqual(['crimson', 'navy', 'slate', 'royal_purple']);
    const purple = fam.variants[3].look;
    expect(purple).toMatchObject({ banner: '#4b2a84', band: '#f2f0ea', trim: '#b3202a' });
    const { trim, ...plain } = purple;
    const tris = (look, level) => KINDS.bannerpost(1, fam.size, fam.generator, look, level).I.length / 3;
    // Three thin strips (both sides and the foot) on each face of the cloth: 12 triangles at the near levels, none far.
    for (const level of [0, 1]) expect(tris(purple, level) - tris(plain, level)).toBe(12);
    expect(tris(purple, 2)).toBe(tris(plain, 2));
    // Crimson has no trim: the same triangles as before the trim slot existed (the shipped files did not change).
    expect(tris(fam.variants[0].look, 0)).toBe(tris(plain, 0));
    void trim;
  });

  // Z-fighting (owner, 2026-11-22: St. Jasper's wall crest shimmered, its gold border on the board's face): nowhere on a piece do two faces of
  // different colours lie over each other in one plane. (A list of 42 families that did stood here until 28 December 2026.)
  it('no piece shows two faces of different colours in one plane, near or far', async () => {
    first ??= await build(content, families);
    const found = [];
    for (const f of families) {
      for (const v of f.variants) {
        first.meshes.get(`${f.id}#${v.name}`).forEach((mesh, level) => {
          for (const x of onePlane(mesh)) found.push(`${f.id} ${v.name} level ${level}: ${x.area} m² at ${x.at} facing ${x.normal}`);
        });
      }
    }
    expect(found).toEqual([]);
  }, 120000);

  // 28 December 2026: seen from 126 m, the elevated train's windows stood black at night between lit doors. Its panes were 6 mm
  // in front of their frames, and there the depth buffer has steps of 9 mm.
  // Too thin for more: their layers are spread over the thickness they have, and hold to so many metres (one step of the depth buffer).
  const THIN = { 'kit.cabinet.closet_front': 114, 'kit.cabinet.closet_front_pair': 114, 'kit.school.pictures': 130, 'kit.sign.crest_floor': 70, 'kit.sign.crest_wall': 193, 'kit.sign.gateway': 145, 'kit.sign.honours': 128, 'kit.sport.court_lines': 109 };
  it('at the middle and the far level no two layers of any piece are closer than the depth buffer tells apart as far as the level is drawn', async () => {
    first ??= await build(content, families);
    const close = [];
    for (const f of families) {
      for (const v of f.variants) {
        first.meshes.get(`${f.id}#${v.name}`).forEach((mesh, level) => {
          if (!level) return;
          const reach = Math.min(levelReach(f.lods.map((l) => l.distance), level, f.size), THIN[f.id] ?? Infinity);
          const found = closeLayers(mesh, depthStep(reach), tinyAt(reach)).filter((x) => x.gap > 1e-5); // (Two faces in one plane: the test above.)
          if (found.length) { const gap = Math.min(...found.map((x) => x.gap)); close.push(`${f.id} ${v.name} level ${level}: ${found.length}, the closest ${(gap * 1000).toFixed(1)} mm, right to ${Math.sqrt(gap / 6e-7).toFixed(0)} of ${reach.toFixed(0)} m`); }
        });
      }
    }
    expect(close).toEqual([]);
  }, 120000);

  // (28 December 2026: the gym's front seen from far away was plain glass; what lies on top as drawn has to stay on top when layers move.)
  it('no layer goes behind another when they are moved apart', async () => {
    first ??= await build(content, families);
    const turned = [];
    for (const f of families) {
      for (const v of f.variants) {
        const drawn = first.drawn.get(`${f.id}#${v.name}`);
        first.meshes.get(`${f.id}#${v.name}`).forEach((mesh, level) => {
          if (!level || drawn[level].every((x, i) => x === mesh.P[i])) return;
          const found = turnedRound(mesh, drawn[level], depthStep(levelReach(f.lods.map((l) => l.distance), level, f.size)) * 1.25);
          if (found.length) turned.push(`${f.id} ${v.name} level ${level}: ${found.length}, ${JSON.stringify(found[0])}`);
        });
      }
    }
    expect(turned).toEqual([]);
  }, 120000);

  it('no edge between two faces opens when they are moved apart: nobody looks into a post at its corner', async () => {
    first ??= await build(content, families);
    const open = {};
    for (const f of families) {
      for (const v of f.variants) {
        const drawn = first.drawn.get(`${f.id}#${v.name}`);
        first.meshes.get(`${f.id}#${v.name}`).forEach((mesh, level) => {
          if (!level || drawn[level].every((x, i) => x === mesh.P[i])) return;
          for (const e of openEdges(mesh, drawn[level], 2e-3)) open[f.id] = [(open[f.id]?.[0] ?? 0) + 1, Math.max(open[f.id]?.[1] ?? 0, Math.round(e.gap * 1000))];
        });
      }
    }
    // (Edges and the widest in mm. A few squares of leaded glass and the foot of the framed pictures' cards, where more planes meet than a corner can follow.)
    expect(open).toEqual({ 'kit.window.stained': [6, 16], 'kit.school.pictures': [6, 11] });
  }, 120000);

  // 28 December 2026: from 165 m the bakery stands' green and red headers were pale grey: a few looks at the white line painted along them.
  it('from afar a field has a colour the level before it shows there: a painted header keeps its colour', async () => {
    const [green, white, wood] = [hex('#2f5d3a'), hex('#f0f0f0'), hex('#9c7044')];
    const board = (m, x0, x1, y0, y1, z, c) => quadN(m, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1], c);
    const near = new Mesh();
    board(near, 0, 2, 0, 1, 0, wood);
    board(near, 0, 2, 1, 2, 0, green);
    board(near, 0, 2, 1.45, 1.55, 0.01, white);
    const far = new Mesh();
    board(far, 0, 2, 0, 1, 0, wood);
    board(far, 0, 2, 1, 2, 0, hex('#bab0a6'));
    expect(coloursLike(far, near)).toBe(1);
    const at = (m, x, y, side) => castColour(rayTarget(m), [x, y, side * 5], [0, 0, -side], 10).map((c) => Math.round(c * 1000) / 1000);
    expect(at(far, 1, 1.5, 1)).toEqual(at(near, 1, 1.2, 1));
    expect(at(far, 1, 0.5, 1)).toEqual(at(near, 1, 0.5, 1));
    // The stands themselves, from behind.
    first ??= await build(content, families);
    const off = [];
    for (const v of families.find((f) => f.id === 'kit.shop.bakery_stand').variants) {
      const [, middle, last] = first.meshes.get(`kit.shop.bakery_stand#${v.name}`);
      const [a, b] = [middle, last].map((m) => at(m, 0.3, 1.4, -1).map((c) => Math.sqrt(c)));
      if (a.some((c, k) => Math.abs(c - b[k]) > 0.1)) off.push(`${v.name}: ${a.map((c) => c.toFixed(2))} and from afar ${b.map((c) => c.toFixed(2))}`);
    }
    expect(off).toEqual([]);
  }, 120000);

  it("the bars of the gym's half-round window stand in front of its glass, from outside and from inside", async () => {
    first ??= await build(content, families);
    const hidden = [];
    for (const name of ['arch_end', 'arch_end_colour']) {
      const { look } = families.find((f) => f.id === 'kit.roof.vault_bay').variants.find((v) => v.name === name);
      const glass = [look.glass, look.glass2].filter(Boolean).map((c) => hex(c));
      const same = (c, d) => c.every((x, k) => Math.abs(x - d[k]) < 0.004);
      first.meshes.get(`kit.roof.vault_bay#${name}`).forEach((m, level) => {
        // The faces of each colour that look out (−z) and in (+z): how far to that side they lie.
        const reach = (dir, colours) => {
          const z = [];
          for (let t = 0; t < m.I.length; t += 3) {
            const [a, b, c] = [0, 1, 2].map((q) => [0, 1, 2].map((k) => m.P[m.I[t + q] * 3 + k]));
            const nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
            if (nz * dir <= 1e-6 || [a, b, c].some((p) => p[2] > -3.8) || !colours.some((q) => same([0, 1, 2].map((k) => m.C[m.I[t] * 3 + k]), q))) continue;
            z.push(a[2] * dir);
          }
          return z;
        };
        for (const dir of [-1, 1]) {
          const [panes, bars] = [reach(dir, glass), reach(dir, [hex(look.rib)])];
          if (!bars.length || Math.min(...bars) < Math.max(...panes) + 0.01) hidden.push(`${name} level ${level} ${dir < 0 ? 'outside' : 'inside'}: ${bars.length} bars, ${panes.length} panes`);
        }
      });
    }
    expect(hidden).toEqual([]);
  }, 120000);

  it('the layers are measured as far as the game draws each level (propLod.ts)', () => {
    for (const f of families) {
      const written = f.lods.map((l) => l.distance);
      const game = propLodEdges(written, Math.hypot(...f.size) / 2);
      levelStarts(written, f.size).forEach((d, i) => expect(d, `${f.id} level ${i}`).toBeCloseTo(game[i], 6));
      if (game.length > 2) expect(levelReach(written, 1, f.size), f.id).toBeCloseTo(game[2] * (1 + PROP_LOD_HYSTERESIS), 6);
    }
  });

  it('layers moved apart keep their order, and a face alone stays where it is', () => {
    const m = new Mesh();
    const flat = (x0, x1, z, colour) => quadN(m, [x0, 0, z], [x1, 0, z], [x1, 1, z], [x0, 1, z], [0, 0, 1], colour);
    flat(0, 2, 0, [0.5, 0.5, 0.5]); flat(0.2, 0.8, 0.006, [0, 0, 0]); flat(0.3, 0.7, 0.012, [0.9, 0.9, 0.9]); flat(3, 4, 0.006, [0, 0, 0]);
    const drawn = [...m.P];
    apart(m, 0.02);
    expect([0, 4, 8, 12].map((i) => +m.P[i * 3 + 2].toFixed(4))).toEqual([0, 0.02, 0.04, 0.006]);
    expect(closeLayers(m, 0.0199)).toEqual([]);
    expect(turnedRound(m, drawn, 0.02)).toEqual([]);
    for (let i = 8; i < 12; i++) m.P[i * 3 + 2] = 0.01; // (The top one pushed behind the middle one.)
    expect(turnedRound(m, drawn, 0.02).map((x) => [x.was, x.is].map((g) => Math.round(Math.abs(g) * 1000)))).toEqual([[6, 10]]);
  });

  // St. Jasper's chapel (owner, 2026-12-26: a middle aisle under the gallery, more detail in its glass, "keep the current exterior").
  describe("the chapel's glass and the front of its gallery", () => {
    const made = (id, name, level) => {
      const f = families.find((x) => x.id === id);
      const v = f.variants.find((x) => x.name === name);
      return KINDS[f.generator.kind](v.seed, f.size, { ...f.generator, ...(v.set ?? {}) }, v.look, level);
    };
    /** A mesh's triangles that face along `axis` z (`dir`) as words: corners in order of place, and the colour. `flip`: their mirror image through the wall (z). */
    const facing = (m, dir, flip = 1) => {
      const out = [];
      for (let t = 0; t < m.I.length; t += 3) {
        const i = [m.I[t], m.I[t + 1], m.I[t + 2]];
        if (m.N[i[0] * 3 + 2] * dir < 0.5) continue;
        out.push(`${i.map((k) => [m.P[k * 3], m.P[k * 3 + 1], m.P[k * 3 + 2] * flip].map((x) => (Math.round(x * 1e4) / 1e4 || 0).toFixed(4)).join(',')).sort().join(' ')} ${[0, 1, 2].map((c) => m.C[i[0] * 3 + c].toFixed(3)).join(',')}`);
      }
      return out.sort();
    };

    it('the figured great window is from outside the pieced one, piece for piece, at every level', () => {
      for (const level of [0, 1, 2]) {
        const [pieced, figured] = ['stone', 'figured'].map((name) => facing(made('kit.window.great_front', name, level), 1));
        expect(pieced.length, `level ${level}`).toBeGreaterThan(20);
        expect(figured, `level ${level}`).toEqual(pieced);
      }
      expect(facing(made('kit.window.great_front', 'figured', 0), -1)).not.toEqual(facing(made('kit.window.great_front', 'stone', 0), -1));
    });

    it('the shield lights show the same pieces on both faces of their wall: turned round, a window is its own mirror image', () => {
      for (const level of [0, 1, 2]) {
        // (Corner by corner: a four-sided piece may be split along its other diagonal on the back.)
        const m = made('kit.window.stained', 'shields', level);
        const corners = (dir, flip) => [...new Set(facing(m, dir, flip).flatMap((t) => t.split(' ').slice(0, 3).map((p) => `${p} ${t.split(' ')[3]}`)))].sort();
        expect(corners(1, 1).length, `level ${level}`).toBeGreaterThan(20);
        expect(corners(-1, -1), `level ${level}`).toEqual(corners(1, 1));
      }
    });

    it("the gallery's front covers its parapet and no more: at most 10 cm over it (what looks like cover is cover), 15 cm before it, the nave's whole width", () => {
      // Its parapet: 1 m high, its face 0.15 m behind the front (setpiece.chapel_great_bay, Open middle aisle).
      for (const level of [0, 1, 2]) {
        const [lo, hi] = made('kit.roof.truss_bay', 'gallery_front', level).bounds();
        expect(hi[1], `level ${level}`).toBeLessThanOrEqual(1.1 + 1e-6);
        expect(lo[1]).toBeGreaterThanOrEqual(0);
        expect([lo[0], hi[0]].map((x) => +x.toFixed(3))).toEqual([-11.7, 11.7]);
        expect(hi[2]).toBeLessThanOrEqual(4 + 1e-6);
        expect(lo[2]).toBeLessThan(3.73);
      }
    });
  });

  it('the tennis court\'s fence is mesh at every level, never a wall: far off one still sees the court through it', () => {
    const f = families.find((x) => x.id === 'kit.fence.tennis_court');
    f.lods.forEach((_, level) => {
      const m = KINDS.tenniscourt(f.variants[0].seed, f.size, f.generator, f.variants[0].look, level);
      const at = (i) => [m.P[m.I[i] * 3], m.P[m.I[i] * 3 + 1], m.P[m.I[i] * 3 + 2]];
      // Seen straight at a long side: what the wires cover of it, away from the leaves (each wire has two faces).
      let covered = 0;
      for (let i = 0; i < m.I.length; i += 3) {
        const t = [at(i), at(i + 1), at(i + 2)];
        if (!t.every((p) => Math.abs(p[0] - f.generator.fence[0] / 2) < 1e-6)) continue;
        covered += Math.abs((t[1][2] - t[0][2]) * (t[2][1] - t[0][1]) - (t[2][2] - t[0][2]) * (t[1][1] - t[0][1])) / 2 / 2;
      }
      const all = f.generator.fence[1] * f.generator.top;
      expect(covered / all, `level ${level}`).toBeGreaterThan(0.1);
      expect(covered / all, `level ${level}`).toBeLessThan(0.2);
    });
  });

  it('a row of headstones is three stones at every level, and none of its faces is drawn black', () => {
    const f = families.find((x) => x.id === 'kit.monument.headstones');
    const [, reach] = f.generator.base;
    for (const v of f.variants)
      f.lods.forEach((_, level) => {
        const m = KINDS.gravestones(v.seed, f.size, f.generator, v.look, level);
        const where = `${v.name} level ${level}`;
        const seen = f.generator.stones.map(() => 0);
        for (let i = 0; i < m.P.length; i += 3) {
          // (A face whose upper corners are one has no direction as a quad: its light is then zero.)
          expect(Math.hypot(m.N[i], m.N[i + 1], m.N[i + 2]), where).toBeCloseTo(1, 3);
          const k = f.generator.stones.findIndex(({ x, w }) => Math.abs(m.P[i] - x) <= w / 2 + reach + 0.001);
          expect(k, `${where}: a corner between two stones, at ${m.P[i]}`).toBeGreaterThanOrEqual(0);
          seen[k] = Math.max(seen[k], m.P[i + 1]);
        }
        seen.forEach((top, k) => expect(Math.abs(top - f.generator.stones[k].h), `${where}, stone ${k}`).toBeLessThan(0.03));
      });
  });

  it('ten class stones: a year and six names each, plain stone round the writing, letters at the nearest level only', () => {
    const f = families.find((x) => x.id === 'kit.monument.class_stone');
    expect(f.variants).toHaveLength(10);
    expect(new Set(f.variants.map((v) => v.look.year)).size).toBe(10);
    expect(new Set(f.variants.map((v) => v.look.shape)).size).toBe(10);
    expect(new Set(f.variants.flatMap((v) => v.look.names)).size).toBe(60);
    for (const v of f.variants) {
      const ink = hex(v.look.ink);
      /** The front triangles of one plane: the letters' (in the ink's colour, `year` high at least), or the face's just behind them. */
      const front = (m) => {
        const out = [];
        for (let i = 0; i < m.I.length; i += 3) {
          const [a, b, c] = [0, 1, 2].map((k) => m.I[i + k] * 3);
          if (m.N[a + 2] < 0.9 || Math.abs(m.P[a + 2] - m.P[b + 2]) + Math.abs(m.P[a + 2] - m.P[c + 2]) > 1e-5) continue;
          out.push({ z: m.P[a + 2], ink: ink.every((q, k) => Math.abs(q - m.C[a + k]) < 1e-3), at: [a, b, c].map((j) => [m.P[j], m.P[j + 1]]) });
        }
        return out;
      };
      const near = front(KINDS.classstone(v.seed, f.size, f.generator, v.look, 0));
      const z = Math.max(...near.filter((t) => t.ink).map((t) => t.z));
      // (The star's own border and star are cut in the same colour: its writing lies between them.)
      const corners = near.filter((t) => t.ink && Math.abs(t.z - z) < 1e-4).flatMap((t) => t.at).filter(([x, y]) => v.look.shape !== 'star' || (Math.abs(x) < 0.4 && y > 0.2 && y < 0.91));
      const face = near.filter((t) => !t.ink && t.z < z && t.z > z - 0.0045);
      const on = (x, y) => face.some(({ at: [a, b, c] }) => {
        const s = [[a, b], [b, c], [c, a]].map(([p, q]) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]));
        return s.every((q) => q >= -1e-9) || s.every((q) => q <= 1e-9);
      });
      expect(corners.length, v.name).toBeGreaterThan(500);
      for (const [x, y] of corners) for (let k = 0; k < 12; k++) expect(on(x + Math.cos((k * Math.PI) / 6) * 0.055, y + Math.sin((k * Math.PI) / 6) * 0.055), `${v.name}: less than 5.5 cm of plain stone at ${x.toFixed(2)}, ${y.toFixed(2)}`).toBe(true);
      expect(front(KINDS.classstone(v.seed, f.size, f.generator, v.look, 1)).filter((t) => t.ink).length, `${v.name}, second level`).toBeLessThan(80);
    }
  });

  it('the ten class stones in their settings: each its own, the stone as it is by itself, and a base one walks over', () => {
    const [f, stones] = ['kit.monument.class_bed', 'kit.monument.class_stone'].map((id) => families.find((x) => x.id === id));
    expect(new Set(f.variants.map((v) => v.look.setting.of)).size).toBe(10);
    for (const [k, v] of f.variants.entries()) {
      const { setting, ...own } = v.look;
      expect(own, v.name).toEqual(stones.variants[k].look);
      expect(setting.stoneSeed, v.name).toBe(stones.variants[k].seed);
      f.lods.forEach((_, level) => {
        const [bed, stone] = [KINDS.classbed(v.seed, f.size, f.generator, v.look, level), KINDS.classstone(setting.stoneSeed, stones.size, stones.generator, own, level)];
        const base = bed.P.slice(0, bed.P.length - stone.P.length).filter((_y, i) => i % 3 === 1);
        // (Six centimetres; the five-sided bed's corner blocks a finger's breadth more.)
        expect(Math.max(...base), `${v.name} level ${level}`).toBeLessThan(0.075);
        if (level) return;
        // One solid whatever the look: the base and the stone's own boxes, nothing beside them.
        expect(bed.boxes[0]).toEqual([-1.3, 0, -1.1, 1.3, 0.06, 1.1]);
        expect(bed.boxes.length).toBe(1 + stone.boxes.length);
      });
    }
  });

  it('an old obelisk stands on its steps at every level, comes to a point, and none of its faces is drawn black', () => {
    const f = families.find((x) => x.id === 'kit.monument.obelisk');
    for (const v of f.variants)
      f.lods.forEach((_, level) => {
        const m = KINDS.obelisk(v.seed, f.size, f.generator, v.look, level);
        const where = `${v.name} level ${level}`;
        for (let i = 0; i < m.N.length; i += 3) expect(Math.hypot(m.N[i], m.N[i + 1], m.N[i + 2]), where).toBeCloseTo(1, 3);
        const corners = Array.from({ length: m.P.length / 3 }, (_, i) => [m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]]);
        // As wide at every height as the settings say (its lean carries it aside by a few centimetres), and one point on top.
        for (const [y0, y1, w] of [[0, 0.24, 0.55], [0.25, 0.44, 0.45], [0.5, 1.1, 0.34], [1.35, 2.9, 0.27]])
          for (const [x, y, z] of corners) if (y >= y0 && y <= y1) expect(Math.max(Math.abs(x), Math.abs(z)), `${where} at ${y}`).toBeLessThan(w + 0.06);
        const top = corners.filter((p) => p[1] > 3.1);
        expect(new Set(top.map((p) => p.map((c) => c.toFixed(4)).join())).size, where).toBe(1);
        expect(top[0][1], where).toBeCloseTo(3.2, 2);
      });
  });

  it("St. Jasper's bunk beds and Wexcombe's fireplace draw no coplanar layers at any level (owner, 2026-11-28: the sheet and blanket at the fold, the pillow, the fireplace flickered)", () => {
    for (const id of ['kit.bed.bunk', 'kit.bed.bunk_chest', 'kit.wall.fireplace']) {
      const f = families.find((x) => x.id === id);
      for (const v of f.variants) {
        const g = { ...f.generator, ...(v.set ?? {}) };
        f.lods.forEach((_, level) => {
          // 1.5 mm apart in the model: the fixes stand 2 to 3 mm off.
          expect(onePlane(KINDS[g.kind](v.seed, f.size, g, v.look, level), { eps: 0.0015, tiny: 1e-5 }), `${id} ${v.name} level ${level}`).toEqual([]);
        });
      }
    }
  });

  it('the wall crest\'s layers stand off the board and each other at its smallest placed size (half: the academy porch)', () => {
    const f = families.find((x) => x.id === 'kit.sign.crest_wall');
    for (const v of f.variants) {
      f.lods.forEach((_, level) => {
        const m = KINDS[f.generator.kind](v.seed, f.size, f.generator, v.look, level);
        // 2 mm apart at half size: 4 mm in the model.
        expect(onePlane(m, { eps: 0.0039, tiny: 1e-5 }), `${v.name} level ${level}`).toEqual([]);
      });
    }
  });

  it("the gateway sign reads the same way round on both faces, leaves 2.3 m free under it, and refuses a letter it hasn't (St. Jasper's parade field)", () => {
    const f = families.find((x) => x.id === 'kit.sign.gateway');
    const v = f.variants[0];
    const make = (level, words = v.set.words) => KINDS.gatewaysign(v.seed, f.size, { ...f.generator, words }, v.look, level);
    for (const level of [0, 1, 2]) {
      const m = make(level);
      let low = Infinity;
      const points = (turn) => {
        const out = [];
        for (let i = 0; i < m.P.length; i += 3) {
          low = Math.min(low, m.P[i + 1]);
          out.push([turn * m.P[i], m.P[i + 1], turn * m.P[i + 2], m.C[i], m.C[i + 1], m.C[i + 2]].map((n) => (Math.round(n * 1000) || 0) / 1000).join());
        }
        return out.sort();
      };
      // Turned half round it is its own self: whoever comes from the field reads the words as whoever comes from the road.
      expect(points(-1), `level ${level}`).toEqual(points(1));
      expect(low, `level ${level}`).toBeGreaterThan(2.3);
    }
    expect(f.collide).toBe('none');
    expect(() => make(0, 'QUAD')).toThrow(/no letter "Q"/);
  });

  it("a ridge roof's gable is closed along its verge, from the shingles down past the gable wall's top (St. Jasper's Lantern Hall: \"you can almost see through them\")", () => {
    // Points in the roof's end plane, from just under the shingles to 0.3 m under them, all along each slope: each must
    // be covered by a face lying in that plane (the barge board's outer face), so no slit shows there.
    for (const id of ['kit.roof.ridge_bay', 'kit.roof.gable_swept']) {
      const f = families.find((x) => x.id === id);
      for (const v of f.variants) {
        const g = { ...f.generator, ...(v.set ?? {}) };
        if (!g.gable) continue;
        const m = KINDS[g.kind](v.seed, f.size, g, v.look, 0);
        const [w, h, d] = f.size;
        const dirs = g.gable === 'both' ? [-1, 1] : g.gable === 'back' ? [-1] : [1];
        for (const dir of dirs) {
          const Z = dir * (d / 2);
          const tris = [];
          for (let i = 0; i < m.I.length; i += 3) {
            const t = [0, 1, 2].map((k) => [m.P[m.I[i + k] * 3], m.P[m.I[i + k] * 3 + 1], m.P[m.I[i + k] * 3 + 2]]);
            if (t.every((p) => Math.abs(p[2] - Z) < 1e-4)) tris.push(t);
          }
          const inside = (x, y) => tris.some(([a, b, c]) => {
            const s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
            const q = [x, y];
            const d1 = s(a, b, q), d2 = s(b, c, q), d3 = s(c, a, q);
            return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
          });
          // The roof's outline as the generator draws it: eave tip, flare's top, ridge.
          const X = w / 2;
          const s0 = g.spring ?? 0;
          const rise = Math.min(g.rise ?? h - s0 - 0.15, h - s0 - 0.1);
          const [fin, fup] = g.flare ?? [0.9, 0.5];
          const line = [[X, s0], [X - fin, s0 + fup], [0, s0 + rise]];
          for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) for (let t = 0.05; t < 1; t += 0.1) {
            const x = sx * (line[i][0] + (line[i + 1][0] - line[i][0]) * t);
            const y = line[i][1] + (line[i + 1][1] - line[i][1]) * t;
            // (Over the gable wall, 3 cm behind the end, only the slit over its top; out under the eave, down to the soffit.)
            const overWall = Math.abs(x) < X - (g.overhang ?? 0.6);
            for (const dy of overWall ? [0.01, 0.04] : [0.01, 0.15, 0.3]) if (y - dy > s0 + 0.005) expect(inside(x, y - dy), `${id}#${v.name}: the verge at (${x.toFixed(2)}, ${(y - dy).toFixed(2)})`).toBe(true);
          }
        }
      }
    }
  });

  it("the Rounded Hip End meets a Ridge Roof Bay of the same span in one line: its +z face is the bay's profile", () => {
    const hip = families.find((x) => x.id === 'kit.roof.hip_round');
    const bay = families.find((x) => x.id === 'kit.roof.ridge_bay');
    const m = KINDS[hip.generator.kind](hip.variants[0].seed, hip.size, hip.generator, hip.variants[0].look, 0);
    // The hip's highest point at its +z face is the bay's ridge (5.6 m over the eave), on the middle line.
    let top = -1;
    let topX = 0;
    for (let i = 0; i < m.P.length; i += 3) if (m.P[i + 2] > hip.size[2] / 2 - 0.02 && m.P[i + 1] > top) [top, topX] = [m.P[i + 1], m.P[i]];
    expect(top).toBeCloseTo(bay.generator.rise, 1);
    expect(Math.abs(topX)).toBeLessThan(0.2);
    expect(hip.size[0]).toBe(bay.size[0]);
  });

  // (St. Jasper's offices, 2026-12-24: wood grain ran over the officers' faces, and on a white wall the board's near-black portrait was a hole.)
  it('painted canvas carries no wood grain, and the Honours Board has a sitter one can make out', () => {
    for (const id of ['kit.school.wall', 'kit.school.pictures']) expect(families.find((f) => f.id === id).detail, id).toBe('fabric');
    const f = families.find((x) => x.id === 'kit.sign.honours');
    expect(f.variants.map((v) => v.name)).toEqual(['bronze', 'officer', 'captain', 'navigator', 'roll']);
    // (The last hangs a board of names in the sitter's place.)
    // (The first was a dark shape without a face until the campus refresh of 2026-12-30.)
    const painted = f.variants.filter((v) => v.name !== 'roll').map((v) => f.lods.map((_, level) => KINDS.honours(v.seed, f.size, f.generator, v.look, level)));
    // Its canvas: the corners in the middle, facing the room. How far apart they read the detail picture (m), and their darkest and lightest tone.
    const middle = (m) => {
      const at = Array.from({ length: m.P.length / 3 }, (_, i) => i).filter((i) => Math.abs(m.P[i * 3]) < 0.3201 && m.P[i * 3 + 1] > 0.3 && m.P[i * 3 + 1] < 1.3 && m.N[i * 3 + 2] > 0.9 && m.P[i * 3 + 2] > 0.031 && Math.abs(m.P[i * 3 + 2] - 0.044) > 1e-6);
      const tone = at.map((i) => 0.2126 * m.C[i * 3] + 0.7152 * m.C[i * 3 + 1] + 0.0722 * m.C[i * 3 + 2]);
      const reads = m.detail ? [0, 1].map((a) => Math.max(...at.map((i) => m.detail[i * 2 + a])) - Math.min(...at.map((i) => m.detail[i * 2 + a]))) : null;
      return { corners: at.length, tones: Math.max(...tone) - Math.min(...tone), reads };
    };
    for (const level of [0, 1]) {
      for (const [k, officer] of painted.entries()) {
        const at = `${f.variants[k].name}, level ${level}`;
        expect(Math.max(...middle(officer[level]).reads), `${at}: the canvas reads one spot of the picture`).toBeLessThan(0.02);
        expect(officer[level].detail.length, at).toBe((officer[level].P.length / 3) * 2);
        expect(middle(officer[level]).tones, at).toBeGreaterThan(0.3);
      }
    }
    // A furnished office hangs one of the painted ones, and each office another.
    const hung = families.find((x) => x.id === 'kit.room.office').variants.flatMap((v) => v.set.of.filter((p) => p.prop === f.id).map((p) => p.variant));
    expect(hung.length).toBeGreaterThan(0);
    expect(hung).not.toContain(0);
    expect(new Set(hung).size).toBe(hung.length);
  });

  // (The owner, 2026-12-28: polished metals. The case's wood ran its grain over the cups, and they were one flat colour each.)
  it('the cups and plaques of a Trophy Case shine: light and dark on each, and no wood grain; none on its glass shelves either', () => {
    const f = families.find((x) => x.id === 'kit.cabinet.trophy');
    const tone = (m, i) => 0.2126 * m.C[i * 3] + 0.7152 * m.C[i * 3 + 1] + 0.0722 * m.C[i * 3 + 2];
    for (const v of f.variants) {
      for (const level of [0, 1]) {
        const m = KINDS.trophycase(v.seed, f.size, { ...f.generator, ...(v.set ?? {}) }, v.look, level);
        // What stands on the shelves, by thirds of a metre along the case: its corners between the lining and the front, but the shelves' own.
        const things = new Map();
        for (let i = 0; i < m.P.length / 3; i++) {
          const [x, y, z] = [m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]];
          if (Math.abs(x) > 0.9 || y < 0.85 || y > 1.9 || z < -0.13 || z > 0.15 || Math.abs(m.N[i * 3 + 1]) > 0.99) continue;
          const key = `${Math.floor(y / 0.42)} ${Math.floor(x / 0.33)}`;
          things.set(key, [...(things.get(key) ?? []), i]);
        }
        const at = `${v.name}, level ${level}`;
        expect(things.size, at).toBeGreaterThan(2);
        // The two shelves, by their colour.
        const glass = hex('#b9cbd0');
        const shelf = [...Array(m.P.length / 3).keys()].filter((i) => glass.every((c, k) => Math.abs(m.C[i * 3 + k] - c) < 1e-6));
        expect(shelf.length, at).toBe(48);
        for (const a of [0, 1]) expect(Math.max(...shelf.map((i) => m.detail[i * 2 + a])) - Math.min(...shelf.map((i) => m.detail[i * 2 + a])), `${at}: the shelves' grain`).toBeLessThan(0.1);
        for (const [key, list] of things) {
          if (list.length < 12) continue;
          const t = list.map((i) => tone(m, i));
          expect(Math.max(...t) / Math.min(...t), `${at}, ${key}: light and dark`).toBeGreaterThan(3);
          for (const a of [0, 1]) expect(Math.max(...list.map((i) => m.detail[i * 2 + a])) - Math.min(...list.map((i) => m.detail[i * 2 + a])), `${at}, ${key}: grain`).toBeLessThan(0.05);
        }
      }
    }
  });

  // (Harlan Pryce's hall doors, 2026-12-25: the oak's grain ran over their milky glass.)
  it('the glass in an oak door carries no wood grain: all of a pane reads one even spot of the picture, the wood as it always has', async () => {
    const wood = loadSurfaces().defs.get('wood');
    const { data, info } = await sharp(join(ROOT, 'packages/client/public/surfaces/wood.webp')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const px = (metres, size) => Math.floor((metres / wood.tile) * size);
    // (A coordinate is a whole millimetre, a picture point 3.5 of them.)
    for (const dx of [-5e-4, 5e-4]) for (const dy of [-5e-4, 5e-4]) for (let c = 0; c < 4; c++) expect(Math.abs(data[(px(wood.even[1] + dy, info.height) * info.width + px(wood.even[0] + dx, info.width)) * 4 + c] - 127.5), `channel ${c} at the even spot`).toBeLessThan(4);
    const io = new NodeIO().registerExtensions([KHRMeshQuantization]);
    const doors = families.filter((f) => f.generator.kind === 'door' && f.detail === 'wood');
    expect(doors.length).toBeGreaterThan(7);
    for (const f of doors) {
      for (const v of f.variants) {
        const file = `${f.id.slice(4)}.${v.name}`;
        const prim = (await io.read(join(ROOT, `packages/client/public/kit/${file}.glb`))).getRoot().listMeshes()[0].listPrimitives()[0];
        const [at, facing, reads] = ['POSITION', 'NORMAL', 'TEXCOORD_1'].map((k) => prim.getAttribute(k));
        let bare = 0;
        for (let i = 0; i < at.getCount(); i++) {
          const [x, y, z] = at.getElement(i, []);
          const [nx, ny, nz] = facing.getElement(i, []);
          const uv = reads.getElement(i, []);
          if (uv.every((t, k) => t === Math.round(wood.even[k] * 1000))) bare++;
          // (The file's x is the game's, mirrored.)
          else detailCoords(-x, y, z, [-nx, ny, nz]).forEach((t, k) => expect(Math.abs(uv[k] - (k ? -t : t) * 1000), `${file}, corner ${i}`).toBeLessThan(1.01));
        }
        // One pane, seen from both sides.
        expect(bare, file).toBe(v.name === 'glazed' ? 8 : 0);
      }
    }
  });

  it('never uses Math.random (seeded streams only)', () => {
    const dir = join(ROOT, 'tools/content/kit');
    for (const f of [...readdirSync(dir).map((x) => join(dir, x)), join(ROOT, 'tools/content/kitprops.mjs')]) expect(readFileSync(f, 'utf8'), f).not.toMatch(/Math\.random/);
  });

  it('a set is its pieces, each where its place says, at every level; and it takes only pieces it can hold', () => {
    const raw = () => structuredClone(content);
    const sets = families.filter((f) => f.generator.kind === 'set');
    expect(sets.map((f) => f.id)).toEqual(['kit.kitchen.cook_line', 'kit.room.cadet', 'kit.room.cadet_pair', 'kit.room.cadet_pair_mirrored', 'kit.room.cadet_mirrored', 'kit.room.cadet_door', 'kit.room.cadet_door_mirrored', 'kit.room.office', 'kit.room.sink_pair']);
    for (const f of sets) {
      for (const v of f.variants) {
        f.lods.forEach((_, level) => {
          const m = KINDS.set(v.seed, f.size, { ...f.generator, ...v.set }, v.look, level);
          const own = v.set.parts.map((p) => p.levels[Math.min(level, p.levels.length - 1)]);
          expect(m.triangles, `${f.id}#${v.name} level ${level}`).toBe(own.reduce((n, p) => n + p.triangles, 0));
          expect(m.detail.length, `${f.id}#${v.name} level ${level}: a place in the detail picture for every corner`).toBe((m.P.length / 3) * 2);
        });
        // (A mirrored bay's room: the same pieces, the other way round.)
        if (!f.id.startsWith('kit.room.cadet')) continue;
        const twin = sets.find((x) => x.id === (f.id.endsWith('_mirrored') ? f.id.slice(0, -9) : `${f.id}_mirrored`)).variants.find((x) => x.index === v.index);
        expect(v.set.of.map((p) => [p.prop, p.variant, p.at[0] || 0, p.at[1], p.at[2]])).toEqual(twin.set.of.map((p) => [p.prop, p.variant, -p.at[0] || 0, p.at[1], p.at[2]]));
      }
    }
    const refused = (change) => {
      const c = raw();
      change(c.types.find((x) => x.data.type === 'room').data.props[0].variants[0].set);
      return validate(c).problems.join('; ');
    };
    expect(refused((s) => s.of.pop() && s.of.pop())).toMatch(/of/);
    expect(refused((s) => (s.of[0].prop = 'kit.bed.none'))).toMatch(/no kit family kit\.bed\.none/);
    expect(refused((s) => (s.of[0].variant = 99))).toMatch(/has no variant 99/);
    expect(refused((s) => (s.of[0].prop = 'kit.room.cadet_mirrored'))).toMatch(/is a set itself/);
    expect(refused((s) => (s.of[0] = { prop: 'kit.cabinet.sink_mirror', variant: 0, at: [0, 0, 0] }))).toMatch(/one material a model/);
    expect(refused((s) => (s.of[0].height = 1))).toMatch(/height/);
    // A doorway only where the set says the same passage (the bots' link through it): not without one, not beside it, not turned.
    const door = (change) => {
      const c = raw();
      change(c.types.flatMap((x) => x.data.props).find((p) => p.id === 'kit.room.cadet_door'));
      return validate(c).problems.join('; ');
    };
    const [leaf] = families.find((f) => f.id === 'kit.room.cadet_door').variants[0].set.of.filter((p) => p.prop === 'kit.door.oak_slim_open');
    const own = families.find((f) => f.id === 'kit.door.oak_slim_open').passage;
    expect(families.find((f) => f.id === 'kit.room.cadet_door').passage.frame).toBeCloseTo(leaf.at[2] + own.frame, 6);
    expect(door(() => {})).toBe('');
    for (const change of [(f) => delete f.passage, (f) => (f.passage.frame += 0.1), (f) => (f.variants[0].set.of[3].at[0] = 0.5), (f) => (f.variants[0].set.of[3].turn = 1)]) expect(door(change)).toMatch(/is a doorway: it stays a prop of its own/);
    // The bunk breaks as a prop of its own (its places in the dorm pieces keep it whole), the set never: it says so.
    const word = (change) => {
      const c = raw();
      change(c.types.flatMap((x) => x.data.props).find((p) => p.id === 'kit.room.cadet'), c.types.flatMap((x) => x.data.props));
      return validate(c).problems.join('; ');
    };
    expect(word(() => {})).toBe('');
    expect(word((f) => delete f.unbreakable)).toMatch(/kit\.bed\.bunk_chest can be shot to pieces, the set can't/);
    expect(word((f) => (f.breakable = { health: 70, debris: '#8a5a32' }))).toMatch(/"unbreakable" is the word of a set/);
    expect(word((_, all) => (all.find((p) => p.id === 'kit.bed.bunk').unbreakable = true))).toMatch(/"unbreakable" is the word of a set/);
    expect(word((_, all) => delete all.find((p) => p.id === 'kit.bed.bunk_chest').breakable)).toMatch(/none of its pieces breaks/);
  });
});
