import { ao as THROWABLE_DEFS, be as ZONE_ACTIVE_SOUNDS, bf as activeSoundUse, bg as activeSoundOf, am as THROWABLES } from "./index-BeUfPjlg.js";
const CORE_WEAPONS = {
  // model: The owner's Tactical Combat Knife (Meshy, owned; content/guns.json, 2026-11-28): 0.3 m, held copies a 24,000-triangle cut, held by its handle (its edge down, as the swing cuts); an untextured copy (guns/combat_knife_plain.glb) is built for tinted colour variants, not drawn yet. The kit knife is the fallback.
  // description: Always with you, never runs dry: quick stabs for when it gets personal.
  "core.knife": {
    id: "core.knife",
    displayName: "Knife",
    category: "melee",
    kind: "melee",
    slot: 1,
    withShield: true,
    damage: 55,
    fireIntervalTicks: 30,
    range: 2.2,
    magazine: 0,
    reserveMax: 0,
    pickupAmmo: 0,
    reloadTicks: 0,
    raiseTicks: 10,
    botDesirability: 0.15,
    botRange: [0, 2],
    pellets: 1,
    spread: 0,
    view: {
      model: "guns/combat_knife.glb",
      fallback: "weapons/knife.glb",
      held: { medium: "guns/combat_knife.medium.glb", high: "guns/combat_knife.high.glb" },
      viewOffset: [0.2, -0.2, 0.42],
      tracer: "#ffffff",
      hold: { style: "melee", grip: [0, 0, -0.08] },
      impactSound: "impact.flesh.8"
    }
  },
  // description: Your reliable sidearm: quick to draw, steady, a fast reload. Always worth having.
  // range: Best within 18 m: full damage, 5 body shots. Down to 40 % (11 shots) by 45 m; reaches 110 m. Standard ballistics: by impact speed, the same distances.
  // model: The owner's own Glock 19 Modular Sidearm (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; it replaced the 3DModelsCC0 Makarov. The flat-colour kit pistol is the fallback.
  // design: Benchmark A (service pistol): instant handling, moderate damage and velocity, low recoil, true first shot, fast reload.
  // fireMode: One shot per click; holding the trigger doesn't keep firing (the Machine Pistol is the automatic one).
  "core.pistol": {
    id: "core.pistol",
    displayName: "Pistol",
    category: "pistol",
    kind: "hitscan",
    slot: 2,
    family: "pistol",
    fireMode: "semi",
    damage: 24,
    spread: 2e-3,
    range: 110,
    magazine: 12,
    reserveMax: 96,
    pickupAmmo: 24,
    reloadTicks: 66,
    reload: { type: "magazine", tactical: 50, empty: 66, out: 0.3, in: 0.65 },
    raiseTicks: 9,
    ammo: "light",
    botDesirability: 0.35,
    botRange: [2, 25],
    akimbo: true,
    pellets: 1,
    fireIntervalTicks: 10,
    view: {
      model: "guns/glock19.glb",
      held: { medium: "guns/glock19.medium.glb", high: "guns/glock19.high.glb" },
      fallback: "weapons/pistol.glb",
      viewOffset: [0.2, -0.18, 0.42],
      tracer: "#ffe08a",
      hold: { style: "pistol", grip: [0, -0.03, -0.062], support: [-0.02, -0.04, -0.052], rake: 15 },
      muzzleAt: [0, 0.04, 0.1]
    }
  },
  // description: The medium-range workhorse: steady climb, real bullet travel. Learn it and it never lets you down.
  // range: Best within 25 m: full damage, 6 body shots. Down to 60 % (10 shots) by 70 m; reaches 500 m. Standard ballistics: by impact speed, the same distances.
  // model: The owner's own AK-47 Modular Assault Rifle (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; it replaced the 3DModelsCC0 AK-47. The kit rifle is the fallback.
  // design: Benchmark D: high velocity, visible long-range travel and drop, predictable vertical climb, a medium-range workhorse.
  "core.rifle": {
    id: "core.rifle",
    displayName: "Assault Rifle",
    category: "rifle",
    kind: "hitscan",
    slot: 3,
    family: "rifle",
    damage: 18,
    spread: 15e-4,
    fireIntervalTicks: 6,
    range: 500,
    magazine: 30,
    reserveMax: 180,
    pickupAmmo: 60,
    reloadTicks: 108,
    reload: { type: "magazine", tactical: 84, empty: 108, out: 0.3, in: 0.7 },
    ammo: "rifle",
    alt: {
      label: "Underbarrel grenade",
      ammo: "own",
      cost: 1,
      max: 4,
      pickup: 2,
      fireIntervalTicks: 50,
      kind: "projectile",
      projectile: {
        speed: 24,
        gravity: 12,
        fuseSeconds: 3,
        splashRadius: 3.5,
        splashDamage: 85,
        splashEdgeDamage: 12,
        selfDamageScale: 0.6,
        visual: "grenade"
      }
    },
    botDesirability: 0.7,
    botRange: [4, 35],
    pellets: 1,
    raiseTicks: 20,
    view: {
      model: "guns/ak47_modular.glb",
      held: { medium: "guns/ak47_modular.medium.glb", high: "guns/ak47_modular.high.glb" },
      fallback: "weapons/rifle.glb",
      viewOffset: [0.2, -0.2, 0.55],
      tracer: "#ffd36b",
      hold: { style: "long", grip: [0, -0.02, -0.18], support: [0, 0.055, 0.13], shoulder: [0, 0.03, -0.43] },
      sound: "fire.rifle.ak74",
      reloadSound: "reload.ak",
      muzzleAt: [0, 0.072, 0.44]
    }
  },
  // description: Makes you close in: one shot kills point-blank, a few pellets reach at middle range.
  // range: Best within 8 m: full damage, 1 body blast. Down to 25 % (4 blasts) by 28 m; reaches 40 m. Body shots count every pellet on the body (hitscan pellets: by distance).
  // model: The owner's own Vietnam Tactical Breaching Shotgun (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; it replaced the 3DModelsCC0 pump shotgun; its under-barrel launcher is only looks. The kit shotgun is the fallback.
  // design: Benchmark shotgun: makes you close in. Ten pellets in a fixed 75 mrad pattern: all of them on a body out to about 5 m (one shot kills), a few at 15 m, a scratch at 25 m (pattern and steep falloff).
  // reload: Shell by shell: each one loaded can be fired straight away.
  "core.shotgun": {
    id: "core.shotgun",
    displayName: "Shotgun",
    category: "shotgun",
    kind: "hitscan",
    slot: 4,
    family: "shotgun",
    damage: 12,
    pellets: 10,
    spread: 0.055,
    fireIntervalTicks: 45,
    range: 40,
    magazine: 6,
    reserveMax: 36,
    pickupAmmo: 12,
    reloadTicks: 134,
    reload: { type: "shell", start: 14, each: 18, end: 12 },
    raiseTicks: 16,
    ammo: "shells",
    alt: {
      label: "Both barrels",
      ammo: "shared",
      cost: 2,
      fireIntervalTicks: 70,
      kind: "hitscan",
      damage: 12,
      pellets: 16,
      spread: 0.11
    },
    botDesirability: 0.65,
    botRange: [0, 9],
    view: {
      model: "guns/vietnam_shotgun.glb",
      held: { medium: "guns/vietnam_shotgun.medium.glb", high: "guns/vietnam_shotgun.high.glb" },
      fallback: "weapons/shotgun.glb",
      viewOffset: [0.2, -0.2, 0.6],
      tracer: "#ffb38a",
      cycle: { sound: "fire.shotgun.pump", at: 0.3 },
      hold: { style: "long", grip: [0, -0.03, -0.205], support: [0, 0.03, 0.21], shoulder: [0, -0.035, -0.49] },
      reloadSound: "fire.shotgun.pump",
      sound: "fire.shotgun.b",
      muzzleAt: [0, 0.076, 0.5]
    }
  },
  // description: Patience, prediction and holdover: one well-placed round, the heavy bullet dropping at range.
  // range: Best within 150 m: full damage, 2 body shots. Down to 90 % (2 shots) by 300 m; reaches 1000 m. Standard ballistics: by impact speed, the same distances.
  // design: Benchmark precision rifle: patience, prediction and holdover. A body shot and anything else kills, a head shot kills outright; the heavy round drops half a metre by 200 m and the next shot wants a settled beat.
  // model: The owner's Steyr SSG 69 Bolt-Action Sniper (Meshy, owned; content/guns.json, 2026-11-28): 1.14 m, held copies a 50,000-triangle cut, the owner's Scope model on its receiver rail (content/optics.json long_scope; aimed through the full-screen scope as before). The gun-pack sniper rifle is the fallback.
  "core.sniper": {
    id: "core.sniper",
    displayName: "Sniper Rifle",
    category: "sniper",
    kind: "hitscan",
    slot: 5,
    family: "precision",
    damage: 90,
    fireIntervalTicks: 50,
    range: 1e3,
    magazine: 5,
    reserveMax: 25,
    pickupAmmo: 10,
    reloadTicks: 110,
    reload: { type: "magazine", tactical: 90, empty: 110, out: 0.3, in: 0.65 },
    raiseTicks: 30,
    ammo: "sniper",
    headshot: 3,
    botDesirability: 0.6,
    botRange: [18, 120],
    pellets: 1,
    spread: 0,
    view: {
      model: "guns/steyr_ssg69.glb",
      muzzleAt: [0, 0.065, 0.565],
      held: { medium: "guns/steyr_ssg69.medium.glb", high: "guns/steyr_ssg69.high.glb" },
      fallback: "weapons/sniper.glb",
      viewOffset: [0.2, -0.2, 0.65],
      tracer: "#9ad7ff",
      zoomFov: 0.4,
      hold: { style: "long", grip: [0, -0.02, -0.28], support: [0, 0.02, 0.12], shoulder: [0, -0.02, -0.55] }
    }
  },
  // description: Lobs grenades that bounce and blow. Arc them over cover.
  // model: The owner's 40mm Revolving Cylinder Grenade Launcher (Meshy, owned; content/guns.json, 2026-11-28): 0.85 m, held copies a 50,000-triangle cut. The kit launcher is the fallback.
  "core.launcher": {
    id: "core.launcher",
    displayName: "Grenade Launcher",
    category: "explosive",
    kind: "projectile",
    slot: 6,
    fireIntervalTicks: 55,
    range: 0,
    magazine: 4,
    reserveMax: 16,
    pickupAmmo: 6,
    reloadTicks: 100,
    raiseTicks: 38,
    projectile: {
      speed: 26,
      gravity: 12,
      fuseSeconds: 3,
      splashRadius: 4.5,
      splashDamage: 100,
      splashEdgeDamage: 15,
      selfDamageScale: 0.6,
      visual: "grenade"
    },
    ammo: "explosive",
    handling: { move: 0.95, sprintExit: 10 },
    botDesirability: 0.75,
    botRange: [6, 22],
    damage: 0,
    pellets: 1,
    spread: 0,
    view: {
      model: "guns/revolving_launcher.glb",
      muzzleAt: [0, 0.07, 0.425],
      held: { medium: "guns/revolving_launcher.medium.glb", high: "guns/revolving_launcher.high.glb" },
      fallback: "weapons/launcher.glb",
      viewOffset: [0.22, -0.23, 0.55],
      tracer: "#c2c9a8",
      hold: { style: "long", grip: [0, -0.035, -0.18], support: [0, 0.03, 0.25], shoulder: [0, 0.02, -0.4] }
    }
  },
  // description: A fast rate of light rounds, tight for the first few, then wild. Short bursts win.
  // range: Best within 15 m: full damage, 7 body shots. Down to 35 % (20 shots) by 35 m; reaches 100 m. Standard ballistics: by impact speed, the same distances.
  // design: Benchmark C: very high rate of weak rounds, tight for the first few then widening fast, very fast recovery, snappy reload.
  // model: The owner's own MP5K Style PDW (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; it replaced the 3DModelsCC0 Suomi KP. No stock: held a little ahead of the shoulder, the left hand on its front grip. The kit SMG is the fallback.
  "core.smg": {
    id: "core.smg",
    displayName: "Submachine Gun",
    category: "smg",
    kind: "hitscan",
    slot: 7,
    family: "smg",
    damage: 15,
    spread: 6e-3,
    fireIntervalTicks: 4,
    range: 100,
    magazine: 32,
    reserveMax: 192,
    pickupAmmo: 64,
    reloadTicks: 72,
    reload: { type: "magazine", tactical: 54, empty: 72, out: 0.3, in: 0.65 },
    raiseTicks: 12,
    ammo: "light",
    botDesirability: 0.6,
    botRange: [0, 18],
    pellets: 1,
    view: {
      model: "guns/mp5k_pdw.glb",
      held: { medium: "guns/mp5k_pdw.medium.glb", high: "guns/mp5k_pdw.high.glb" },
      fallback: "weapons/smg.glb",
      viewOffset: [0.2, -0.2, 0.5],
      tracer: "#ffe9a8",
      hold: { style: "long", grip: [0, -0.015, -0.09], support: [0, 0, 0.128], shoulder: [0, 0.05, -0.28] },
      sound: "fire.smg.b",
      muzzleAt: [0, 0.065, 0.185]
    }
  },
  // model: The owner's Heavy Anti-Armor Rocket Launcher (Meshy, owned; content/guns.json, 2026-11-28): 1.1 m, held copies a 50,000-triangle cut; the tube rests on the shoulder behind its pistol grip, aimed from a sight line beside the tube as on a real AT4 (content/sight-fit.json), so its wide rear flare stays out of the middle of the view. The kit rocket launcher is the fallback.
  // description: A slow rocket with a big blast. Aim where they will be, not where they are.
  // vehicleDamage: Rockets hurt vehicles (owner, 2026-11-08): twice what they do to anyone else, impact and blast, before a vehicle's armour (the Tank's blasts 1.25). Against the Tank: a side hit 2 x (impact + full splash) x 1.25, so a Rocket Launcher's 160 is 400 (3 to kill it, 4 at an angle; was 6), a Guided Rocket's 165 is 412 (3). Players take the same as before.
  // design: Benchmark rocket: rewards predicting where they will be. A slow 30 m/s rocket (a runner moves 4 m while it crosses 25 m), a 5 m blast and a direct hit that kills outright; your own blast hurts you three quarters as much. Quick to bring back: a rocket every 1.5 s, fire again as soon as it is loaded.
  "core.rockets": {
    id: "core.rockets",
    displayName: "Rocket Launcher",
    category: "explosive",
    kind: "projectile",
    slot: 8,
    fireIntervalTicks: 36,
    range: 0,
    magazine: 1,
    reserveMax: 8,
    pickupAmmo: 4,
    reloadTicks: 54,
    raiseTicks: 32,
    projectile: {
      speed: 30,
      gravity: 0,
      fuseSeconds: 4,
      splashRadius: 5,
      splashDamage: 120,
      splashEdgeDamage: 15,
      selfDamageScale: 0.75,
      visual: "rocket",
      impactDamage: 40
    },
    ammo: "explosive",
    handling: { move: 0.92, sprintExit: 12 },
    botDesirability: 0.8,
    botRange: [7, 40],
    vehicleDamage: 2,
    damage: 0,
    pellets: 1,
    spread: 0,
    view: {
      model: "guns/heavy_rocket_launcher.glb",
      held: { medium: "guns/heavy_rocket_launcher.medium.glb", high: "guns/heavy_rocket_launcher.high.glb" },
      fallback: "weapons/rockets.glb",
      viewOffset: [0.24, -0.24, 0.5],
      tracer: "#ffb347",
      hold: { style: "long", grip: [0, -0.05, -0.045], support: [0, -0.06, 0.11], shoulder: [0, 0, -0.22] },
      muzzleAt: [0, 0.06, 0.55],
      sound: "fire.launcher.c"
    }
  },
  // description: Fires glowing plasma bolts; the second trigger charges an orb with a big splash.
  // model: The owner's Orange Automatic Plasma Rifle (Meshy, owned; content/guns.json, 2026-11-28): 0.85 m, held copies a 50,000-triangle cut, its orange panels lit (glow). A holographic sight on its top rail by default (content/optics.json), a red dot offered. The sci-fi kit rifle is the fallback.
  "core.plasma": {
    id: "core.plasma",
    displayName: "Plasma Rifle",
    category: "rifle",
    kind: "projectile",
    slot: 9,
    spread: 0.01,
    fireIntervalTicks: 7,
    range: 0,
    magazine: 40,
    reserveMax: 160,
    pickupAmmo: 60,
    reloadTicks: 90,
    projectile: {
      speed: 55,
      gravity: 0,
      fuseSeconds: 2,
      splashRadius: 1.2,
      splashDamage: 14,
      splashEdgeDamage: 8,
      selfDamageScale: 0.3,
      visual: "plasma",
      impactDamage: 12
    },
    ammo: "cells",
    alt: {
      label: "Charged orb",
      ammo: "shared",
      cost: 8,
      fireIntervalTicks: 60,
      kind: "projectile",
      projectile: {
        speed: 20,
        gravity: 0,
        fuseSeconds: 3,
        splashRadius: 4,
        splashDamage: 95,
        splashEdgeDamage: 20,
        selfDamageScale: 0.5,
        visual: "orb",
        impactDamage: 20
      }
    },
    botDesirability: 0.7,
    botRange: [3, 25],
    damage: 0,
    pellets: 1,
    raiseTicks: 20,
    view: {
      model: "guns/plasma_rifle_orange.glb",
      reloadSound: "reload.scifi",
      impactSound: "fire.arc.c",
      muzzleAt: [0, 0.085, 0.425],
      held: { medium: "guns/plasma_rifle_orange.medium.glb", high: "guns/plasma_rifle_orange.high.glb" },
      fallback: "weapons/plasma.glb",
      viewOffset: [0.21, -0.21, 0.52],
      tracer: "#7dffb0",
      hold: { style: "long", grip: [0, -0.035, -0.18], support: [0, 0.04, 0.2], shoulder: [0, 0.03, -0.41] },
      sound: "fire.railgun.c.fast"
    }
  },
  // description: An energy sidearm: quick pulses, no drop, no lead.
  // range: Best within 15 m: full damage, 5 body shots. Down to 30 % (14 shots) by 45 m; reaches 90 m. Hitscan: by distance.
  // recoil: `kick` is the legacy camera kick folded into family-style kick (identical to what gunplayOf derived from `recoil.kick`). `recoil` is the legacy spread bloom, kept as it was: the family spread model can't reproduce it exactly (docs/CONTENT_SCALABILITY.md, step 4).
  // group: The extended arsenal: every one fires differently. 2: sidearms.
  // model: The owner's Pulse Pistol (Meshy, owned; content/guns.json, 2026-11-29): 0.26 m, held copies a 40,000-triangle cut, its cyan cells lit (glow). The kit pulse pistol is the fallback.
  "core.pulse_pistol": {
    id: "core.pulse_pistol",
    displayName: "Pulse Pistol",
    category: "pistol",
    kind: "hitscan",
    slot: 2,
    fireMode: "semi",
    damage: 24,
    spread: 4e-3,
    fireIntervalTicks: 9,
    range: 90,
    falloff: { start: 15, end: 45, min: 0.3, curve: "linear" },
    magazine: 15,
    reserveMax: 90,
    pickupAmmo: 30,
    reloadTicks: 55,
    raiseTicks: 12,
    botDesirability: 0.42,
    botRange: [2, 28],
    ammo: "cells",
    recoil: { bloom: 4e-3, maxBloom: 0.02, recover: 15e-4 },
    kick: {
      pitch: [0.012],
      yaw: [3e-3, -3e-3],
      variance: 0.0024000000000000002,
      delay: 4,
      settle: 8,
      rate: 0.1,
      visual: 0.18
    },
    akimbo: { as: "pistol" },
    pellets: 1,
    view: {
      model: "guns/pulse_pistol_cyan.glb",
      held: { medium: "guns/pulse_pistol_cyan.medium.glb", high: "guns/pulse_pistol_cyan.high.glb" },
      viewOffset: [0.2, -0.18, 0.42],
      tracer: "#c69bff",
      hold: { style: "pistol", grip: [0, -0.03, -0.09], support: [-0.02, -0.04, -0.08], rake: 25 },
      reloadSound: "reload.scifi",
      muzzleAt: [0, 0.05, 0.13],
      fallback: "weapons/pulse_pistol.glb",
      sound: "fire.pulse.c",
      beam: true
    }
  },
  // description: A heavy semi-automatic with a huge round: slow to fire, brutal when it lands.
  // range: Best within 20 m: full damage, 2 body shots. Down to 40 % (5 shots) by 55 m; reaches 110 m. Standard ballistics: by impact speed, the same distances.
  // model: The Meshy community BK 220 (CC0 per the owner; content/guns.json): a heavy semi-automatic pistol (the Heavy Revolver is the revolver), replacing the flat-colour kit revolver, now the fallback.
  // group: The extended arsenal: every one fires differently. 2: sidearms.
  "core.hand_cannon": {
    id: "core.hand_cannon",
    displayName: "Hand Cannon",
    category: "pistol",
    kind: "hitscan",
    slot: 2,
    family: "revolver",
    fireMode: "semi",
    damage: 58,
    spread: 2e-3,
    fireIntervalTicks: 30,
    range: 110,
    falloff: { start: 20, end: 55, min: 0.4, curve: "smooth" },
    magazine: 6,
    reserveMax: 36,
    pickupAmmo: 12,
    reloadTicks: 100,
    raiseTicks: 22,
    botDesirability: 0.55,
    botRange: [3, 30],
    ammo: "light",
    knockback: 3,
    recoil: { bloom: 0.03, maxBloom: 0.05, recover: 12e-4 },
    pellets: 1,
    view: {
      model: "guns/desert_eagle.glb",
      held: { medium: "guns/desert_eagle.medium.glb", high: "guns/desert_eagle.high.glb" },
      fallback: "weapons/hand_cannon.glb",
      viewOffset: [0.2, -0.18, 0.42],
      tracer: "#ffd08a",
      hold: { style: "pistol", grip: [0, -0.027, -0.088], support: [-0.02, -0.037, -0.078], rake: 14 },
      muzzleAt: [0, 0.042, 0.135],
      sound: "fire.revolver"
    }
  },
  // description: A golden pistol with a single round that kills whatever it hits. Miss, and you're holding jewellery.
  // model: The owner's own Gold Walther PPK (Meshy, owned, 2026-11-27; content/guns.json): one shot, one kill. Sharper copies in your own hands at Medium and High; it replaced the Meshy community gilded flintlock pistol. The flat-colour kit pistol is the fallback.
  // group: The extended arsenal: every one fires differently. 2: sidearms.
  "core.gilded_pistol": {
    id: "core.gilded_pistol",
    displayName: "Gilded Pistol",
    category: "special",
    kind: "hitscan",
    slot: 2,
    fireMode: "semi",
    damage: 999,
    fireIntervalTicks: 45,
    range: 160,
    magazine: 1,
    reserveMax: 6,
    pickupAmmo: 3,
    reloadTicks: 85,
    raiseTicks: 25,
    botDesirability: 0.9,
    botRange: [2, 40],
    ammo: "light",
    recoil: { bloom: 0, maxBloom: 0, recover: 0 },
    kick: {
      pitch: [0.05],
      yaw: [0.0125, -0.0125],
      variance: 0.010000000000000002,
      delay: 4,
      settle: 8,
      rate: 0.1,
      visual: 0.75
    },
    pellets: 1,
    spread: 0,
    view: {
      model: "guns/gold_ppk.glb",
      held: { medium: "guns/gold_ppk.medium.glb", high: "guns/gold_ppk.high.glb" },
      fallback: "weapons/gilded_pistol.glb",
      viewOffset: [0.2, -0.18, 0.42],
      tracer: "#ffe070",
      hold: { style: "pistol", grip: [0, -0.04, -0.053], support: [-0.02, -0.05, -0.043], rake: 12 },
      muzzleAt: [0, 0.03, 0.09],
      sound: "fire.pistol.b"
    }
  },
  // description: A slow, bright flare that sets its target alight and lights up the dark.
  // group: The extended arsenal: every one fires differently. 2: sidearms.
  // model: The owner's Tactical Flare Gun (Meshy, owned; content/guns.json, 2026-11-28): 0.30 m, held copies a 40,000-triangle cut, its grip raked 24°. The kit pistol is the fallback. The Airstrike Flare is this gun's shot too (content/throwables.json): the same gun in your hands while you line it up.
  "core.flare_gun": {
    id: "core.flare_gun",
    displayName: "Flare Gun",
    category: "special",
    kind: "projectile",
    slot: 2,
    fireMode: "semi",
    fireIntervalTicks: 40,
    magazine: 1,
    reserveMax: 10,
    pickupAmmo: 4,
    reloadTicks: 50,
    raiseTicks: 15,
    botDesirability: 0.45,
    botRange: [5, 25],
    ammo: "fuel",
    projectile: {
      speed: 30,
      gravity: 9,
      fuseSeconds: 5,
      splashRadius: 1.6,
      splashDamage: 25,
      splashEdgeDamage: 10,
      selfDamageScale: 0.3,
      visual: "flare",
      impactDamage: 20,
      sticky: "any",
      status: { kind: "burn", seconds: 4 },
      zone: { kind: "fire", radius: 1.8, seconds: 4 },
      ignites: true
    },
    damage: 0,
    pellets: 1,
    spread: 0,
    range: 120,
    view: {
      model: "guns/flare_pistol.glb",
      held: { medium: "guns/flare_pistol.medium.glb", high: "guns/flare_pistol.high.glb" },
      fallback: "weapons/flare_gun.glb",
      viewOffset: [0.2, -0.18, 0.42],
      tracer: "#ff7a3a",
      hold: { style: "pistol", grip: [0, -0.03, -0.1], support: [-0.02, -0.04, -0.09], rake: 24 },
      muzzleAt: [0, 0.055, 0.15],
      sound: "fire.flare",
      activeSound: "loop.flare.b"
    }
  },
  // description: A sidearm that sprays: a fast burst for when the main gun runs dry up close.
  // range: Best within 8 m: full damage, 15 body shots. Down to 35 % (41 shots) by 25 m; reaches 60 m. Standard ballistics: by impact speed, the same distances.
  // model: The owner's own Modular Machine Pistol (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; it replaced the 3DModelsCC0 Grease Gun. No stock: held a little ahead of the shoulder, the left hand on the magazine. The flat-colour kit machine pistol is the fallback.
  // group: The extended arsenal: every one fires differently. 2: sidearms.
  // hold: Both hands on its pistol grip (the hold's points sat at the end of the wire stock, 11 cm behind the grip; a support hand on the foregrip, 15 cm further ahead, is out of reach in third person); 4 cm nearer the eye than the pistols, so the hands sit where theirs do.
  "core.machine_pistol": {
    id: "core.machine_pistol",
    displayName: "Machine Pistol",
    category: "smg",
    kind: "hitscan",
    slot: 2,
    family: "machine_pistol",
    damage: 7,
    spread: 0.03,
    fireIntervalTicks: 3,
    range: 60,
    magazine: 24,
    reserveMax: 144,
    pickupAmmo: 48,
    reloadTicks: 60,
    raiseTicks: 12,
    botRange: [0, 14],
    ammo: "light",
    recoil: { bloom: 6e-3, maxBloom: 0.07, recover: 2e-3 },
    akimbo: true,
    pellets: 1,
    botDesirability: 0.5,
    view: {
      model: "guns/machine_pistol_mod.glb",
      held: { medium: "guns/machine_pistol_mod.medium.glb", high: "guns/machine_pistol_mod.high.glb" },
      fallback: "weapons/machine_pistol.glb",
      viewOffset: [0.2, -0.2, 0.42],
      tracer: "#ffe9a8",
      hold: { style: "long", grip: [0, 0.01, -0.115], support: [0, 0.02, 0.03], shoulder: [0, 0.06, -0.26] },
      muzzleAt: [0, 0.072, 0.16],
      sound: "fire.heavy.l86.fast"
    }
  },
  // description: Three rounds a pull, tight and quick. Land the whole burst and it's over fast.
  // range: Best within 25 m: full damage, 6 body shots. Down to 60 % (10 shots) by 70 m; reaches 160 m. Standard ballistics: by impact speed, the same distances.
  // recoil: The legacy spread bloom (bloom per shot, cap, recovery per tick). With a family its spread comes from the family's accuracy; `maxBloom` still sets how long bots fire their bursts.
  // group: The extended arsenal: every one fires differently. 3: rifles.
  // model: The owner's own Desert Storm Assault Rifle (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; it replaced the 3DModelsCC0 M4A1. The kit burst rifle is the fallback.
  "core.burst_rifle": {
    id: "core.burst_rifle",
    displayName: "Burst Rifle",
    category: "rifle",
    kind: "hitscan",
    slot: 3,
    family: "rifle",
    fireMode: "burst",
    damage: 17,
    spread: 8e-3,
    fireIntervalTicks: 24,
    range: 160,
    magazine: 24,
    reserveMax: 144,
    pickupAmmo: 48,
    reloadTicks: 85,
    botDesirability: 0.68,
    botRange: [5, 45],
    burst: { count: 3, intervalTicks: 4 },
    ammo: "rifle",
    recoil: { bloom: 6e-3, maxBloom: 0.03, recover: 2e-3 },
    pellets: 1,
    raiseTicks: 20,
    view: {
      model: "guns/desert_storm_rifle.glb",
      held: { medium: "guns/desert_storm_rifle.medium.glb", high: "guns/desert_storm_rifle.high.glb" },
      viewOffset: [0.21, -0.21, 0.52],
      tracer: "#ffd36b",
      hold: { style: "long", grip: [0, -0.035, -0.172], support: [0, 0.055, 0.13], shoulder: [0, 0.03, -0.425] },
      muzzleAt: [0, 0.1, 0.43],
      fallback: "weapons/burst_rifle.glb",
      sound: "fire.rifle.9"
    }
  },
  // description: A steady beam: instant, no drop, no lead. Keep it on target and mind the heat.
  // group: The extended arsenal: every one fires differently. 3: rifles.
  // model: The Meshy community Neon Pulse Rifle (CC0; weapons intake of 2026-11-18), its cyan glow matched by a cyan beam (was red); the kit laser rifle is the fallback.
  "core.laser_rifle": {
    id: "core.laser_rifle",
    displayName: "Laser Rifle",
    category: "rifle",
    kind: "hitscan",
    slot: 3,
    damage: 4,
    fireIntervalTicks: 2,
    range: 90,
    magazine: 0,
    reserveMax: 0,
    pickupAmmo: 0,
    reloadTicks: 0,
    botDesirability: 0.66,
    botRange: [3, 40],
    heat: { perShot: 0.022, coolPerTick: 0.01 },
    pellets: 1,
    spread: 0,
    raiseTicks: 20,
    view: {
      model: "guns/neon_pulse.glb",
      held: { medium: "guns/neon_pulse.medium.glb", high: "guns/neon_pulse.high.glb" },
      fallback: "weapons/laser_rifle.glb",
      viewOffset: [0.21, -0.21, 0.55],
      tracer: "#3ef0ff",
      hold: { style: "long", grip: [0, -0.06, -0.08], support: [0, 0.01, 0.25], shoulder: [0, 0.03, -0.49] },
      impactSound: "impact.hard.5",
      muzzleAt: [0, 0.07, 0.5],
      sound: "fire.laser.1.fast",
      beam: true
    }
  },
  // description: A scoped rifle for picking people off at range, quicker between shots than a sniper rifle.
  // range: Best within 60 m: full damage, 3 body shots. Down to 85 % (4 shots) by 150 m; reaches 220 m. Standard ballistics: by impact speed, the same distances.
  // recoil: The legacy spread bloom (bloom per shot, cap, recovery per tick). With a family its spread comes from the family's accuracy; `maxBloom` still sets how long bots fire their bursts.
  // group: The extended arsenal: every one fires differently. 3: rifles.
  // model: The owner's Semi-Automatic Precision DMR (Meshy, owned; content/guns.json, 2026-11-28): 1.05 m, held copies a 50,000-triangle cut, the owner's Scope model on its rail (content/optics.json rifle_scope; aimed through the full-screen scope as before). The kit rifle is the fallback.
  "core.marksman": {
    id: "core.marksman",
    displayName: "Marksman Rifle",
    category: "sniper",
    kind: "hitscan",
    slot: 3,
    family: "marksman",
    fireMode: "semi",
    damage: 34,
    spread: 1e-3,
    fireIntervalTicks: 18,
    range: 220,
    reloadTicks: 90,
    raiseTicks: 22,
    botDesirability: 0.6,
    botRange: [12, 90],
    ammo: "sniper",
    recoil: { bloom: 0.01, maxBloom: 0.03, recover: 15e-4 },
    pellets: 1,
    magazine: 10,
    reserveMax: 40,
    pickupAmmo: 20,
    view: {
      model: "guns/precision_dmr.glb",
      held: { medium: "guns/precision_dmr.medium.glb", high: "guns/precision_dmr.high.glb" },
      viewOffset: [0.21, -0.21, 0.62],
      tracer: "#bfe4ff",
      hold: { style: "long", grip: [0, -0.03, -0.235], support: [0, 0.05, 0.17], shoulder: [0, 0.01, -0.5] },
      muzzleAt: [0, 0.072, 0.525],
      fallback: "weapons/marksman.glb",
      zoomFov: 0.7,
      sound: "fire.sniper"
    }
  },
  // description: A Western break-action cannon: both barrels at once, devastating up close, useless far away.
  // model: The owner's own Western Buffalo Break-Action Cannon (Meshy, owned, 2026-11-27; content/guns.json; owner: sawed-off style), sharper copies in your own hands at Medium and High; it replaced the kit sawed-off, now the fallback.
  // range: Best within 8 m: full damage, 1 body blast. Down to 25 % (3 blasts) by 28 m; reaches 25 m. Body shots count every pellet on the body (hitscan pellets: by distance).
  // group: The extended arsenal: every one fires differently. 4: shotguns.
  "core.sawed_off": {
    id: "core.sawed_off",
    displayName: "Sawed-Off",
    category: "shotgun",
    kind: "hitscan",
    slot: 4,
    family: "shotgun",
    fireMode: "semi",
    damage: 10,
    pellets: 14,
    spread: 0.085,
    fireIntervalTicks: 14,
    range: 25,
    magazine: 2,
    reserveMax: 30,
    pickupAmmo: 10,
    reloadTicks: 70,
    raiseTicks: 14,
    botDesirability: 0.62,
    botRange: [0, 6],
    ammo: "shells",
    knockback: 1.2,
    recoil: { bloom: 0, maxBloom: 0, recover: 0 },
    akimbo: true,
    view: {
      model: "guns/buffalo_cannon.glb",
      muzzleAt: [0, 0.063, 0.4],
      held: { medium: "guns/buffalo_cannon.medium.glb", high: "guns/buffalo_cannon.high.glb" },
      fallback: "weapons/sawed_off.glb",
      viewOffset: [0.21, -0.21, 0.52],
      tracer: "#ffb38a",
      hold: { style: "long", grip: [0, -8e-3, -0.126], support: [0, 0.017, 0.143], shoulder: [0, -0.034, -0.396] },
      sound: "fire.shotgun.b",
      reloadSound: "reload.end.b"
    }
  },
  // description: A shotgun that keeps on firing: a little less punch per blast, a lot more blasts.
  // model: The owner's own Mesoamerican Obsidian Pump Shotgun (Meshy, owned, 2026-11-27; content/guns.json; owner: the Auto Shotgun's model), sharper copies in your own hands at Medium and High; it replaced Styloo's shotgun. The kit auto shotgun is the fallback.
  // range: Best within 8 m: full damage, 2 body blasts. Down to 25 % (7 blasts) by 28 m; reaches 40 m. Body shots count every pellet on the body (hitscan pellets: by distance).
  // group: The extended arsenal: every one fires differently. 4: shotguns.
  "core.auto_shotgun": {
    id: "core.auto_shotgun",
    displayName: "Auto Shotgun",
    category: "shotgun",
    kind: "hitscan",
    slot: 4,
    family: "shotgun",
    damage: 8,
    pellets: 8,
    spread: 0.065,
    fireIntervalTicks: 18,
    range: 40,
    magazine: 8,
    pickupAmmo: 16,
    reloadTicks: 100,
    raiseTicks: 22,
    botDesirability: 0.64,
    botRange: [0, 10],
    ammo: "shells",
    recoil: { bloom: 0.012, maxBloom: 0.04, recover: 15e-4 },
    reserveMax: 40,
    view: {
      model: "guns/obsidian_pump.glb",
      held: { medium: "guns/obsidian_pump.medium.glb", high: "guns/obsidian_pump.high.glb" },
      fallback: "weapons/auto_shotgun.glb",
      viewOffset: [0.21, -0.21, 0.56],
      tracer: "#ffb38a",
      hold: { style: "long", grip: [0, -5e-3, -0.215], support: [0, 0.022, 0.19], shoulder: [0, -0.035, -0.48] },
      reloadSound: "reload.saiga",
      muzzleAt: [0, 0.072, 0.49],
      sound: "fire.shotgun"
    }
  },
  // description: Bursting shards that bounce off walls: wide, messy and hard to dodge up close.
  // group: The extended arsenal: every one fires differently. 4: shotguns.
  // model: The owner's Heavy Flak Cannon (Meshy, owned; content/guns.json, 2026-11-29): 0.8 m, two barrels over a shrapnel drum (drawn further out and lower so it covers under 11 % of the screen), held copies a 50,000-triangle cut; the hands on its two pistol grips. The kit flak cannon is the fallback.
  "core.flak": {
    id: "core.flak",
    displayName: "Flak Cannon",
    category: "shotgun",
    kind: "projectile",
    slot: 4,
    pellets: 7,
    spread: 0.08,
    fireIntervalTicks: 50,
    magazine: 4,
    reserveMax: 24,
    pickupAmmo: 8,
    reloadTicks: 95,
    raiseTicks: 24,
    botDesirability: 0.62,
    botRange: [0, 14],
    ammo: "shells",
    projectile: {
      speed: 48,
      gravity: 6,
      fuseSeconds: 1.2,
      splashRadius: 0,
      splashDamage: 0,
      splashEdgeDamage: 0,
      selfDamageScale: 0,
      visual: "shard",
      impactDamage: 13,
      bounce: 0.65,
      maxBounces: 2
    },
    damage: 0,
    range: 120,
    view: {
      model: "guns/heavy_flak.glb",
      held: { medium: "guns/heavy_flak.medium.glb", high: "guns/heavy_flak.high.glb" },
      fallback: "weapons/flak.glb",
      viewOffset: [0.23, -0.25, 0.6],
      tracer: "#ffcf6a",
      hold: { style: "long", grip: [0, -0.05, -0.29], support: [0, -0.08, 0.06], shoulder: [0, 0.05, -0.38] },
      reloadSound: "reload.end.c",
      muzzleAt: [0, 0.09, 0.4],
      sound: "fire.pulse.2"
    }
  },
  // description: Charges for a moment, then one body hit drops an unarmoured player. Hold still, hold your breath.
  // recoil: `kick` is the legacy camera kick folded into family-style kick (identical to what gunplayOf derived from `recoil.kick`). `recoil` is the legacy spread bloom, kept as it was: the family spread model can't reproduce it exactly (docs/CONTENT_SCALABILITY.md, step 4).
  // group: The extended arsenal: every one fires differently. 5: precision.
  // design: Charges briefly, then one body hit kills an unarmoured player.
  // model: The owner's Cyan Charge Plasma Sniper Rifle (Meshy, owned; content/guns.json, 2026-11-28): 1.05 m, held copies a 50,000-triangle cut, its cyan cells lit (glow). It has no scope of its own: the owner's Scope model stands on its flat top (content/optics.json long_scope; aimed through the full-screen scope as before). The kit railgun is the fallback.
  "core.railgun": {
    id: "core.railgun",
    displayName: "Railgun",
    category: "sniper",
    kind: "hitscan",
    slot: 5,
    damage: 100,
    fireIntervalTicks: 40,
    range: 320,
    magazine: 4,
    reserveMax: 16,
    pickupAmmo: 8,
    reloadTicks: 110,
    raiseTicks: 28,
    handling: { move: 0.93, sprintExit: 12 },
    botDesirability: 0.7,
    botRange: [15, 150],
    windupTicks: 24,
    windupResets: true,
    ammo: "cells",
    pierce: 3,
    knockback: 6,
    recoil: { bloom: 0, maxBloom: 0, recover: 0 },
    kick: { pitch: [0.09], yaw: [0.0225, -0.0225], variance: 0.018, delay: 4, settle: 8, rate: 0.1, visual: 1.2 },
    pellets: 1,
    spread: 0,
    view: {
      model: "guns/plasma_sniper_cyan.glb",
      held: { medium: "guns/plasma_sniper_cyan.medium.glb", high: "guns/plasma_sniper_cyan.high.glb" },
      fallback: "weapons/railgun.glb",
      viewOffset: [0.21, -0.21, 0.55],
      tracer: "#5fe0ff",
      hold: { style: "long", grip: [0, -0.03, -0.195], support: [0, 0.04, 0.2], shoulder: [0, 0.03, -0.51] },
      impactSound: "fire.railgun.d",
      muzzleAt: [0, 0.09, 0.525],
      zoomFov: 0.5,
      sound: "fire.railgun",
      beam: true
    }
  },
  // model: The owner's Monofilament Ricochet Launcher (Meshy, owned; content/guns.json, 2026-11-28): 0.85 m, held copies a 50,000-triangle cut. The kit disc launcher is the fallback.
  // description: Heavy discs that knock people off their feet, and off ledges.
  // group: The extended arsenal: every one fires differently. 6: lobbers.
  "core.disc_launcher": {
    id: "core.disc_launcher",
    displayName: "Disc Launcher",
    category: "explosive",
    kind: "projectile",
    slot: 6,
    fireIntervalTicks: 50,
    magazine: 3,
    reserveMax: 18,
    pickupAmmo: 6,
    reloadTicks: 90,
    raiseTicks: 26,
    botDesirability: 0.72,
    botRange: [6, 35],
    ammo: "explosive",
    projectile: {
      speed: 34,
      gravity: 0,
      fuseSeconds: 3,
      splashRadius: 3.8,
      splashDamage: 75,
      splashEdgeDamage: 10,
      selfDamageScale: 0.45,
      visual: "disc",
      impactDamage: 25,
      knockback: 10
    },
    damage: 0,
    pellets: 1,
    spread: 0,
    range: 120,
    view: {
      model: "guns/ricochet_launcher.glb",
      fallback: "weapons/disc_launcher.glb",
      muzzleAt: [0, 0.06, 0.425],
      held: { medium: "guns/ricochet_launcher.medium.glb", high: "guns/ricochet_launcher.high.glb" },
      viewOffset: [0.21, -0.21, 0.52],
      tracer: "#7ad6ff",
      hold: { style: "long", grip: [0, -0.05, -0.16], support: [0, -0.05, 0.2], shoulder: [0, 0.02, -0.41] },
      sound: "fire.disc.c",
      impactSound: "impact.energy",
      explosionSound: "fire.disc.b",
      reloadSound: "reload.scifi"
    }
  },
  // model: The owner's Tactical Biohazard Goo Gun (Meshy, owned; content/guns.json, 2026-11-28): 0.85 m, a long gun held at the shoulder, held copies a 50,000-triangle cut, its tank lit (glow). The green gun shoots the green acid bubbles (named the Acid Blaster, 2026-12-02; the Bubble Blaster before) (owner, 2026-12-02: "swap what they shoot"; it was the Goo Gun's until then, the pink one this gun's). The kit bubble blaster is the fallback.
  // description: Lobs bouncing acid bubbles that burst into a toxic cloud. Bounce them round corners and let the cloud do the rest.
  // group: The extended arsenal: every one fires differently. 6: lobbers.
  "core.bubble_blaster": {
    id: "core.bubble_blaster",
    displayName: "Acid Blaster",
    category: "special",
    kind: "projectile",
    slot: 6,
    fireIntervalTicks: 22,
    magazine: 6,
    reserveMax: 30,
    pickupAmmo: 12,
    botRange: [3, 16],
    ammo: "chem",
    projectile: {
      speed: 10,
      gravity: -0.6,
      drag: 0.12,
      fuseSeconds: 7,
      splashRadius: 2.4,
      splashDamage: 22,
      splashEdgeDamage: 8,
      selfDamageScale: 0.5,
      visual: "bubble",
      bounce: 0.95,
      maxBounces: 7,
      zone: { kind: "toxic", radius: 3, seconds: 5 },
      status: { kind: "poison", seconds: 3 }
    },
    damage: 0,
    pellets: 1,
    spread: 0,
    range: 120,
    reloadTicks: 80,
    raiseTicks: 20,
    botDesirability: 0.5,
    view: {
      model: "guns/biohazard_goo_gun.glb",
      fallback: "weapons/bubble_blaster.glb",
      muzzleAt: [0, 0.04, 0.42],
      held: { medium: "guns/biohazard_goo_gun.medium.glb", high: "guns/biohazard_goo_gun.high.glb" },
      viewOffset: [0.21, -0.21, 0.52],
      tracer: "#7dff6a",
      hold: { style: "long", grip: [0, -0.04, -0.15], support: [0, -0.02, 0.12], shoulder: [0, 0.04, -0.42] },
      sound: "fire.pulse.3",
      reloadSound: "reload.scifi",
      activeSound: "fire.goo.c.loop",
      impactSound: "impact.flesh.15",
      explosionSound: "impact.hard.3"
    }
  },
  // description: Sticky goo that glues people in place. Cover a doorway and watch them wade.
  // group: The extended arsenal: every one fires differently. 6: lobbers.
  // model: The owner's Pink Bubble Blaster (Meshy, owned; content/guns.json, 2026-11-28): 0.8 m, held copies a 50,000-triangle cut, its globe lit (glow, gently). The pink gun shoots the pink goo (owner, 2026-12-02: "swap what they shoot"; it was the Bubble Blaster's until then, the green Tactical Biohazard Goo Gun this gun's). The kit goo gun is the fallback.
  "core.goo_gun": {
    id: "core.goo_gun",
    displayName: "Goo Gun",
    category: "special",
    kind: "projectile",
    slot: 6,
    fireIntervalTicks: 12,
    magazine: 20,
    reserveMax: 80,
    pickupAmmo: 30,
    reloadTicks: 75,
    raiseTicks: 18,
    botDesirability: 0.45,
    botRange: [3, 20],
    ammo: "chem",
    projectile: {
      speed: 22,
      gravity: 12,
      fuseSeconds: 3,
      splashRadius: 1.8,
      splashDamage: 10,
      splashEdgeDamage: 6,
      selfDamageScale: 0,
      visual: "goo",
      impactDamage: 8,
      zone: { kind: "goo", radius: 2.4, seconds: 7 },
      status: { kind: "slow", seconds: 2.5 }
    },
    damage: 0,
    pellets: 1,
    spread: 0,
    range: 120,
    view: {
      model: "guns/bubble_blaster_pink.glb",
      muzzleAt: [0, 0.05, 0.4],
      held: { medium: "guns/bubble_blaster_pink.medium.glb", high: "guns/bubble_blaster_pink.high.glb" },
      viewOffset: [0.21, -0.21, 0.52],
      tracer: "#ff6ad0",
      hold: { style: "long", grip: [0, -0.04, -0.05], support: [0, 0.03, 0.2], shoulder: [0, 0.03, -0.38] },
      fallback: "weapons/goo_gun.glb",
      sound: "fire.goo.b",
      explosionSound: "fire.goo"
    }
  },
  // model: The owner's Cryo-Gel Slick Sprayer (Meshy, owned; content/guns.json, 2026-11-28): 0.85 m, held copies a 50,000-triangle cut, its cyan gel lines lit (glow). The kit oil slicker is the fallback.
  // description: Spills oil that sends anyone crossing it sliding. Set it alight for a nasty surprise.
  // group: The extended arsenal: every one fires differently. 6: lobbers.
  // bots: Bots lay puddles round their target and light them with the igniter about every three seconds (BotBrain.act), so it is worth as much to them as the flare gun or the goo gun (0.45; it was 0.3 while they never lit it).
  "core.oil_slicker": {
    id: "core.oil_slicker",
    displayName: "Oil Slicker",
    category: "special",
    kind: "projectile",
    slot: 6,
    magazine: 12,
    reserveMax: 48,
    pickupAmmo: 24,
    reloadTicks: 70,
    raiseTicks: 18,
    botDesirability: 0.45,
    botRange: [4, 16],
    ammo: "fuel",
    projectile: {
      speed: 17,
      gravity: 12,
      fuseSeconds: 3,
      splashRadius: 0,
      splashDamage: 0,
      splashEdgeDamage: 0,
      selfDamageScale: 0,
      visual: "oil",
      zone: { kind: "oil", radius: 3, seconds: 16 }
    },
    alt: {
      label: "Igniter",
      ammo: "shared",
      cost: 2,
      fireIntervalTicks: 30,
      kind: "projectile",
      projectile: {
        speed: 26,
        gravity: 8,
        fuseSeconds: 3,
        splashRadius: 1.4,
        splashDamage: 12,
        splashEdgeDamage: 6,
        selfDamageScale: 0.3,
        visual: "flare",
        ignites: true,
        status: { kind: "burn", seconds: 3 },
        zone: { kind: "fire", radius: 1.5, seconds: 3 }
      }
    },
    damage: 0,
    pellets: 1,
    spread: 0,
    fireIntervalTicks: 10,
    range: 120,
    view: {
      model: "guns/cryo_slick_sprayer.glb",
      fallback: "weapons/oil_slicker.glb",
      muzzleAt: [0, 0.075, 0.425],
      held: { medium: "guns/cryo_slick_sprayer.medium.glb", high: "guns/cryo_slick_sprayer.high.glb" },
      viewOffset: [0.2, -0.2, 0.42],
      tracer: "#8a7a5a",
      hold: { style: "long", grip: [0, -0.045, -0.135], support: [0, -0.03, 0.16], shoulder: [0, 0.03, -0.4] },
      sound: "fire.goo.b",
      impactSound: "water.splash.alt.1"
    }
  },
  // description: A rotary minigun: a huge belt and a long reload. Hold a corridor, don't get caught reloading.
  // range: Best within 30 m: full damage, 12 body shots. Down to 70 % (16 shots) by 80 m; reaches 300 m. Standard ballistics: by impact speed, the same distances.
  // recoil: The legacy spread bloom (bloom per shot, cap, recovery per tick). With a family its spread comes from the family's accuracy; `maxBloom` still sets how long bots fire their bursts.
  // group: The extended arsenal: every one fires differently. 7: automatics.
  // design: Huge belt, poor handling: slow to draw and a long, dangerous reload.
  // model: The owner's own Tactical Rotary Minigun (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; it replaced the Rotary Gatling Gun. Its rear frame sits at the shoulder, the right hand on its forward grip, the left under the barrels' housing. The gun-pack machine gun is the fallback.
  // viewOffset: Chunky (a tall body and a carry loop): further out and lower than a rifle, so it doesn't fill the view.
  // hold: The stock is tall: its top sits in the shoulder, so the gun rides below the face.
  "core.lmg": {
    id: "core.lmg",
    displayName: "Spin Gun",
    category: "smg",
    kind: "hitscan",
    slot: 7,
    family: "lmg",
    damage: 9,
    spread: 0.035,
    fireIntervalTicks: 3,
    range: 300,
    magazine: 120,
    reserveMax: 240,
    pickupAmmo: 120,
    reloadTicks: 210,
    raiseTicks: 30,
    botDesirability: 0.72,
    botRange: [3, 40],
    windupTicks: 28,
    ammo: "rifle",
    recoil: { bloom: 2e-3, maxBloom: 0.04, recover: 1e-3 },
    pellets: 1,
    view: {
      model: "guns/rotary_minigun.glb",
      held: { medium: "guns/rotary_minigun.medium.glb", high: "guns/rotary_minigun.high.glb" },
      viewOffset: [0.27, -0.36, 0.84],
      tracer: "#ffd36b",
      hold: { style: "long", grip: [0, -0.025, -0.315], support: [0, 0, 0.14], shoulder: [0, 0.12, -0.47] },
      impactSound: "impact.hard.3",
      muzzleAt: [0, 0.075, 0.5],
      fallback: "weapons/lmg.glb",
      sound: "fire.heavy.5.fast",
      reloadSound: "reload.scifi"
    }
  },
  // description: Fires nails in a quick stream that bounce off walls. They fly, so lead your target a little.
  // model: The Meshy community Scrapfire Assault Blaster (CC0 per the owner; content/guns.json): a drum-fed scrap-built gun, replacing the flat-colour kit nailgun, now the fallback.
  // group: The extended arsenal: every one fires differently. 7: automatics.
  "core.nailgun": {
    id: "core.nailgun",
    displayName: "Nailgun",
    category: "smg",
    kind: "projectile",
    slot: 7,
    spread: 0.02,
    fireIntervalTicks: 5,
    magazine: 50,
    reserveMax: 200,
    pickupAmmo: 60,
    raiseTicks: 18,
    botDesirability: 0.6,
    botRange: [2, 25],
    ammo: "light",
    projectile: {
      speed: 75,
      gravity: 2,
      fuseSeconds: 1.5,
      splashRadius: 0,
      splashDamage: 0,
      splashEdgeDamage: 0,
      selfDamageScale: 0,
      visual: "nail",
      impactDamage: 11,
      bounce: 0.75,
      maxBounces: 2
    },
    damage: 0,
    pellets: 1,
    range: 120,
    reloadTicks: 80,
    view: {
      model: "guns/scrapfire.glb",
      held: { medium: "guns/scrapfire.medium.glb", high: "guns/scrapfire.high.glb" },
      fallback: "weapons/nailgun.glb",
      viewOffset: [0.21, -0.21, 0.52],
      tracer: "#d8d8d8",
      hold: { style: "long", grip: [0, -0.04, -0.14], support: [0, 0, 0.2], shoulder: [0, 0.02, -0.345] },
      impactSound: "impact.flesh.4",
      muzzleAt: [0, 0.1, 0.34],
      sound: "fire.railgun.c.fast"
    }
  },
  // description: A volley of small rockets that home in on their target.
  // model: The owner's Micro-Missile Swarm Launcher (Meshy, owned; content/guns.json, 2026-11-28): 0.95 m, held copies a 60,000-triangle cut, its cyan lights lit (glow). The kit swarm launcher is the fallback.
  // vehicleDamage: Rockets hurt vehicles (owner, 2026-11-08): twice what they do to anyone else, impact and blast, before a vehicle's armour (the Tank's blasts 1.25). Against the Tank: a side hit 2 x (impact + full splash) x 1.25, so a Rocket Launcher's 160 is 400 (3 to kill it, 4 at an angle; was 6), a Guided Rocket's 165 is 412 (3). Players take the same as before.
  // group: The extended arsenal: every one fires differently. 8: heavy.
  "core.swarm": {
    id: "core.swarm",
    displayName: "Swarm Launcher",
    category: "explosive",
    kind: "projectile",
    slot: 8,
    pellets: 4,
    spread: 0.14,
    fireIntervalTicks: 70,
    magazine: 4,
    reserveMax: 12,
    pickupAmmo: 4,
    reloadTicks: 100,
    raiseTicks: 30,
    handling: { move: 0.92, sprintExit: 12 },
    botDesirability: 0.78,
    botRange: [8, 45],
    vehicleDamage: 2,
    ammo: "explosive",
    projectile: {
      speed: 20,
      gravity: 0,
      fuseSeconds: 4,
      splashRadius: 2.6,
      splashDamage: 40,
      splashEdgeDamage: 8,
      selfDamageScale: 0.5,
      visual: "swarm",
      impactDamage: 10,
      homing: { turnRate: 2.6, range: 45 }
    },
    damage: 0,
    range: 120,
    view: {
      model: "guns/swarm_launcher.glb",
      held: { medium: "guns/swarm_launcher.medium.glb", high: "guns/swarm_launcher.high.glb" },
      fallback: "weapons/swarm.glb",
      viewOffset: [0.22, -0.26, 0.62],
      tracer: "#ffb347",
      hold: { style: "long", grip: [0, -0.07, -0.165], support: [0, -0.09, 0.29], shoulder: [0, 0.11, -0.45] },
      muzzleAt: [0, 0.08, 0.47],
      sound: "fire.swarm.d"
    }
  },
  // description: The rocket flies wherever your crosshair goes. Slow, so steer it round corners.
  // model: The owner's own Modular Classic RPG (Meshy, owned, 2026-11-27; content/guns.json), shared by Blast Rockets and the Guided Rocket; sharper copies in your own hands at Medium and High. The code-built rocket tube is the fallback.
  // vehicleDamage: Rockets hurt vehicles (owner, 2026-11-08): twice what they do to anyone else, impact and blast, before a vehicle's armour (the Tank's blasts 1.25). Against the Tank: a side hit 2 x (impact + full splash) x 1.25, so a Rocket Launcher's 160 is 400 (3 to kill it, 4 at an angle; was 6), a Guided Rocket's 165 is 412 (3). Players take the same as before.
  // group: The extended arsenal: every one fires differently. 8: heavy.
  // design: Laser-guided: the rocket flies wherever you keep your crosshair. Slow, so steer it round corners.
  "core.guided": {
    id: "core.guided",
    displayName: "Guided Rocket",
    category: "explosive",
    kind: "projectile",
    slot: 8,
    fireMode: "semi",
    fireIntervalTicks: 75,
    magazine: 1,
    reserveMax: 6,
    pickupAmmo: 3,
    reloadTicks: 90,
    raiseTicks: 32,
    handling: { move: 0.92, sprintExit: 12 },
    botDesirability: 0.7,
    botRange: [10, 60],
    vehicleDamage: 2,
    ammo: "explosive",
    projectile: {
      speed: 17,
      gravity: 0,
      fuseSeconds: 8,
      splashRadius: 5,
      splashDamage: 130,
      splashEdgeDamage: 20,
      selfDamageScale: 0.6,
      visual: "rocket",
      impactDamage: 35,
      guided: { turnRate: 3.2 }
    },
    damage: 0,
    pellets: 1,
    spread: 0,
    range: 120,
    view: {
      model: "guns/rpg7.glb",
      held: { medium: "guns/rpg7.medium.glb", high: "guns/rpg7.high.glb" },
      fallback: "weapons/rockets.glb",
      muzzleAt: [0, 0.04, 0.47],
      viewOffset: [0.24, -0.305, 0.415],
      tracer: "#ff4a3a",
      sound: "fire.rockets",
      hold: { style: "long", grip: [0, -0.055, 0.085], support: [0, -5e-3, 0.2], shoulder: [0, 0.04, -0.3] }
    }
  },
  // description: A slow orb that opens a small black hole, dragging everyone nearby into it.
  // group: The extended arsenal: every one fires differently. 8: heavy.
  // model: The owner's own Singularity Cannon (Meshy, owned, 2026-11-27; content/guns.json), its purple core lit; sharper copies in your own hands at Medium and High. It replaced the Plasma Blaster (Meshy community). The Quaternius sci-fi sniper is the fallback.
  "core.singularity": {
    id: "core.singularity",
    displayName: "Singularity Cannon",
    category: "special",
    kind: "projectile",
    slot: 8,
    fireMode: "semi",
    fireIntervalTicks: 90,
    magazine: 1,
    reserveMax: 4,
    pickupAmmo: 2,
    reloadTicks: 110,
    raiseTicks: 34,
    handling: { move: 0.92, sprintExit: 12 },
    botDesirability: 0.65,
    botRange: [8, 30],
    ammo: "cells",
    projectile: {
      speed: 13,
      gravity: 0,
      fuseSeconds: 1.6,
      splashRadius: 1,
      splashDamage: 0,
      splashEdgeDamage: 0,
      selfDamageScale: 0,
      visual: "vortex",
      zone: { kind: "singularity", radius: 8, seconds: 2.4 }
    },
    damage: 0,
    pellets: 1,
    spread: 0,
    range: 120,
    view: {
      model: "guns/singularity_cannon.glb",
      held: { medium: "guns/singularity_cannon.medium.glb", high: "guns/singularity_cannon.high.glb" },
      viewOffset: [0.27, -0.34, 0.64],
      tracer: "#b07aff",
      hold: { style: "long", grip: [0, -0.1, -0.24], support: [0, -0.085, 0.14], shoulder: [0, 0.04, -0.43] },
      fallback: "weapons/singularity.glb",
      explosionSound: "fire.vortex.d",
      impactSound: "fire.vortex.c",
      activeSound: "explosion.alt.8",
      muzzleAt: [0, 0.045, 0.425],
      sound: "fire.vortex"
    }
  },
  // description: Throws lightning that leaps from target to target. Runs hot, so pick your moments.
  // group: The extended arsenal: every one fires differently. 9: energy and chemical.
  // model: The Meshy community Arcstorm Carbine (CC0; weapons intake of 2026-11-18), its cable and blue cell kept; the kit arc caster is the fallback.
  "core.arc_caster": {
    id: "core.arc_caster",
    displayName: "Arc Caster",
    category: "special",
    kind: "hitscan",
    slot: 9,
    damage: 15,
    spread: 0.01,
    fireIntervalTicks: 9,
    range: 32,
    magazine: 0,
    reserveMax: 0,
    pickupAmmo: 0,
    reloadTicks: 0,
    botDesirability: 0.62,
    botRange: [2, 25],
    heat: { perShot: 0.08, coolPerTick: 9e-3 },
    chain: { jumps: 3, range: 9, falloff: 0.7 },
    pellets: 1,
    raiseTicks: 20,
    view: {
      model: "guns/arcstorm.glb",
      held: { medium: "guns/arcstorm.medium.glb", high: "guns/arcstorm.high.glb" },
      fallback: "weapons/arc_caster.glb",
      viewOffset: [0.22, -0.23, 0.56],
      tracer: "#9fd8ff",
      hold: { style: "long", grip: [0, -0.07, -0.1], support: [0, -0.01, 0.16], shoulder: [0, 0.07, -0.3] },
      impactSound: "fire.arc.c",
      muzzleAt: [0, 0.07, 0.31],
      sound: "fire.arc.1.fast",
      beam: true
    }
  },
  // model: The owner's Tactical Heavy Flamethrower (Meshy, owned; content/guns.json, 2026-11-28): 0.95 m, held copies a 50,000-triangle cut, its fuel tank lit (glow, gently). The kit flamethrower is the fallback.
  // description: A stream of fire that sets everyone in front of you burning. Short range, big panic.
  // group: The extended arsenal: every one fires differently. 9: energy and chemical.
  "core.flamethrower": {
    id: "core.flamethrower",
    displayName: "Flamethrower",
    category: "special",
    kind: "projectile",
    slot: 9,
    spread: 0.05,
    fireIntervalTicks: 3,
    magazine: 100,
    reserveMax: 200,
    pickupAmmo: 100,
    reloadTicks: 110,
    raiseTicks: 24,
    handling: { move: 0.95, sprintExit: 8 },
    botDesirability: 0.58,
    botRange: [0, 8],
    ammo: "fuel",
    projectile: {
      speed: 17,
      gravity: -2,
      drag: 1.2,
      fuseSeconds: 0.55,
      splashRadius: 1.4,
      splashDamage: 5,
      splashEdgeDamage: 3,
      selfDamageScale: 0,
      visual: "flame",
      impactDamage: 3,
      status: { kind: "burn", seconds: 3 },
      ignites: true
    },
    damage: 0,
    pellets: 1,
    range: 120,
    view: {
      model: "guns/heavy_flamethrower.glb",
      fallback: "weapons/flamethrower.glb",
      muzzleAt: [0, 0.055, 0.475],
      held: { medium: "guns/heavy_flamethrower.medium.glb", high: "guns/heavy_flamethrower.high.glb" },
      viewOffset: [0.21, -0.21, 0.52],
      tracer: "#ff8a2a",
      hold: { style: "long", grip: [0, -0.045, -0.21], support: [0, -0.02, 0.2], shoulder: [0, 0.04, -0.45] },
      sound: "fire.flame.c"
    }
  },
  // description: A cold beam that slows, then freezes. Pair it with a friend who can finish the job.
  // group: The extended arsenal: every one fires differently. 9: energy and chemical.
  // model: The owner's Viking Freeze Ray Pistol (Meshy, owned; content/guns.json, 2026-11-28): 0.36 m, held copies a 40,000-triangle cut, its ice crystals lit (glow). The kit freeze ray is the fallback.
  // alt: Freeze blast (owner, 2026-11-24): a slow cold ball (14 m/s, 35 m); whoever it hits is held in a block of ice where they stand for 3 s (can't move or act, 5 HP/s, full damage from anything else; the block solid to others). 60 % of the heat bar and its own 6 s cooldown; the beam fires on meanwhile.
  "core.freeze_ray": {
    id: "core.freeze_ray",
    displayName: "Freeze Ray",
    category: "special",
    kind: "hitscan",
    slot: 9,
    damage: 3,
    fireIntervalTicks: 3,
    range: 40,
    magazine: 0,
    reserveMax: 0,
    pickupAmmo: 0,
    reloadTicks: 0,
    botRange: [2, 30],
    heat: { perShot: 0.018, coolPerTick: 0.01 },
    status: { kind: "chill", seconds: 2, amount: 0.07 },
    alt: {
      label: "Freeze blast",
      ammo: "heat",
      cost: 60,
      fireIntervalTicks: 24,
      cooldownTicks: 360,
      kind: "projectile",
      projectile: {
        speed: 14,
        gravity: 0,
        fuseSeconds: 2.5,
        splashRadius: 0,
        splashDamage: 0,
        splashEdgeDamage: 0,
        selfDamageScale: 0,
        visual: "frost",
        status: { kind: "freeze", seconds: 3 }
      }
    },
    pellets: 1,
    spread: 0,
    raiseTicks: 20,
    botDesirability: 0.5,
    view: {
      model: "guns/viking_freeze_ray.glb",
      muzzleAt: [0, 0.05, 0.18],
      held: { medium: "guns/viking_freeze_ray.medium.glb", high: "guns/viking_freeze_ray.high.glb" },
      viewOffset: [0.2, -0.18, 0.42],
      tracer: "#bff0ff",
      hold: { style: "pistol", grip: [0, -0.025, -0.135], support: [-0.02, -0.035, -0.125], rake: 22 },
      fallback: "weapons/freeze_ray.glb",
      sound: "fire.freeze.b",
      impactSound: "fire.freeze.c",
      beam: true
    }
  },
  // design: A gun on a turret or vehicle (slot 0: never carried or picked up). It runs on heat, so a gunner never reloads but has to pace the trigger.
  // model: The owner's toy machine gun on a tripod (Meshy, owned), the space-kit twin gun as the fallback.
  "core.mount_mg": {
    id: "core.mount_mg",
    displayName: "Mounted MG",
    kind: "hitscan",
    slot: 0,
    damage: 11,
    spread: 0.018,
    fireIntervalTicks: 4,
    range: 160,
    magazine: 0,
    reserveMax: 0,
    pickupAmmo: 0,
    reloadTicks: 0,
    raiseTicks: 0,
    botDesirability: 0,
    botRange: [0, 80],
    heat: { perShot: 0.022, coolPerTick: 8e-3 },
    pellets: 1,
    view: {
      model: "guns/tripod_mg.glb",
      fallback: "turrets/mg.glb",
      viewOffset: [0, -0.35, 0.7],
      tracer: "#ffd36b",
      hold: { style: "long", grip: [0, 0, 0] },
      sound: "fire.heavy.5.fast"
    }
  },
  // vehicleDamage: Rockets hurt vehicles (owner, 2026-11-08): twice what they do to anyone else, impact and blast, before a vehicle's armour (the Tank's blasts 1.25). Against the Tank: a side hit 2 x (impact + full splash) x 1.25, so a Rocket Launcher's 160 is 400 (3 to kill it, 4 at an angle; was 6), a Guided Rocket's 165 is 412 (3). Players take the same as before.
  // design: A gun on a turret or vehicle (slot 0: never carried or picked up). It runs on heat, so a gunner never reloads but has to pace the trigger.
  "core.mount_rockets": {
    id: "core.mount_rockets",
    displayName: "Mounted Rockets",
    kind: "projectile",
    slot: 0,
    fireIntervalTicks: 45,
    magazine: 0,
    reserveMax: 0,
    pickupAmmo: 0,
    reloadTicks: 0,
    raiseTicks: 0,
    botDesirability: 0,
    botRange: [0, 80],
    vehicleDamage: 2,
    heat: { perShot: 0.3, coolPerTick: 4e-3 },
    projectile: {
      speed: 34,
      gravity: 0,
      fuseSeconds: 4,
      splashRadius: 5,
      splashDamage: 110,
      splashEdgeDamage: 20,
      selfDamageScale: 0.6,
      visual: "rocket",
      impactDamage: 30
    },
    damage: 0,
    pellets: 1,
    spread: 0,
    range: 120,
    view: {
      model: "guns/arc_cannon_turret.glb",
      fallback: "turrets/rocket.glb",
      viewOffset: [0, -0.35, 0.7],
      tracer: "#ffb347",
      hold: { style: "long", grip: [0, 0, 0] },
      sound: "fire.swarm.e"
    }
  },
  // design: A gun on a turret or vehicle (slot 0: never carried or picked up). It runs on heat, so a gunner never reloads but has to pace the trigger.
  "core.tank_cannon": {
    id: "core.tank_cannon",
    displayName: "Tank Cannon",
    kind: "projectile",
    slot: 0,
    fireIntervalTicks: 80,
    magazine: 0,
    reserveMax: 0,
    pickupAmmo: 0,
    reloadTicks: 0,
    raiseTicks: 0,
    botDesirability: 0,
    botRange: [0, 90],
    heat: { perShot: 0.25, coolPerTick: 4e-3 },
    projectile: {
      speed: 60,
      gravity: 4,
      fuseSeconds: 4,
      splashRadius: 6,
      splashDamage: 150,
      splashEdgeDamage: 25,
      selfDamageScale: 0.6,
      visual: "rocket",
      impactDamage: 60
    },
    damage: 0,
    pellets: 1,
    spread: 0,
    range: 120,
    view: {
      model: "vehicles/tank.glb",
      viewOffset: [0, -0.9, 1.6],
      tracer: "#ffd27a",
      hold: { style: "long", grip: [0, 0, 0] },
      sound: "fire.rockets"
    }
  },
  // design: A gun on a turret or vehicle (slot 0: never carried or picked up). It runs on heat, so a gunner never reloads but has to pace the trigger.
  "core.speeder_guns": {
    id: "core.speeder_guns",
    displayName: "Speeder Blasters",
    kind: "projectile",
    slot: 0,
    spread: 0.02,
    fireIntervalTicks: 7,
    magazine: 0,
    reserveMax: 0,
    pickupAmmo: 0,
    reloadTicks: 0,
    raiseTicks: 0,
    botDesirability: 0,
    botRange: [0, 60],
    heat: { perShot: 0.05, coolPerTick: 0.01 },
    projectile: {
      speed: 70,
      gravity: 0,
      fuseSeconds: 1.5,
      splashRadius: 1.5,
      splashDamage: 16,
      splashEdgeDamage: 8,
      selfDamageScale: 0,
      visual: "plasma",
      impactDamage: 10
    },
    damage: 0,
    pellets: 1,
    range: 120,
    view: {
      model: "vehicles/speeder.glb",
      viewOffset: [0, -0.6, 1.4],
      tracer: "#7dffb0",
      hold: { style: "long", grip: [0, 0, 0] },
      sound: "fire.launcher.b"
    }
  },
  // design: A gun on a turret or vehicle (slot 0: never carried or picked up). It runs on heat, so a gunner never reloads but has to pace the trigger.
  // model: The owner's Large Sentry Gun (Meshy, owned), the space-kit turret as the fallback.
  "core.sentry_gun": {
    id: "core.sentry_gun",
    displayName: "Sentry Gun",
    kind: "hitscan",
    slot: 0,
    damage: 7,
    spread: 0.03,
    fireIntervalTicks: 7,
    range: 40,
    magazine: 0,
    reserveMax: 0,
    pickupAmmo: 0,
    reloadTicks: 0,
    raiseTicks: 0,
    botDesirability: 0,
    botRange: [0, 30],
    pellets: 1,
    view: {
      model: "guns/sentry_turret.glb",
      fallback: "turrets/sentry.glb",
      viewOffset: [0, 0, 0],
      tracer: "#ff6a5a",
      hold: { style: "long", grip: [0, 0, 0] },
      sound: "fire.launcher"
    }
  },
  // design: A gun on a turret or vehicle (slot 0: never carried or picked up). It runs on heat, so a gunner never reloads but has to pace the trigger. The Arc Turret's locked arc (mounts.ts ArcSentrySpec): a hit every 0.1 s while it holds the lock, never a miss, but only after a 0.75 s wind-up and only while it can see you. 50 a second: 100 health is 20 hits, 1.9 s of arc (2.65 s in the open from when it starts charging); a 2 s lock does 100 at most, then it vents 1.25 s.
  "core.sentry_arc": {
    id: "core.sentry_arc",
    displayName: "Arc Turret",
    kind: "hitscan",
    slot: 0,
    damage: 5,
    fireIntervalTicks: 6,
    range: 22,
    magazine: 0,
    reserveMax: 0,
    pickupAmmo: 0,
    reloadTicks: 0,
    raiseTicks: 0,
    botDesirability: 0,
    botRange: [0, 22],
    chain: { jumps: 1, range: 6, falloff: 0.5 },
    pellets: 1,
    spread: 0,
    view: {
      model: "guns/arc_cannon_turret.glb",
      fallback: "turrets/rocket.glb",
      viewOffset: [0, 0, 0],
      tracer: "#8f7bff",
      hold: { style: "long", grip: [0, 0, 0] },
      sound: "fire.pulse.2.fast",
      impactSound: "fire.pulse.b",
      beam: true
    }
  },
  // description: Patches up you or a teammate. Not a weapon, but it wins fights.
  // model: The owner's Medkit (Meshy, owned), carried by its handle; the boxes-in-code case as the fallback.
  "core.medkit": {
    id: "core.medkit",
    displayName: "Medkit",
    kind: "melee",
    slot: 1,
    fireIntervalTicks: 75,
    range: 3,
    magazine: 0,
    reserveMax: 0,
    pickupAmmo: 0,
    reloadTicks: 0,
    raiseTicks: 15,
    heal: 25,
    botDesirability: 0,
    botRange: [0, 0],
    damage: 0,
    pellets: 1,
    spread: 0,
    view: {
      model: "guns/medkit.glb",
      fallback: "procedural/medkit",
      viewOffset: [0.22, -0.3, 0.52],
      tracer: "#ffffff",
      sound: "pickup.health",
      hold: { style: "pistol", grip: [0, 0.1, 0] }
    }
  },
  // description: Fire its claw at a wall or a ledge and it reels you in. The quickest way up.
  // model: The owner's own Steampunk Claw Grapple Gun (Meshy, owned, 2026-11-27; content/guns.json): loaded with its claw in, the unloaded one (`spent`) from a shot until it is ready again, and the claw itself (`hookModel`) drawn where it bites. The flare gun it replaced is the fallback.
  "core.grapple": {
    id: "core.grapple",
    displayName: "Grapple Hook",
    kind: "melee",
    slot: 1,
    fireMode: "semi",
    fireIntervalTicks: 50,
    range: 32,
    magazine: 0,
    reserveMax: 0,
    pickupAmmo: 0,
    reloadTicks: 0,
    raiseTicks: 15,
    grapple: { speed: 17 },
    botDesirability: 0,
    botRange: [0, 0],
    damage: 0,
    pellets: 1,
    spread: 0,
    view: {
      model: "guns/grapple.glb",
      held: { medium: "guns/grapple.medium.glb", high: "guns/grapple.high.glb" },
      spent: {
        model: "guns/grapple_fired.glb",
        held: { medium: "guns/grapple_fired.medium.glb", high: "guns/grapple_fired.high.glb" }
      },
      hookModel: "guns/grapple_hook.glb",
      fallback: "weapons/flare_gun.glb",
      viewOffset: [0.2, -0.2, 0.46],
      tracer: "#d8d2c0",
      hold: { style: "long", grip: [0, -0.04, -0.17], support: [0, 0, 0.12], shoulder: [0, 0.01, -0.31] },
      muzzleAt: [0, 0.045, 0.25],
      sound: "fire.disc.c"
    }
  },
  // description: Poke with it at long reach, or throw it for a one-hit kill and go pick it up.
  // design: Two ways to use it (owner, 2026-11-18): fire pokes (60, a long 2.9 m reach, two to a body) and you keep the spear; right mouse throws it, one hit kills, and it sticks where it lands until someone picks it up, back into their hands ready to poke or throw. With no spear in hand there is nothing to poke with.
  // model: The owner's Mesoamerican Obsidian Spear (Meshy, owned; content/guns.json, 2026-11-28): 2 m long and centred, held copies a 40,000-triangle cut, held a third of the way back on the plain shaft and thrown and stuck as the same model; the boxes-in-code spear (same length and grip) as the fallback. Its shaft is 6.5 cm thick as built: everywhere but first person (in a hand, Character Select, a pickup, thrown) it is drawn 0.45 as thick and 0.95 as long (`modelScale3p`: 1.9 m, a 3 cm shaft; owner 2026-12-04: "far too large"), first person as tuned.
  "core.spear": {
    id: "core.spear",
    displayName: "Spear",
    category: "melee",
    kind: "melee",
    slot: 1,
    withShield: true,
    fireMode: "semi",
    damage: 60,
    fireIntervalTicks: 30,
    range: 2.9,
    magazine: 1,
    reserveMax: 0,
    pickupAmmo: 0,
    reloadTicks: 0,
    raiseTicks: 12,
    alt: {
      label: "Throw",
      ammo: "shared",
      cost: 1,
      fireIntervalTicks: 30,
      kind: "projectile",
      projectile: {
        speed: 30,
        gravity: 9,
        fuseSeconds: 90,
        splashRadius: 0,
        splashDamage: 0,
        splashEdgeDamage: 0,
        selfDamageScale: 0,
        visual: "spear",
        impactDamage: 250,
        sticky: "world",
        retrievable: true
      }
    },
    botDesirability: 0.6,
    botRange: [0, 2.8],
    pellets: 1,
    spread: 0,
    view: {
      model: "guns/obsidian_spear.glb",
      held: { medium: "guns/obsidian_spear.medium.glb", high: "guns/obsidian_spear.high.glb" },
      fallback: "procedural/spear",
      viewOffset: [0.28, -0.24, 0.65],
      modelScale3p: [0.45, 0.45, 0.95],
      tracer: "#c8a46a",
      sound: "weapon.swing.3",
      hold: { style: "melee", grip: [0, 0, -0.35], support: [0, 0, 0.07] },
      impactSound: "impact.melee.11",
      reloadSound: "pickup.armor"
    }
  },
  // model: The owner's Fort Wars Building Tool (Meshy, owned; content/guns.json, 2026-11-29): 0.42 m, held by its D-handle like a pistol, held copies a 40,000-triangle cut, its blueprint screen lit (glow); an untextured copy (guns/fort_builder_plain.glb) is built for tinting, not drawn yet. The hammer built in code is the fallback.
  // description: Fort Wars' tool: places and picks up the pieces of your fort while the build phase lasts.
  // design: Fort Wars: held through the build phase; the mode turns its clicks into placing and picking up pieces.
  "core.builder": {
    id: "core.builder",
    displayName: "Builder",
    kind: "melee",
    slot: 1,
    fireMode: "semi",
    fireIntervalTicks: 12,
    range: 7,
    magazine: 0,
    reserveMax: 0,
    pickupAmmo: 0,
    reloadTicks: 0,
    raiseTicks: 8,
    botDesirability: 0,
    botRange: [0, 0],
    damage: 0,
    pellets: 1,
    spread: 0,
    view: {
      model: "guns/fort_builder.glb",
      fallback: "procedural/builder",
      held: { medium: "guns/fort_builder.medium.glb", high: "guns/fort_builder.high.glb" },
      viewOffset: [0.22, -0.2, 0.4],
      tracer: "#ffffff",
      sound: "land",
      hold: { style: "pistol", grip: [0, -0.03, -0.175], support: [-0.02, -0.04, -0.165], rake: 25 }
    }
  },
  // model: The owner's Horizontal Disc Crossbow (Meshy, owned; content/guns.json, 2026-11-28): 0.9 m, its bow 0.87 m across (drawn further out and lower so it covers under 11 % of the screen), held copies a 50,000-triangle cut, its cyan lines lit (glow). The kit disc launcher is the fallback.
  // design: A variant of an existing weapon for Disc Arena and Classes. The arena disc: a Disc Launcher that shoves instead of hurting, three discs you pick up again.
  "core.arena_disc": {
    id: "core.arena_disc",
    displayName: "Arena Disc",
    kind: "projectile",
    slot: 6,
    fireMode: "semi",
    fireIntervalTicks: 20,
    range: 60,
    magazine: 3,
    reserveMax: 0,
    pickupAmmo: 0,
    reloadTicks: 0,
    raiseTicks: 10,
    botDesirability: 0.6,
    botRange: [3, 28],
    projectile: {
      speed: 24,
      gravity: 0,
      fuseSeconds: 2.4,
      splashRadius: 0,
      splashDamage: 0,
      splashEdgeDamage: 0,
      selfDamageScale: 0,
      visual: "disc",
      bounce: 1,
      maxBounces: 6,
      disc: { push: 12, lift: 4.5 }
    },
    damage: 0,
    pellets: 1,
    spread: 0,
    view: {
      model: "guns/disc_crossbow.glb",
      fallback: "weapons/disc_launcher.glb",
      muzzleAt: [0, 0.075, 0.45],
      held: { medium: "guns/disc_crossbow.medium.glb", high: "guns/disc_crossbow.high.glb" },
      viewOffset: [0.23, -0.25, 0.64],
      tracer: "#7ad6ff",
      sound: "fire.disc.c",
      hold: { style: "long", grip: [0, -0.04, -0.37], support: [0, 0.02, 0.15], shoulder: [0, 0.07, -0.45] },
      reloadSound: "reload.scifi",
      impactSound: "impact.body.3"
    }
  },
  // description: A rocket launcher with a four-rocket drum and enough kick to rocket-jump.
  // model: The owner's own Modular Classic RPG (Meshy, owned, 2026-11-27; content/guns.json), shared by Blast Rockets and the Guided Rocket; sharper copies in your own hands at Medium and High. The code-built rocket tube is the fallback.
  // vehicleDamage: Rockets hurt vehicles (owner, 2026-11-08): twice what they do to anyone else, impact and blast, before a vehicle's armour (the Tank's blasts 1.25). Against the Tank: a side hit 2 x (impact + full splash) x 1.25, so a Rocket Launcher's 160 is 400 (3 to kill it, 4 at an angle; was 6), a Guided Rocket's 165 is 412 (3). Players take the same as before.
  // design: A variant of an existing weapon for Disc Arena and Classes. Blast rockets: a Rocket Launcher with a four-rocket drum and the knockback to rocket-jump.
  "core.blast_rockets": {
    id: "core.blast_rockets",
    displayName: "Blast Rockets",
    category: "explosive",
    kind: "projectile",
    slot: 8,
    fireIntervalTicks: 48,
    range: 0,
    magazine: 4,
    reserveMax: 20,
    pickupAmmo: 8,
    reloadTicks: 110,
    raiseTicks: 28,
    handling: { move: 0.92, sprintExit: 12 },
    botDesirability: 0.78,
    botRange: [6, 40],
    vehicleDamage: 2,
    ammo: "explosive",
    projectile: {
      speed: 26,
      gravity: 0,
      fuseSeconds: 4,
      splashRadius: 4.2,
      splashDamage: 95,
      splashEdgeDamage: 18,
      selfDamageScale: 0.3,
      visual: "rocket",
      impactDamage: 20,
      knockback: 11
    },
    damage: 0,
    pellets: 1,
    spread: 0,
    view: {
      model: "guns/rpg7.glb",
      held: { medium: "guns/rpg7.medium.glb", high: "guns/rpg7.high.glb" },
      fallback: "weapons/rockets.glb",
      muzzleAt: [0, 0.04, 0.47],
      viewOffset: [0.24, -0.305, 0.415],
      tracer: "#ffb347",
      sound: "fire.rockets",
      hold: { style: "long", grip: [0, -0.055, 0.085], support: [0, -5e-3, 0.2], shoulder: [0, 0.04, -0.3] }
    }
  },
  // description: Heals a teammate a little at a time, from further away than a medkit.
  // design: A variant of an existing weapon for Disc Arena and Classes. The medi-beam: a Medkit that heals a little, often, from further away.
  "core.medi_beam": {
    id: "core.medi_beam",
    displayName: "Medi-Beam",
    kind: "melee",
    slot: 1,
    fireIntervalTicks: 12,
    range: 9,
    magazine: 0,
    reserveMax: 0,
    pickupAmmo: 0,
    reloadTicks: 0,
    raiseTicks: 15,
    botDesirability: 0,
    botRange: [0, 0],
    heal: 6,
    damage: 0,
    pellets: 1,
    spread: 0,
    view: {
      model: "guns/medkit.glb",
      fallback: "procedural/medkit",
      viewOffset: [0.22, -0.3, 0.52],
      tracer: "#7dff9a",
      sound: "pickup.health",
      hold: { style: "pistol", grip: [0, 0.1, 0] }
    }
  },
  // description: Every pull is an event: absurd damage for a handgun, six of them, then a reload.
  // range: Best within 25 m: full damage, 2 body shots. Down to 40 % (3 shots) by 65 m; reaches 110 m. A head shot kills to about 45 m, a body pair to about 50 m. Standard ballistics: by impact speed, the same distances.
  // design: Weapon of the gunplay pass (docs/GUNPLAY_SPEC.md), benchmark B: every trigger pull is an event. Absurd damage for a handgun (a head shot kills within its range, about 45 m; a body shot takes nine tenths of a life; owner, 2026-11-16: short range like the Hand Cannon, 110 m and a 40 % floor), savage kick, five rounds, a true first shot that only comes back once the last one has settled (fan it and you miss), and a slow, rhythmic round-by-round reload (each cartridge can be fired as soon as it is in).
  // model: The owner's own Western Classic 6-Shot Revolver (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; it replaced the Meshy community Revolver Rustique. The kit revolver is the fallback.
  "core.revolver": {
    id: "core.revolver",
    displayName: "Heavy Revolver",
    category: "pistol",
    kind: "hitscan",
    slot: 2,
    family: "revolver",
    fireMode: "semi",
    damage: 90,
    spread: 5e-4,
    fireIntervalTicks: 40,
    range: 110,
    falloff: { start: 25, end: 65, min: 0.4, curve: "smooth" },
    magazine: 5,
    reserveMax: 30,
    pickupAmmo: 10,
    reloadTicks: 118,
    raiseTicks: 16,
    botDesirability: 0.6,
    botRange: [3, 30],
    reload: { type: "shell", start: 18, each: 18, end: 10 },
    ammo: "light",
    knockback: 4,
    pellets: 1,
    view: {
      model: "guns/western_revolver.glb",
      held: { medium: "guns/western_revolver.medium.glb", high: "guns/western_revolver.high.glb" },
      viewOffset: [0.2, -0.18, 0.42],
      tracer: "#ffcf7a",
      hold: { style: "pistol", grip: [0, -0.042, -0.133], support: [-0.02, -0.052, -0.123], rake: 26 },
      impactSound: "impact.flesh.14",
      muzzleAt: [0, 0.053, 0.17],
      fallback: "weapons/revolver.glb",
      sound: "fire.revolver"
    }
  },
  // description: A blunderbuss first: nine pellets that tear up close, two loads; the axe head swings on the second trigger for a heavy, wide blow that shoves.
  // design: Made for the Steampunk Battle Axe model (Meshy Community; content/guns.json, pack meshy-community-arsenal), now the owner's Viking Battleaxe. A shotgun first, an axe second (owner, 2026-11-30): the black-powder blunderbuss on the trigger (two loads in the barrel, reloaded one at a time from a reserve of shotgun shells; `alt.first`: the player's controls trade places, the sim is unchanged), and a slow, wide swing that hits hard and shoves on the second trigger and the quick-melee key.
  // ammo: Powder and shot: shotgun shells (shell boxes and the general ammo box top it up), loaded into the barrel by hand.
  // alt: The blunderbuss (docs/ARSENAL.md), on the trigger (`first`; the HUD names the second trigger "RMB Axe"): a wide, short cone of nine pellets that falls off fast (it never outreaches the Shotgun), two loads, each rammed home in a slow 1.1 s, and a big kick. Held level along the aim in first person, as a gun, by the end of its haft.
  // model: The owner's Viking Battleaxe (Meshy, owned; content/guns.json, 2026-11-28): 0.8 m, held copies a 40,000-triangle cut, its blade hanging below the haft (the edge leads the downward cut); held by the haft, 0.08 m over the model's middle. Its alt shot's flash comes from the head's front (the steampunk axe it replaced had a barrel there). The kit knife is the fallback.
  "core.battle_axe": {
    id: "core.battle_axe",
    displayName: "Battle Axe",
    category: "melee",
    kind: "melee",
    slot: 1,
    fireMode: "semi",
    damage: 85,
    fireIntervalTicks: 48,
    range: 2.7,
    magazine: 0,
    reserveMax: 12,
    pickupAmmo: 4,
    reloadTicks: 0,
    raiseTicks: 18,
    botDesirability: 0.45,
    botRange: [0, 2.5],
    knockback: 6,
    ammo: "shells",
    alt: {
      label: "Blunderbuss",
      first: "Axe",
      ammo: "own",
      cost: 1,
      max: 2,
      pickup: 2,
      fireIntervalTicks: 36,
      kind: "hitscan",
      damage: 11,
      pellets: 9,
      spread: 0.12,
      range: 24,
      headshot: 1.25,
      falloff: { start: 4, end: 16, min: 0.2, curve: "steep" },
      reload: { start: 16, each: 66, end: 14 },
      kick: { pitch: [0.1], yaw: [0.016, -0.012], variance: 6e-3, delay: 10, settle: 4, rate: 0.12, visual: 1.4 }
    },
    pellets: 1,
    spread: 0,
    view: {
      model: "guns/viking_battleaxe.glb",
      held: { medium: "guns/viking_battleaxe.medium.glb", high: "guns/viking_battleaxe.high.glb" },
      fallback: "weapons/knife.glb",
      viewOffset: [0.24, -0.26, 0.42],
      tracer: "#ffd9a0",
      sound: "fire.knife",
      hold: { style: "melee", grip: [0, 0.08, -0.28] },
      reloadSound: "reload.end.b",
      impactSound: "impact.flesh.13",
      muzzleAt: [0, 0.09, 0.39],
      altShot: { sound: "fire.shotgun.b", rate: 0.78, flash: { effect: "wide_flash_02", scale: 0.32 }, smoke: 1.2 }
    }
  },
  // description: Hits hard and reaches far, but it bucks: tap it, don't spray it.
  // range: Best within 40 m: full damage, 4 body shots. Down to 75 % (6 shots) by 100 m; reaches 600 m. Standard ballistics: by impact speed, the same distances.
  // design: Spec gap G2 (GUNPLAY_SPEC.md §13, "Battle Rifle": high damage, medium-low rate, high recoil, high accuracy, very high velocity, medium capacity). Four heavy rounds kill to 40 m and two to the head anywhere; a true 1 mrad first shot from the hip, 880 m/s and the family's 1800 energy (more through walls than the Assault Rifle's 1200). Never the quickest body kill of the rifles on paper (Single 0.6 s, Burst 0.55 s, against the Assault Rifle's 0.5 up close; the Precision Rifle owns 100 m and beyond): its case is the first shot, the head and what's behind cover.
  // falloff: Its own (the family's minimum 0.8 would let five rounds kill at 100 m, quicker than the Precision Rifle's two bolts): five rounds at 50 m, six past 85 m.
  // model: The owner's Desert Storm SCAR-Type Rifle (Meshy, owned; content/guns.json, 2026-11-28): 0.96 m, held Medium/High copies a 50,000-triangle cut. It has no scope of its own: it carries the owner's Scope model on its top rail (content/optics.json rifle_scope), looked through as before.
  // hold: Read off a side view on a 5 cm grid: grip in the raked pistol grip's middle under the trigger guard, support under the handguard's lower rail, the butt plate in the shoulder.
  // fireModes: Spec §36, owner 2026-11-16 (U switches). Single: one round a press, at most every 12 ticks (300 rpm); paced, every round lands where the dot is. Burst: three rounds 5 ticks apart (720 rpm inside the burst), the next burst 33 ticks after the first round (a 0.55 s body kill against Single's 0.6). Its own kick: little climb (7 and 6 mrad) but a hard sideways jump on the second round (15 mrad right, then 20 back left), too quick to pull against: two heads in one burst (83 ms) only inside about 12 m, chest bursts all land to about 20 m, and past 35 m a burst mostly misses where Single still kills. Bots burst inside 22 m and go single past it (bots/fireModePick.ts). Measured in packages/shared/test/fireModes.test.ts.
  // optic: A real 3.5x optic, the owner's Scope model stood on its top rail (content/optics.json `rifle_scope`, its `mount`; client game/opticView.ts): the eyepiece's glass is the scope's where it stands, [0, 0.1643, -0.0618] with a 26 mm clear radius (tools/content/optics.mjs checks it against the scope model and its mount), brought to 12 cm in front of the eye.
  "core.battle_rifle": {
    id: "core.battle_rifle",
    displayName: "Battle Rifle",
    category: "rifle",
    kind: "hitscan",
    slot: 3,
    family: "battle_rifle",
    fireMode: "semi",
    damage: 25,
    spread: 1e-3,
    fireIntervalTicks: 12,
    fireModes: [{ mode: "semi", label: "Single" }, { mode: "burst", label: "Burst", fireIntervalTicks: 33, burst: { count: 3, intervalTicks: 5 }, kick: { pitch: [7e-3, 6e-3, 0.034], yaw: [0.015, -0.02, 2e-3], variance: 2e-3 } }],
    range: 600,
    magazine: 20,
    reserveMax: 100,
    pickupAmmo: 40,
    reloadTicks: 126,
    reload: { type: "magazine", tactical: 100, empty: 126, out: 0.3, in: 0.7 },
    raiseTicks: 22,
    ammo: "rifle",
    falloff: { start: 40, end: 100, min: 0.75, curve: "smooth" },
    kick: {
      pitch: [0.026, 0.03, 0.034],
      yaw: [4e-3, -3e-3, 5e-3, -4e-3],
      variance: 4e-3,
      delay: 6,
      settle: 6,
      rate: 0.1,
      visual: 0.85
    },
    botDesirability: 0.66,
    botRange: [8, 70],
    pellets: 1,
    view: {
      model: "guns/scar_modular.glb",
      fallback: "weapons/rifle.glb",
      held: { medium: "guns/scar_modular.medium.glb", high: "guns/scar_modular.high.glb" },
      viewOffset: [0.21, -0.21, 0.6],
      tracer: "#ffe2a0",
      hold: { style: "long", grip: [0, -0.04, -0.17], support: [0, 0.05, 0.16], shoulder: [0, 0.02, -0.45] },
      muzzleAt: [0, 0.075, 0.47],
      optic: { mag: 3.5, eye: [0, 0.1643, -0.0618], radius: 0.0263, relief: 0.12, reticle: "chevron" },
      sound: "fire.rifle.6"
    }
  },
  // description: The run-and-gun rifle: moves like an SMG, fires faster than the Assault Rifle, climbs more.
  // design: The run-and-gun rifle: moves and comes out of a sprint like an SMG (full speed, 5 ticks), fires faster than the Assault Rifle (720 rpm) and climbs more, but loses its punch past 15 m (half by 45 m). Body kill up close 6 rounds, 0.42 s.
  // model: The Meshy community Desert M4 Carbine (CC0; content/guns.json, pack meshy-community-drive-1118); the kit rifle is the fallback.
  "core.desert_carbine": {
    id: "core.desert_carbine",
    displayName: "Desert Carbine",
    category: "rifle",
    kind: "hitscan",
    slot: 3,
    family: "rifle",
    damage: 17,
    spread: 18e-4,
    fireIntervalTicks: 5,
    range: 300,
    magazine: 30,
    reserveMax: 180,
    pickupAmmo: 60,
    reloadTicks: 96,
    reload: { type: "magazine", tactical: 76, empty: 96, out: 0.3, in: 0.7 },
    ammo: "rifle",
    falloff: { start: 15, end: 45, min: 0.5, curve: "smooth" },
    kick: { pitch: [0.013, 0.012], yaw: [0, 2e-3, 3e-3, 2e-3, 0, -2e-3, -3e-3, -2e-3] },
    handling: { move: 1, sprintExit: 5 },
    botDesirability: 0.66,
    botRange: [3, 26],
    pellets: 1,
    raiseTicks: 20,
    view: {
      model: "guns/desert_m4.glb",
      held: { medium: "guns/desert_m4.medium.glb", high: "guns/desert_m4.high.glb" },
      fallback: "weapons/rifle.glb",
      viewOffset: [0.2, -0.2, 0.53],
      tracer: "#ffd36b",
      hold: { style: "long", grip: [0, -0.045, -0.16], support: [0, 0.045, 0.12], shoulder: [0, 0.02, -0.41] },
      reloadSound: "reload.ak",
      muzzleAt: [0, 0.05, 0.42],
      sound: "fire.rifle.suppressed"
    }
  },
  // description: Every pull is a double tap: two rounds close together. Land both.
  // design: Every pull is a double tap: two rounds 3 ticks apart (the second jumps up), then 15 ticks to the next pull. Two pulls and a round kill a body (0.6 s); two head hits in one pull. Rewards a steady first round and the timing of the next pull, not holding the trigger.
  // model: The Meshy community Scoped Tactical Rifle (CC0); its red dot is a plain sight for now (the sights pass fits it). The kit burst rifle is the fallback.
  "core.twin_rifle": {
    id: "core.twin_rifle",
    displayName: "Twin-Shot Rifle",
    category: "rifle",
    kind: "hitscan",
    slot: 3,
    family: "rifle",
    fireMode: "burst",
    damage: 24,
    spread: 12e-4,
    fireIntervalTicks: 18,
    range: 300,
    magazine: 30,
    reserveMax: 150,
    pickupAmmo: 60,
    reloadTicks: 100,
    reload: { type: "magazine", tactical: 80, empty: 100, out: 0.3, in: 0.7 },
    ammo: "rifle",
    burst: { count: 2, intervalTicks: 3 },
    falloff: { start: 25, end: 70, min: 0.6, curve: "smooth" },
    kick: { pitch: [6e-3, 0.022], yaw: [4e-3, -6e-3], variance: 2e-3 },
    botDesirability: 0.66,
    botRange: [5, 40],
    pellets: 1,
    raiseTicks: 20,
    view: {
      model: "guns/scoped_tactical.glb",
      held: { medium: "guns/scoped_tactical.medium.glb", high: "guns/scoped_tactical.high.glb" },
      fallback: "weapons/burst_rifle.glb",
      viewOffset: [0.2, -0.2, 0.52],
      tracer: "#ffd36b",
      hold: { style: "long", grip: [0, -0.04, -0.175], support: [0, 0.02, 0.17], shoulder: [0, 0.03, -0.38] },
      muzzleAt: [0, 0.045, 0.39],
      sound: "fire.rifle.3"
    }
  },
  // description: The SMG that reaches: a big magazine and full damage further out than its cousins.
  // design: The SMG that reaches: lighter rounds (13) but a 40-round magazine and half again the SMG's reach (full damage to 22 m); U switches to Single, a quick, low-kick tap for the middle distance. Body kill up close 8 rounds, 0.47 s.
  // model: The Meshy community Compact Tactical Carbine (CC0); the kit SMG is the fallback.
  "core.compact_carbine": {
    id: "core.compact_carbine",
    displayName: "Compact Carbine",
    category: "smg",
    kind: "hitscan",
    slot: 7,
    family: "smg",
    damage: 13,
    spread: 5e-3,
    fireIntervalTicks: 4,
    range: 200,
    magazine: 40,
    reserveMax: 200,
    pickupAmmo: 80,
    reloadTicks: 76,
    reload: { type: "magazine", tactical: 60, empty: 76, out: 0.3, in: 0.7 },
    ammo: "light",
    fireModes: [{ mode: "auto", label: "Auto" }, { mode: "semi", label: "Single", fireIntervalTicks: 6, kick: { pitch: [4e-3], yaw: [1e-3, -1e-3] } }],
    falloff: { start: 22, end: 55, min: 0.5, curve: "smooth" },
    accuracy: { perShot: 5e-3, max: 0.07 },
    botDesirability: 0.62,
    botRange: [2, 30],
    pellets: 1,
    raiseTicks: 20,
    view: {
      model: "guns/compact_carbine.glb",
      held: { medium: "guns/compact_carbine.medium.glb", high: "guns/compact_carbine.high.glb" },
      fallback: "weapons/smg.glb",
      viewOffset: [0.2, -0.2, 0.5],
      tracer: "#ffe9a8",
      hold: { style: "long", grip: [0, -0.03, -0.07], support: [0, 0.06, 0.18], shoulder: [0, 0, -0.32] },
      muzzleAt: [0, 0.065, 0.33],
      sound: "fire.smg.b"
    }
  },
  // description: The heavy SMG: slower and harder-hitting, each round kicking higher. Pull it down and it wins.
  // design: The heavy SMG: slow (514 rpm) and hard-hitting (22 a round, five to a body, 0.47 s), each round kicking higher than the last. Pull it down and it wins close fights; spray and it climbs off the target.
  // model: The Meshy community Wooden SMG Design (CC0), held by its rear grip with the top of the receiver at the shoulder; the kit SMG is the fallback.
  "core.woodland_smg": {
    id: "core.woodland_smg",
    displayName: "Woodland SMG",
    category: "smg",
    kind: "hitscan",
    slot: 7,
    family: "smg",
    damage: 22,
    spread: 6e-3,
    fireIntervalTicks: 7,
    range: 150,
    magazine: 25,
    reserveMax: 150,
    pickupAmmo: 50,
    reloadTicks: 84,
    reload: { type: "magazine", tactical: 66, empty: 84, out: 0.3, in: 0.7 },
    ammo: "light",
    kick: { pitch: [9e-3, 0.011, 0.013, 0.015], yaw: [2e-3, 4e-3, -3e-3, -5e-3] },
    botDesirability: 0.6,
    botRange: [2, 20],
    pellets: 1,
    raiseTicks: 20,
    view: {
      model: "guns/wooden_smg.glb",
      held: { medium: "guns/wooden_smg.medium.glb", high: "guns/wooden_smg.high.glb" },
      fallback: "weapons/smg.glb",
      viewOffset: [0.2, -0.2, 0.5],
      tracer: "#ffe9a8",
      hold: { style: "long", grip: [0, -0.03, -0.29], support: [0, 0.035, 0.13], shoulder: [0, 0.05, -0.36] },
      muzzleAt: [0, 0.04, 0.37],
      sound: "fire.heavy.b"
    }
  },
  // description: A bullet hose: forty rounds gone in barely a second, with almost no climb. Get close and hold the trigger.
  // design: The bullet hose: 1,800 rpm with almost no climb, empties its 40 rounds in 1.3 s, reloads fast (0.9 s). Thirteen rounds to a body, 0.4 s, but the cone blooms wide and the rounds fade past 10 m: a corner and room gun.
  // model: The Meshy community Amarillo Carbine (CC0); the kit SMG is the fallback.
  "core.amarillo": {
    id: "core.amarillo",
    displayName: "Amarillo",
    category: "smg",
    kind: "hitscan",
    slot: 7,
    family: "smg",
    damage: 8,
    spread: 7e-3,
    fireIntervalTicks: 2,
    range: 120,
    magazine: 40,
    reserveMax: 200,
    pickupAmmo: 80,
    reloadTicks: 54,
    reload: { type: "magazine", tactical: 42, empty: 54, out: 0.3, in: 0.7 },
    ammo: "light",
    accuracy: { perShot: 4e-3, max: 0.11, recovery: 50 },
    kick: { pitch: [2e-3, 2e-3, 3e-3], yaw: [2e-3, -2e-3, 3e-3, -3e-3], visual: 0.3 },
    falloff: { start: 10, end: 28, min: 0.35, curve: "steep" },
    botDesirability: 0.58,
    botRange: [1, 14],
    pellets: 1,
    raiseTicks: 20,
    view: {
      model: "guns/amarillo.glb",
      held: { medium: "guns/amarillo.medium.glb", high: "guns/amarillo.high.glb" },
      fallback: "weapons/smg.glb",
      viewOffset: [0.2, -0.2, 0.5],
      tracer: "#fff07a",
      hold: { style: "long", grip: [0, -0.03, -0.13], support: [0, 0.04, 0.12], shoulder: [0, 0.02, -0.31] },
      muzzleAt: [0, 0.05, 0.32],
      sound: "fire.rifle.m4"
    }
  },
  // description: The energy marksman: quick, precise light-speed bolts, no drop and no lead.
  // design: The energy marksman: quick semi-automatic (360 rpm cap), 28 a shot, four to a body (0.5 s), two to the head; light-speed bolts, so no drop and no lead, where the Marksman Rifle's rounds fly and fall. A 2.4x scope (zoom 0.65).
  // ballistic: null: an energy weapon, hitscan (no flight time or drop).
  // model: The Meshy community Nova 6 Scoped Carbine (CC0), its yellow cells kept; the kit marksman rifle is the fallback.
  "core.nova6": {
    id: "core.nova6",
    displayName: "Nova 6",
    category: "rifle",
    kind: "hitscan",
    slot: 3,
    family: "marksman",
    fireMode: "semi",
    damage: 28,
    spread: 1e-3,
    fireIntervalTicks: 10,
    range: 260,
    magazine: 20,
    reserveMax: 100,
    pickupAmmo: 40,
    reloadTicks: 92,
    reload: { type: "magazine", tactical: 74, empty: 92, out: 0.3, in: 0.7 },
    ammo: "cells",
    ballistic: null,
    falloff: { start: 40, end: 120, min: 0.7, curve: "smooth" },
    kick: { pitch: [0.018], yaw: [3e-3, -3e-3], visual: 0.6 },
    botDesirability: 0.62,
    botRange: [8, 70],
    pellets: 1,
    raiseTicks: 20,
    view: {
      model: "guns/nova6.glb",
      held: { medium: "guns/nova6.medium.glb", high: "guns/nova6.high.glb" },
      fallback: "weapons/marksman.glb",
      viewOffset: [0.21, -0.21, 0.55],
      tracer: "#ffd84a",
      hold: { style: "long", grip: [0, -0.06, -0.175], support: [0, -0.02, 0.2], shoulder: [0, 0.03, -0.42] },
      muzzleAt: [0, 0.06, 0.43],
      zoomFov: 0.65,
      beam: true,
      sound: "fire.pulse"
    }
  },
  // description: Two rounds to a body, one to the head, a lever pull between shots. Old, steady, deadly.
  // design: The Lever Action of the spec (§13): 60 a round, two to a body and one to the head, rechambered by the lever between shots (0.57 s); seven rounds loaded one at a time, so a reload can be cut short to fire. Sits between the Marksman Rifle (faster, weaker) and the Sniper Rifle (one body shot, slow).
  // model: The owner's Civil War Lever Repeater (Meshy, owned; content/guns.json, 2026-11-28): 1.0 m, held copies a 50,000-triangle cut, the owner's plain Scope low on its top rail (content/optics.json rifle_scope since 2026-11-28: the Brass Sentinel stood out too far on its tall mount; aimed through the full-screen scope as before). The kit marksman rifle is the fallback.
  "core.lever_action": {
    id: "core.lever_action",
    displayName: "Lever-Action",
    category: "sniper",
    kind: "hitscan",
    slot: 5,
    family: "marksman",
    fireMode: "semi",
    damage: 60,
    spread: 8e-4,
    fireIntervalTicks: 34,
    range: 400,
    magazine: 7,
    reserveMax: 35,
    pickupAmmo: 14,
    reloadTicks: 168,
    reload: { type: "shell", start: 14, each: 22, end: 14 },
    raiseTicks: 22,
    ammo: "sniper",
    falloff: { start: 50, end: 140, min: 0.75, curve: "smooth" },
    kick: { pitch: [0.05], yaw: [6e-3, -4e-3], visual: 1 },
    botDesirability: 0.6,
    botRange: [8, 80],
    pellets: 1,
    view: {
      model: "guns/lever_repeater.glb",
      held: { medium: "guns/lever_repeater.medium.glb", high: "guns/lever_repeater.high.glb" },
      fallback: "weapons/marksman.glb",
      viewOffset: [0.2, -0.2, 0.62],
      tracer: "#ffe0a0",
      hold: { style: "long", grip: [0, 0.02, -0.235], support: [0, 0.04, 0.12], shoulder: [0, -0.05, -0.49] },
      muzzleAt: [0, 0.08, 0.5],
      zoomFov: 0.6,
      sound: "fire.sniper"
    }
  },
  // description: A six-shot revolving shotgun: lighter blasts than the pump, but they keep coming.
  // design: A six-shot revolving shotgun: a lighter blast than the pump (9 pellets of 11, so not a one-shot kill) that comes again in a quarter of a second, six times, then loads shell by shell. Two quick blasts beat one big one if you keep your aim.
  // model: The Meshy community Runebreaker Revolver (CC0): a revolving long gun with shells on its stock; the kit shotgun is the fallback.
  "core.runebreaker": {
    id: "core.runebreaker",
    displayName: "Runebreaker",
    category: "shotgun",
    kind: "hitscan",
    slot: 4,
    family: "shotgun",
    fireMode: "semi",
    damage: 11,
    pellets: 9,
    spread: 0.06,
    fireIntervalTicks: 16,
    range: 36,
    magazine: 6,
    reserveMax: 36,
    pickupAmmo: 12,
    reloadTicks: 144,
    reload: { type: "shell", start: 14, each: 20, end: 10 },
    raiseTicks: 18,
    ammo: "shells",
    kick: { pitch: [0.045], yaw: [8e-3, -6e-3] },
    botDesirability: 0.62,
    botRange: [0, 9],
    view: {
      model: "guns/runebreaker.glb",
      held: { medium: "guns/runebreaker.medium.glb", high: "guns/runebreaker.high.glb" },
      fallback: "weapons/shotgun.glb",
      viewOffset: [0.2, -0.2, 0.6],
      tracer: "#ff9ab0",
      hold: { style: "long", grip: [0, -0.015, -0.19], support: [0, 0.045, 0.14], shoulder: [0, -0.04, -0.49] },
      reloadSound: "reload.end.b",
      muzzleAt: [0, 0.08, 0.5],
      sound: "fire.shotgun"
    }
  },
  // description: One heavy lead ball, then a long reload. Make it count: up close it's a kill.
  // design: One heavy lead ball, then a reload (1.6 s): a body kill inside 8 m (100), half that by 40 m, always a kill to the head, and a shove. The ball is slow (210 m/s) and drops, so past 20 m you lead and lob it. The Medieval set's sidearm; the Gilded Pistol stays the rare one-shot kill.
  // ballistic: A round ball: slow, falling fast, losing speed (and damage, by impact speed) quickly.
  // model: The Meshy community Ornate Flintlock Pistol (CC0), a long horse pistol, built 0.56 m long; the Gilded Pistol's kit model is the fallback.
  "core.flintlock_pistol": {
    id: "core.flintlock_pistol",
    displayName: "Flintlock Pistol",
    category: "pistol",
    kind: "hitscan",
    slot: 2,
    family: "revolver",
    fireMode: "semi",
    damage: 100,
    spread: 3e-3,
    fireIntervalTicks: 30,
    range: 120,
    magazine: 1,
    reserveMax: 12,
    pickupAmmo: 6,
    reloadTicks: 96,
    raiseTicks: 18,
    ammo: "light",
    ballistic: { velocity: 210, drag: 0.9, gravityScale: 1.6, tracerEvery: 1 },
    accuracy: { base: 3e-3 },
    falloff: { start: 8, end: 40, min: 0.5, curve: "smooth" },
    kick: { pitch: [0.11], yaw: [0.014, -0.01], visual: 1.4 },
    knockback: 5,
    botDesirability: 0.55,
    botRange: [2, 22],
    pellets: 1,
    view: {
      model: "guns/flintlock_pistol.glb",
      held: { medium: "guns/flintlock_pistol.medium.glb", high: "guns/flintlock_pistol.high.glb" },
      fallback: "weapons/gilded_pistol.glb",
      viewOffset: [0.2, -0.18, 0.46],
      tracer: "#ffe0a0",
      hold: { style: "pistol", grip: [0, -0.045, -0.23], support: [-0.02, -0.055, -0.22], rake: 30 },
      muzzleAt: [0, 0.03, 0.28],
      muzzle: { effect: "wide_flash_02", scale: 0.3 },
      sound: "fire.revolver"
    }
  },
  // description: A silent bolt that downs an unarmoured player in one hit, if you lead and lift for its flight.
  // design: A bolt you can watch fly: 100 on a hit (an unarmoured player down in one), but it flies at 75 m/s and drops, so past 20 m you lead and lift. No flash, no tracer line: the bolt itself is all anyone sees. One bolt, then a 1 s reload. The Medieval set's precision weapon.
  // model: The owner's Medieval Repeating Arbalest (Meshy, owned; content/guns.json, 2026-11-28): 0.95 m, its bow 0.68 m across, held copies a 50,000-triangle cut, the owner's plain Scope low on its top rail (content/optics.json rifle_scope since 2026-11-28: the Brass Sentinel stood out too far on its tall mount; aimed through the full-screen scope as before); its bolt in flight is drawn in code (the `arrow` look). The kit marksman rifle is the fallback.
  "core.crossbow": {
    id: "core.crossbow",
    displayName: "Crossbow",
    category: "sniper",
    kind: "projectile",
    slot: 5,
    fireMode: "semi",
    spread: 1e-3,
    fireIntervalTicks: 40,
    range: 0,
    magazine: 1,
    reserveMax: 15,
    pickupAmmo: 5,
    reloadTicks: 62,
    raiseTicks: 20,
    projectile: {
      speed: 75,
      gravity: 7,
      fuseSeconds: 20,
      splashRadius: 0,
      splashDamage: 0,
      splashEdgeDamage: 0,
      selfDamageScale: 0,
      visual: "arrow",
      impactDamage: 100,
      sticky: "world"
    },
    ammo: "sniper",
    recoil: { bloom: 0, maxBloom: 0, recover: 0 },
    kick: { pitch: [0.02], yaw: [3e-3, -3e-3], variance: 2e-3, delay: 4, settle: 8, rate: 0.12, visual: 0.5 },
    botDesirability: 0.55,
    botRange: [6, 45],
    damage: 0,
    pellets: 1,
    view: {
      model: "guns/repeating_arbalest.glb",
      held: { medium: "guns/repeating_arbalest.medium.glb", high: "guns/repeating_arbalest.high.glb" },
      fallback: "weapons/marksman.glb",
      viewOffset: [0.2, -0.2, 0.55],
      tracer: "#e8e2d0",
      hold: { style: "long", grip: [0, -0.01, -0.185], support: [0, 0, 0.2], shoulder: [0, -0.03, -0.465] },
      reloadSound: "reload.end.c",
      impactSound: "impact.hard.1",
      muzzleAt: [0, 0.06, 0.42],
      zoomFov: 0.7,
      muzzle: { effect: "none" },
      sound: "fire.disc"
    }
  },
  // description: Bright orange bolts at a steady rate. Fast, but not instant: lead anyone running past.
  // design: The Sci-fi set's automatic: bright orange bolts at 600 rpm, 21 each (five to a body, 0.4 s), fast (110 m/s) but not instant, so a moving target past 15 m needs a little lead; no splash and no drop. The Plasma Rifle lobs slower, splashing balls; the Laser Rifle burns without ammo.
  // model: The Meshy community Blaster X-42 (CC0); the kit plasma rifle is the fallback.
  "core.blaster_x42": {
    id: "core.blaster_x42",
    displayName: "Blaster X-42",
    category: "rifle",
    kind: "projectile",
    slot: 9,
    spread: 6e-3,
    fireIntervalTicks: 6,
    range: 0,
    magazine: 36,
    reserveMax: 144,
    pickupAmmo: 48,
    reloadTicks: 84,
    projectile: {
      speed: 110,
      gravity: 0,
      fuseSeconds: 1.6,
      splashRadius: 0,
      splashDamage: 0,
      splashEdgeDamage: 0,
      selfDamageScale: 0,
      visual: "blasterBolt",
      impactDamage: 21
    },
    ammo: "cells",
    recoil: { bloom: 4e-3, maxBloom: 0.025, recover: 2e-3 },
    kick: { pitch: [8e-3], yaw: [2e-3, -2e-3], variance: 2e-3, delay: 4, settle: 10, rate: 0.25, visual: 0.5 },
    botDesirability: 0.66,
    botRange: [3, 35],
    damage: 0,
    pellets: 1,
    raiseTicks: 20,
    view: {
      model: "guns/blaster_x42.glb",
      held: { medium: "guns/blaster_x42.medium.glb", high: "guns/blaster_x42.high.glb" },
      fallback: "weapons/plasma.glb",
      viewOffset: [0.2, -0.2, 0.52],
      tracer: "#ff8a1e",
      hold: { style: "long", grip: [0, -0.06, -0.17], support: [0, -0.01, 0.2], shoulder: [0, 0.02, -0.35] },
      reloadSound: "reload.ak",
      muzzleAt: [0, 0.04, 0.36],
      sound: "fire.plasma.b",
      impactSound: "impact.energy"
    }
  },
  // description: A sidearm that never reloads: instant laser shots until it overheats.
  // design: A sidearm that never reloads: blue laser shots (20, five to a body, 0.53 s), instant, but every shot heats it; nine quick shots overheat it and it locks until it cools. Pace your trigger and it never runs dry.
  // model: The owner's Laser Blaster Pistol (Meshy, owned; content/guns.json, 2026-11-29): 0.27 m, held copies a 40,000-triangle cut, its copper coils lit (glow). The kit pulse pistol is the fallback.
  "core.laser_blaster": {
    id: "core.laser_blaster",
    displayName: "Laser Blaster",
    category: "pistol",
    kind: "hitscan",
    slot: 2,
    fireMode: "semi",
    damage: 20,
    spread: 2e-3,
    fireIntervalTicks: 8,
    range: 80,
    magazine: 0,
    reserveMax: 0,
    pickupAmmo: 0,
    reloadTicks: 0,
    heat: { perShot: 0.11, coolPerTick: 0.012 },
    recoil: { bloom: 3e-3, maxBloom: 0.015, recover: 2e-3 },
    kick: { pitch: [0.01], yaw: [2e-3, -2e-3], variance: 2e-3, delay: 3, settle: 12, rate: 0.3, visual: 0.45 },
    botDesirability: 0.5,
    botRange: [2, 28],
    pellets: 1,
    raiseTicks: 20,
    view: {
      model: "guns/laser_blaster_pistol.glb",
      held: { medium: "guns/laser_blaster_pistol.medium.glb", high: "guns/laser_blaster_pistol.high.glb" },
      fallback: "weapons/pulse_pistol.glb",
      viewOffset: [0.2, -0.18, 0.42],
      tracer: "#46c8ff",
      hold: { style: "pistol", grip: [0, -0.035, -0.09], support: [-0.02, -0.045, -0.08], rake: 22 },
      reloadSound: "reload.bolt",
      impactSound: "fx.8",
      muzzleAt: [0, 0.055, 0.135],
      beam: true,
      sound: "fire.laser.b"
    }
  },
  // description: Slow stingers that turn toward the nearest enemy and poison them. Easy to land, slow to kill.
  // design: Stingers that find their mark: slow (32 m/s) darts that turn toward the nearest enemy ahead within 22 m, 16 a hit and a short poison. Easy to land, slow to kill (six hits); strafing players outrun them up close. A Chaos-set oddball.
  // model: The owner's Hornet Needler (Meshy, owned; content/guns.json, 2026-11-29): 0.32 m, held copies a 40,000-triangle cut, its amber panels gently lit (glow). The kit pulse pistol is the fallback.
  "core.hornet": {
    id: "core.hornet",
    displayName: "Hornet",
    category: "special",
    kind: "projectile",
    slot: 2,
    fireMode: "semi",
    spread: 0.01,
    fireIntervalTicks: 12,
    range: 0,
    magazine: 10,
    reserveMax: 60,
    pickupAmmo: 20,
    reloadTicks: 80,
    projectile: {
      speed: 32,
      gravity: 0,
      fuseSeconds: 2.2,
      splashRadius: 0,
      splashDamage: 0,
      splashEdgeDamage: 0,
      selfDamageScale: 0,
      visual: "stinger",
      impactDamage: 16,
      homing: { turnRate: 3.2, range: 22 },
      status: { kind: "poison", seconds: 2 }
    },
    ammo: "cells",
    recoil: { bloom: 0, maxBloom: 0, recover: 0 },
    kick: { pitch: [0.012], yaw: [3e-3, -3e-3], variance: 3e-3, delay: 3, settle: 10, rate: 0.3, visual: 0.5 },
    botDesirability: 0.55,
    botRange: [3, 22],
    damage: 0,
    pellets: 1,
    raiseTicks: 20,
    view: {
      model: "guns/hornet_needler.glb",
      held: { medium: "guns/hornet_needler.medium.glb", high: "guns/hornet_needler.high.glb" },
      fallback: "weapons/pulse_pistol.glb",
      viewOffset: [0.2, -0.18, 0.44],
      tracer: "#ffd23a",
      hold: { style: "pistol", grip: [0, -0.03, -0.1], support: [-0.02, -0.04, -0.09], rake: 30 },
      impactSound: "impact.flesh.8",
      muzzleAt: [0, 0.04, 0.16],
      sound: "fire.swarm.b"
    }
  },
  // description: The long blade: two cuts down a body, with more reach than a knife.
  // design: The long blade: 70 a cut, two to a body, at a 2.6 m reach (the knife's 2.2), a cut every 0.57 s. Reach and a two-hit kill against the Scimitar's speed.
  // model: The Meshy community Dragon Katana 3D (CC0; weapons intake of 2026-11-18), 1 m long; the knife is the fallback.
  "core.katana": {
    id: "core.katana",
    displayName: "Katana",
    category: "melee",
    kind: "melee",
    slot: 1,
    fireMode: "semi",
    damage: 70,
    fireIntervalTicks: 34,
    range: 2.6,
    magazine: 0,
    reserveMax: 0,
    pickupAmmo: 0,
    reloadTicks: 0,
    raiseTicks: 14,
    botDesirability: 0.4,
    botRange: [0, 2.4],
    pellets: 1,
    spread: 0,
    view: {
      model: "guns/katana.glb",
      held: { medium: "guns/katana.medium.glb", high: "guns/katana.high.glb" },
      fallback: "weapons/knife.glb",
      viewOffset: [0.26, -0.28, 0.42],
      tracer: "#ffffff",
      sound: "weapon.swing.6",
      hold: { style: "melee", grip: [0, 0, -0.38] },
      impactSound: "impact.melee.16"
    }
  },
  // description: The quick blade: light, fast cuts, and you run a little faster holding it.
  // design: The quick blade: light cuts (36) every 0.27 s, three to a body (0.53 s), and you run a little faster with it (1.05). Keep slashing on the move.
  // model: The Meshy community Scimitar Sword (CC0; weapons intake of 2026-11-18), 0.9 m, stood on its edge (`roll`); the knife is the fallback.
  "core.scimitar": {
    id: "core.scimitar",
    displayName: "Scimitar",
    category: "melee",
    kind: "melee",
    slot: 1,
    withShield: true,
    fireMode: "semi",
    damage: 36,
    fireIntervalTicks: 16,
    range: 2.3,
    magazine: 0,
    reserveMax: 0,
    pickupAmmo: 0,
    reloadTicks: 0,
    raiseTicks: 10,
    handling: { move: 1.05 },
    botDesirability: 0.4,
    botRange: [0, 2.2],
    pellets: 1,
    spread: 0,
    view: {
      model: "guns/scimitar.glb",
      held: { medium: "guns/scimitar.medium.glb", high: "guns/scimitar.high.glb" },
      fallback: "weapons/knife.glb",
      viewOffset: [0.26, -0.28, 0.42],
      tracer: "#ffffff",
      sound: "weapon.swing.6",
      hold: { style: "melee", grip: [0, 0, -0.33] },
      impactSound: "impact.melee.16"
    }
  },
  // description: A slow, mighty swing that sends people flying: off ledges, into hazards, out of the fight.
  // design: The home run: a slow swing (0.7 s) for 45 that knocks the target flying (14 m/s along the swing, the Battle Axe's 6): off ledges, into hazards, out of the fight.
  // model: The owner's own Futuristic Baseball Bat (Meshy, owned; weapons intake of 2026-11-18), 0.86 m; the knife is the fallback.
  "core.baseball_bat": {
    id: "core.baseball_bat",
    displayName: "Baseball Bat",
    category: "melee",
    kind: "melee",
    slot: 1,
    fireMode: "semi",
    damage: 45,
    fireIntervalTicks: 42,
    range: 2.5,
    magazine: 0,
    reserveMax: 0,
    pickupAmmo: 0,
    reloadTicks: 0,
    raiseTicks: 14,
    knockback: 14,
    botDesirability: 0.4,
    botRange: [0, 2.4],
    pellets: 1,
    spread: 0,
    view: {
      model: "guns/baseball_bat.glb",
      held: { medium: "guns/baseball_bat.medium.glb", high: "guns/baseball_bat.high.glb" },
      fallback: "weapons/knife.glb",
      viewOffset: [0.26, -0.3, 0.42],
      tracer: "#ffffff",
      sound: "fire.knife",
      hold: { style: "melee", grip: [0, 0, -0.32] },
      impactSound: "impact.melee.8"
    }
  },
  // design: Hold it up and walk in: a hit shape 0.74 × 0.45 m on the left arm; what meets its face loses 80 % (blasts and hits from the side or behind get through), raised on the second trigger in front of chest and face. A bash for 30 that shoves (8 m/s). You move a little slower (0.92). Switch to a gun to shoot back.
  // model: The Meshy community space shield (CC0; weapons intake of 2026-11-18), 0.74 m wide, its handle toward you; the knife is the fallback.
  "core.space_shield": {
    id: "core.space_shield",
    displayName: "Space Shield",
    category: "melee",
    hidden: true,
    kind: "melee",
    slot: 1,
    fireMode: "semi",
    damage: 30,
    fireIntervalTicks: 36,
    range: 2.1,
    magazine: 0,
    reserveMax: 0,
    pickupAmmo: 0,
    reloadTicks: 0,
    raiseTicks: 16,
    knockback: 8,
    guard: { block: 0.8, arc: 120, size: [0.74, 0.45], health: 300, blast: 2 },
    offhand: true,
    handling: { move: 0.92 },
    botDesirability: 0.3,
    botRange: [0, 2],
    pellets: 1,
    spread: 0,
    view: {
      model: "guns/space_shield.glb",
      held: { medium: "guns/space_shield.medium.glb", high: "guns/space_shield.high.glb" },
      fallback: "weapons/knife.glb",
      viewOffset: [0.76, -0.47, 0.74],
      tracer: "#ffd36b",
      sound: "fire.knife",
      hold: { style: "melee", grip: [0, 0, -0.07] }
    }
  },
  // description: The Heart Seeker: a support sidearm whose little slime seeks out a hurt teammate ahead and heals them.
  // design: A support sidearm: it fires a small slime that turns toward the nearest hurt teammate ahead (25 m) and heals them 25; it passes harmlessly through enemies and never hurts anyone. Four slimes, then a reload. Bots don't carry it (they would fire it at enemies).
  // model: The owner's Heart Seeker Health Gun (Meshy, owned; content/guns.json, 2026-11-29): 0.28 m, held copies a 40,000-triangle cut, its emerald nanite chamber lit (glow), its red crosses green as the medkit's; the slime in flight is the Meshy community slime (guns/slime.glb). The kit pulse pistol is the fallback.
  "core.heart_taser": {
    id: "core.heart_taser",
    displayName: "Heart Seeker",
    category: "special",
    kind: "projectile",
    slot: 2,
    fireMode: "semi",
    spread: 4e-3,
    fireIntervalTicks: 30,
    range: 0,
    magazine: 4,
    reserveMax: 16,
    pickupAmmo: 8,
    reloadTicks: 90,
    projectile: {
      speed: 20,
      gravity: 3,
      fuseSeconds: 3,
      splashRadius: 0,
      splashDamage: 0,
      splashEdgeDamage: 0,
      selfDamageScale: 0,
      visual: "slime",
      heal: 25,
      homing: { turnRate: 3.5, range: 25 }
    },
    ammo: "cells",
    recoil: { bloom: 0, maxBloom: 0, recover: 0 },
    kick: { pitch: [8e-3], yaw: [2e-3, -2e-3], variance: 2e-3, delay: 3, settle: 10, rate: 0.3, visual: 0.4 },
    botDesirability: 0,
    botRange: [0, 0],
    damage: 0,
    pellets: 1,
    raiseTicks: 20,
    view: {
      model: "guns/heart_seeker.glb",
      held: { medium: "guns/heart_seeker.medium.glb", high: "guns/heart_seeker.high.glb" },
      fallback: "weapons/pulse_pistol.glb",
      viewOffset: [0.2, -0.18, 0.42],
      tracer: "#ff8fc8",
      hold: { style: "pistol", grip: [0, -0.03, -0.075], support: [-0.02, -0.04, -0.065], rake: 20 },
      impactSound: "impact.flesh.8",
      muzzleAt: [0, 0.04, 0.14],
      muzzle: { effect: "none" },
      sound: "fire.railgun.c"
    }
  },
  // description: A round bronze arena shield: hold it up to turn blows from the front, bash to shove.
  // design: A round wooden-and-bronze shield, 0.73 m across, as a hit shape on the left arm: what meets its face, or a blast in front of it, loses 75 % (side and behind get through); 350 health, worn by what it stops, it breaks at none. Raised with the Gladius (second trigger) it covers chest and face, the top of the head above it. A bash for 30 that shoves (8 m/s); you move a little slower (0.93). Pairs with the Gladius.
  // model: The Meshy community Ornate Gladiator Shield (CC0; owner's Drive, 2026-11-28), 0.62 m across; the knife is the fallback.
  "core.gladiator_shield": {
    id: "core.gladiator_shield",
    displayName: "Gladiator Shield",
    category: "melee",
    kind: "melee",
    slot: 1,
    fireMode: "semi",
    damage: 30,
    fireIntervalTicks: 36,
    range: 2.1,
    magazine: 0,
    reserveMax: 0,
    pickupAmmo: 0,
    reloadTicks: 0,
    raiseTicks: 16,
    knockback: 8,
    guard: { block: 0.75, arc: 120, size: [0.73, 0.73], health: 350, blast: 2 },
    offhand: true,
    handling: { move: 0.93 },
    botDesirability: 0.3,
    botRange: [0, 2],
    pellets: 1,
    spread: 0,
    view: {
      model: "guns/gladiator_shield.glb",
      held: { medium: "guns/gladiator_shield.medium.glb", high: "guns/gladiator_shield.high.glb" },
      fallback: "weapons/knife.glb",
      viewOffset: [0.75, -0.49, 0.72],
      modelScale: [1.18, 1.18, 1.18],
      tracer: "#d9b25a",
      sound: "fire.knife",
      hold: { style: "melee", grip: [0, 0, -0.05] }
    }
  },
  // description: A tall tactical shield with a glass peek window: blocks more from the front, slows you more.
  // design: The best blocker: a hit shape 0.62 × 1.15 m on the left arm (knees to head); a round, pellet, throw or strike that meets its face (within 60 degrees of straight on) loses 90 %, as does a blast in front of it; hits from the side or behind don't. What it stops wears it (500 health, blasts twice over): cracked under half, splintered under a fifth, broken at none. Raised (second trigger) it covers chest and face. A bash for 25 that shoves hard (10 m/s); you move slower (0.88). Its peek window is clear glass (content/guns.json `glass`). Reload plants it as cover in front of you (`deploy`: a 1.95 m middle that hides someone standing, between two 1.09 m wings that hide someone crouched, 2.2 m across, with the sandbags' rules: it stops every round and throw, takes the damage, 500 health, breaks; blasts hurt it at their plain rate). Use beside your own takes it back with the wear it has.
  // model: The Meshy community Tactical Riot Shield, held (CC0; owner's Drive, 2026-11-28), 0.95 m tall, its window cut out and glazed, its cyan lines lit; the knife is the fallback. Its deployed version (guns/riot_shield_deployed.glb, Extended Wings) is what Reload plants as cover (`deploy`), stretched to fill the cover's boxes (its tall middle and lower wings match them: 1.4 × across, 2.05 × up).
  "core.riot_shield": {
    id: "core.riot_shield",
    displayName: "Riot Shield",
    category: "melee",
    kind: "melee",
    slot: 1,
    fireMode: "semi",
    damage: 25,
    fireIntervalTicks: 36,
    range: 2.1,
    magazine: 0,
    reserveMax: 0,
    pickupAmmo: 0,
    reloadTicks: 0,
    raiseTicks: 16,
    knockback: 10,
    guard: { block: 0.9, arc: 120, size: [0.62, 1.15], health: 500, blast: 2 },
    offhand: true,
    deploy: {
      boxes: [{ half: [0.49, 0.975, 0.08], at: [0, 0] }, { half: [0.315, 0.545, 0.08], at: [-0.805, 0] }, { half: [0.315, 0.545, 0.08], at: [0.805, 0] }],
      health: 500,
      model: "guns/riot_shield_deployed.glb"
    },
    handling: { move: 0.88 },
    botDesirability: 0.3,
    botRange: [0, 2],
    pellets: 1,
    spread: 0,
    view: {
      model: "guns/riot_shield.glb",
      held: { medium: "guns/riot_shield.medium.glb", high: "guns/riot_shield.high.glb" },
      fallback: "weapons/knife.glb",
      viewOffset: [0.74, -0.78, 0.78],
      modelScale: [1.1, 1.21, 1.1],
      tracer: "#36d8ff",
      sound: "fire.knife",
      hold: { style: "melee", grip: [0, 0, -0.05] }
    }
  },
  // description: A tall cowhide war shield: light, it turns blows from the front and lets you keep moving.
  // design: A tall cowhide isihlangu, 0.55 × 1.45 m (its foot on the ground, it reaches the chin; owner 2026-12-04), as a hit shape on the left arm: what meets its face, or a blast in front of it, loses 65 % (the least of the shields; side and behind get through); 250 health, worn by what it stops, it breaks at none. A bash for 25 that shoves (7 m/s); you move nearly at full speed (0.95). Pairs with the Spear (which keeps its throw on the second trigger, so the shield stays at the side).
  // model: The Meshy community Zulu Ishlangu Shield (CC0; owner's Drive, 2026-11-28), 1.05 × 0.375 m as built, drawn 1.45 × 0.55 m (`modelScale`); drawn turned half round (`faceFlip`; owner 2026-12-04): its stick and cross-bindings toward the holder, the plain hide to the enemy, the left fist round the stick at the middle (the hold's grip, in the turned frame); the knife is the fallback.
  "core.zulu_shield": {
    id: "core.zulu_shield",
    displayName: "Zulu Shield",
    category: "melee",
    kind: "melee",
    slot: 1,
    fireMode: "semi",
    damage: 25,
    fireIntervalTicks: 36,
    range: 2.1,
    magazine: 0,
    reserveMax: 0,
    pickupAmmo: 0,
    reloadTicks: 0,
    raiseTicks: 16,
    knockback: 7,
    guard: { block: 0.65, arc: 120, size: [0.55, 1.45], health: 250, blast: 2 },
    offhand: true,
    handling: { move: 0.95 },
    botDesirability: 0.3,
    botRange: [0, 2],
    pellets: 1,
    spread: 0,
    view: {
      model: "guns/zulu_shield.glb",
      held: { medium: "guns/zulu_shield.medium.glb", high: "guns/zulu_shield.high.glb" },
      fallback: "weapons/knife.glb",
      viewOffset: [0.68, -0.76, 0.72],
      modelScale: [1.46, 1.38, 1.38],
      tracer: "#e8e0d0",
      sound: "fire.knife",
      faceFlip: true,
      hold: { style: "melee", grip: [0, 0, -0.056] }
    }
  },
  // description: The Roman short sword: quick thrusts, two to a body.
  // design: Between the knife and the Katana: 55 a cut, two to a body, at 2.3 m, a cut every 0.4 s.
  // model: The Meshy community Ornate Roman Gladius (CC0; owner's Drive, 2026-11-28), 0.66 m long, held by its grip; the knife is the fallback.
  "core.gladius": {
    id: "core.gladius",
    displayName: "Gladius",
    category: "melee",
    kind: "melee",
    slot: 1,
    withShield: true,
    fireMode: "semi",
    damage: 55,
    fireIntervalTicks: 24,
    range: 2.3,
    magazine: 0,
    reserveMax: 0,
    pickupAmmo: 0,
    reloadTicks: 0,
    raiseTicks: 12,
    botDesirability: 0.4,
    botRange: [0, 2.2],
    pellets: 1,
    spread: 0,
    view: {
      model: "guns/gladius.glb",
      held: { medium: "guns/gladius.medium.glb", high: "guns/gladius.high.glb" },
      fallback: "weapons/knife.glb",
      viewOffset: [0.22, -0.24, 0.42],
      tracer: "#ffffff",
      sound: "fire.knife",
      hold: { style: "melee", grip: [0, 0, -0.24] }
    }
  },
  // description: One rocket that finds heat: it turns toward the nearest enemy ahead of it. Slower than a Rocket Launcher's, it can't dodge round a corner.
  // model: The owner's own Modular Classic RPG (Meshy, owned, 2026-11-27; content/guns.json), as Blast Rockets and the Guided Rocket carry it; sharper copies in your own hands at Medium and High.
  // design: Owner, 2026-11-28: a heat-seeking RPG as a new launcher, the Swarm Launcher's homing (sim/match.ts steer: the nearest enemy ahead within range) on one heavier rocket; it turns more slowly than the swarm's (2.2 rad/s against 2.6), so a sidestep late still beats it.
  // vehicleDamage: Rockets hurt vehicles (owner, 2026-11-08): twice what they do to anyone else, impact and blast, before a vehicle's armour.
  "core.heat_rpg": {
    id: "core.heat_rpg",
    displayName: "Heat-Seeker",
    category: "explosive",
    kind: "projectile",
    slot: 8,
    fireIntervalTicks: 48,
    range: 0,
    magazine: 1,
    reserveMax: 6,
    pickupAmmo: 3,
    reloadTicks: 70,
    raiseTicks: 34,
    handling: { move: 0.9, sprintExit: 12 },
    botDesirability: 0.8,
    botRange: [10, 50],
    vehicleDamage: 2,
    ammo: "explosive",
    projectile: {
      speed: 22,
      gravity: 0,
      fuseSeconds: 5,
      splashRadius: 4,
      splashDamage: 95,
      splashEdgeDamage: 15,
      selfDamageScale: 0.6,
      visual: "rocket",
      impactDamage: 30,
      homing: { turnRate: 2.2, range: 55 }
    },
    damage: 0,
    pellets: 1,
    spread: 0,
    view: {
      model: "guns/rpg7.glb",
      held: { medium: "guns/rpg7.medium.glb", high: "guns/rpg7.high.glb" },
      fallback: "weapons/rockets.glb",
      muzzleAt: [0, 0.04, 0.47],
      viewOffset: [0.24, -0.305, 0.415],
      tracer: "#ff6a3d",
      sound: "fire.rockets",
      hold: { style: "long", grip: [0, -0.055, 0.085], support: [0, -5e-3, 0.2], shoulder: [0, 0.04, -0.3] }
    }
  },
  // description: A small, quiet-looking pistol: seven rounds, quick to the hand.
  // model: The owner's own WW2-era spy pistol (Walther PPK Covert Pistol) (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; the pistol's kit model is the fallback.
  // design: Owner, 2026-11-27: a new gun on the pistol family's rules (docs/WEAPONS_INTAKE_1127.md); its numbers a step off the Pistol's.
  "core.covert_pistol": {
    id: "core.covert_pistol",
    displayName: "Covert Pistol",
    category: "pistol",
    kind: "hitscan",
    slot: 2,
    family: "pistol",
    fireMode: "semi",
    damage: 22,
    spread: 25e-4,
    range: 110,
    magazine: 7,
    reserveMax: 70,
    pickupAmmo: 24,
    reloadTicks: 66,
    reload: { type: "magazine", tactical: 50, empty: 66, out: 0.3, in: 0.65 },
    raiseTicks: 9,
    ammo: "light",
    botDesirability: 0.35,
    botRange: [2, 25],
    pellets: 1,
    fireIntervalTicks: 10,
    view: {
      model: "guns/ppk.glb",
      held: { medium: "guns/ppk.medium.glb", high: "guns/ppk.high.glb" },
      fallback: "weapons/pistol.glb",
      viewOffset: [0.2, -0.18, 0.42],
      tracer: "#ffe08a",
      hold: { style: "pistol", grip: [0, -0.045, -0.047], support: [-0.02, -0.045, -0.04], rake: 15 },
      muzzleAt: [0, 0.035, 0.08],
      sound: "fire.pistol"
    }
  },
  // description: A full-size service pistol: a heavier round than the Pistol, a touch slower to follow up.
  // model: The owner's own SIG P229 Duty Pistol (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; the pistol's kit model is the fallback.
  // design: Owner, 2026-11-27: a new gun on the pistol family's rules (docs/WEAPONS_INTAKE_1127.md); its numbers a step off the Pistol's.
  "core.duty_pistol": {
    id: "core.duty_pistol",
    displayName: "Duty Pistol",
    category: "pistol",
    kind: "hitscan",
    slot: 2,
    family: "pistol",
    fireMode: "semi",
    damage: 27,
    spread: 2e-3,
    range: 110,
    magazine: 12,
    reserveMax: 96,
    pickupAmmo: 24,
    reloadTicks: 66,
    reload: { type: "magazine", tactical: 50, empty: 66, out: 0.3, in: 0.65 },
    raiseTicks: 9,
    ammo: "light",
    botDesirability: 0.35,
    botRange: [2, 25],
    pellets: 1,
    fireIntervalTicks: 10,
    view: {
      model: "guns/p229.glb",
      held: { medium: "guns/p229.medium.glb", high: "guns/p229.high.glb" },
      fallback: "weapons/pistol.glb",
      viewOffset: [0.2, -0.18, 0.42],
      tracer: "#ffe08a",
      hold: { style: "pistol", grip: [0, -0.036, -0.06], support: [-0.02, -0.042, -0.05], rake: 15 },
      muzzleAt: [0, 0.035, 0.095],
      sound: "fire.pistol"
    }
  },
  // description: A compact, fast-firing submachine gun with a folding stock.
  // model: The owner's own CZ Scorpion EVO 3 SMG (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; the smg's kit model is the fallback.
  // design: Owner, 2026-11-27: a new gun on the smg family's rules (docs/WEAPONS_INTAKE_1127.md); its numbers a step off the Submachine Gun's.
  "core.scorpion_evo": {
    id: "core.scorpion_evo",
    displayName: "Scorpion EVO",
    category: "smg",
    kind: "hitscan",
    slot: 7,
    family: "smg",
    damage: 14,
    spread: 6e-3,
    fireIntervalTicks: 4,
    range: 100,
    magazine: 30,
    reserveMax: 192,
    pickupAmmo: 64,
    reloadTicks: 72,
    reload: { type: "magazine", tactical: 54, empty: 72, out: 0.3, in: 0.65 },
    raiseTicks: 12,
    ammo: "light",
    botDesirability: 0.6,
    botRange: [0, 18],
    pellets: 1,
    view: {
      model: "guns/scorpion_evo.glb",
      held: { medium: "guns/scorpion_evo.medium.glb", high: "guns/scorpion_evo.high.glb" },
      fallback: "weapons/smg.glb",
      viewOffset: [0.2, -0.22, 0.5],
      tracer: "#ffe9a8",
      hold: { style: "long", grip: [0, 0, -0.08], support: [0, 0.05, 0.16], shoulder: [0, 0.07, -0.3] },
      sound: "fire.smg.b",
      muzzleAt: [0, 0.095, 0.305]
    }
  },
  // description: A tiny bullet hose: very fast, very wild, gone in a blink.
  // model: The owner's own Micro Uzi SMG (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; the machine pistol's kit model is the fallback.
  // design: Owner, 2026-11-27: a new gun on the machine_pistol family's rules (docs/WEAPONS_INTAKE_1127.md); its numbers a step off the Machine Pistol's.
  "core.micro_uzi": {
    id: "core.micro_uzi",
    displayName: "Micro Uzi",
    category: "smg",
    kind: "hitscan",
    slot: 2,
    family: "machine_pistol",
    damage: 7,
    spread: 0.03,
    fireIntervalTicks: 3,
    range: 60,
    magazine: 32,
    reserveMax: 144,
    pickupAmmo: 48,
    reloadTicks: 60,
    raiseTicks: 12,
    botRange: [0, 14],
    ammo: "light",
    recoil: { bloom: 6e-3, maxBloom: 0.07, recover: 2e-3 },
    pellets: 1,
    botDesirability: 0.5,
    view: {
      model: "guns/micro_uzi.glb",
      held: { medium: "guns/micro_uzi.medium.glb", high: "guns/micro_uzi.high.glb" },
      fallback: "weapons/machine_pistol.glb",
      viewOffset: [0.2, -0.21, 0.45],
      tracer: "#ffe9a8",
      hold: { style: "long", grip: [0, 0.01, 0.035], support: [0, 0.06, 0.13], shoulder: [0, 0.07, -0.28] },
      muzzleAt: [0, 0.095, 0.285],
      sound: "fire.heavy.l86.fast"
    }
  },
  // description: A bullpup with a fifty-round top magazine: long sprays, a slow reload.
  // model: The owner's own FN P90 Bullpup PDW (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; the smg's kit model is the fallback.
  // design: Owner, 2026-11-27: a new gun on the smg family's rules (docs/WEAPONS_INTAKE_1127.md); its numbers a step off the Submachine Gun's.
  "core.p90": {
    id: "core.p90",
    displayName: "P90",
    category: "smg",
    kind: "hitscan",
    slot: 7,
    family: "smg",
    damage: 13,
    spread: 6e-3,
    fireIntervalTicks: 4,
    range: 100,
    magazine: 50,
    reserveMax: 200,
    pickupAmmo: 100,
    reloadTicks: 90,
    reload: { type: "magazine", tactical: 70, empty: 90, out: 0.3, in: 0.65 },
    raiseTicks: 12,
    ammo: "light",
    botDesirability: 0.6,
    botRange: [0, 18],
    pellets: 1,
    view: {
      model: "guns/p90.glb",
      held: { medium: "guns/p90.medium.glb", high: "guns/p90.high.glb" },
      fallback: "weapons/smg.glb",
      viewOffset: [0.2, -0.2, 0.48],
      tracer: "#ffe9a8",
      hold: { style: "long", grip: [0, -0.03, 0.05], support: [0, -0.02, 0.16], shoulder: [0, 0.02, -0.24] },
      sound: "fire.smg.b",
      muzzleAt: [0, 0.035, 0.245]
    }
  },
  // description: A steadier SMG: a little slower, a little harder-hitting, easy to keep on target.
  // model: The owner's own B&T APC9 SMG (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; the smg's kit model is the fallback.
  // design: Owner, 2026-11-27: a new gun on the smg family's rules (docs/WEAPONS_INTAKE_1127.md); its numbers a step off the Submachine Gun's.
  "core.apc9": {
    id: "core.apc9",
    displayName: "APC9",
    category: "smg",
    kind: "hitscan",
    slot: 7,
    family: "smg",
    damage: 16,
    spread: 6e-3,
    fireIntervalTicks: 5,
    range: 100,
    magazine: 30,
    reserveMax: 192,
    pickupAmmo: 64,
    reloadTicks: 72,
    reload: { type: "magazine", tactical: 54, empty: 72, out: 0.3, in: 0.65 },
    raiseTicks: 12,
    ammo: "light",
    botDesirability: 0.6,
    botRange: [0, 18],
    pellets: 1,
    view: {
      model: "guns/apc9.glb",
      held: { medium: "guns/apc9.medium.glb", high: "guns/apc9.high.glb" },
      fallback: "weapons/smg.glb",
      viewOffset: [0.2, -0.22, 0.5],
      tracer: "#ffe9a8",
      hold: { style: "long", grip: [0, 0, -0.06], support: [0, 0.065, 0.17], shoulder: [0, 0.07, -0.3] },
      sound: "fire.smg.b",
      muzzleAt: [0, 0.1, 0.305]
    }
  },
  // description: A Vietnam-era carbine: rifle rounds from a short twenty-round magazine.
  // model: The owner's own Vietnam Jungle Carbine (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; the rifle's kit model is the fallback.
  // design: Owner, 2026-11-27: a new gun on the rifle family's rules (docs/WEAPONS_INTAKE_1127.md); its numbers a step off the Assault Rifle's.
  "core.jungle_carbine": {
    id: "core.jungle_carbine",
    displayName: "Jungle Carbine",
    category: "rifle",
    kind: "hitscan",
    slot: 3,
    family: "rifle",
    damage: 18,
    spread: 15e-4,
    fireIntervalTicks: 6,
    range: 500,
    magazine: 20,
    reserveMax: 140,
    pickupAmmo: 60,
    reloadTicks: 108,
    reload: { type: "magazine", tactical: 84, empty: 108, out: 0.3, in: 0.7 },
    ammo: "rifle",
    botDesirability: 0.7,
    botRange: [4, 35],
    pellets: 1,
    raiseTicks: 20,
    view: {
      model: "guns/jungle_carbine.glb",
      held: { medium: "guns/jungle_carbine.medium.glb", high: "guns/jungle_carbine.high.glb" },
      fallback: "weapons/rifle.glb",
      viewOffset: [0.2, -0.2, 0.57],
      tracer: "#ffd36b",
      hold: { style: "long", grip: [0, -0.05, -0.14], support: [0, 0.03, 0.2], shoulder: [0, 0.03, -0.49] },
      sound: "fire.rifle.ak74",
      muzzleAt: [0, 0.065, 0.495]
    }
  },
  // description: An eight-round semi-automatic rifle: hard-hitting, and it reloads only when empty.
  // model: The owner's own WW2 M1 Garand (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; the battle rifle's kit model is the fallback.
  // design: Owner, 2026-11-27: a new gun on the battle_rifle family's rules (docs/WEAPONS_INTAKE_1127.md); its numbers a step off the Battle Rifle's.
  "core.m1_garand": {
    id: "core.m1_garand",
    displayName: "M1 Garand",
    category: "rifle",
    kind: "hitscan",
    slot: 3,
    family: "battle_rifle",
    fireMode: "semi",
    damage: 34,
    spread: 1e-3,
    fireIntervalTicks: 10,
    range: 600,
    magazine: 8,
    reserveMax: 80,
    pickupAmmo: 24,
    reloadTicks: 126,
    reload: { type: "magazine", tactical: 126, empty: 126, out: 0.3, in: 0.7 },
    raiseTicks: 22,
    ammo: "rifle",
    falloff: { start: 40, end: 100, min: 0.75, curve: "smooth" },
    kick: {
      pitch: [0.026, 0.03, 0.034],
      yaw: [4e-3, -3e-3, 5e-3, -4e-3],
      variance: 4e-3,
      delay: 6,
      settle: 6,
      rate: 0.1,
      visual: 0.85
    },
    botDesirability: 0.66,
    botRange: [8, 70],
    pellets: 1,
    view: {
      model: "guns/m1_garand.glb",
      fallback: "weapons/rifle.glb",
      held: { medium: "guns/m1_garand.medium.glb", high: "guns/m1_garand.high.glb" },
      viewOffset: [0.21, -0.21, 0.62],
      tracer: "#ffe2a0",
      hold: { style: "long", grip: [0, 0, -0.27], support: [0, 0.03, 0.1], shoulder: [0, -0.02, -0.54] },
      muzzleAt: [0, 0.075, 0.55],
      sound: "fire.rifle.6"
    }
  },
  // description: A WW2 squad automatic rifle: heavy rounds at a steady rate, twenty to a magazine, a bipod under the barrel.
  // model: The owner's own WW2 Squad Automatic Rifle (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; the rifle's kit model is the fallback.
  // design: Owner, 2026-11-27: a new gun on the rifle family's rules (docs/WEAPONS_INTAKE_1127.md); its numbers a step off the Assault Rifle's.
  "core.squad_rifle": {
    id: "core.squad_rifle",
    displayName: "Squad Rifle",
    category: "rifle",
    kind: "hitscan",
    slot: 3,
    family: "rifle",
    damage: 26,
    spread: 15e-4,
    fireIntervalTicks: 7,
    range: 500,
    magazine: 20,
    reserveMax: 120,
    pickupAmmo: 60,
    reloadTicks: 108,
    reload: { type: "magazine", tactical: 84, empty: 108, out: 0.3, in: 0.7 },
    ammo: "rifle",
    botDesirability: 0.7,
    botRange: [4, 35],
    pellets: 1,
    raiseTicks: 20,
    view: {
      model: "guns/squad_rifle.glb",
      held: { medium: "guns/squad_rifle.medium.glb", high: "guns/squad_rifle.high.glb" },
      fallback: "weapons/rifle.glb",
      viewOffset: [0.22, -0.24, 0.66],
      tracer: "#ffd36b",
      hold: { style: "long", grip: [0, 0.01, -0.25], support: [0, 0.02, 0.15], shoulder: [0, -0.01, -0.59] },
      sound: "fire.rifle.ak74",
      muzzleAt: [0, 0.07, 0.595]
    }
  }
};
const WEAPON_CODES = { "core.knife": 1, "core.pistol": 2, "core.rifle": 3, "core.shotgun": 4, "core.sniper": 5, "core.launcher": 6, "core.smg": 7, "core.rockets": 8, "core.plasma": 9, "core.pulse_pistol": 10, "core.hand_cannon": 11, "core.gilded_pistol": 12, "core.flare_gun": 13, "core.machine_pistol": 14, "core.burst_rifle": 15, "core.laser_rifle": 16, "core.marksman": 17, "core.sawed_off": 18, "core.auto_shotgun": 19, "core.flak": 20, "core.railgun": 21, "core.disc_launcher": 22, "core.bubble_blaster": 23, "core.goo_gun": 24, "core.oil_slicker": 25, "core.lmg": 26, "core.nailgun": 27, "core.swarm": 28, "core.guided": 29, "core.singularity": 30, "core.arc_caster": 31, "core.flamethrower": 32, "core.freeze_ray": 33, "core.mount_mg": 34, "core.mount_rockets": 35, "core.tank_cannon": 36, "core.speeder_guns": 37, "core.sentry_gun": 38, "core.sentry_arc": 39, "core.medkit": 40, "core.grapple": 41, "core.spear": 42, "core.builder": 43, "core.arena_disc": 44, "core.blast_rockets": 45, "core.medi_beam": 46, "core.revolver": 47, "core.battle_axe": 48, "core.battle_rifle": 49, "core.desert_carbine": 50, "core.twin_rifle": 51, "core.compact_carbine": 52, "core.woodland_smg": 53, "core.amarillo": 54, "core.nova6": 55, "core.lever_action": 56, "core.runebreaker": 57, "core.flintlock_pistol": 58, "core.crossbow": 59, "core.blaster_x42": 60, "core.laser_blaster": 61, "core.hornet": 62, "core.katana": 63, "core.scimitar": 64, "core.baseball_bat": 65, "core.space_shield": 66, "core.heart_taser": 67, "core.gladiator_shield": 68, "core.riot_shield": 69, "core.zulu_shield": 70, "core.gladius": 71, "core.heat_rpg": 72, "core.covert_pistol": 73, "core.duty_pistol": 74, "core.scorpion_evo": 75, "core.micro_uzi": 76, "core.p90": 77, "core.apc9": 78, "core.jungle_carbine": 79, "core.m1_garand": 80, "core.squad_rifle": 81 };
function zoneMakerCode(weapon) {
  const w = WEAPON_CODES[weapon];
  if (w) return w;
  const k = weapon.replace(/^core\./, "");
  const i = THROWABLES.indexOf(k);
  return i >= 0 && weapon === `core.${k}` ? -(i + 1) : 0;
}
function zoneActiveSound(kind, code) {
  const fallback = ZONE_ACTIVE_SOUNDS[kind];
  if (!code) return fallback;
  if (code > 0) {
    const w = weaponByCode(code);
    if (!w) return fallback;
    const use2 = activeSoundUse(w.projectile, w.alt?.projectile);
    return use2 && use2 !== "lying" && use2.zone === kind ? activeSoundOf(w.view.activeSound, use2) : fallback;
  }
  const t = THROWABLE_DEFS[THROWABLES[-code - 1]];
  if (!t) return fallback;
  const use = activeSoundUse(t.projectile);
  return use && use !== "lying" && use.zone === kind ? activeSoundOf(t.activeSound, use) : fallback;
}
function getWeapon(id) {
  const w = CORE_WEAPONS[id];
  if (!w) throw new Error(`unknown weapon ${id}`);
  return w;
}
const isWeaponHidden = (id) => CORE_WEAPONS[id]?.hidden === true;
const WEAPONS_BY_SLOT = Object.values(CORE_WEAPONS).map((w, i) => [w, i]).filter(([w]) => w.slot > 0).sort((a, b) => a[0].slot - b[0].slot || a[1] - b[1]).map(([w]) => w);
let byCode;
const weaponCode = (def) => WEAPON_CODES[def.id] ?? 0;
const weaponByCode = (code) => (byCode ??= new Map(Object.values(CORE_WEAPONS).map((w) => [WEAPON_CODES[w.id], w]))).get(code);
const MODEL_FALLBACKS = {
  ...Object.fromEntries(Object.values(CORE_WEAPONS).flatMap((w) => w.view.fallback ? [[w.view.model, w.view.fallback]] : [])),
  // A held copy that fails falls back to everyone's copy of the same model (and that to the weapon's fallback).
  ...Object.fromEntries(Object.values(CORE_WEAPONS).flatMap((w) => w.view.held ? [[w.view.held.medium, w.view.model], [w.view.held.high, w.view.model]] : [])),
  ...Object.fromEntries(Object.values(THROWABLE_DEFS).flatMap((t) => t.view?.fallback ? [[t.view.model, t.view.fallback]] : [])),
  "guns/frag.glb": "projectiles/frag.glb"
};
export {
  CORE_WEAPONS as C,
  MODEL_FALLBACKS as M,
  WEAPONS_BY_SLOT as W,
  weaponCode as a,
  zoneActiveSound as b,
  getWeapon as g,
  isWeaponHidden as i,
  weaponByCode as w,
  zoneMakerCode as z
};
