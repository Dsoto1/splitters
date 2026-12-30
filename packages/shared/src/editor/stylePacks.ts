/**
 * MapMaker Style Packs (ROADMAP_V1 Sprint 7, Set 1 "Foundation"): a themed
 * selection of the building kit. Choosing a pack in the palette's picker shows
 * only its tiles, props, gameplay pieces, vehicles and pickups, and offers its
 * theme. Packs only group content that exists anyway: everything in a pack can
 * be mixed with anything else (BUILDING_KIT.md, "Style Packs").
 *
 * Packs are data only. Add a pack by appending to STYLE_PACKS.
 */
import type { Facade } from '../map/catalog.ts';
import type { MountModel } from '../sim/mounts.ts';
import type { ScenarioPaletteKey } from './operations.ts';

export interface StylePack {
  /** Stable ID; the pack's own tiles are `<id>.*`. */
  id: string;
  /** Its number in the set ("01"). */
  number: string;
  displayName: string;
  /** One line: the look. */
  style: string;
  blurb: string;
  /** Themes (first = the pack's own), full IDs. */
  themes: readonly string[];
  /** Tile IDs, the pack's own first, then core tiles that suit it. */
  tiles: readonly string[];
  /** Prop IDs (`prop.*`, kit families `kit.*`, species `env.*`), the pack's own first. */
  props: readonly string[];
  /** Library materials made for the pack (full IDs). */
  materials: readonly string[];
  /** Room facades in the pack's look (first = the one to dress rooms with). */
  facades: readonly Facade[];
  /** Scenario palette entries: the gameplay pieces. */
  gameplay: readonly ScenarioPaletteKey[];
  /** What a gameplay piece is for in this pack (its MapMaker tooltip while the pack is picked). */
  gameplayNotes?: Partial<Record<ScenarioPaletteKey, string>>;
  mounts: readonly MountModel[];
  /** Pickup item IDs. */
  pickups: readonly string[];
  /** The demo map built with the pack (maps/<id>.json). A pack may have none yet (14 Urban & Civilian: owner, 2026-11-13). */
  demo?: string;
}

/**
 * Prop IDs: a pack prop by its short name (`sandbag_wall`), a kit family or a species of the environment by its full id
 * (`kit.crate.wood`, `env.rock.boulder_round`). Never a retired prop: neither one a family replaces (content/kitprops.json
 * `aliases`) nor one of the two old asset packs (content/legacy-packs.json); MapMaker's palette doesn't offer those.
 * (Pure: the menu, which imports the shared barrel, leaves STYLE_PACKS out of its bundle.)
 */
const props = (...ids: string[]) => ids.map((id) => (id.includes('.') ? id : `prop.${id}`));

export const STYLE_PACKS: readonly StylePack[] = [
  {
    id: 'military',
    number: '01',
    displayName: 'Military Compound',
    style: 'Modern industrial',
    blurb: 'Concrete walls, bunkers, barracks, guard towers, modular trenches, sandbags, containers and catwalks; blast doors, mounted guns and destructible barriers.',
    themes: ['core.military', 'core.bunker', 'core.canyon'],
    tiles: [
      'military.barracks', 'military.guard_tower', 'military.pillbox', 'military.vehicle_shed', 'core.bunker', 'core.warehouse',
      'military.wall', 'military.wall_corner', 'military.gate',
      'military.trench', 'military.trench_corner', 'military.trench_t', 'military.trench_cross', 'military.trench_end', 'military.trench_steps', 'military.trench_dugout',
      // Sunken trenches (set pieces part 3): sunk 1.5 m, their floors carve the terrain.
      'core.trench_sunk', 'core.trench_sunk_corner', 'core.trench_sunk_t', 'core.trench_sunk_end', 'core.stairs_grand',
      'military.gantry', 'core.catwalk', 'core.platform_rail', 'military.helipad', 'core.yard',
    ],
    props: /* @__PURE__ */ props(
      'sandbag_wall', 'sandbag_wall_low', 'sandbag_corner', 'sandbag_nest', 'sandbag_stack', 'hesco_wall', 'hedgehog', 'hedgehog_beach', 'dragon_tooth', 'razor_wire', 'camo_net',
      // Beach landings (Shingle Point's refresh): built in code like the sandbags.
      'landing_craft', 'landing_craft_wreck', 'timber_baulk', 'timber_stack',
      // The owner's Drive landing craft (Meshy community, CC0 per owner, 2026-11-06): beached, ramp down; static.
      'lcvp_beached',
      // The owner's Meshy barriers and parked vehicles (Drive, 2026-10-31).
      'kit.barrier.jersey_hazard', 'kit.barrier.hazard_block', 'kit.barrier.water', 'vehicle_raider_buggy', 'vehicle_armored_truck',
      'kit.barrier.concrete', 'ammo_crate', 'ammo_stack', 'kit.crate.ammo_ww2', 'fuel_drum',
      'kit.container.shipping', 'kit.container.shipping_40', 'kit.crate.cargo', 'kit.crate.cargo_stack', 'kit.crate.framed',
      'hs_lamppost', 'street_dumpster', 'mv_tarp_tent', 'so_radio_console', 'street_fuel_can', 'kit.sign.warning', 'kit.sign.cone', 'kit.bed.bunk',
      // Yards and depots of our own (28 December 2026).
      'kit.depot.supply_truck', 'kit.depot.flatbed_truck', 'kit.depot.floodlight_mast', 'kit.depot.yard_lamp', 'kit.depot.guard_frame', 'kit.depot.guard_frame_high',
      'kit.depot.fuel_tank', 'kit.depot.storage_tank', 'kit.depot.water_tower', 'kit.depot.pallet',
    ),
    materials: ['core.pbr_bunker_panels', 'core.pbr_olive_corrugated', 'core.pbr_grey_corrugated', 'core.pbr_burlap'],
    facades: ['concrete', 'corrugated'],
    gameplay: ['door:blast', 'light:alarm', 'block:barrier', 'button', 'wall', 'gas', 'barrel', 'trap:laser', 'trap:mine', 'mover:slider', 'mover:lift', 'ladder'],
    mounts: ['turret_mg', 'turret_rocket', 'sentry', 'gun_jeep', 'armored_rover', 'tank'],
    pickups: ['core.grenades', 'core.mines', 'core.sandbags', 'core.airstrike', 'core.weapon_rifle', 'core.weapon_sniper', 'core.weapon_rockets', 'core.weapon_lmg', 'core.armor_large', 'core.health_large', 'core.uav'],
    demo: 'iron_compound',
  },
  {
    id: 'frontier',
    number: '02',
    displayName: 'Frontier Dust',
    style: 'Wild West',
    blurb: 'A saloon, bank, jail, general store, chapel, livery, rail station, water tower, a mine and the railroad; a moving train, mine carts, dynamite and breakable wood.',
    themes: ['core.frontier', 'core.adobe', 'core.saloon', 'core.desert'],
    tiles: [
      'frontier.saloon', 'frontier.bank', 'frontier.jail', 'frontier.store', 'frontier.church', 'frontier.livery', 'frontier.station',
      'frontier.water_tower', 'frontier.mine_entrance', 'frontier.mine_tunnel',
      'frontier.main_street', 'frontier.boardwalk_street', 'frontier.rail_line', 'frontier.rail_crossing', 'frontier.corral', 'core.yard',
    ],
    props: /* @__PURE__ */ props(
      'mine_cart', 'ore_cart', 'dynamite_crate', 'dynamite_bundle', 'mine_frame', 'rail_buffer',
      'hitching_post', 'water_trough', 'wagon_wheel', 'wanted_board', 'outhouse', 'tumbleweed', 'covered_wagon', 'wind_pump', 'rustic_market_stall',
      'kit.drum.steel', 'kit.drum.steel_open', 'kit.crate.wood', 'kit.crate.wood_long', 'straw_bale', 'timber_stack', 'ge_headstone_tall', 'kit.table.dining', 'kit.seat.chair',
      // Our own railway: the train and its wagons, the small wagons of the mine, the track for both.
      'kit.train.locomotive', 'kit.train.flatcar', 'kit.train.passenger_car', 'kit.train.hopper_wagon', 'kit.train.ore_wagon', 'kit.train.timber_wagon',
      'kit.train.coal_tub', 'kit.train.log_wagon', 'kit.train.flat_trolley', 'kit.train.track', 'kit.train.track_narrow', 'kit.train.rails',
      // From the Low Poly Wild West set (LowPolyAssets, CC0): the track, a barrel and a bucket, the hand cart, the saloon's chair, the bank's gold.
      'ww_rail', 'ww_barrel_a', 'ww_bucket', 'ww_cart_a', 'ww_chair', 'ww_gold_bar',
      // loafbrr's Mines and Caves set (CC0).
      'mc_cart', 'mc_cart_empty', 'mc_cart_tipper', 'mc_rail', 'mc_rail_curve', 'mc_rail_end', 'mc_ladder', 'mc_support_frame', 'mc_support_post', 'mc_beam',
      'mc_mine_wall', 'mc_mine_entrance', 'mc_mine_tunnel', 'mc_cave_wall', 'mc_cave_entrance', 'mc_cave_rock_wall', 'mc_cave_rocks_a', 'mc_cave_rocks_b',
      'mc_cave_rocks_c', 'mc_cave_rocks_d', 'mc_cave_pillar', 'mc_cave_pillar_wide', 'mc_cave_ledge', 'mc_mound', 'mc_plank_wall', 'mc_plank_entrance',
    ),
    materials: ['core.pbr_weathered_planks', 'core.pbr_weathered_siding', 'core.pbr_adobe', 'core.pbr_dusty_road'],
    facades: ['false_front', 'adobe'],
    gameplay: ['door:saloon', 'door:vault', 'mover:train', 'mover:minecart', 'block:planks', 'boards', 'crate', 'barrel', 'button', 'ladder', 'light:bulb', 'light:wall'],
    mounts: ['turret_mg'],
    pickups: ['core.dynamite', 'core.weapon_hand_cannon', 'core.weapon_sawed_off', 'core.weapon_marksman', 'core.weapon_shotgun', 'core.weapon_rifle', 'core.health_small', 'core.health_large', 'core.armor_small'],
    demo: 'dustwater',
  },
  {
    id: 'imperial',
    number: '03',
    displayName: 'Imperial Arena',
    style: 'Roman',
    blurb: 'Arena walls and tiered seating, the emperor\'s box, outer arcades, columns, arches, a forum, a temple and an aqueduct; the hypogeum under the sand. Portcullis gates, lift cages rising through the arena floor, spike traps and portals.',
    themes: ['core.imperial', 'core.temple', 'core.desert'],
    tiles: [
      'imperial.seating', 'imperial.seating_corner', 'imperial.gate', 'imperial.emperor_box', 'imperial.arena_hatch',
      'imperial.arcade', 'imperial.arcade_stair', 'imperial.colonnade', 'imperial.triumphal_arch', 'imperial.aqueduct', 'imperial.forum', 'imperial.temple',
      'imperial.tunnel', 'imperial.hypogeum', 'imperial.hypogeum_lift',
      // The Sandfall Colosseum rebuild's kit (set pieces part 3).
      'core.cavea', 'core.cavea_vomitorium', 'core.gallery_grand', 'core.tunnel_vault', 'core.tunnel_vault_bend', 'core.tunnel_vault_t', 'core.tunnel_vault_cross', 'core.hatch_corner',
      'core.yard', 'core.corridor_clear', 'core.corner', 'core.junction_t', 'core.stairwell', 'core.plaza',
    ],
    props: /* @__PURE__ */ props(
      'im_column_ionic', 'im_brazier', 'im_statue_emperor', 'im_amphorae', 'im_weapon_rack', 'im_training_post', 'im_aquila', 'im_vexillum', 'im_chariot',
      'im_lift_cage', 'im_stakes', 'im_altar', 'im_bench', 'im_fountain', 'im_velarium', 'im_bust', 'im_throne', 'im_capitol_dome', 'im_copper_dome', 'im_pediment',
      // Already in the game: arches, a broken column, ruined steps, a hand cart.
      'kit.wall.arcade', 'jt_broken_column', 'temple_ruin_stair', 'ww_cart_a',
    ),
    materials: ['core.pbr_limestone', 'core.pbr_white_marble', 'core.pbr_opus_incertum', 'core.mosaic', 'core.gold_leaf'],
    facades: ['roman'],
    gameplay: ['door:portcullis', 'mover:portcullis', 'mover:cage', 'trap:spikes', 'block:trapdoor', 'portal', 'button', 'light:brazier', 'trap:flames', 'mover:lift', 'ladder'],
    gameplayNotes: {
      'door:portcullis': 'Portcullis: an iron grille in a 3 m gateway that winds up (E at the gate, or a button and a rule)',
      'mover:portcullis': 'Portcullis gate: a grille block that a rule raises (Send mover) for the gladiators to come out',
      'mover:cage': 'Lift cage: rises from the hypogeum through an Arena Hatch, its sand-covered roof closing the hole while it is down; bots ride it',
      'trap:spikes': 'Spike traps in the sand: cycling, or sprung from logic',
      'block:trapdoor': 'A trapdoor in the arena floor that drops into the hypogeum when logic says (a beast cage coming up)',
      portal: 'Portal pair: a shortcut from the hypogeum to the outer arcades (logic can shut it)',
      button: 'Gate winch: raise the portcullis, send the cage up, open the trapdoors',
      'light:brazier': 'Braziers round the sand and in the tunnels',
      'trap:flames': 'Fire jets along the arena wall',
      'mover:lift': 'A plain lift platform',
      ladder: 'Ladders up the arena wall',
    },
    mounts: [],
    pickups: ['core.weapon_spear', 'core.weapon_arena_disc', 'core.weapon_shotgun', 'core.weapon_marksman', 'core.weapon_hand_cannon', 'core.weapon_gilded_pistol', 'core.grenades', 'core.armor_small', 'core.armor_large', 'core.health_small', 'core.health_large'],
    demo: 'sandfall_colosseum',
  },
  {
    id: 'orbital',
    number: '04',
    displayName: 'Orbital Station',
    style: 'Clean sci-fi',
    blurb: 'White panel corridors, labs, a hangar bay, airlocks and control rooms with glowing trim, grated floors and viewports onto space; and a planetside research base: lab modules, airlock and sky tubes, a landing pad, a comms array, a greenhouse, a rover bay and a hab dome. Force fields, low-gravity zones and auto doors.',
    themes: ['core.orbital'],
    tiles: [
      'orbital.hangar', 'orbital.reactor_hall',
      'orbital.lab_module', 'orbital.airlock_tube', 'orbital.landing_pad', 'orbital.comms_array', 'orbital.greenhouse', 'orbital.sky_tube', 'orbital.rover_bay', 'orbital.hab_dome',
      'core.corridor_clear', 'core.corridor_windows', 'core.corner', 'core.junction_t', 'core.junction_x', 'core.corridor_curve',
      'core.room', 'core.room_long', 'core.room_large', 'core.atrium', 'core.stairwell', 'core.catwalk', 'core.bridge',
    ],
    props: /* @__PURE__ */ props(
      'os_field_emitter', 'os_viewport', 'os_reactor_core', 'os_cryo_pod', 'os_holo_globe', 'os_cargo_crate', 'kit.pipe.coolant', 'kit.pipe.junction',
      // The station's own machines and stores.
      'kit.station.terminal', 'kit.station.desk_terminal', 'kit.station.corner_console', 'kit.station.console', 'kit.station.wide_console', 'kit.station.computer_bank',
      'kit.station.wall_display', 'kit.station.globe_table', 'kit.station.map_table', 'kit.station.power_unit', 'kit.station.chair',
      'kit.station.supply_chest', 'kit.station.cargo_crate', 'kit.station.canister', 'kit.station.tall_canister', 'kit.station.barrel', 'kit.station.ore_skip',
      // Already in the game: white wall sections with a window, a doorway and a pillar, a console and machines, the dish, a crate, a bed, a seat, a light.
      'hp_wall', 'hp_wall_window', 'hp_doorway', 'hp_pillar', 'kit.console.panel', 'mp_control_cabinet', 'kit.machine.heavy', 'nc_ac_unit', 'so_satellite_dish',
      'cargo_scifi_crate', 'hp_bed', 'kit.seat.office', 'mt_light',
    ),
    materials: ['core.orbital_panel', 'core.glow_trim'],
    facades: ['hull'],
    gameplay: ['block:field', 'zone:lowgrav', 'door', 'door_locked', 'button', 'mover:lift', 'pad', 'light:strip'],
    gameplayNotes: {
      'block:field': 'Force field: stops players and vehicles, lets shots through; logic switches it (seal the hangar, drop the enemy shield)',
      'zone:lowgrav': 'Low gravity inside: higher jumps, slow falls, longer pad flights (the reactor core, an airlock open to space)',
      door: 'Auto door: slides open as anyone (or one team) comes close',
      door_locked: 'Airlock door: logic cycles it (open the inner door, close the outer)',
      button: 'Console: switch fields, cycle airlocks',
      'mover:lift': 'Cargo lift between decks',
      pad: 'Grav lift: a jump pad up a shaft',
      'light:strip': 'Strip lights along corridors and gantries',
    },
    mounts: ['sentry', 'turret_rocket', 'skyfighter', 'dropship'],
    pickups: ['core.weapon_plasma', 'core.weapon_railgun', 'core.weapon_burst_rifle', 'core.weapon_launcher', 'core.weapon_smg', 'core.ammo_cells', 'core.grenades', 'core.armor_small', 'core.armor_large', 'core.health_small', 'core.health_large'],
    demo: 'halcyon_station',
  },
  {
    id: 'gothic',
    number: '05',
    displayName: 'Gothic Estate',
    style: 'Victorian horror',
    blurb: 'A manor of dark panelling and damask, a galleried library, a crypt, a cemetery with its mausoleum, hedge mazes and iron railings. Secret bookcases, moving shelves, rotten floors and candles that gutter on cue.',
    themes: ['core.gothic_estate', 'core.manor', 'core.castle'],
    tiles: [
      'gothic.library', 'gothic.crypt', 'gothic.mausoleum', 'gothic.cemetery', 'gothic.hedge_maze', 'gothic.hedge_garden', 'gothic.iron_fence', 'gothic.iron_gate', 'gothic.clock_tower', 'gothic.clock_tower_floors', 'gothic.clock_tower_forward',
      'core.room', 'core.room_long', 'core.room_large', 'core.hall', 'core.room_tall', 'core.stairwell', 'core.corridor_clear', 'core.corridor_windows', 'core.balcony', 'core.yard', 'core.terrace',
    ],
    props: /* @__PURE__ */ props(
      'ge_bookcase_tall', 'ge_chandelier', 'ge_candelabra', 'ge_grandfather_clock', 'ge_wingback_chair', 'ge_grand_piano', 'ge_portrait', 'ge_suit_of_armour', 'ge_four_poster_bed', 'ge_writing_desk',
      'ge_sarcophagus', 'ge_angel_statue', 'ge_headstone_tall', 'ge_iron_fence', 'ge_iron_gate', 'ge_hedge_wall', 'ge_hedge_arch', 'ge_topiary', 'ge_gas_lamp',
      // Already in the game: railings, the crypt's coffin, archway and pot, a lantern, house interior pieces, a fountain and a dead tree for the grounds.
      'kit.fence.iron', 'kit.fence.iron_broken', 'sd_coffin', 'sd_coffin_lid', 'sd_door_arched_01', 'sd_pot', 'ww_lantern', 'kit.wall.fireplace', 'kit.door.oak', 'hh_chest_drawers', 'town_fountain', 'env.broadleaf.dead',
    ),
    materials: ['core.wallpaper_damask', 'core.pbr_slate_roof', 'core.pbr_mossy_cobble'],
    facades: ['gothic_stone', 'manor_brick'],
    gameplay: ['mover:bookcase', 'mover:shelf', 'block:rotten', 'light:candle', 'light:chandelier', 'block:trapdoor', 'door_locked', 'button', 'zone', 'trap:crusher', 'trap:spikes', 'wall', 'glass', 'ladder'],
    gameplayNotes: {
      'mover:bookcase': 'Secret door: a bookcase filling a doorway that slides aside when logic sends it (a hidden lever, a candle to pull); send it again to close it',
      'mover:shelf': 'Moving bookshelf: a bookcase trundling back and forth along a wall (cover that moves)',
      'block:rotten': 'Rotten floorboards: give way under you a moment after you step on them (into the cellar below), back after 15 s',
      'light:candle': 'Candelabra: candles that flicker; logic "Blink light" makes them gutter and flare, "Light off" snuffs them',
      'light:chandelier': 'Chandelier: a ring of candles hanging from the ceiling, flickering; logic gutters or snuffs it',
      'block:trapdoor': 'Trapdoor: drops away under you (or only when logic says) into the crypt',
      door_locked: 'Iron door or crypt gate: logic unlocks it',
      button: 'Hidden lever: pull it to open the secret bookcase',
      zone: 'Trigger zone: step into the library and the candles gutter',
      'trap:crusher': 'Falling chandelier or ceiling press, from logic',
      'trap:spikes': 'Spike floor in the crypt',
      wall: 'Breakable wall: a cracked panel hiding a passage',
      glass: 'Window pane: every pane in the manor breaks',
      ladder: 'Ladder up to the attic or down to the cellar',
    },
    mounts: [],
    pickups: ['core.weapon_shotgun', 'core.weapon_sawed_off', 'core.weapon_hand_cannon', 'core.weapon_marksman', 'core.weapon_rifle', 'core.grenades', 'core.health_small', 'core.health_large', 'core.armor_small', 'core.armor_large'],
    demo: 'ravenscroft_hall',
  },
  {
    id: 'jungle',
    number: '06',
    displayName: 'Jungle Ruins',
    style: 'Lost civilisation',
    blurb: 'A stepped temple with its shrine, temple terraces and stairs that stack into ziggurats, a carved temple with a gate and a roof walk, carved, relief and window walls, beamed and vaulted halls, a watch tower, chasms with rope and stone bridges, waterfall walls, cliffs, caves, rivers and giant trees (the Ancient Temple sheet folded in: teal and gold inlay, banners, braziers). Rope bridges with rotten planks, climbing vines, portcullis gates, falling rocks.',
    themes: ['core.jungle_temple', 'core.ancient_temple', 'core.ruins', 'core.forest'],
    tiles: [
      'jungle.ziggurat', 'jungle.temple_gate', 'jungle.temple_wall', 'jungle.cliff', 'jungle.cliff_corner', 'jungle.cliff_ramp', 'jungle.cave', 'jungle.cave_mouth', 'jungle.waterfall_basin', 'jungle.river', 'jungle.giant_tree', 'jungle.ruined_court',
      // The refresh (Tileset 04 Jungle Ruins with Tileset 07 Ancient Temple folded in): packTilesJungle.ts.
      'jungle.terrace', 'jungle.terrace_stair', 'jungle.temple', 'jungle.shrine', 'jungle.wall_carved', 'jungle.wall_relief', 'jungle.wall_window', 'jungle.wall_arch', 'jungle.wall_column', 'jungle.wall_low',
      'jungle.beamed_hall', 'jungle.arch_hall', 'jungle.watch_tower', 'jungle.chasm', 'jungle.chasm_steps', 'jungle.chasm_bridge', 'jungle.rope_bridge', 'jungle.stone_bridge', 'jungle.waterfall_wall', 'jungle.overgrown_ruin',
      'core.yard', 'core.yard_ruins', 'core.room_columns', 'core.room_dais', 'core.bridge', 'core.platform', 'core.platform_rail', 'core.ramp',
    ],
    props: /* @__PURE__ */ props(
      'jt_zipline_post', 'jt_crane', 'jt_wooden_platform', 'jt_statue_large', 'jt_statue_small', 'jt_obelisk', 'jt_temple_spire', 'jt_fire_bowl', 'jt_hanging_brazier', 'jt_wall_torch',
      'jt_banner_teal', 'jt_banner_red', 'jt_tree_root_arch', 'jt_tree_trunk', 'jt_plant_cluster', 'jt_planter', 'jt_pottery', 'jt_rubble_pile', 'jt_collapsed_column', 'jt_broken_column',
      'jt_sarcophagus', 'jt_spikes', 'jt_chain_rail', 'jt_rope_rail', 'jt_altar_fire', 'jt_overgrown_beam',
      // The owner's Meshy temple statues (jt_statue_large above is the owner's Mayan statue).
      'temple_ruin_stair',
      'temple_fire_statue', 'temple_spear_statue', 'temple_monk_statue',
      'jg_stone_idol', 'jg_serpent_statue', 'jg_carved_pillar', 'jg_altar_stone', 'jg_stele', 'jg_vine_curtain', 'jg_liana', 'jg_bridge_post', 'jg_waterfall', 'jg_giant_root', 'jg_banana_plant',
      'jg_giant_fern', 'jg_monstera', 'jg_bamboo', 'jg_brazier', 'jg_rubble_blocks', 'jg_gold_idol',
      // Already in the game: an expedition camp.
      'mv_tarp_tent', 'so_radio_console', 'kit.crate.wood', 'kit.crate.wood_long', 'kit.drum.steel',
    ),
    materials: [
      'core.pbr_jungle_rock', 'core.pbr_mossy_cobble',
      'core.mossy_stone', 'core.carved_stone', 'core.relief_stone', 'core.temple_inlay', 'core.root_cover', 'core.mossy_planks', 'core.temple_sandstone', 'core.palm_thatch',
    ],
    facades: ['temple', 'overgrown'],
    gameplay: ['zipline', 'block:rope_bridge', 'block:old_planks', 'ladder:vines', 'trap:rockfall', 'trap:spikes', 'trap:flames', 'water:water', 'water:swamp', 'zone', 'button', 'mover:drawbridge', 'mover:lift', 'pad', 'door:portcullis', 'mover:portcullis', 'light:brazier', 'light:wall', 'ladder'],
    gameplayNotes: {
      zipline: 'Zipline: a cable between two timber posts across a chasm or down from a tower; players grab it and ride to the far end',
      'block:rope_bridge': 'Rope bridge: eight sagging planks over 12 m between two anchors; the middle two give way under you',
      'block:old_planks': 'Crumbling planks: a rotten plank that gives way a moment after you step on it (patch bridges and ledges with it)',
      'ladder:vines': 'Climbing vines: a ladder up a cliff or temple wall, drawn as hanging vines',
      'trap:rockfall': 'Falling rocks: boulders lodged overhead drop on whoever steps under them (or when a trigger zone tells them to)',
      'trap:spikes': 'Spike pit in a temple corridor',
      'trap:flames': 'Fire-spitting serpent head',
      'water:water': 'River and waterfall pools: swim them',
      'water:swamp': 'Swamp: wade slowly through the mud',
      zone: 'Trigger zone: set off falling rocks, open a gate',
      button: 'Carved lever: raise a bridge, open a temple door',
      'mover:drawbridge': 'Stone or timber drawbridge over a chasm',
      'mover:lift': 'Rope lift up a cliff',
      pad: 'Jump pad: a vine swing across a gap',
      'door:portcullis': 'Portcullis: the iron grille in the Carved Temple\'s gate (E at the gate, or a button and a rule)',
      'mover:portcullis': 'Temple gate: a grille block that a rule raises (Send mover)',
      'light:brazier': 'Brazier: fire on the terrace stairs\' newels and in the temple',
      'light:wall': 'Wall torch by a doorway or along a stair',
      ladder: 'Rope ladder up a watch tower, a terrace or out of a chasm',
    },
    mounts: ['troop_buggy', 'gun_jeep'],
    // The Grapple Hook still crosses between high points the ziplines don't join.
    pickups: ['core.weapon_rifle', 'core.weapon_marksman', 'core.weapon_smg', 'core.weapon_shotgun', 'core.weapon_launcher', 'core.weapon_grapple', 'core.dynamite', 'core.grenades', 'core.health_small', 'core.health_large', 'core.armor_small', 'core.armor_large'],
    demo: 'vinefall_sanctum',
  },
  {
    id: 'neon',
    number: '07',
    displayName: 'Neon Megacity',
    style: 'Futuristic city',
    blurb: 'Wet asphalt streets and alleys between glass towers, neon trim, holographic billboards and signs. Elevators up the towers, sky trams between the roofs, a train on its beam over the street and rooftop traversal.',
    themes: ['core.neon_megacity'],
    // (Its towers, shop and streets were the old packs': maps keep theirs, and it lists towers again once they are ours.)
    tiles: [
      'core.street', 'core.intersection', 'core.yard', 'core.room', 'core.room_tall', 'core.stairwell', 'core.platform', 'core.platform_rail', 'core.bridge', 'core.terrace',
    ],
    props: /* @__PURE__ */ props(
      'nc_neon_barrier', 'kit.sign.cone_slim', 'nc_vending', 'nc_holo_kiosk', 'nc_food_stall', 'nc_ac_unit', 'nc_water_tank', 'nc_antenna',
      // Streets of our own: lights, signs over the road and at the corner, the line overhead (28 December 2026).
      'kit.street.light', 'kit.street.light_double', 'kit.street.traffic_light', 'kit.street.traffic_light_hanging', 'kit.street.name_sign', 'kit.street.sign_gantry', 'kit.street.power_line',
      'kit.depot.guard_frame_high',
      // The elevated line: the train that stands astride its beam, pylon and pier.
      'kit.skytrain.cab', 'kit.skytrain.car', 'kit.skytrain.tail', 'kit.skytrain.beam', 'kit.skytrain.pylon', 'kit.skytrain.pier',
      // Already in the game: a street lamp, a sign, a barrier, a dumpster and a crate.
      'hs_lamppost', 'kit.street.bus_stop', 'kit.barrier.water', 'gs_dumpster', 'cargo_scifi_crate',
    ),
    materials: ['core.pbr_wet_asphalt', 'core.neon_tube'],
    facades: ['neon', 'glass'],
    gameplay: ['mover:elevator', 'mover:tram', 'mover:lift', 'light:sign', 'light:billboard', 'pad', 'ladder', 'door'],
    gameplayNotes: {
      'mover:elevator': 'Tower elevator: a cab riding three storeys up the side of a tower',
      'mover:tram': 'Sky tram: a car shuttling between rooftops (ride it)',
      'mover:lift': 'Service lift up one storey',
      'light:sign': 'Neon sign: lit words; logic switches, recolours and blinks it',
      'light:billboard': 'Holographic billboard: a glowing screen; logic-controlled like any light',
      pad: 'Rooftop launcher: jump pads between roofs',
      ladder: 'Fire escapes up to the roofs',
      door: 'Auto door: shop and lobby doors',
    },
    mounts: ['hover_bike', 'speeder', 'gunship', 'sentry'],
    pickups: ['core.weapon_smg', 'core.weapon_burst_rifle', 'core.weapon_lmg', 'core.weapon_shotgun', 'core.weapon_plasma', 'core.weapon_railgun', 'core.weapon_rockets', 'core.grenades', 'core.armor_small', 'core.armor_large', 'core.health_small', 'core.health_large'],
    demo: 'neon_spire',
  },
  {
    id: 'suburban',
    number: '08',
    displayName: 'Suburban Chaos',
    style: 'Everyday modern',
    blurb: 'Clapboard houses under slate gables, garages, a corner store and a gas station, a swimming pool, a playground, streets and back yards. Up-and-over garage doors, breakable fences and appliances that go off with a bang.',
    themes: ['core.suburban', 'core.garden', 'core.city'],
    tiles: [
      'suburban.house', 'suburban.garage', 'suburban.pool', 'suburban.playground', 'suburban.store', 'suburban.gas_station', 'suburban.street', 'suburban.backyard',
      'core.house', 'core.shop', 'core.gas_station', 'core.street', 'core.intersection', 'core.room', 'core.room_long', 'core.stairwell', 'core.yard',
    ],
    props: /* @__PURE__ */ props(
      'sb_microwave', 'sb_fridge', 'sb_bbq_grill', 'sb_propane_tank', 'sb_washing_machine', 'sb_tv_flat', 'sb_mailbox', 'sb_wheelie_bin', 'sb_lawnmower', 'sb_garden_gnome',
      'sb_picket_fence', 'sb_swing_set', 'sb_slide', 'sb_trampoline', 'sb_basketball_hoop', 'sb_gas_pump', 'sb_sedan', 'sb_patio_set', 'sb_sun_lounger', 'sb_fire_hydrant',
      // Already in the game: furniture, shop fittings, garden and street pieces.
      'hh_sofa', 'hh_armchair', 'hh_cupboard', 'hh_oven', 'hh_bed_double', 'hh_bath', 'hh_toilet', 'hh_plant', 'kit.appliance.washer',
      'kit.shelf.gondola', 'kit.shop.checkout', 'kit.appliance.freezer_chest', 'kit.shop.cart', 'kit.box.carton', 'kit.bin.waste', 'gs_dumpster', 'kit.sign.cone',
    ),
    materials: ['core.pbr_clapboard', 'core.pbr_slate_roof', 'core.pbr_pool_tiles'],
    facades: ['clapboard', 'suburban_brick'],
    gameplay: ['mover:garage_door', 'block:fence', 'block:roof', 'water:pool', 'glass', 'gas', 'barrel', 'crate', 'door', 'button', 'pad', 'light:ceiling', 'light:wall'],
    gameplayNotes: {
      'mover:garage_door': 'Garage door: an up-and-over door that swings up level under the ceiling when logic sends it (a button in the house, a remote by the drive)',
      'block:fence': 'Breakable fence: a white picket fence that splinters when shot or blown up, back after 25 s',
      'block:roof': 'Pitched roof: two slate slabs making a gable over a cell (houses, garages, sheds); stand on it if you can get up there',
      'water:pool': 'Pool water: fills a Swimming Pool tile (5 × 12 m, 1.75 m deep)',
      glass: 'Window pane: patio doors and windows that shatter',
      gas: 'Gas cylinder: the barbecue bottle',
      barrel: 'Explosive barrel: fuel drums at the gas station',
      crate: 'Crate: moving boxes',
      door: 'Front door that opens as you come close',
      button: 'Garage door button',
      pad: 'Trampoline: a jump pad onto the roofs',
      'light:ceiling': 'Ceiling light: rooms, the store, the gas station canopy',
      'light:wall': 'Porch lamp',
    },
    mounts: ['troop_buggy', 'hover_bike'],
    pickups: ['core.weapon_smg', 'core.weapon_shotgun', 'core.weapon_rifle', 'core.weapon_burst_rifle', 'core.weapon_launcher', 'core.grenades', 'core.health_small', 'core.health_large', 'core.armor_small', 'core.armor_large'],
    demo: 'cedar_lane',
  },
  {
    // 09 Desert City replaced 09 Sands of Egypt (owner, 2026-10-31): the Egypt tiles, props, theme, facade and
    // materials all stay (maps that use them load as before) and come at the end of this pack's lists.
    id: 'desert',
    number: '09',
    displayName: 'Desert City',
    style: 'Middle Eastern city',
    blurb: 'Sandstone ashlar and plaster houses with stairs up to flat roof terraces behind parapets, rope bridges and cedar galleries between them, a courtyard of arcades round a fountain, a covered bazaar, market streets under red canopies, a domed hall, a watch tower and a minaret, the city wall and gate, a well court. Lattice screens to shoot through, oak doors, portcullis gates, ladders. Also every Sands of Egypt piece: temples, pyramids, tombs and the Nile.',
    themes: ['core.desert_city', 'core.egypt', 'core.desert', 'core.tomb'],
    tiles: [
      'desert.house', 'desert.house_ashlar', 'desert.house_shop', 'desert.outside_stair', 'desert.rope_bridge', 'desert.gallery',
      'desert.courtyard', 'desert.bazaar', 'desert.market_street', 'desert.dome', 'desert.tower', 'desert.minaret',
      'desert.city_wall', 'desert.wall_stair', 'desert.city_gate', 'desert.terrace', 'desert.well_court', 'desert.street',
      // Sands of Egypt (the pack this one replaced).
      'egypt.pylon', 'egypt.hypostyle', 'egypt.sanctuary', 'egypt.pyramid', 'egypt.tomb_entrance', 'egypt.tomb_corridor', 'egypt.tomb_chamber',
      'egypt.quay', 'egypt.river', 'egypt.avenue', 'egypt.house',
      'imperial.colonnade', 'imperial.tunnel', 'core.yard', 'core.corridor_clear', 'core.corner', 'core.junction_t', 'core.stairwell',
    ],
    props: /* @__PURE__ */ props(
      'dc_market_stall', 'dc_canopy', 'dc_dome', 'dc_dome_blue', 'dc_banner', 'dc_lantern', 'dc_palm_planter', 'dc_well', 'dc_vase', 'dc_jars', 'dc_rug', 'dc_crane',
      'dc_cloth_line', 'dc_scaffold', 'dc_awning_window', 'dc_lattice_window', 'dc_shutter_window', 'dc_spice_baskets', 'dc_cushions', 'dc_rug_rack', 'dc_column', 'dc_ornate_arch',
      // The dome kit (tools/content/kit/dome.mjs): a dome from parts round one axis: the cap, panels for 4, 6, 8 or 12 segments, the drum's
      // quarters, ring trims, the arch transitions a drum stands on, and whole domes on their drums (one cell, the closed roof domes nobody enters, and a 2 × 2 cell hall).
      'kit.dome.cap', 'kit.dome.panel_4', 'kit.dome.panel_4_window', 'kit.dome.panel_4_broken', 'kit.dome.panel_6', 'kit.dome.panel_6_window', 'kit.dome.panel_6_broken',
      'kit.dome.panel_8', 'kit.dome.panel_8_window', 'kit.dome.panel_8_broken', 'kit.dome.panel_12', 'kit.dome.panel_12_window', 'kit.dome.panel_12_broken',
      'kit.dome.drum_arch', 'kit.dome.drum_window', 'kit.dome.drum_solid', 'kit.dome.trim_top', 'kit.dome.trim_middle', 'kit.dome.trim_bottom', 'kit.dome.arch_4way',
      'kit.dome.arch_3way', 'kit.dome.arch_2way', 'kit.dome.whole_8', 'kit.dome.whole_12', 'kit.dome.closed_8', 'kit.dome.closed_12', 'kit.dome.hall_8', 'kit.dome.hall_12', 'kit.dome.ruin_8', 'kit.dome.ruin_12',
      'kit.dome.hall_ruin_12',
      // The owner's Meshy pieces (the market stall, well and crane above are the owner's too): a stall, temple statues, fountains.
      'rustic_market_stall', 'temple_spear_statue', 'temple_monk_statue', 'eagle_fountain', 'lion_head_fountain', 'town_fountain',
      // Already in the game: crates, barrels, sandbags, a lantern, a cart, a ladder, a water trough, a stall.
      'kit.crate.wood', 'kit.crate.wood_long', 'kit.drum.steel', 'kit.drum.steel_open', 'sandbag_wall', 'sandbag_wall_low', 'ww_lantern',
      'ww_cart_a', 'ww_ladder', 'water_trough', 'im_velarium', 'kit.stall.market',
      // Sands of Egypt (the pack this one replaced).
      'eg_obelisk', 'eg_sphinx', 'eg_statue_pharaoh', 'eg_anubis', 'eg_sarcophagus', 'eg_canopic_jars', 'eg_column_papyrus', 'eg_felucca', 'eg_reed_boat',
      'eg_palm', 'eg_papyrus', 'eg_torch', 'eg_chest', 'eg_stele', 'eg_cat_statue', 'eg_pyramidion',
      // Shared with 03 Imperial Arena and 06 Jungle Ruins.
      'im_amphorae', 'im_brazier', 'im_altar', 'jt_broken_column',
    ),
    materials: [
      'core.ashlar', 'core.stucco', 'core.dome_tiles', 'core.zellige', 'core.worn_paving', 'core.sandstone_tiles', 'core.rug_red', 'core.mashrabiya', 'core.canopy_red', 'core.cedar',
      'core.pbr_sandstone_blocks', 'core.pbr_rough_sandstone', 'core.hieroglyphs', 'core.hieroglyphs_painted', 'core.lapis', 'core.gold_leaf',
    ],
    facades: ['desert_ashlar', 'desert_plaster', 'egyptian'],
    gameplay: ['block:lattice', 'door:oak', 'door:portcullis', 'mover:portcullis', 'ladder', 'block:planks', 'boards', 'crate', 'barrel', 'light:wall', 'portal', 'trap:spikes', 'trap:crusher', 'trap:flames', 'block:crumble', 'block:trapdoor', 'mover:slider', 'water:water', 'button', 'light:brazier', 'zone', 'ladder'],
    gameplayNotes: {
      'block:lattice': 'Lattice screen: a carved cedar mashrabiya across a window or a gap; shoot it to pieces, back after 30 s',
      'door:oak': 'Oak door: a house door that swings open as anyone comes close (lock it for logic)',
      'door:portcullis': 'Portcullis: the iron gate in the City Gate passage (E at the gate, or a button and a rule)',
      'mover:portcullis': 'Portcullis gate: a grille block that a rule raises (Send mover)',
      'block:planks': 'Breakable planks: board up a shop front or a window',
      boards: 'Board barricade across a doorway or an alley',
      crate: 'Market crates to shoot apart',
      barrel: 'Barrels in the market and on the roofs',
      'light:wall': 'Lantern by a door or under an arcade',
      portal: 'Portal pair: a shortcut across the rooftops, out of a tomb or across the river (logic can shut it)',
      'trap:spikes': 'Spike pits along the tomb corridors',
      'trap:crusher': 'Falling ceiling blocks in the tomb',
      'trap:flames': 'Fire jets from the painted walls',
      'block:crumble': 'A floor that gives way under you into the pit below',
      'block:trapdoor': 'A floor slab that drops when logic springs the trap (a zone at the sarcophagus)',
      'mover:slider': 'A sliding stone door that seals the tomb (Send mover)',
      'water:water': 'The Nile: swim it, or ride a boat across',
      button: 'A hidden lever: open the sealed door, spring the traps',
      'light:brazier': 'Fire stands and braziers in the temple and tomb',
      zone: 'Trigger zones: step on the wrong slab and the traps go off',
      ladder: 'Ladder: onto a roof terrace, a wall-walk or the temple roofs',
    },
    mounts: [],
    pickups: ['core.weapon_gilded_pistol', 'core.weapon_marksman', 'core.weapon_sniper', 'core.weapon_burst_rifle', 'core.weapon_rifle', 'core.weapon_smg', 'core.weapon_shotgun', 'core.weapon_sawed_off', 'core.weapon_spear', 'core.weapon_singularity', 'core.weapon_launcher', 'core.grenades', 'core.incendiaries', 'core.armor_small', 'core.armor_large', 'core.health_small', 'core.health_large'],
    demo: 'qasr_medina',
  },
  {
    id: 'medieval',
    number: '10',
    displayName: 'Medieval Village',
    style: 'Medieval town',
    blurb: 'Half-timbered houses and shops under red tile roofs you can run along, a cobbled market square and hall, the town wall and gate, a bell tower and a watchtower, a stone bridge over the stream, timber walkways and outside stairs. Oak doors, portcullis gates, breakable wattle and planks, a drawbridge.',
    themes: ['core.medieval', 'core.castle', 'core.garden'],
    tiles: [
      'medieval.house', 'medieval.house_shop', 'medieval.house_balcony', 'medieval.outside_stair', 'medieval.walkway',
      'medieval.market_square', 'medieval.market_hall', 'medieval.town_wall', 'medieval.wall_stair', 'medieval.town_gate',
      'medieval.bell_tower', 'medieval.watchtower', 'medieval.stream', 'medieval.bridge', 'medieval.road', 'medieval.forge',
      'core.yard', 'core.plaza', 'core.room', 'core.room_long', 'core.stairwell',
    ],
    props: /* @__PURE__ */ props(
      'mv_well', 'mv_awning', 'mv_pavilion', 'mv_shop_sign', 'mv_hay_cart', 'mv_forge', 'mv_workbench', 'mv_planter', 'mv_tarp_crates', 'mv_tarp_tent',
      'mv_chimney', 'mv_wattle_fence', 'mv_spiked_fence', 'mv_bell', 'mv_market_cross', 'mv_stocks', 'mv_timber_post', 'mv_sacks', 'mv_bay_window', 'mv_shutters',
      // The owner's Meshy pieces (mv_well above is the owner's wishing well): market stalls and fountains.
      'mv_market_stall', 'rustic_market_stall', 'town_fountain', 'lion_head_fountain', 'eagle_fountain',
      'tiled_well', 'smithy_workbench',
      // Already in the game: the market, a cart, barrels, crates, straw and timber, banners, a lantern, fences and walls.
      'kit.stall.market', 'kit.stall.counter', 'ww_cart_a', 'straw_bale', 'kit.tool.anvil', 'kit.drum.steel', 'kit.drum.steel_open', 'kit.crate.wood', 'kit.crate.wood_long', 'timber_stack', 'ww_bucket',
      'kit.lamp.lantern_hanging', 'jt_banner_red', 'jt_banner_teal', 'lf_wooden_fence_closed', 'lf_wooden_fence_open', 'lf_drystone_wall', 'kit.seat.bench',
    ),
    materials: ['core.cobblestones', 'core.road_setts', 'core.market_tiles', 'core.roof_tiles_red', 'core.timber_frame', 'core.wattle', 'core.packed_dirt', 'core.whitewash', 'core.oak_beam'],
    facades: ['timber_frame', 'village_plaster'],
    gameplay: ['door:oak', 'door:arched', 'door:portcullis', 'mover:portcullis', 'mover:drawbridge', 'block:wattle', 'block:planks', 'block:old_planks', 'boards', 'crate', 'barrel', 'button', 'ladder', 'light:brazier', 'light:wall', 'light:candle', 'water:water', 'zone', 'glass'],
    gameplayNotes: {
      'door:oak': 'Oak door: an iron-bound plank door that swings open as anyone comes close (lock it for logic)',
      'door:arched': 'Arched door: a round-headed oak double door; it cuts an arched doorway in the wall it goes in',
      'door:portcullis': 'Portcullis: the iron grille in the Town Gate passage (E at the gate, or a button and a rule)',
      'mover:portcullis': 'Portcullis gate: a grille block that a rule raises (Send mover)',
      'mover:drawbridge': 'Drawbridge over the stream or a moat',
      'block:wattle': 'Wattle hurdle: a woven fence that breaks when shot or blown up, back after 25 s',
      'block:planks': 'Breakable planks: board up a window or a shop front',
      'block:old_planks': 'Crumbling planks: a rotten walkway board that gives way under you',
      boards: 'Board barricade across a doorway',
      ladder: 'Ladder: up through the Town Gate roof hatch, onto a roof or a wall-walk',
      'light:brazier': 'Brazier: fire on the wall-walk and in the forge',
      'light:wall': 'Lantern by a door',
      'light:candle': 'Candles in the houses and the market hall',
      'water:water': 'The stream (fill the Stream and Stone Bridge tiles, 0.8 m deep: wade it)',
      zone: 'Trigger zone: ring the bell, raise the gate',
      glass: 'Window pane: leaded glass that shatters',
    },
    mounts: [],
    pickups: ['core.weapon_battle_axe', 'core.weapon_spear', 'core.weapon_marksman', 'core.weapon_sniper', 'core.weapon_shotgun', 'core.weapon_sawed_off', 'core.weapon_hand_cannon', 'core.weapon_rifle', 'core.weapon_smg', 'core.incendiaries', 'core.grenades', 'core.sheep', 'core.armor_small', 'core.armor_large', 'core.health_small', 'core.health_large'],
    demo: 'market_town',
  },
  {
    id: 'harbor',
    number: '11',
    displayName: 'Coastal Harbor',
    style: 'Working fishing harbour',
    blurb: "Timber piers and boardwalks on piles (swim under them), granite quays with bollards, sea wall steps, a slipway and a shingle beach out of the water, a breakwater; a warehouse, a net shed, the harbourmaster's office and a fish market to fight through; a lighthouse gallery and a dockside crane to snipe from. Harbour water to swim, boats to cross it, ladders up the quay.",
    themes: ['core.coastal', 'core.harbour', 'core.city'],
    tiles: [
      'harbor.pier', 'harbor.pier_head', 'harbor.boardwalk', 'harbor.boardwalk_turn', 'harbor.quay', 'harbor.quay_corner', 'harbor.quay_inner', 'harbor.quay_steps',
      'harbor.slipway', 'harbor.beach', 'harbor.basin', 'harbor.breakwater', 'harbor.warehouse', 'harbor.office', 'harbor.net_shed', 'harbor.fish_market',
      'harbor.lighthouse', 'harbor.crane', 'harbor.arch', 'harbor.quayside',
      'medieval.outside_stair', 'medieval.walkway', 'core.yard', 'core.plaza', 'core.room', 'core.room_long', 'core.stairwell',
    ],
    props: /* @__PURE__ */ props(
      'hb_bollard', 'hb_capstan', 'hb_lobster_pots', 'hb_buoy', 'hb_marker_buoy', 'hb_net_rack', 'hb_fish_stall', 'hb_fish_crates', 'hb_fishing_boat',
      'lcvp_beached',
      'hb_anchor', 'hb_rope_coil', 'hb_lamp_post', 'hb_life_ring', 'hb_net_pile', 'hb_gull', 'hb_tide_board', 'hb_dolphin', 'hb_fenders',
      // The owner's Meshy pieces: a market stall and fountains for the harbour square.
      'rustic_market_stall', 'eagle_fountain', 'lion_head_fountain', 'town_fountain',
      // Already in the game: boats, cargo and crates, barrels, the gantry crane, timber, a lantern and rocks.
      'dory', 'eg_felucca', 'cargo_gantry_crane', 'kit.container.dry_50', 'kit.container.dry_57', 'kit.container.open_doors', 'cargo_ibc_tank',
      'kit.crate.cargo', 'kit.crate.cargo_stack', 'kit.crate.bin', 'kit.crate.wood', 'kit.crate.wood_long', 'kit.drum.steel', 'kit.drum.steel_open', 'street_barrel', 'street_rusty_barrel', 'fuel_drum',
      'mv_sacks', 'mv_tarp_crates', 'timber_stack', 'ww_lantern', 'kit.seat.bench',
      'rock_pile', 'env.rock.boulder_round', 'env.rock.boulder_angular', 'env.rock.outcrop', 'env.cliff.face',
      'kit.train.diesel_shunter', 'kit.train.container_wagon', 'kit.train.track',
      'kit.depot.pallet', 'kit.depot.floodlight_mast', 'kit.depot.yard_lamp',
    ),
    materials: ['core.pier_decking', 'core.quay_granite', 'core.harbour_setts', 'core.shingle', 'core.sea_bed', 'core.rusty_corrugated', 'core.blue_corrugated', 'core.tarred_boards', 'core.harbour_render', 'core.lighthouse_bands', 'core.harbour_paint', 'core.lamp_glow'],
    facades: ['harbour_render', 'tarred_timber'],
    gameplay: ['water:harbour', 'water:water', 'ladder', 'mover:drawbridge', 'mover:lift', 'mover:slider', 'door', 'door:saloon', 'crate', 'barrel', 'block:planks', 'block:old_planks', 'block:rotten', 'boards', 'button', 'light:wall', 'light:bulb', 'zone', 'glass'],
    gameplayNotes: {
      'water:harbour': 'Harbour water: put it on the harbour bed (4 m down) and its surface sits 1.5 m under the quay, deep enough to swim; boats float on it',
      ladder: 'Ladder: out of the water up a Quay Wall (between its fenders), up the Harbour Crane through its hatch, onto a roof',
      'mover:drawbridge': 'A lifting bridge over the harbour mouth or a channel',
      'mover:lift': 'A goods hoist up the warehouse face',
      'block:old_planks': 'Rotten pier boards that give way under you (into the water)',
      'block:rotten': 'A rotten boardwalk plank',
      'light:wall': 'A lamp on the warehouse wall or the quay',
      zone: 'Trigger zone: sound the foghorn, raise the bridge',
    },
    mounts: ['hover_bike', 'speeder'],
    pickups: ['core.weapon_rifle', 'core.weapon_smg', 'core.weapon_shotgun', 'core.weapon_marksman', 'core.weapon_sniper', 'core.weapon_lmg', 'core.weapon_flare_gun', 'core.weapon_hand_cannon', 'core.weapon_rockets', 'core.grenades', 'core.armor_small', 'core.armor_large', 'core.health_small', 'core.health_large'],
    demo: 'saltmarsh_harbor',
  },
  {
    id: 'snow',
    number: '12',
    displayName: 'Snow Outpost',
    style: 'Arctic military outpost',
    blurb: 'A research and military outpost in the snow: prefab huts and barracks with snow roofs you climb onto, a vehicle hangar with a roll-up door, a snowy bunker, a steel watchtower, a radar dome and a comms mast, a fuel depot, steel catwalks and stairs, ice walls, frozen cliffs and the drifts that climb them, a frozen lake with thin ice over black water. Snowmobiles and sleds, breakable ice, blast doors.',
    themes: ['core.snow_outpost', 'core.arctic', 'core.military'],
    tiles: [
      'snow.hut', 'snow.barracks', 'snow.comms_hut', 'snow.hangar', 'snow.bunker', 'snow.watchtower', 'snow.radar_dome', 'snow.fuel_depot',
      'snow.catwalk', 'snow.metal_stair', 'snow.ice_wall', 'snow.ice_cliff', 'snow.drift_ramp', 'snow.frozen_lake', 'snow.ice_ridge', 'snow.ice_hole', 'snow.road',
      'core.yard', 'core.room', 'core.catwalk', 'core.stairwell', 'military.wall', 'military.gate', 'military.trench', 'military.helipad',
    ],
    props: /* @__PURE__ */ props(
      'so_satellite_dish', 'so_antenna_mast', 'so_heater', 'so_generator', 'so_snowmobile', 'so_tarp_crates', 'so_lamp_post', 'so_flagpole',
      'so_chainlink_fence', 'so_snow_fence', 'so_pipe_run', 'so_drums', 'so_radio_console', 'so_ski_rack', 'so_supply_sled', 'so_snow_pile',
      // Already in the game: sandbags and barriers, containers, crates, barrels and a gas tank.
      'sandbag_wall', 'sandbag_wall_low', 'sandbag_corner', 'sandbag_nest', 'hesco_wall', 'hedgehog', 'razor_wire', 'camo_net', 'kit.barrier.concrete',
      'ammo_crate', 'ammo_stack', 'fuel_drum', 'kit.container.dry_58', 'kit.container.site_office', 'kit.crate.army', 'kit.crate.cargo_stack',
      'kit.container.shipping', 'kit.container.shipping_40', 'kit.crate.framed', 'street_barrel', 'street_rusty_barrel', 'sb_propane_tank',
      'kit.bed.bunk', 'lf_wooden_fence_closed',
      'kit.depot.fuel_tank', 'kit.depot.storage_tank', 'kit.depot.supply_truck', 'kit.depot.flatbed_truck', 'kit.depot.floodlight_mast', 'kit.depot.yard_lamp', 'kit.depot.pallet',
    ),
    materials: ['core.packed_snow', 'core.drift_snow', 'core.lake_ice', 'core.glacier_ice', 'core.prefab_red', 'core.prefab_white', 'core.snowy_concrete', 'core.frozen_rock', 'core.steel_grating', 'core.beacon_red'],
    facades: ['prefab', 'snow_bunker'],
    gameplay: ['mover:rollup_door', 'block:ice', 'block:thin_ice', 'door:blast', 'door', 'button', 'ladder', 'light:alarm', 'light:wall', 'water:water', 'block:barrier', 'barrel', 'gas', 'generator', 'trap:mine', 'zone', 'glass'],
    gameplayNotes: {
      'mover:rollup_door': 'Roll-up door: the hangar\'s steel shutter, rolled up by a button and a rule (Send mover)',
      'block:ice': 'Ice block: cover that shatters when shot or blown up, back after 30 s',
      'block:thin_ice': 'Thin ice: gives way under you (over an Ice Hole full of water), freezes over again after 12 s',
      'door:blast': 'Blast door: the bunker\'s steel door',
      ladder: 'Ladder: up the comms mast, onto a hangar roof or a watchtower',
      'light:alarm': 'Alarm light: red beacon for the outpost alert',
      'water:water': 'Water under the ice: fill an Ice Hole (2 m deep, steps to climb out)',
      generator: 'Generator: blow it to cut the lights (logic)',
      'trap:mine': 'Mines buried in the snow',
    },
    mounts: ['snow_sled', 'troop_buggy', 'gun_jeep', 'turret_mg', 'tank'],
    pickups: ['core.weapon_sniper', 'core.weapon_marksman', 'core.weapon_rifle', 'core.weapon_lmg', 'core.weapon_smg', 'core.weapon_shotgun', 'core.weapon_rockets', 'core.grenades', 'core.mines', 'core.armor_small', 'core.armor_large', 'core.health_small', 'core.health_large'],
    demo: 'whiteout_station',
  },
  {
    id: 'industrial',
    number: '13',
    displayName: 'Industrial Factory',
    style: 'Working factory',
    blurb: 'A factory at work, built from our own pieces: a steel-framed hall with a mezzanine and a roll-up door, pipe racks to fight under, catwalks and a crossing over the floor, conveyor lines for cover, a loading bay with a dock and a ramp, a silo with a stair round it and a control room on legs. Crates, drums, containers, machines and valves; crushers, alarm lights and a generator to blow.',
    themes: ['core.industrial'],
    tiles: [
      'industrial.factory_hall', 'industrial.pipe_rack', 'industrial.catwalk_cross', 'industrial.conveyor_line', 'industrial.loading_bay', 'industrial.silo', 'industrial.control_room',
      'core.warehouse', 'core.catwalk', 'core.bridge', 'core.stairs_open', 'core.platform_rail', 'core.yard', 'core.yard_crates', 'military.gantry', 'snow.catwalk', 'snow.metal_stair', 'snow.fuel_depot',
    ],
    props: /* @__PURE__ */ props(
      // Our kit families first: the belt, crates, drums, containers, the valve and the console.
      'kit.conveyor.belt', 'kit.crate.factory', 'kit.crate.factory_long', 'kit.crate.wood', 'kit.crate.wood_long', 'kit.crate.bin', 'kit.crate.framed', 'kit.drum.steel', 'kit.drum.steel_open',
      'kit.container.shipping', 'kit.barrier.concrete', 'kit.sign.warning', 'kit.console.panel', 'kit.pipe.valve', 'kit.pipebend.floor', 'kit.pipebend.rise', 'kit.pipebend.level', 'kit.pipebend.straight', 'kit.pipebend.short', 'kit.pipebend.stand', 'kit.fence.iron', 'kit.shelf.gondola', 'kit.shelf.end', 'kit.box.carton', 'kit.bin.waste', 'kit.table.desk', 'kit.seat.office',
      // Already in the game: machines, pipes, tanks, the gantry crane, yard pieces.
      'kit.machine.heavy', 'kit.machine.window', 'kit.hopper.round', 'kit.hopper.tall', 'kit.machine.piston', 'kit.machine.scanner', 'kit.machine.lever', 'kit.machine.cog', 'kit.pipe.riser', 'kit.table.workbench', 'mp_control_cabinet', 'so_pipe_run',
      'cargo_ibc_tank', 'cargo_gantry_crane', 'kit.crate.cargo_stack', 'so_generator', 'so_chainlink_fence',
      'kit.sign.cone', 'fuel_drum', 'hs_lamppost', 'street_dumpster', 'street_rusty_barrel', 'street_fuel_can', 'sb_propane_tank',
      'kit.depot.storage_tank', 'kit.depot.fuel_tank', 'kit.depot.water_tower', 'kit.depot.floodlight_mast', 'kit.depot.yard_lamp', 'kit.depot.pallet',
      'kit.train.diesel_shunter', 'kit.train.container_wagon', 'kit.train.tank_wagon', 'kit.train.coal_tub', 'kit.train.track', 'kit.train.track_narrow',
    ),
    materials: ['core.steel_grating', 'core.pbr_tread_plate', 'core.pbr_rusted_plate', 'core.hazard', 'core.pbr_grey_corrugated', 'core.rusty_corrugated', 'core.pbr_concrete', 'core.pbr_concrete_dark', 'core.pbr_steel'],
    facades: ['corrugated', 'concrete', 'brick'],
    gameplay: ['mover:rollup_door', 'mover:lift', 'mover:slider', 'door:blast', 'door', 'button', 'ladder', 'light:alarm', 'light:wall', 'light:ceiling', 'block:barrier', 'block:fence', 'crate', 'barrel', 'gas', 'generator', 'trap:crusher', 'trap:flames', 'trap:shock', 'zone', 'glass'],
    gameplayNotes: {
      'mover:rollup_door': 'Roll-up door: the Factory Hall\'s and the Loading Bay\'s steel shutter, rolled up by a button and a rule (Send mover)',
      'mover:lift': 'Goods lift: from the floor up to a catwalk or the mezzanine',
      'mover:slider': 'Sliding platform: a pallet riding along the line (the conveyor itself does not move)',
      'trap:crusher': 'Crusher: a press on the line',
      'trap:flames': 'Flames: a furnace vent or a burst pipe',
      'light:alarm': 'Alarm light: the shift alarm (logic)',
      generator: 'Generator: blow it to cut the lights (logic)',
      gas: 'Gas: a leak by the pipe rack or the silo',
    },
    mounts: ['hauler', 'troop_buggy', 'troop_truck', 'turret_mg', 'sentry'],
    pickups: ['core.weapon_rifle', 'core.weapon_smg', 'core.weapon_shotgun', 'core.weapon_marksman', 'core.weapon_lmg', 'core.weapon_rockets', 'core.grenades', 'core.mines', 'core.armor_small', 'core.armor_large', 'core.health_small', 'core.health_large'],
    demo: 'ironworks',
  },
  {
    // Tileset 11 (docs/map-briefs/urban/URBAN_PLAN.md, step A): a list of what the game already has, by reference, and
    // the few pieces made for it (steps B and C: materials, kit families). It has no tiles of its own and copies nothing: the Suburban, Neon and Industrial packs keep their lists, and a piece listed
    // here is the same piece there. No demo map yet (owner, 2026-11-13).
    id: 'urban',
    number: '14',
    displayName: 'Urban & Civilian',
    style: 'Present-day town',
    blurb: 'An ordinary town from pieces the game already has: houses and garages, shops and a gas station, streets and crossings, a warehouse and factory yard, a plaza. Street lights, signs, benches, bins, barriers, fences, parked cars, metro and shop fittings. Residential, downtown, parking and transit, warehouses, building sites and public squares.',
    themes: ['core.city', 'core.suburban', 'core.factory'],
    tiles: [
      // Residential and shops.
      'suburban.house', 'suburban.garage', 'suburban.store', 'suburban.gas_station', 'suburban.street', 'suburban.backyard', 'suburban.pool', 'suburban.playground',
      'core.house', 'core.shop', 'core.gas_station',
      // Downtown. (The brownstones and office blocks were the old packs': maps keep theirs.)
      'core.street', 'core.intersection', 'core.plaza',
      // Warehouses and workshops.
      'core.warehouse', 'industrial.factory_hall', 'industrial.loading_bay', 'industrial.pipe_rack', 'industrial.catwalk_cross', 'industrial.conveyor_line', 'industrial.silo', 'industrial.control_room',
      // Rooms to dress with a facade, and the ways up: stairs, ramp, platforms (parking decks, bare frames).
      'core.room', 'core.room_long', 'core.room_tall', 'core.stairs', 'core.stairs_open', 'core.stairwell', 'snow.metal_stair', 'core.ramp', 'core.platform', 'core.platform_rail',
      'core.balcony', 'core.terrace', 'core.bridge', 'core.yard', 'core.yard_wall',
      // Made for the pack (plan step E): the fire escape and the scaffold bay, both data tiles (content/tiles/core.json).
      'core.fire_escape', 'core.scaffold_bay',
    ],
    props: /* @__PURE__ */ props(
      // The street: lights and signs.
      'hs_lamppost', 'kit.lamp.post_banner', 'kit.sign.warning', 'street_panel',
      // Our own street lights, traffic lights, signs and the power line (28 December 2026).
      'kit.street.light', 'kit.street.light_double', 'kit.street.traffic_light', 'kit.street.traffic_light_hanging', 'kit.street.name_sign', 'kit.street.sign_gantry', 'kit.street.power_line',
      // Benches, bins and dumpsters.
      'kit.seat.bench', 'mt_bench', 'kit.bin.waste', 'street_trash_can', 'street_trash_can_classic', 'street_city_trash', 'sb_wheelie_bin', 'gs_trash_bags', 'street_trash_pile',
      'gs_dumpster', 'street_dumpster',
      // Barriers, cones and fences.
      'kit.barrier.concrete', 'kit.barrier.jersey_hazard', 'kit.barrier.water', 'kit.sign.cone', 'kit.sign.cone_slim',
      'kit.fence.board', 'kit.fence.iron', 'kit.fence.rail', 'sb_picket_fence', 'so_chainlink_fence', 'lf_metal_fence_gate',
      // Street furniture and rooftops.
      'sb_fire_hydrant', 'sb_mailbox', 'nc_vending', 'mt_vending_machine', 'mp_control_cabinet', 'nc_ac_unit', 'nc_water_tank', 'nc_antenna', 'hh_plant', 'sb_patio_set', 'sb_basketball_hoop',
      // Parked cars.
      'sb_sedan', 'car_beetle', 'car_pickup', 'car_offroader', 'car_racer',
      // Metro and transit.
      'mt_ticket_gate', 'mt_ticket_machine', 'mt_bin', 'mt_light', 'mt_subway_car', 'kit.train.metro_car', 'kit.train.tram', 'kit.train.track',
      // The gas station and the shop.
      'gs_fuel_pump', 'gs_fuel_pump_slim', 'sb_gas_pump', 'gs_shop_counter', 'gs_shop_shelving', 'gs_ice_chest', 'gs_drinks_fridge', 'gs_coffee_machine', 'gs_slush_machine',
      'kit.shelf.gondola', 'kit.shop.checkout', 'kit.shop.cart', 'kit.box.carton',
      // Made for the pack (plan step B): painted doors on the Oak Door's frame, the striped shop awning.
      'kit.door.painted', 'kit.door.painted_open', 'kit.shop.awning',
      // Made for the pack (plan step C): street furniture and wire fencing.
      'kit.barrier.bollard', 'kit.street.bike_rack', 'kit.street.mailbox', 'kit.street.newsbox', 'kit.street.bus_stop', 'kit.spool.cable',
      'kit.fence.chainlink', 'kit.fence.chainlink_gate', 'kit.fence.site_panel',
      // Warehouses and building sites.
      'kit.crate.wood', 'kit.drum.steel', 'kit.container.shipping', 'cargo_gantry_crane', 'dc_scaffold',
      'kit.depot.pallet', 'kit.depot.supply_truck', 'kit.depot.flatbed_truck', 'kit.depot.yard_lamp', 'kit.depot.floodlight_mast',
    ),
    materials: [
      'core.pbr_asphalt', 'core.pbr_wet_asphalt', 'core.pbr_concrete', 'core.pbr_concrete_dark', 'core.pbr_hex_paving', 'core.pbr_flagstone', 'core.pbr_walkway', 'core.white_tiles',
      'core.pbr_brick_red', 'core.pbr_brick_old', 'core.dark_brick', 'core.stucco', 'core.pbr_plaster', 'core.pbr_plaster_white', 'core.pbr_siding', 'core.pbr_clapboard', 'core.pbr_weathered_siding',
      'core.pbr_corrugated', 'core.pbr_grey_corrugated', 'core.pbr_glass_facade', 'core.pbr_slate_roof', 'core.pbr_roof', 'core.roof_tiles_red', 'core.hazard',
      // Made for the pack (plan step B): our own painted patterns.
      'core.parking_bays', 'core.tactile_paving', 'core.graffiti_brick', 'core.damaged_plaster',
    ],
    facades: ['brick', 'storefront', 'plaster', 'clapboard', 'suburban_brick', 'glass', 'corrugated'],
    gameplay: ['door', 'mover:garage_door', 'mover:rollup_door', 'mover:lift', 'mover:elevator', 'glass', 'block:fence', 'block:barrier', 'block:roof', 'ladder', 'button', 'crate', 'barrel', 'gas', 'light:ceiling', 'light:wall', 'light:sign'],
    gameplayNotes: {
      door: 'Front door or shop door that opens as you come close',
      'mover:garage_door': 'Garage door: an up-and-over door a button or a rule swings up',
      'mover:rollup_door': 'Roll-up door: a shop shutter or a warehouse bay, rolled up by a button and a rule (Send mover)',
      'mover:lift': 'Goods lift, or a car lift up to a parking deck',
      'mover:elevator': 'Elevator up an office block',
      glass: 'Window pane: shop windows that shatter',
      'block:fence': 'Breakable fence: a back-yard fence that splinters',
      'block:barrier': 'Barrier: a road block that can be blown',
      'block:roof': 'Pitched roof: two slabs making a gable over a cell (houses, garages, sheds)',
      ladder: 'Ladder up to a roof',
      'light:sign': 'Shop sign: lit words; logic switches and recolours it',
    },
    mounts: ['troop_buggy', 'hauler', 'troop_truck'],
    pickups: ['core.weapon_smg', 'core.weapon_shotgun', 'core.weapon_rifle', 'core.weapon_burst_rifle', 'core.weapon_marksman', 'core.weapon_launcher', 'core.grenades', 'core.health_small', 'core.health_large', 'core.armor_small', 'core.armor_large'],
  },
];

export const getStylePack = (id: string): StylePack | undefined => STYLE_PACKS.find((p) => p.id === id);

/** A game mode's pieces (flag bases, hills, bomb sites, hostages, rescue zones, Breakthrough's sectors, objectives and side spawns): what a mode needs, not a look, so they go with every pack. */
const MODE_PIECES: ReadonlySet<string> = new Set(['flag', 'hill', 'bombsite', 'hostage', 'rescue', 'sector', 'objective:zone', 'objective:target', 'objective:final', 'spawn:attack', 'spawn:defend']);

/** Whether a MapMaker palette tool (`tile:…`, `prop:…`, `scenario:…`, `mount:…`, `pickup:…`) belongs to a pack. */
export function stylePackHas(pack: StylePack, tool: string): boolean {
  const i = tool.indexOf(':');
  const kind = tool.slice(0, i);
  const id = tool.slice(i + 1);
  switch (kind) {
    case 'tile':
      return pack.tiles.includes(id);
    case 'prop':
      return pack.props.includes(id);
    case 'scenario':
      return MODE_PIECES.has(id) || (pack.gameplay as readonly string[]).includes(id);
    case 'mount':
      return (pack.mounts as readonly string[]).includes(id);
    case 'pickup':
      return pack.pickups.includes(id);
    default:
      // Walls and openings, spawns, NPCs, terrain brushes, plants and the road go with every pack (as game modes' pieces do).
      return true;
  }
}
