const MOUNT_MODELS = ["turret_mg", "turret_rocket", "sentry", "sentry_arc", "speeder", "troop_buggy", "hauler", "skyfighter", "dropship", "tank", "gun_jeep", "armored_rover", "hover_bike", "gunship", "snow_sled", "troop_truck", "supply_buggy"];
const MOUNT_DEFS = {
  // model: The owner's toy machine gun on a tripod (Meshy, owned; content/guns.json, centred on its tripod), built 1.5 m long: a 0.57 m receiver and a 0.93 m barrel, its bore 0.55 m off the ground.
  // scale: Drawn 2.1 times its built size (owner, 2026-11-12: "the MG turret should be scaled up"; 2.4 from 2026-11-13, "chest height works"; 2.1 from 2026-11-14, owner's fixes list: at 2.4 the receiver's top, 1.54 m, stood level with the gunner's eye, 1.6 m, half a metre in front of it, so the gun hid the ground about 6 degrees under the crosshair, and drawn characters held it at upper-belly height). At 2.1, a hip carry: 3.15 m long (receiver 1.2 m, barrel 1.95 m), bore 1.16 m up, top of the receiver 1.35 m, the spade grips about 1.05 m up (a drawn character's hip), tripod feet 2.3 m apart; from the standing eye the ground shows from about 26 degrees under the crosshair (0.25 m under the eye, 0.5 m in front). At its built size its top was 0.64 m up, knee height, and it read as a toy.
  // half: The solid part at that size: the receiver and the pintle (1.58 m wide, 2 m long, 1.34 m tall: cover to a crouching player; a standing one's eye, 1.6 m, clears it). The barrel (to z 2.16) and the tripod's side feet (1.15 m either side) are outside it, like the Tank's barrel. The gunner's own rounds pass their turret's box (they leave from the eye, standing or ducked).
  // seats: The gunner stands 1.5 m behind the pintle, half a metre clear of the receiver's back (z -0.99). The seat doesn't move as the gun turns; in the gunner's own view the gun is drawn turning about where they stand, so it stays in front of them (client View.updateMounts), and is left out while they duck below its top (their eye would be behind the receiver).
  turret_mg: {
    id: "turret_mg",
    displayName: "Heavy MG Turret",
    kind: "turret",
    model: "guns/tripod_mg.glb",
    scale: 2.1,
    health: 400,
    half: [0.79, 0.67, 1],
    seats: [{ role: "gunner", label: "Gunner", offset: [0, 0, -1.5], weapon: "core.mount_mg", arc: 1.4 }],
    enterRadius: 3,
    respawnSeconds: 45,
    blast: { radius: 3, damage: 60 },
    blurb: "A heavy machine gun on a tripod: one gunner, a wide arc, overheats instead of reloading"
  },
  // model: A Meshy community cannon on a pedestal (CC0 per the owner; content/guns.json, centred on its pedestal).
  turret_rocket: {
    id: "turret_rocket",
    displayName: "Rocket Turret",
    kind: "turret",
    model: "guns/arc_cannon_turret.glb",
    health: 400,
    half: [0.6, 0.5, 0.6],
    seats: [{ role: "gunner", label: "Gunner", offset: [0, 0, -1.1], weapon: "core.mount_rockets", arc: 1.2 }],
    enterRadius: 2.4,
    respawnSeconds: 60,
    blast: { radius: 3.5, damage: 70 },
    blurb: "A rocket launcher on a pedestal: slow, heavy hitting, one gunner"
  },
  // model: The owner's Large Sentry Gun (Meshy, owned; content/guns.json, centred on its base).
  sentry: {
    id: "sentry",
    displayName: "Sentry Gun",
    kind: "sentry",
    model: "guns/sentry_turret.glb",
    health: 220,
    half: [0.5, 0.5, 0.5],
    seats: [],
    enterRadius: 0,
    respawnSeconds: 40,
    blast: { radius: 3, damage: 50 },
    sentry: { weapon: "core.sentry_gun", range: 30, turnRate: 2.4 },
    blurb: "Shoots enemies of its team on sight (any team: everyone). Destroy it and it comes back later"
  },
  // model: The Rocket Turret's cannon (Meshy community, CC0 per the owner), drawn in its own energy colour (glow).
  sentry_arc: {
    id: "sentry_arc",
    displayName: "Arc Turret",
    kind: "sentry",
    model: "guns/arc_cannon_turret.glb",
    health: 240,
    half: [0.6, 0.5, 0.6],
    seats: [],
    enterRadius: 0,
    respawnSeconds: 45,
    blast: { radius: 3, damage: 50 },
    sentry: {
      weapon: "core.sentry_arc",
      range: 22,
      turnRate: 2,
      arc: { windUpSeconds: 0.75, lockSeconds: 2, ventSeconds: 1.25 }
    },
    glow: "#8f7bff",
    blurb: "Winds up on an enemy it can see, then locks an energy arc onto them that jumps to one more. Break its line of sight to shake it off"
  },
  // model: Cyber Fang Mk III (Meshy Community, CC0; content/guns.json vehicles/cyber_fang.glb, 2026-11-10): a heavy hover bike, 4.0 m long, 2.2 m wide and 2.2 m tall over its front fairing. The Quaternius Striker it replaced is the fallback (vehicles/speeder.glb).
  // seats: Measured on the model: the saddle at z -0.7 to -0.9, 1.6-1.7 m up, behind the fairing (2.0-2.2 m); the passenger on the tail hump behind it (z -1.3, 1.9 m). Roles, the pilot's blasters and their arc unchanged. Both sit astride (2026-11-11: they stood knee-deep in the saddle): the pilot on the saddle 1.65 m up, the passenger on the tail hump 1.9 m up.
  // cockpitEye: Over the fairing, so the pilot sees the way ahead.
  // paint: Half strength (owner, 2026-11-17, "1a 2a"): every textured vehicle takes its team colour or a paint skin at 0.5, the tint mixed halfway to white, so its own colours stay readable under it (the full colour darkened these models about four times; the Snow Sled's grey read brown under ember orange).
  speeder: {
    id: "speeder",
    displayName: "Speeder",
    kind: "vehicle",
    model: "vehicles/cyber_fang.glb",
    paint: 0.5,
    fallback: "vehicles/speeder.glb",
    health: 300,
    half: [1.2, 0.65, 2.1],
    seats: [
      {
        role: "driver",
        label: "Pilot",
        offset: [0, 1.65, -0.8],
        weapon: "core.speeder_guns",
        arc: 0.35,
        seated: true,
        legDrop: 0.45,
        straddle: 0.3
      },
      { role: "passenger", label: "Passenger", offset: [0, 1.9, -1.3], seated: true, legDrop: 0.5, straddle: 0.3 }
    ],
    cockpitEye: [0, 2.45, -0.55],
    enterRadius: 3,
    respawnSeconds: 40,
    blast: { radius: 4, damage: 80 },
    vehicle: { maxSpeed: 24, reverseSpeed: 8, accel: 14, turnRate: 2.1, idleBrake: 16, hover: true, grip: 0.07, mass: 0.6 },
    blurb: "A hovering two-seater: the pilot fires twin blasters ahead, the passenger shoots their own gun"
  },
  // model: The owner's Tactical Off-Road Beast and its Rugged Off-Road Tire (Meshy Community, content/guns.json): a long tube-frame buggy with a roof gun, its hubs bare, so the tires go on at its hubs and it rides on them. It was the Buggy (id `buggy`) until 2026-11-11. Owner, 2026-11-13: it is the Troop Buggy, six aboard; the retired id `buggy` loads as this one (sim/mounts.ts RETIRED_MOUNTS) and the official maps' buggies were swapped to it in MapMaker.
  // half: Fitted across the tires (as the Gun Jeep's and Troop Truck's): the body is 1.8 m wide and 4.4 m long; the tires (0.42 m radius, 0.33 m wide: the tire model's own size, 0.41 by 0.32 m, a touch larger so each hub, 0.42 m up, has its tire on the ground) stand out to 1.17 m either side and 2.28 m behind the middle (the rear hubs at z -1.86). 1.48 m tall on 0.24 m of ride height (the standing riders' shoulders stand above it).
  // seats: Measured on the model (slices of its triangles, 2026-11-13): two rows of cushions 0.8 m up, 0.32 m either side of the middle (front row z 0.3, back row z -0.45; the front footwell 0.18 m under the cushion, the back one 0.28 m); the wheel on the left at z 0.75. Behind the back row's backrests (z -0.6 to -0.7) a third bench, its cushion 0.72 m up from z -0.65 to -1.05, under the roof frame's open bay between the cross bar at z -0.4 and the rear hoop at z -0.95 (the roof gun runs down the middle, |x| < 0.15). The two in the back row stand on that bench either side of the gun (x ±0.3, z -0.8), their shoulders out of the open roof like the Gun Jeep's hatch gunner. The roof gun is not manned.
  // cockpitEye: A seated head height, under the front roof bar (1.47 m at z 0.55), looking over the wheel and dash. Up close the driver sees an in-house cockpit instead of the body's own (client content/cockpits.ts).
  // rigid: Driving physics (docs/DRIVING_PHYSICS_PLAN.md; owner 2026-11-15: light, bouncy, easy to flip, grip that fails; then "really heavy"): a rigid chassis on these springs, the centre of mass 0.85 m up, gravity 0.85 of the players', tyre friction 1.05 times the load (0.75 of it kept while sliding, so it slides back down slopes past about 45 degrees once its speed runs out), the rear tyres looser at speed (`drift`), air control 12 and 8 rad/s², and tipped over it rolls back onto its wheels when the driver presses jump (after 0.3 s at rest), or on its own after 4 s empty.
  // vehicle: The Warthog feel: soft, long-travel springs (bouncy, leans out of turns), loose at speed so it powerslides; the suspension's contact points are the hubs (`wheels`, `hub` 0.42 m).
  // paint: Half strength (owner, 2026-11-17, "1a 2a"): every textured vehicle takes its team colour or a paint skin at 0.5, the tint mixed halfway to white, so its own colours stay readable under it (the full colour darkened these models about four times; the Snow Sled's grey read brown under ember orange).
  troop_buggy: {
    id: "troop_buggy",
    displayName: "Troop Buggy",
    kind: "vehicle",
    model: "vehicles/offroad_buggy.glb",
    paint: 0.5,
    rideHeight: 0.24,
    wheels: {
      model: "vehicles/offroad_tire.glb",
      radius: 0.42,
      width: 0.33,
      at: [[-1, 0.42, 1.74], [1, 0.42, 1.74], [-1, 0.42, -1.86], [1, 0.42, -1.86]]
    },
    health: 450,
    half: [1.17, 0.8, 2.28],
    seats: [
      { role: "driver", label: "Driver", offset: [-0.32, 0.8, 0.3], seated: true, legDrop: 0.18 },
      { role: "passenger", label: "Front passenger", offset: [0.32, 0.8, 0.3], seated: true, legDrop: 0.18 },
      { role: "passenger", label: "Back left", offset: [-0.32, 0.8, -0.45], seated: true, legDrop: 0.28 },
      { role: "passenger", label: "Back right", offset: [0.32, 0.8, -0.45], seated: true, legDrop: 0.28 },
      { role: "passenger", label: "Standing, back left", offset: [-0.3, 0.72, -0.8] },
      { role: "passenger", label: "Standing, back right", offset: [0.3, 0.72, -0.8] }
    ],
    cockpitEye: [-0.32, 1.36, 0.32],
    enterRadius: 3.2,
    respawnSeconds: 45,
    blast: { radius: 4.5, damage: 90 },
    vehicle: {
      maxSpeed: 18,
      reverseSpeed: 7,
      accel: 10,
      turnRate: 1.8,
      idleBrake: 12,
      grip: 0.22,
      mass: 1.4,
      drift: 0.55,
      suspension: {
        wheels: [[-1, 1.74], [1, 1.74], [-1, -1.86], [1, -1.86]],
        hub: 0.42,
        travel: 0.2,
        bump: 0.16,
        freq: 1.4,
        damping: 0.28,
        squat: 4e-3,
        lean: 45e-4,
        tumble: 1.4,
        land: 0.5,
        maxTilt: 0.45,
        steer: 0.6
      },
      rigid: {
        on: true,
        com: 0.85,
        grip: 1.05,
        slide: 0.75,
        corner: [9, 8],
        inertia: 0.7,
        airLevel: 4,
        airPitch: 12,
        airRoll: 8,
        rightAfter: [0.3, 4],
        launch: 2,
        rearSteer: 0.6,
        gravity: 0.85
      }
    },
    blurb: "Six aboard: a driver, a front passenger, two seated behind them and two standing in the back row, all five riders shooting their own weapons"
  },
  // model: Ironbound Voyager (Meshy Community, CC0; the owner's Drive, Meshy_AI_Ironbound_Voyager_1110213418_texture.glb; content/guns.json vehicles/ironbound_hauler.glb, 2026-11-11; owner: "ironbound voyager is our new hauler"): an armoured hover freighter, a closed tube of a hull 1.8 m wide and 2.2 m tall with a tapering nose, a railed deck on its back half and six engine nozzles at the tail; 6.8 m long, fitted to the box's length. The Dispatcher it replaced is the fallback (vehicles/hauler.glb).
  // half: Unchanged (the re-skin keeps handling): 3.2 m wide, so the hull and its side pods are inside it. The two thin fins amidships reach 2.76 m either side, outside the box: not solid, like the Tank's barrel.
  // seats: Measured on the model (slices of its triangles; the mount's frame is the model's plus the 0.35 m it hovers): the roof 2.45-2.55 m up, flat with low rails 0.85 m either side from z -2.4 to 0.2. The pilot sits in the nose (cushion 1.0 m, z 2.3), out of sight in the closed hull; the rocket gunner stands on the deck (z -0.9, a standing place: they can duck); the four passengers sit on the deck's edges facing out, two a side (z -0.2 and -1.7), legs down the hull's shoulder, like the Buggy's deck riders. Roles and the gunner's rockets unchanged.
  // cockpitEye: A seated head height in the nose. In your own cockpit view the nose's shell is cut away (client content/cockpits.ts, HAULER), so the pilot sees ahead.
  // paint: Half strength (owner, 2026-11-17, "1a 2a"): every textured vehicle takes its team colour or a paint skin at 0.5, the tint mixed halfway to white, so its own colours stay readable under it (the full colour darkened these models about four times; the Snow Sled's grey read brown under ember orange).
  hauler: {
    id: "hauler",
    displayName: "Hauler",
    kind: "vehicle",
    model: "vehicles/ironbound_hauler.glb",
    paint: 0.5,
    fallback: "vehicles/hauler.glb",
    health: 700,
    half: [1.6, 1, 3.4],
    seats: [
      { role: "driver", label: "Pilot", offset: [0, 1, 2.3], seated: true, legDrop: 0.4 },
      { role: "gunner", label: "Gunner", offset: [0, 2.47, -0.9], weapon: "core.mount_rockets" },
      {
        role: "passenger",
        label: "Deck, left front",
        offset: [-0.72, 2.47, -0.2],
        seated: true,
        facing: -1.5707963267948966,
        legDrop: 0.55
      },
      {
        role: "passenger",
        label: "Deck, right front",
        offset: [0.72, 2.47, -0.2],
        seated: true,
        facing: 1.5707963267948966,
        legDrop: 0.55
      },
      {
        role: "passenger",
        label: "Deck, left back",
        offset: [-0.72, 2.47, -1.7],
        seated: true,
        facing: -1.5707963267948966,
        legDrop: 0.55
      },
      {
        role: "passenger",
        label: "Deck, right back",
        offset: [0.72, 2.47, -1.7],
        seated: true,
        facing: 1.5707963267948966,
        legDrop: 0.55
      }
    ],
    enterRadius: 4,
    respawnSeconds: 60,
    blast: { radius: 5, damage: 100 },
    vehicle: { maxSpeed: 13, reverseSpeed: 5, accel: 6, turnRate: 1.1, idleBrake: 12, hover: true, grip: 0.05, mass: 3 },
    cockpitEye: [0, 1.85, 2.45],
    blurb: "A slow hovering transport for six: a pilot, a rocket gunner and four passengers"
  },
  // seats: The pilot sits in the cockpit (2026-11-11: they stood on the fuselage).
  // paint: Half strength (owner, 2026-11-17, "1a 2a"): every textured vehicle takes its team colour or a paint skin at 0.5, the tint mixed halfway to white, so its own colours stay readable under it (the full colour darkened these models about four times; the Snow Sled's grey read brown under ember orange).
  skyfighter: {
    id: "skyfighter",
    displayName: "Skyfighter",
    kind: "vehicle",
    model: "vehicles/skyfighter.glb",
    paint: 0.5,
    health: 280,
    half: [1.6, 0.8, 2.2],
    seats: [
      {
        role: "driver",
        label: "Pilot",
        offset: [0, 1.25, 0.3],
        weapon: "core.speeder_guns",
        arc: 0.3,
        seated: true,
        legDrop: 0.15
      }
    ],
    enterRadius: 3.2,
    respawnSeconds: 50,
    blast: { radius: 5, damage: 90 },
    vehicle: {
      maxSpeed: 28,
      reverseSpeed: 6,
      accel: 12,
      turnRate: 1.9,
      idleBrake: 10,
      hover: true,
      grip: 0.08,
      mass: 0.7,
      fly: { climb: 7, ceiling: 30 }
    },
    blurb: "A one-seat fighter that flies: jump to climb, crouch to dive; twin blasters ahead"
  },
  // model: Hover carrier (Meshy, owned: the owner's own model, owner 2026-11-16: "I made it on Meshy"; the owner's Drive, Meshy_AI_hover_carrier_topdown_1116164125_texture.glb; content/guns.json vehicles/hover_carrier.glb, 2026-11-16): an olive and white armoured hover carrier, 9.6 m long (the old box's length), 4.74 m wide and 2.38 m tall, built 10,000 triangles with a 2,479 one from 40 m and a 1024 px colour map. An open cockpit at the nose (one seat on the centre line behind a console), and behind its bulkhead an open sunken deck 6 m long between the hull's sides, a bench along each side of its back two-thirds (three cushions a side) and a rail over each side. The Quaternius Imperial it replaced is the fallback (vehicles/dropship.glb).
  // half: Fitted to the hull (2026-11-16; measured on the model, slices of its triangles; the mount's frame is the model's plus the 0.35 m it hovers): 4.7 m wide (the box was 4.0), 9.6 m long (unchanged), and up to the hull's sides, 1.7 m (unchanged). Over the box: the side rails (to 2.4 m, thin bars) and the cockpit's shell and bulkhead (2.2-2.7 m), not solid, like the Hauler's fins. The deck inside is open: its floor is 0.65 m up, so a rider is inside the box, and shots reach riders through the open hull (openHull) as on any open vehicle.
  // seats: Measured on the model: the cockpit's seat on the centre line, its cushion 1.5 m up at z 2.65 (the backrest behind it to 2.7 m at z 2.0-2.4, the footwell 1.05 m up at z 3.0-3.4, the console to 2.1 m at z 3.8-4.4). The deck's floor 0.65 m up from z 1.75 back to -4.3, between the hull's sides at x ±2.0 (1.65 m up, rails to 2.4); each bench from z -0.2 to -4.0, its front edge at x ±1.0, its cushion 1.2 m up and its backrest to 1.56 m at x ±1.6. The pilot sits in the cockpit (legDrop the default 0.45 to the footwell). The door gunner stands on the deck's open front (z 0.8), eye 2.25 m up: over the sides (1.65) and the tailgate (2.34), and can duck under them; the cockpit's bulkhead (2.7 m) hides a narrow wedge dead ahead, which the pilot's view covers. The four riders sit on the benches facing in (backs to the hull), each on an end cushion (x ±1.3, z -1.0 and -3.0: the bench's three cushions run from z -0.25 to -3.75, the end ones centred at -0.83 and -3.17), feet toward the floor 0.55 m below. Checked 2026-11-17 on the drawn model in the game (rays down at each rider's hips): the cushions' tops are 1.24-1.26 m up and the floor 0.74 m in the drawn frame; the seated hips ride 0.07-0.17 m over the cushion (the hip joint sits that far inside the body, as on the buggy's seats), so the places stay at 1.2 m with legDrop 0.55 (1.25 put the hips 0.12-0.22 over it). What read as standing: a rider is drawn facing its aim with its hips turned back to the seat at most the waist's 77 degrees, so one looking along the hull or out over the side had its legs swung off the cushion; it is now drawn turned no further from its seat's way than the waist turns (riderPlacement.ts seatDrawnYaw), so its legs stay on the cushion. Their seated eyes (2.2 m) clear the sides. Roles, the gun and its all-round arc unchanged. They stood on the old model's flat top.
  // enterRadius: 4.5 m, unchanged: the hull reach (sim/mounts.ts enterReach, ENTER_HULL_REACH) lets a player in from anywhere along its sides, nose and tail; the wider hull (2.35 m a side) is inside the radius at its middle.
  // cockpitEye: A seated head height over the cockpit's cushion (2.45 m up, a little forward): over the console (2.1 m) and between the cockpit's side pods (2.2-2.5 m); the nose is low in the view.
  // paint: Half strength (2026-11-17; owner's screenshot of a team-owned Dropship, "looks broken"): the full team colour multiplied over the model's olive and white turned the olive near black and the white into flat team colour (Shingle Point's blue: a dark, black and blue box from above). At 0.5 the olive and white stay and the team colour reads as a cast over them; the open deck and benches seen from above are the model's own (an open carrier, no roof).
  dropship: {
    id: "dropship",
    displayName: "Dropship",
    kind: "vehicle",
    model: "vehicles/hover_carrier.glb",
    fallback: "vehicles/dropship.glb",
    paint: 0.5,
    health: 750,
    half: [2.35, 0.85, 4.8],
    seats: [
      { role: "driver", label: "Pilot", offset: [0, 1.5, 2.65], seated: true },
      { role: "gunner", label: "Gunner", offset: [0, 0.65, 0.8], weapon: "core.mount_mg" },
      {
        role: "passenger",
        label: "Left front",
        offset: [-1.3, 1.2, -1],
        facing: 1.5707963267948966,
        seated: true,
        legDrop: 0.55
      },
      {
        role: "passenger",
        label: "Right front",
        offset: [1.3, 1.2, -1],
        facing: -1.5707963267948966,
        seated: true,
        legDrop: 0.55
      },
      {
        role: "passenger",
        label: "Left back",
        offset: [-1.3, 1.2, -3],
        facing: 1.5707963267948966,
        seated: true,
        legDrop: 0.55
      },
      {
        role: "passenger",
        label: "Right back",
        offset: [1.3, 1.2, -3],
        facing: -1.5707963267948966,
        seated: true,
        legDrop: 0.55
      }
    ],
    enterRadius: 4.5,
    respawnSeconds: 70,
    blast: { radius: 6, damage: 110 },
    vehicle: {
      maxSpeed: 15,
      reverseSpeed: 5,
      accel: 5,
      turnRate: 0.9,
      idleBrake: 6,
      hover: true,
      grip: 0.05,
      mass: 3.5,
      fly: { climb: 4, ceiling: 25 }
    },
    cockpitEye: [0, 2.45, 2.75],
    blurb: "A flying troop carrier for six, the hover carrier: a pilot in the open cockpit, a door gunner on the deck and four on its benches"
  },
  // model: The owner's WWII tank (Meshy, owned; content/guns.json vehicles/tank_wwii.glb, 2026-11-05): hull 6.12 m long, 2.93 m wide, deck 2.0 m and turret roof 3.05 m up; the barrel reaches 1.15 m past the box's front (not solid, as before). The box (half [1.47, 1, 3.06], 2026-11-05) is fitted to the hull: 2.94 m wide over the tracks (was 4.2 m, about 0.6 m of it each side beside the tracks, where shots and bodies stopped on air), 6.12 m long (was 6 m) and up to the deck (2 m); the turret (1.84 m wide, inside the hull's footprint) sits on top of it, not solid, as before (one box: raised to the turret roof it would put an invisible roof over the whole deck). The Quaternius tank it replaced is the fallback (vehicles/tank.glb).
  // seats: Moved onto the new model, roles, weapons and arcs unchanged: the driver from the deck under the new turret to the front left of the deck (feet 1.95 m); both gunners up 0.15 m onto the turret roof, the roof gun from beside the roof (x 0.9) onto it. The crew ride in their hatches (2026-11-11: they stood on the deck and the turret roof, whole): each sits with the hips 0.4-0.45 m under the plate, head and shoulders out.
  // cockpitEye: The driver's hatch, front left of the deck, over the glacis (was the commander's hatch on the old turret).
  // armour: Tanks (owner, 2026-11-07): armour plate (surface armor: rounds stop on it and spark, nothing goes through), bullets do a tenth of their damage (the roof MG's 11 a round does 1.1: about 70 s of fire alone to kill it), blasts and shells 1.25 times theirs (rocket 40 + 120: about 6 rockets; the cannon's 60 + 150: 5 shells; a frag grenade 100: 10), melee nothing. Sealed: the crew can't be shot, blasted or struck from outside; when it is destroyed everyone still inside dies with it.
  // ammo: The cannon carries 10 shells (5 kill another tank), one back every 15 s (empty to full in 150 s), all back when the crewed tank drives over an Ammo Box (`ammo.pickups`: the general core.ammo only, owner 2026-11-08; Light, Rifle, Shells and Sniper rounds and the rest no longer refill it; refill over time owner-approved, 2026-11-07). With the cannon seat empty the driver fires it (driverFires): a crew of one can fight (owner kept it, 2026-11-08). The roof gun runs on heat, as every mounted gun.
  // pivot: Tracks (2026-11-07): it turns on the spot at 0.8 rad/s (a half turn in 4 s), fading out by 5 m/s: out of a dead end without a three-point turn, and a crew holding still can swing the gun onto a target.
  // bailHealth: Bots get out under a quarter of its health (300 of 1200: under two rockets left), not the 0.3 of other vehicles: inside is safe until it blows. It catches fire under 0.15 and blows 5 s later.
  // turret: Owner, 2026-11-11: with a gunner in the cannon seat the turret turns the full circle, at 1.2 rad/s (a half turn in 2.6 s, a quarter in 1.3: faster than the hull pivots, 0.8, slow enough that someone on foot can get round behind it), the short way round, and the cannon holds its shot until the barrel is within 3 degrees of the gunner's aim (trigger held, it fires as the barrel arrives), so a shell always goes where the gunner looks. A driver alone working the cannon (driverFires) keeps 0.6 rad either side of the hull (`driverArc`): they steer by where they look, and one player does not get the whole tank. The barrel pitches with the aim (drawn within -0.17..0.35 rad); the roof gun does not turn the turret. Shots leave from the gunner's eye, as for every mounted weapon.
  // paint: Half strength (owner, 2026-11-17, "1a 2a"): every textured vehicle takes its team colour or a paint skin at 0.5, the tint mixed halfway to white, so its own colours stay readable under it (the full colour darkened these models about four times; the Snow Sled's grey read brown under ember orange).
  tank: {
    id: "tank",
    displayName: "Tank",
    kind: "vehicle",
    model: "vehicles/tank_wwii.glb",
    paint: 0.5,
    fallback: "vehicles/tank.glb",
    health: 1200,
    half: [1.47, 1, 3.06],
    seats: [
      { role: "driver", label: "Driver", offset: [-0.6, 1.55, 1.8], seated: true, legDrop: 0.4 },
      {
        role: "gunner",
        label: "Cannon",
        offset: [-0.3, 2.6, -0.3],
        weapon: "core.tank_cannon",
        ammo: { max: 10, refillSeconds: 15, pickups: ["core.ammo"] },
        driverFires: true,
        driverArc: 0.6,
        seated: true,
        legDrop: 0.4
      },
      {
        role: "gunner",
        label: "Roof gun",
        offset: [0.4, 2.6, 0.1],
        weapon: "core.mount_mg",
        seated: true,
        legDrop: 0.4
      }
    ],
    enterRadius: 4,
    respawnSeconds: 75,
    blast: { radius: 6, damage: 120 },
    armour: { surface: "armor", sealed: true, bullets: 0.1, blasts: 1.25, melee: 0 },
    bailHealth: 0.25,
    vehicle: {
      maxSpeed: 11,
      reverseSpeed: 5,
      accel: 5,
      turnRate: 1,
      idleBrake: 10,
      grip: 0.45,
      mass: 6,
      pivot: 0.8,
      routeFit: 0.8
    },
    cockpitEye: [-0.6, 3.35, 1.95],
    turret: { seat: 1, pitch: [-0.17, 0.35], traverse: 1.2 },
    blurb: "A heavy tank for three: a driver, a cannon gunner whose turret turns all the way round, and a roof machine gun"
  },
  // model: Recon Trike (Meshy Community, CC0; content/guns.json vehicles/recon_jeep.glb, 2026-11-10): a Warthog-style four-wheeler with a pintle machine gun on the roll cage over the cab and an open bed behind. It rides on the owner's Rugged Off-Road Tire (vehicles/offroad_tire.glb), one at each hub (2026-11-12): the body's own tires are cut out of it and dropped (guns.json `parts`, `drop`), since cut out as parts they took bodywork with them and spun off their axles. Hubs and size measured on the body's old tires: 0.56 m radius, 0.56 m wide, hubs 0.56 m up at x ±1.12, z 1.58 and -1.63; the body's lowest point left is 0.327 m up (`rideHeight`). The Car Kit pickup it replaced is the fallback (vehicles/gun_jeep.glb).
  // half: Fitted across the tires (2026-11-11, as the Troop Truck's): 2.9 m wide, so walls stop the tires where they are drawn and rounds that hit a tire hit the jeep. Length and height unchanged: the model is 4.4 m long and 2.44 m tall at the gun; its body is about 2.2 m wide and its tires stand out to 2.88 m.
  // seats: Measured on the model (slices of its triangles): two cab seats with cushions 0.92 m up at z -0.05 (backrests at z -0.3, the floor 0.7 m up under the dash); the gun's ring on the cage roof at z 0.3, 2.3 m up, so the gunner stands behind its breech on the console between the cab and the bed (feet 1.05 m), shoulders out of the roof like a hatch gunner; the bed (floor 0.7 m) runs from z -1.2 to -2.0 between walls 1.1 m high at x ±0.9, where the two rail riders sit facing out. Roles, weapon and arcs unchanged. Owner, 2026-11-13: the Gun Buggy (it was called the Gun Jeep; its id stays `gun_jeep`) seats three, the driver and passenger in the cab and the gunner standing at the roof gun; the two rail riders on the bed are gone.
  // cockpitEye: A seated head height over the driver's cushion, under the cage roof (2.0 m).
  // vehicle: Stiffer springs than the buggy's: a pickup. The suspension's contact points and hub height are unchanged (the handling is); the tires are drawn at this body's hubs (`wheels.at`), each riding the nearest contact point's spring.
  // paint: Half strength (owner, 2026-11-17, "1a 2a"): every textured vehicle takes its team colour or a paint skin at 0.5, the tint mixed halfway to white, so its own colours stay readable under it (the full colour darkened these models about four times; the Snow Sled's grey read brown under ember orange).
  gun_jeep: {
    id: "gun_jeep",
    displayName: "Gun Buggy",
    kind: "vehicle",
    model: "vehicles/recon_jeep.glb",
    paint: 0.5,
    fallback: "vehicles/gun_jeep.glb",
    rideHeight: 0.327,
    wheels: {
      model: "vehicles/offroad_tire.glb",
      radius: 0.56,
      width: 0.56,
      at: [[-1.12, 0.56, 1.58], [1.12, 0.56, 1.58], [-1.12, 0.56, -1.63], [1.12, 0.56, -1.63]]
    },
    health: 380,
    half: [1.45, 0.95, 2.2],
    seats: [
      { role: "driver", label: "Driver", offset: [-0.4, 0.92, -0.05], seated: true, legDrop: 0.25 },
      { role: "gunner", label: "Roof gun", offset: [0, 1.05, -0.45], weapon: "core.mount_mg" },
      { role: "passenger", label: "Passenger", offset: [0.4, 0.92, -0.05], seated: true, legDrop: 0.25 }
    ],
    cockpitEye: [-0.4, 1.82, 0.2],
    enterRadius: 3.2,
    respawnSeconds: 40,
    blast: { radius: 4.5, damage: 85 },
    vehicle: {
      maxSpeed: 21,
      reverseSpeed: 8,
      accel: 12,
      turnRate: 2,
      idleBrake: 14,
      grip: 0.26,
      mass: 1.1,
      drift: 0.4,
      suspension: {
        wheels: [[-0.63, 1.32], [0.63, 1.32], [-0.63, -1.1], [0.63, -1.1]],
        hub: 0.45,
        travel: 0.16,
        bump: 0.13,
        freq: 1.8,
        damping: 0.38,
        squat: 28e-4,
        lean: 38e-4,
        tumble: 1.2,
        land: 0.45,
        maxTilt: 0.4,
        steer: 0.45
      }
    },
    blurb: "A light four-wheeler with a machine gun on the roof: a seated driver, a seated passenger with their own weapon and a standing gunner who fires all round"
  },
  // model: Dust Runner (Meshy Community, CC0; content/guns.json vehicles/dust_runner.glb, 2026-11-10): a closed two-door off-roader with a roof rack, 5.3 m long, 2.56 m wide and 2.57 m tall, fitted to the box. It rides on the owner's Rugged Off-Road Tire (vehicles/offroad_tire.glb), one at each hub (2026-11-12): the body's own tires, which were part of its one mesh and never turned, are cut out of it and dropped (guns.json `parts`, `drop`). Hubs and size measured on them: 0.53 m radius, 0.42 m wide, hubs 0.53 m up at x ±1.04, z 1.675 and -1.3; the body's lowest point left is 0.373 m up (`rideHeight`). The Car Kit delivery truck it replaced is the fallback (vehicles/armored_rover.glb).
  // seats: Measured on the model: the cab floor 0.7 m up from z 0.4 back to the tailgate, the windscreen at z 0.6-0.9, the roof and its rack 2.4-2.5 m up from z 0.6 to -2.2. The driver moves back from the old truck's cab (z 1.5, now the hood) to the front seat (z 0.05); the gunners stand on the rack at its front and back ends. Roles, weapons and arcs unchanged. The three inside sit (2026-11-11: standing on the floor their heads came out through the roof, 2.5 m): cushions 1.02 m up, the driver on the left front seat, the two passengers on a bench against the panel behind the front seats (the in-house cockpit draws the seats and the bench, client content/cockpits.ts). Owner, 2026-11-13: seven places: the driver and a front passenger (the right front seat, the driver's mirrored), the two on the bench behind, the rear gunner (the front gun is gone) and two hanging on the outside, one each side, standing on the sill beside the doors (x ±1.18, just outside the door panels at ±1.06, z 0.2 between the door pillars at z 0.98 and -0.55, feet 0.8 m up) facing out. Owner, 2026-11-13 (the rear gunner stood high on the rack): he stands inside at the rear gun like a hatch gunner (feet 1.35 m up, his shoulders out of the roof at 2.4-2.5 m, as the Gun Buggy's gunner), not on the rack; arc and facing unchanged.
  // cockpitEye: A seated head height in the driver's seat, under the roof, behind the windscreen.
  // vehicle: Speeds, turn, grip and mass unchanged. Suspension added 2026-11-12 so its tires steer and ride springs (a vehicle without it only rolls them): the Troop Truck's stiff truck springs (which were derived from this vehicle), on this body's four hubs. On level ground it drives as before; with a wheel off the ground (a crest, a kerb) it now grips less, as every sprung vehicle does.
  // paint: Half strength (owner, 2026-11-17, "1a 2a"): every textured vehicle takes its team colour or a paint skin at 0.5, the tint mixed halfway to white, so its own colours stay readable under it (the full colour darkened these models about four times; the Snow Sled's grey read brown under ember orange).
  armored_rover: {
    id: "armored_rover",
    displayName: "Armored Rover",
    kind: "vehicle",
    model: "vehicles/dust_runner.glb",
    paint: 0.5,
    fallback: "vehicles/armored_rover.glb",
    rideHeight: 0.373,
    wheels: {
      model: "vehicles/offroad_tire.glb",
      radius: 0.53,
      width: 0.42,
      at: [[-1.04, 0.53, 1.675], [1.04, 0.53, 1.675], [-1.04, 0.53, -1.3], [1.04, 0.53, -1.3]]
    },
    health: 900,
    half: [1.25, 1.2, 2.65],
    seats: [
      { role: "driver", label: "Driver", offset: [-0.45, 1.02, 0.05], seated: true, legDrop: 0.3 },
      { role: "passenger", label: "Front passenger", offset: [0.45, 1.02, 0.05], seated: true, legDrop: 0.3 },
      {
        role: "gunner",
        label: "Rear gun",
        offset: [0, 1.35, -1.9],
        weapon: "core.mount_mg",
        arc: 1.6,
        facing: 3.141592653589793
      },
      { role: "passenger", label: "Left bench", offset: [-0.6, 1.02, -0.72], seated: true, legDrop: 0.3 },
      { role: "passenger", label: "Right bench", offset: [0.6, 1.02, -0.72], seated: true, legDrop: 0.3 },
      { role: "passenger", label: "Hanging on, left side", offset: [-1.18, 0.8, 0.2], facing: -1.5707963267948966 },
      { role: "passenger", label: "Hanging on, right side", offset: [1.18, 0.8, 0.2], facing: 1.5707963267948966 }
    ],
    cockpitEye: [-0.45, 1.85, 0.2],
    enterRadius: 3.8,
    respawnSeconds: 60,
    blast: { radius: 5.5, damage: 110 },
    vehicle: {
      maxSpeed: 14,
      reverseSpeed: 6,
      accel: 7,
      turnRate: 1.25,
      idleBrake: 10,
      grip: 0.38,
      mass: 3.6,
      suspension: {
        wheels: [[-1.04, 1.675], [1.04, 1.675], [-1.04, -1.3], [1.04, -1.3]],
        hub: 0.53,
        travel: 0.14,
        bump: 0.11,
        freq: 1.9,
        damping: 0.45,
        squat: 2e-3,
        lean: 25e-4,
        tumble: 0.8,
        land: 0.4,
        maxTilt: 0.3,
        steer: 0.4
      }
    },
    blurb: "A heavy armoured truck for seven: a driver, a front passenger and two on the bench behind them, a rear machine gunner on the roof and two riders hanging on its sides, all but the driver and gunner shooting their own weapons"
  },
  // model: TNR 1017 (Meshy Community, CC0; content/guns.json vehicles/tnr_hover_bike.glb, 2026-11-10): a one-seat hover bike with handlebars, stub wings and twin thrusters, 3.0 m long. Its wings stand 0.16 m out of the box either side (not solid). The Space Kit speeder it replaced is the fallback (vehicles/hover_bike.glb).
  // seats: In the saddle (measured on the model: the saddle dips to 1.0-1.1 m at z 0.1-0.5, the tank ahead of it 1.4 m): the nose (+Z) leads and the twin thrusters trail. The rider sits astride the saddle (2026-11-11: they stood on it), thighs turned out either side.
  // cockpitEye: A seated head height over the saddle, so the nose shows below the view (the default stood a head higher).
  // paint: Half strength (owner, 2026-11-17, "1a 2a"): every textured vehicle takes its team colour or a paint skin at 0.5, the tint mixed halfway to white, so its own colours stay readable under it (the full colour darkened these models about four times; the Snow Sled's grey read brown under ember orange).
  hover_bike: {
    id: "hover_bike",
    displayName: "Hover Bike",
    kind: "vehicle",
    model: "vehicles/tnr_hover_bike.glb",
    paint: 0.5,
    fallback: "vehicles/hover_bike.glb",
    health: 170,
    half: [0.9, 0.5, 1.5],
    seats: [{ role: "driver", label: "Rider", offset: [0, 1.05, 0.25], seated: true, legDrop: 0.4, straddle: 0.28 }],
    cockpitEye: [0, 1.75, 0.3],
    enterRadius: 2.6,
    respawnSeconds: 30,
    blast: { radius: 3.5, damage: 70 },
    vehicle: { maxSpeed: 31, reverseSpeed: 8, accel: 18, turnRate: 2.4, idleBrake: 22, hover: true, grip: 0.1, mass: 0.35 },
    blurb: "The fastest thing on the map: one rider, no gun, drifts like a hovercraft"
  },
  // model: Sky Cruiser (Meshy Community, CC0; the owner's Drive, Meshy_AI_Sky_Cruiser_1108121108_texture.glb; content/guns.json vehicles/sky_cruiser.glb, 2026-11-12): a red and white hover craft, 8.6 m long, with a blunt nose (a scooped hood over a bumper), a closed cab behind it, a door standing open on each side over a wide step board, and a caged engine deck at the tail. One closed shell: the cab has no inside, and each door opening is an alcove 0.8 m deep with a bench painted on its back wall. It replaced the Space Kit cargo craft (vehicles/gunship.glb), which this vehicle no longer names.
  // half: Fitted to the hull (2026-11-12; measured on the model, slices of its triangles; the mount's frame is the model's plus the 0.35 m it hovers): the hull is 4.2 m wide at its sills and front pods (the box was 4.8 m), the cab's roof 2.9-3.0 m up (the box was 2.4 m), 8.6 m long (unchanged). The step boards under the doors reach 3.0 m either side and the tail's cage 3.45 m up, outside the box: not solid, like the Hauler's fins. It hovers the class's 0.35 m, like the Speeder and the Hauler. The chase camera's distance and height come from this box (11.6 m back, was 11.3).
  // seats: Measured on the model: the cab's shell runs from z 1.2 to 3.0, its bottom 1.2 m up and its roof 2.6-2.65 m, 2.4 m wide; each door alcove from z -1.16 (the engine pod) to 0.93 (the open door), its sill 1.26 m up from x 1.2 to 1.8, its back wall at x 0.95, the roof's overhang 2.87 m up (1.6 m of headroom: a standing rider's head would go through it), the step board 0.93 m up from x 1.9 to 3.0. The pilot sits in the cab (cushion 1.55 m, z 1.9), out of sight in the closed shell like the Hauler's. Each door gunner sits on the sill's edge facing out (x 1.7, the alcove's middle), feet on the step board 0.33 m below, head 0.6 m under the overhang; at their eye's height (2.26 m) the open door and the engine pod stand clear of the gun's whole arc (the door's lower half shows beside the view at the arc's forward edge). Roles, guns and arcs unchanged. They stood on the old model's roof; seated, they no longer duck, and like every seated rider their rounds pass through their own craft.
  // cockpitEye: A seated head height in the cab (0.2 m under its roof, the windscreen 0.8 m ahead). The shell around the eye is not drawn in the cockpit view (its faces look away from it), so the pilot sees ahead over the hood's scoop and its two fins, low in the view; no cut needed in client content/cockpits.ts.
  // paint: Half strength (owner, 2026-11-17, "1a 2a"): every textured vehicle takes its team colour or a paint skin at 0.5, the tint mixed halfway to white, so its own colours stay readable under it (the full colour darkened these models about four times; the Snow Sled's grey read brown under ember orange).
  gunship: {
    id: "gunship",
    displayName: "Gunship",
    kind: "vehicle",
    model: "vehicles/sky_cruiser.glb",
    paint: 0.5,
    fallback: "vehicles/gunship.glb",
    health: 950,
    half: [2.1, 1.5, 4.3],
    seats: [
      {
        role: "driver",
        label: "Pilot",
        offset: [0, 1.55, 1.9],
        weapon: "core.speeder_guns",
        arc: 0.3,
        seated: true,
        legDrop: 0.35
      },
      {
        role: "gunner",
        label: "Left door gun",
        offset: [-1.7, 1.26, -0.27],
        weapon: "core.mount_mg",
        arc: 1.25,
        facing: -1.5707963267948966,
        seated: true,
        legDrop: 0.33
      },
      {
        role: "gunner",
        label: "Right door gun",
        offset: [1.7, 1.26, -0.27],
        weapon: "core.mount_mg",
        arc: 1.25,
        facing: 1.5707963267948966,
        seated: true,
        legDrop: 0.33
      }
    ],
    enterRadius: 4.5,
    respawnSeconds: 80,
    blast: { radius: 6, damage: 120 },
    vehicle: {
      maxSpeed: 17,
      reverseSpeed: 6,
      accel: 6,
      turnRate: 1.1,
      idleBrake: 6,
      hover: true,
      grip: 0.06,
      mass: 3,
      fly: { climb: 5, ceiling: 30 }
    },
    cockpitEye: [0, 2.35, 2.3],
    blurb: "A flying gunship, the Sky Cruiser (the dropship's flight model): the pilot fires blasters ahead, two door gunners cover the sides"
  },
  // model: "Snowmobile" by roygbpjyt (Meshy Community, CC0; content/guns.json pack meshy-community-snowmobile): 3.0 m long, 1.31 m across the skis, 1.15 m to the top of the windscreen, skis ahead (+Z) and the track behind. It replaced the Kenney Holiday Kit long sled on 2026-11-04.
  // half: The body is 3.0 m long and 1.31 m wide at the skis (0.72 m along the seat and track); the box stops at 1.1 m, just under the windscreen's top (1.15 m).
  // seats: Measured on the model (top-down height map of the built mesh): one long saddle from z -0.2 to -1.3, 0.55 m up where the driver sits and rising to 0.7 m at the back; the handlebars across at z -0.1, 1.1 m up; running boards 0.43 m up either side of the tunnel and footwells 0.36 m up at z 0 to 0.1. Both riders sit astride (`straddle`: thighs turned out either side of the saddle, 0.25-0.3 rad, enough for the knees to clear the side panels without splaying past the running boards), the driver's hips at z -0.55, the passenger's behind at z -1.02 on the rise. A small `legDrop` (0.1, 0.14) bends the shins forward so the driver's feet rest in the footwells under the front of the hood (0.36 m up, z 0 to 0.1) instead of hanging past the running boards. Tuned by eye on Frost Basin.
  // cockpitEye: A seated head height over the driver's hips (0.86 m above the saddle), just behind and above the handlebars, looking over the windscreen.
  // vehicle: Handling unchanged from the Kenney sled: the new model is 0.2 m longer and 0.4 m narrower, which only changes the collision box.
  // paint: Half strength (owner, 2026-11-17, "1a 2a"): every textured vehicle takes its team colour or a paint skin at 0.5, the tint mixed halfway to white, so its own colours stay readable under it (the full colour darkened these models about four times; the Snow Sled's grey read brown under ember orange).
  snow_sled: {
    id: "snow_sled",
    displayName: "Snow Sled",
    kind: "vehicle",
    model: "vehicles/snowmobile.glb",
    paint: 0.5,
    health: 200,
    half: [0.66, 0.55, 1.5],
    seats: [
      { role: "driver", label: "Driver", offset: [0, 0.56, -0.55], seated: true, legDrop: 0.1, straddle: 0.25 },
      { role: "passenger", label: "Passenger", offset: [0, 0.6, -1.02], seated: true, legDrop: 0.14, straddle: 0.3 }
    ],
    cockpitEye: [0, 1.42, -0.42],
    enterRadius: 2.8,
    respawnSeconds: 30,
    blast: { radius: 3.5, damage: 60 },
    vehicle: { maxSpeed: 23, reverseSpeed: 5, accel: 13, turnRate: 2, idleBrake: 16, hover: true, grip: 0.12, mass: 0.45 },
    rideHeight: 0,
    blurb: "A two-seat snowmobile that skims over snow (hover handling): a driver and a passenger with their own gun"
  },
  // model: Ironclad Vanguard (Meshy Community, CC0; the owner's Drive, Meshy_AI_Ironclad_Vanguard_1111000212_texture.glb; content/guns.json vehicles/troop_truck.glb, 2026-11-11): an armoured three-axle army truck, a closed cab ahead of an open flatbed, 5.6 m long, 2.79 m wide over the tires and 2.54 m tall. It rides on six of the owner's Rugged Off-Road Tire (vehicles/offroad_tire.glb) (2026-11-12): the body's own tires are cut out of it and dropped (guns.json `parts`, `drop`), since cut out as parts they took the fenders with them and spun off their axles. They spin, the front pair steers, and each rides a spring. Size and hubs measured on the body's old tires: about 0.6 m radius (the buggy's are 0.5) and 0.5 m wide, hubs 0.6 m up at x ±0.97, z 1.41, -0.70 and -1.83. The old middle and rear tires ran into each other (1.13 m between hubs, 1.2 m tires, one mesh), so the separate ones stand 4.5 cm further apart each (z -0.655 and -1.875: 2 cm between them) under the same long fender. The body's lowest point left is 0.354 m up (`rideHeight`).
  // half: Fitted to the whole truck, tires included (owner, 2026-11-11): 2.8 × 2.54 × 5.6 m.
  // seats: Measured on the model (slices of its triangles): the cab, a closed shell (no seats of its own), from z 0.3 to the windscreen at 2.3, roof 2.3-2.5 m up; the two in it sit on cushions 1.2 m up at z 1.1, 0.45 m either side. The flatbed is 1.6 m up from z -0.1 to the tail at -2.8, 2.4 m wide, open overhead; four riders stand on it two by two (x ±0.55, z -0.9 and -2.0), like the Buggy's deck riders. No mounted gun.
  // cockpitEye: A seated head height in the driver's seat, under the cab roof, behind the windscreen.
  // vehicle: Wheeled heavy, from the Armored Rover (14 m/s, accel 7, turn 1.25, grip 0.38, mass 3.6): a little quicker (16 m/s, accel 8.5, turn 1.4), still heavy and grippy (grip 0.36, mass 3: it rams like the heavies and loses little in a crash); stiff truck springs on six wheels, barely loose at speed (drift 0.15). The suspension's contact points and hub height are unchanged; the rear two pairs of tires are drawn 4.5 cm off theirs (see model).
  // paint: Half strength (owner, 2026-11-17, "1a 2a"): every textured vehicle takes its team colour or a paint skin at 0.5, the tint mixed halfway to white, so its own colours stay readable under it (the full colour darkened these models about four times; the Snow Sled's grey read brown under ember orange).
  troop_truck: {
    id: "troop_truck",
    displayName: "Troop Truck",
    kind: "vehicle",
    model: "vehicles/troop_truck.glb",
    paint: 0.5,
    rideHeight: 0.354,
    wheels: {
      model: "vehicles/offroad_tire.glb",
      radius: 0.6,
      width: 0.5,
      at: [
        [-0.97, 0.6, 1.41],
        [0.97, 0.6, 1.41],
        [-0.97, 0.6, -0.655],
        [0.97, 0.6, -0.655],
        [-0.97, 0.6, -1.875],
        [0.97, 0.6, -1.875]
      ]
    },
    health: 700,
    half: [1.4, 1.27, 2.8],
    seats: [
      { role: "driver", label: "Driver", offset: [-0.45, 1.2, 1.1], seated: true, legDrop: 0.4 },
      { role: "passenger", label: "Cab passenger", offset: [0.45, 1.2, 1.1], seated: true, legDrop: 0.4 },
      { role: "passenger", label: "Bed, front left", offset: [-0.55, 1.62, -0.9] },
      { role: "passenger", label: "Bed, front right", offset: [0.55, 1.62, -0.9] },
      { role: "passenger", label: "Bed, back left", offset: [-0.55, 1.62, -2] },
      { role: "passenger", label: "Bed, back right", offset: [0.55, 1.62, -2] }
    ],
    cockpitEye: [-0.45, 2.02, 1.3],
    enterRadius: 3.8,
    respawnSeconds: 50,
    blast: { radius: 5, damage: 100 },
    vehicle: {
      maxSpeed: 16,
      reverseSpeed: 6.5,
      accel: 8.5,
      turnRate: 1.4,
      idleBrake: 11,
      grip: 0.36,
      mass: 3,
      drift: 0.15,
      suspension: {
        wheels: [[-0.98, 1.4], [0.98, 1.4], [-0.98, -0.72], [0.98, -0.72], [-0.98, -1.82], [0.98, -1.82]],
        hub: 0.6,
        travel: 0.14,
        bump: 0.11,
        freq: 1.9,
        damping: 0.45,
        squat: 2e-3,
        lean: 25e-4,
        tumble: 0.8,
        land: 0.4,
        maxTilt: 0.3,
        steer: 0.4
      }
    },
    blurb: "A six-wheeled troop carrier for six: a driver and a passenger in the cab, four standing on the flatbed, every rider shooting their own weapon"
  },
  // model: A Meshy Community sci-fi buggy (Meshy_AI__1108120754, CC0; content/guns.json vehicles/sixer_buggy.glb, 2026-11-11): a tube-frame four-wheeler with a cage over the cabin and an open deck behind it. It rides on the owner's Rugged Off-Road Tire (vehicles/offroad_tire.glb), one at each hub (2026-11-12): the body's own tires are cut out of it and dropped (guns.json `parts`, `drop`). Hubs and size measured on the body's old tires: 0.5 m radius, 0.45 m wide, hubs 0.5 m up at x ±1.14, z 1.53 and -1.47; the body's lowest point left (its chassis) is 0.258 m up (`rideHeight`). It was the six-seat Buggy (id `buggy`) from 2026-11-11 to 2026-11-13; owner, 2026-11-13: it is the Supply Buggy, its own id.
  // half: Fitted across the tires (2026-11-11, as the Troop Truck's): 2.9 m wide, so walls stop the tires where they are drawn and rounds that hit a tire hit the buggy. Length and height unchanged: the model is 4.4 m long and 1.98 m tall; its body is about 1.8 m wide and its tires stand out to 2.86 m.
  // seats: Measured on the model (slices of its triangles): two front seats, cushions 0.82 m up at z 0.08 and 0.4 m either side (the floor 0.6 m up, the wheel on the left); behind the cabin's hoop (z -0.6) an open deck 1.7 m up from z -0.6 to -1.45, with a rack box on its left side (2.0 m): the supply load. Nobody rides on it; it is where players on foot resupply (`resupply`).
  // cockpitEye: A seated head height (1.5 m), under the cage's front bar (1.6 m at z 0.4), looking over the wheel and dash. Up close the driver sees an in-house cockpit instead of the body's own (client content/cockpits.ts), refitted to this body.
  // vehicle: The Warthog feel: soft, long-travel springs (bouncy, leans out of turns), loose at speed so it powerslides. The suspension's contact points and hub height are the old buggy's (unchanged handling); the tires are drawn at this body's hubs (`wheels.at`), each riding the nearest contact point's spring.
  // resupply: Owner, 2026-11-12/13: ten resupplies from its back. The reach point is the tailgate (z -2.2, 1 m up); players on foot within 1.6 m of it press Use there (instead of getting in). Each use gives what a resupply gives (sim/resupply.ts: every carried gun's reserve full, underbarrel rounds full, grenades topped up), with a 4 s wait per player.
  // paint: Half strength (owner, 2026-11-17, "1a 2a"): every textured vehicle takes its team colour or a paint skin at 0.5, the tint mixed halfway to white, so its own colours stay readable under it (the full colour darkened these models about four times; the Snow Sled's grey read brown under ember orange).
  supply_buggy: {
    id: "supply_buggy",
    displayName: "Supply Buggy",
    kind: "vehicle",
    model: "vehicles/sixer_buggy.glb",
    paint: 0.5,
    rideHeight: 0.258,
    wheels: {
      model: "vehicles/offroad_tire.glb",
      radius: 0.5,
      width: 0.45,
      at: [[-1.14, 0.5, 1.53], [1.14, 0.5, 1.53], [-1.14, 0.5, -1.47], [1.14, 0.5, -1.47]]
    },
    health: 450,
    half: [1.45, 0.8, 2.2],
    seats: [
      { role: "driver", label: "Driver", offset: [-0.4, 0.82, 0.08], seated: true, legDrop: 0.2 },
      { role: "passenger", label: "Front passenger", offset: [0.4, 0.82, 0.08], seated: true, legDrop: 0.2 }
    ],
    resupply: { at: [0, 1, -2.2], reach: 1.6, uses: 10, wait: 4 },
    cockpitEye: [-0.4, 1.5, 0.12],
    enterRadius: 3.2,
    respawnSeconds: 45,
    blast: { radius: 4.5, damage: 90 },
    vehicle: {
      maxSpeed: 18,
      reverseSpeed: 7,
      accel: 10,
      turnRate: 1.8,
      idleBrake: 12,
      grip: 0.22,
      mass: 1.4,
      drift: 0.55,
      suspension: {
        wheels: [[-1, 1.74], [1, 1.74], [-1, -1.86], [1, -1.86]],
        hub: 0.42,
        travel: 0.2,
        bump: 0.16,
        freq: 1.5,
        damping: 0.32,
        squat: 4e-3,
        lean: 45e-4,
        tumble: 1.4,
        land: 0.5,
        maxTilt: 0.45,
        steer: 0.5
      }
    },
    blurb: "Two aboard, a driver and a passenger shooting their own weapon; players on foot at its back resupply from it (ammo and grenades, ten times, then it is empty until it respawns)"
  }
};
const ROUTE_CRAFT_DEFS = {
  // design: The Drop Carrier (called the Transport Plane until 2026-11-13; its id, the `airplane` map entity and the code's names are unchanged: AirplaneEntity, sim/airplane.ts): 24 passenger benches along the hold; it cannot be hurt and nobody flies it. Not placeable: it flies its map entity's route.
  // model: The Hauler's model drawn 2.35 times its size (owner, 2026-11-12: "the transport plane can be replaced with a larger scaled version of the hauler"): the Ironbound Voyager (Meshy Community, CC0; content/guns.json vehicles/ironbound_hauler.glb, built 6.8 m long) at 16 m, the length the old plane's box had, so the air drop's exit (half its length and a metre behind, sim/airplane.ts dropOffsets) and the chase camera are where they were. `scale` (MountDef.scale), not a second build: one file serves both craft, and a build at 16 m with the same 2048 texture would look the same (the texels are 2.35 times larger either way: about 100 to the metre, on a craft seen from the ground or from the chase camera 22 m behind).
  // half: The hull at that size, measured on the model's triangles: a closed tube 4.2 m wide (4.7 with the deck rails) and 5.65 m tall from its lowest point, 16 m long. The fins amidships reach 6.5 m either side, outside the box, as on the Hauler. The old plane's box was 10.4 m wide (its wings); nothing collides with a route craft.
  // seats: 24 in the hold, two columns 0.9 m either side of the middle, twelve rows a metre apart from z 6 back to z -5, feet 2 m up: inside the hull everywhere (at a rider's heights it is 1.48 m wide a side at the front row, in the nose, and 1.8 m and more behind; its floor is 0.5 m up and its roof 5.2 m; aft of z -5.6 the tail's underside rises to 2 m, so no row is further back). Riders are out of sight in the closed hull, like the Hauler's pilot; yours is the chase camera.
  // paint: Half strength (owner, 2026-11-17, "1a 2a"): every textured vehicle takes its team colour or a paint skin at 0.5, the tint mixed halfway to white, so its own colours stay readable under it (the full colour darkened these models about four times; the Snow Sled's grey read brown under ember orange).
  airplane: {
    id: "airplane",
    displayName: "Drop Carrier",
    kind: "vehicle",
    model: "vehicles/ironbound_hauler.glb",
    paint: 0.5,
    scale: 2.35,
    health: 1e6,
    half: [2.4, 2.83, 8],
    seats: [
      { role: "passenger", label: "Bench 1", offset: [-0.9, 2, 6] },
      { role: "passenger", label: "Bench 2", offset: [0.9, 2, 6] },
      { role: "passenger", label: "Bench 3", offset: [-0.9, 2, 5] },
      { role: "passenger", label: "Bench 4", offset: [0.9, 2, 5] },
      { role: "passenger", label: "Bench 5", offset: [-0.9, 2, 4] },
      { role: "passenger", label: "Bench 6", offset: [0.9, 2, 4] },
      { role: "passenger", label: "Bench 7", offset: [-0.9, 2, 3] },
      { role: "passenger", label: "Bench 8", offset: [0.9, 2, 3] },
      { role: "passenger", label: "Bench 9", offset: [-0.9, 2, 2] },
      { role: "passenger", label: "Bench 10", offset: [0.9, 2, 2] },
      { role: "passenger", label: "Bench 11", offset: [-0.9, 2, 1] },
      { role: "passenger", label: "Bench 12", offset: [0.9, 2, 1] },
      { role: "passenger", label: "Bench 13", offset: [-0.9, 2, 0] },
      { role: "passenger", label: "Bench 14", offset: [0.9, 2, 0] },
      { role: "passenger", label: "Bench 15", offset: [-0.9, 2, -1] },
      { role: "passenger", label: "Bench 16", offset: [0.9, 2, -1] },
      { role: "passenger", label: "Bench 17", offset: [-0.9, 2, -2] },
      { role: "passenger", label: "Bench 18", offset: [0.9, 2, -2] },
      { role: "passenger", label: "Bench 19", offset: [-0.9, 2, -3] },
      { role: "passenger", label: "Bench 20", offset: [0.9, 2, -3] },
      { role: "passenger", label: "Bench 21", offset: [-0.9, 2, -4] },
      { role: "passenger", label: "Bench 22", offset: [0.9, 2, -4] },
      { role: "passenger", label: "Bench 23", offset: [-0.9, 2, -5] },
      { role: "passenger", label: "Bench 24", offset: [0.9, 2, -5] }
    ],
    enterRadius: 0,
    respawnSeconds: 600,
    blast: { radius: 0, damage: 0 },
    airplane: true,
    blurb: "Flies a fixed route; jump out with E or jump and parachute down"
  },
  // design: The dropship on a drop route (an `airplane` entity with craft `dropship`), not the placeable Dropship: its model (the hover carrier, 2026-11-16), 12 riders seated six a side on the deck's two benches (z -0.5 to -3.75, 0.65 m apart, facing in; measured on the model, dropship.json notes); it cannot be hurt and nobody flies it.
  // paint: Half strength (2026-11-17; owner's screenshot of a team-owned Dropship, "looks broken"): the full team colour multiplied over the model's olive and white turned the olive near black and the white into flat team colour (Shingle Point's blue: a dark, black and blue box from above). At 0.5 the olive and white stay and the team colour reads as a cast over them; the open deck and benches seen from above are the model's own (an open carrier, no roof).
  dropship_drop: {
    id: "dropship_drop",
    displayName: "Dropship",
    kind: "vehicle",
    model: "vehicles/hover_carrier.glb",
    fallback: "vehicles/dropship.glb",
    paint: 0.5,
    health: 1e6,
    half: [2.35, 0.85, 4.8],
    seats: [
      {
        role: "passenger",
        label: "Bench 1",
        offset: [-1.3, 1.2, -0.54],
        facing: 1.5707963267948966,
        seated: true,
        legDrop: 0.55
      },
      {
        role: "passenger",
        label: "Bench 2",
        offset: [1.3, 1.2, -0.54],
        facing: -1.5707963267948966,
        seated: true,
        legDrop: 0.55
      },
      {
        role: "passenger",
        label: "Bench 3",
        offset: [-1.3, 1.2, -1.12],
        facing: 1.5707963267948966,
        seated: true,
        legDrop: 0.55
      },
      {
        role: "passenger",
        label: "Bench 4",
        offset: [1.3, 1.2, -1.12],
        facing: -1.5707963267948966,
        seated: true,
        legDrop: 0.55
      },
      {
        role: "passenger",
        label: "Bench 5",
        offset: [-1.3, 1.2, -1.71],
        facing: 1.5707963267948966,
        seated: true,
        legDrop: 0.55
      },
      {
        role: "passenger",
        label: "Bench 6",
        offset: [1.3, 1.2, -1.71],
        facing: -1.5707963267948966,
        seated: true,
        legDrop: 0.55
      },
      {
        role: "passenger",
        label: "Bench 7",
        offset: [-1.3, 1.2, -2.29],
        facing: 1.5707963267948966,
        seated: true,
        legDrop: 0.55
      },
      {
        role: "passenger",
        label: "Bench 8",
        offset: [1.3, 1.2, -2.29],
        facing: -1.5707963267948966,
        seated: true,
        legDrop: 0.55
      },
      {
        role: "passenger",
        label: "Bench 9",
        offset: [-1.3, 1.2, -2.87],
        facing: 1.5707963267948966,
        seated: true,
        legDrop: 0.55
      },
      {
        role: "passenger",
        label: "Bench 10",
        offset: [1.3, 1.2, -2.87],
        facing: -1.5707963267948966,
        seated: true,
        legDrop: 0.55
      },
      {
        role: "passenger",
        label: "Bench 11",
        offset: [-1.3, 1.2, -3.46],
        facing: 1.5707963267948966,
        seated: true,
        legDrop: 0.55
      },
      {
        role: "passenger",
        label: "Bench 12",
        offset: [1.3, 1.2, -3.46],
        facing: -1.5707963267948966,
        seated: true,
        legDrop: 0.55
      }
    ],
    enterRadius: 0,
    respawnSeconds: 600,
    blast: { radius: 0, damage: 0 },
    airplane: true,
    blurb: "Flies a fixed route; jump out with E or jump and parachute down"
  }
};
export {
  MOUNT_DEFS,
  MOUNT_MODELS,
  ROUTE_CRAFT_DEFS
};
