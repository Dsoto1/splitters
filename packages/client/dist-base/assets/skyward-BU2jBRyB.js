const format = "tiletrigger.map";
const formatVersion = 50;
const metadata = { "id": "skyward", "name": "Skyward Yard", "author": "Tile Trigger", "description": "Floating decks in open space, joined by jump pads. Ride the pads up to the towers and the high perches (railgun north, heavy armour south); fall off and you are gone. Homage to the classic arena in the sky.", "createdAt": "2026-10-23T00:00:00.000Z", "updatedAt": "2026-10-23T00:00:00.000Z", "parentId": null, "recommendedPlayers": { "min": 2, "max": 8 }, "supportedModes": ["core.deathmatch", "core.tdm"], "release": { "mapId": "m_z2qxhdlix5uawhum", "versionId": "v_hcxquslazxtlq4bt", "revision": 3, "contentHash": "sha256:c1bcd9ad2d21bc5a8481c86fa44ae9a2ffd812c099b14ef7f4e4f5ee172d6309", "schemaVersion": 50, "releasedAt": "2026-11-23T16:59:59.269Z" }, "categories": [{ "category": "environmental", "tag": "space" }, { "category": "anomalous", "tag": "impossible" }] };
const classicStructure = { "cellSize": 8, "levelHeight": 4, "theme": "core.station", "tiles": [{ "id": "tile_001", "tile": "core.platform", "x": -2, "y": -1, "z": 0, "rotation": 0 }, { "id": "tile_002", "tile": "core.platform", "x": -2, "y": 0, "z": 0, "rotation": 0 }, { "id": "tile_003", "tile": "core.platform", "x": -2, "y": 1, "z": 0, "rotation": 0 }, { "id": "tile_004", "tile": "core.platform", "x": -1, "y": -1, "z": 0, "rotation": 0 }, { "id": "tile_005", "tile": "core.platform", "x": -1, "y": 0, "z": 0, "rotation": 0 }, { "id": "tile_006", "tile": "core.platform", "x": -1, "y": 1, "z": 0, "rotation": 0 }, { "id": "tile_007", "tile": "core.platform", "x": 0, "y": -1, "z": 0, "rotation": 0 }, { "id": "tile_008", "tile": "core.platform", "x": 0, "y": 0, "z": 0, "rotation": 0 }, { "id": "tile_009", "tile": "core.platform", "x": 0, "y": 1, "z": 0, "rotation": 0 }, { "id": "tile_010", "tile": "core.platform", "x": 1, "y": -1, "z": 0, "rotation": 0 }, { "id": "tile_011", "tile": "core.platform", "x": 1, "y": 0, "z": 0, "rotation": 0 }, { "id": "tile_012", "tile": "core.platform", "x": 1, "y": 1, "z": 0, "rotation": 0 }, { "id": "tile_013", "tile": "core.platform", "x": 2, "y": -1, "z": 0, "rotation": 0 }, { "id": "tile_014", "tile": "core.platform", "x": 2, "y": 0, "z": 0, "rotation": 0 }, { "id": "tile_015", "tile": "core.platform", "x": 2, "y": 1, "z": 0, "rotation": 0 }, { "id": "tile_016", "tile": "core.platform_rail", "x": -5, "y": 0, "z": 1, "rotation": 0 }, { "id": "tile_017", "tile": "core.platform_rail", "x": 5, "y": 0, "z": 1, "rotation": 0 }, { "id": "tile_018", "tile": "core.platform_rail", "x": 0, "y": -4, "z": 2, "rotation": 0 }, { "id": "tile_019", "tile": "core.platform_rail", "x": 0, "y": 4, "z": 2, "rotation": 0 }] };
const entities = [{ "id": "pad_020", "position": [-18, 0, 0], "kind": "pad", "yaw": -1.5708, "power": 17, "push": 22.65 }, { "id": "pad_021", "position": [18, 0, 0], "kind": "pad", "yaw": 1.5708, "power": 17, "push": 22.65 }, { "id": "pad_022", "position": [0, 0, -10], "kind": "pad", "yaw": 3.1416, "power": 21, "push": 21.07 }, { "id": "pad_023", "position": [0, 0, 10], "kind": "pad", "yaw": 0, "power": 21, "push": 21.07 }, { "id": "prop_024", "position": [-6, 0, 4], "kind": "prop", "model": "kit.crate.wood_long", "yaw": 0.3, "scale": 1, "solid": true, "tint": null }, { "id": "prop_025", "position": [6, 0, -4], "kind": "prop", "model": "kit.crate.wood_long", "yaw": -0.3, "scale": 1, "solid": true, "tint": null }, { "id": "prop_026", "position": [8, 0, 6], "kind": "prop", "model": "kit.crate.wood", "yaw": 0, "scale": 1, "solid": true, "tint": null }, { "id": "prop_027", "position": [-8, 0, -6], "kind": "prop", "model": "kit.crate.wood", "yaw": 0, "scale": 1, "solid": true, "tint": null }, { "id": "prop_028", "position": [0, 0, 0], "kind": "prop", "model": "prop.metal_panel", "yaw": 1.5707963267948966, "scale": 1, "solid": true, "tint": null }, { "id": "spawn_029", "position": [-12, 0, -6], "kind": "spawn", "yaw": 0, "faction": null }, { "id": "spawn_030", "position": [12, 0, 6], "kind": "spawn", "yaw": 3.141592653589793, "faction": null }, { "id": "spawn_031", "position": [-12, 0, 6], "kind": "spawn", "yaw": 3.141592653589793, "faction": null }, { "id": "spawn_032", "position": [12, 0, -6], "kind": "spawn", "yaw": 0, "faction": null }, { "id": "spawn_033", "position": [0, 0, -6], "kind": "spawn", "yaw": 0, "faction": null }, { "id": "spawn_034", "position": [0, 0, 6], "kind": "spawn", "yaw": 3.141592653589793, "faction": null }, { "id": "spawn_035", "position": [-6, 0, -10], "kind": "spawn", "yaw": 0, "faction": null }, { "id": "spawn_036", "position": [6, 0, 10], "kind": "spawn", "yaw": 3.142, "faction": null }, { "id": "pickup_037", "position": [0, 8, 32], "kind": "pickup", "item": "core.weapon_railgun", "respawnSeconds": null }, { "id": "pickup_038", "position": [0, 8, -32], "kind": "pickup", "item": "core.armor_large", "respawnSeconds": null }, { "id": "pickup_039", "position": [0, 0, 6], "kind": "pickup", "item": "core.weapon_rockets", "respawnSeconds": null }, { "id": "pickup_040", "position": [-40, 4, 2], "kind": "pickup", "item": "core.weapon_plasma", "respawnSeconds": null }, { "id": "pickup_041", "position": [40, 4, -2], "kind": "pickup", "item": "core.weapon_disc_launcher", "respawnSeconds": null }, { "id": "pickup_042", "position": [-12, 0, 0], "kind": "pickup", "item": "core.weapon_shotgun", "respawnSeconds": null }, { "id": "pickup_043", "position": [12, 0, 0], "kind": "pickup", "item": "core.weapon_burst_rifle", "respawnSeconds": null }, { "id": "pickup_044", "position": [-4, 0, -6], "kind": "pickup", "item": "core.health_small", "respawnSeconds": null }, { "id": "pickup_045", "position": [4, 0, 6], "kind": "pickup", "item": "core.health_small", "respawnSeconds": null }, { "id": "pickup_046", "position": [-6, 0, -6], "kind": "pickup", "item": "core.ammo_explosive", "respawnSeconds": null }, { "id": "pickup_047", "position": [6, 0, 6], "kind": "pickup", "item": "core.ammo_cells", "respawnSeconds": null }, { "id": "pickup_048", "position": [0, 0, -6], "kind": "pickup", "item": "core.powerup_damage", "respawnSeconds": null }, { "id": "spawn_049", "position": [-17.24, 0.05, 10.34], "kind": "spawn", "yaw": 2.11, "faction": "embers" }, { "id": "spawn_050", "position": [-16.92, 0.05, -10.56], "kind": "spawn", "yaw": 1.01, "faction": "embers" }, { "id": "spawn_051", "position": [-16.9, 0.05, -3.64], "kind": "spawn", "yaw": 1.36, "faction": "embers" }, { "id": "spawn_052", "position": [-10.04, 0.05, -4.48], "kind": "spawn", "yaw": 1.15, "faction": "embers" }, { "id": "flag_053", "position": [-17.88, 0.05, 3.46], "kind": "flag", "yaw": 1.76, "team": "embers" }, { "id": "spawn_054", "position": [17.4, 0.05, -10.26], "kind": "spawn", "yaw": -1.04, "faction": "tide" }, { "id": "spawn_055", "position": [17.08, 0.05, 10.74], "kind": "spawn", "yaw": -2.13, "faction": "tide" }, { "id": "spawn_056", "position": [17.06, 0.05, 3.22], "kind": "spawn", "yaw": -1.76, "faction": "tide" }, { "id": "spawn_057", "position": [10.08, 0.05, -2.84], "kind": "spawn", "yaw": -1.29, "faction": "tide" }, { "id": "flag_058", "position": [18.06, 0.05, -4.18], "kind": "flag", "yaw": -1.34, "team": "tide" }, { "id": "hill_059", "position": [-2.67, 0.05, -2.8], "kind": "hill", "radius": 5 }, { "id": "hill_060", "position": [-3.07, 0.05, 9.33], "kind": "hill", "radius": 5 }];
const factions = [];
const logic = { "variables": [], "timers": [], "objectives": [], "rules": [] };
const terrain = null;
const bounds = null;
const backdrop = null;
const physics = null;
const blood = null;
const teamSetup = { "sizes": [4, 4] };
const dependencies = [];
const skyward = {
  format,
  formatVersion,
  metadata,
  classicStructure,
  entities,
  factions,
  logic,
  terrain,
  bounds,
  backdrop,
  physics,
  blood,
  teamSetup,
  dependencies
};
export {
  backdrop,
  blood,
  bounds,
  classicStructure,
  skyward as default,
  dependencies,
  entities,
  factions,
  format,
  formatVersion,
  logic,
  metadata,
  physics,
  teamSetup,
  terrain
};
