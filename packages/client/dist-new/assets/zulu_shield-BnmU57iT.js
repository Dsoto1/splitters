const id$1g = "core.amarillo";
const code$1g = 54;
const displayName$1g = "Amarillo";
const category$15 = "smg";
const kind$1g = "hitscan";
const slot$1g = 7;
const family$v = "smg";
const damage$Q = 8;
const spread$J = 7e-3;
const fireIntervalTicks$1c = 2;
const range$12 = 120;
const magazine$1f = 40;
const reserveMax$1e = 200;
const pickupAmmo$1f = 80;
const reloadTicks$1e = 54;
const reload$m = { "type": "magazine", "tactical": 42, "empty": 54, "out": 0.3, "in": 0.7 };
const ammo$T = "light";
const accuracy$2 = { "perShot": 4e-3, "max": 0.11, "recovery": 50 };
const kick$h = { "pitch": [2e-3, 2e-3, 3e-3], "yaw": [2e-3, -2e-3, 3e-3, -3e-3], "visual": 0.3 };
const falloff$b = { "start": 10, "end": 28, "min": 0.35, "curve": "steep" };
const botDesirability$1c = 0.58;
const botRange$1g = [1, 14];
const view$1g = { "model": "guns/amarillo.glb", "held": { "medium": "guns/amarillo.medium.glb", "high": "guns/amarillo.high.glb" }, "fallback": "weapons/smg.glb", "viewOffset": [0.2, -0.2, 0.5], "tracer": "#fff07a", "hold": { "style": "long", "grip": [0, -0.03, -0.13], "support": [0, 0.04, 0.12], "shoulder": [0, 0.02, -0.31] }, "muzzleAt": [0, 0.05, 0.32], "sound": "fire.rifle.m4" };
const notes$1h = { "description": "A bullet hose: forty rounds gone in barely a second, with almost no climb. Get close and hold the trigger.", "design": "The bullet hose: 1,800 rpm with almost no climb, empties its 40 rounds in 1.3 s, reloads fast (0.9 s). Thirteen rounds to a body, 0.4 s, but the cone blooms wide and the rounds fade past 10 m: a corner and room gun.", "model": "The Meshy community Amarillo Carbine (CC0); the kit SMG is the fallback." };
const __vite_glob_0_0 = {
  id: id$1g,
  code: code$1g,
  displayName: displayName$1g,
  category: category$15,
  kind: kind$1g,
  slot: slot$1g,
  family: family$v,
  damage: damage$Q,
  spread: spread$J,
  fireIntervalTicks: fireIntervalTicks$1c,
  range: range$12,
  magazine: magazine$1f,
  reserveMax: reserveMax$1e,
  pickupAmmo: pickupAmmo$1f,
  reloadTicks: reloadTicks$1e,
  reload: reload$m,
  ammo: ammo$T,
  accuracy: accuracy$2,
  kick: kick$h,
  falloff: falloff$b,
  botDesirability: botDesirability$1c,
  botRange: botRange$1g,
  view: view$1g,
  notes: notes$1h
};
const id$1f = "core.apc9";
const code$1f = 78;
const displayName$1f = "APC9";
const category$14 = "smg";
const kind$1f = "hitscan";
const slot$1f = 7;
const family$u = "smg";
const damage$P = 16;
const spread$I = 6e-3;
const fireIntervalTicks$1b = 5;
const range$11 = 100;
const magazine$1e = 30;
const reserveMax$1d = 192;
const pickupAmmo$1e = 64;
const reloadTicks$1d = 72;
const reload$l = { "type": "magazine", "tactical": 54, "empty": 72, "out": 0.3, "in": 0.65 };
const raiseTicks$Z = 12;
const ammo$S = "light";
const botDesirability$1b = 0.6;
const botRange$1f = [0, 18];
const view$1f = { "model": "guns/apc9.glb", "held": { "medium": "guns/apc9.medium.glb", "high": "guns/apc9.high.glb" }, "fallback": "weapons/smg.glb", "viewOffset": [0.2, -0.22, 0.5], "tracer": "#ffe9a8", "hold": { "style": "long", "grip": [0, 0, -0.06], "support": [0, 0.065, 0.17], "shoulder": [0, 0.07, -0.3] }, "sound": "fire.smg.b", "muzzleAt": [0, 0.1, 0.305] };
const notes$1g = { "description": "A steadier SMG: a little slower, a little harder-hitting, easy to keep on target.", "model": "The owner's own B&T APC9 SMG (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; the smg's kit model is the fallback.", "design": "Owner, 2026-11-27: a new gun on the smg family's rules (docs/WEAPONS_INTAKE_1127.md); its numbers a step off the Submachine Gun's." };
const __vite_glob_0_1 = {
  id: id$1f,
  code: code$1f,
  displayName: displayName$1f,
  category: category$14,
  kind: kind$1f,
  slot: slot$1f,
  family: family$u,
  damage: damage$P,
  spread: spread$I,
  fireIntervalTicks: fireIntervalTicks$1b,
  range: range$11,
  magazine: magazine$1e,
  reserveMax: reserveMax$1d,
  pickupAmmo: pickupAmmo$1e,
  reloadTicks: reloadTicks$1d,
  reload: reload$l,
  raiseTicks: raiseTicks$Z,
  ammo: ammo$S,
  botDesirability: botDesirability$1b,
  botRange: botRange$1f,
  view: view$1f,
  notes: notes$1g
};
const id$1e = "core.arc_caster";
const code$1e = 31;
const displayName$1e = "Arc Caster";
const category$13 = "special";
const kind$1e = "hitscan";
const slot$1e = 9;
const damage$O = 15;
const spread$H = 0.01;
const fireIntervalTicks$1a = 9;
const range$10 = 32;
const magazine$1d = 0;
const reserveMax$1c = 0;
const pickupAmmo$1d = 0;
const reloadTicks$1c = 0;
const botDesirability$1a = 0.62;
const botRange$1e = [2, 25];
const heat$7 = { "perShot": 0.08, "coolPerTick": 9e-3 };
const chain$1 = { "jumps": 3, "range": 9, "falloff": 0.7 };
const view$1e = { "model": "guns/arcstorm.glb", "held": { "medium": "guns/arcstorm.medium.glb", "high": "guns/arcstorm.high.glb" }, "fallback": "weapons/arc_caster.glb", "viewOffset": [0.22, -0.23, 0.56], "tracer": "#9fd8ff", "hold": { "style": "long", "grip": [0, -0.07, -0.1], "support": [0, -0.01, 0.16], "shoulder": [0, 0.07, -0.3] }, "impactSound": "fire.arc.c", "muzzleAt": [0, 0.07, 0.31], "sound": "fire.arc.1.fast", "beam": true };
const notes$1f = { "description": "Throws lightning that leaps from target to target. Runs hot, so pick your moments.", "group": "The extended arsenal: every one fires differently. 9: energy and chemical.", "model": "The Meshy community Arcstorm Carbine (CC0; weapons intake of 2026-11-18), its cable and blue cell kept; the kit arc caster is the fallback." };
const __vite_glob_0_2 = {
  id: id$1e,
  code: code$1e,
  displayName: displayName$1e,
  category: category$13,
  kind: kind$1e,
  slot: slot$1e,
  damage: damage$O,
  spread: spread$H,
  fireIntervalTicks: fireIntervalTicks$1a,
  range: range$10,
  magazine: magazine$1d,
  reserveMax: reserveMax$1c,
  pickupAmmo: pickupAmmo$1d,
  reloadTicks: reloadTicks$1c,
  botDesirability: botDesirability$1a,
  botRange: botRange$1e,
  heat: heat$7,
  chain: chain$1,
  view: view$1e,
  notes: notes$1f
};
const id$1d = "core.arena_disc";
const code$1d = 44;
const displayName$1d = "Arena Disc";
const kind$1d = "projectile";
const slot$1d = 6;
const fireMode$A = "semi";
const fireIntervalTicks$19 = 20;
const range$$ = 60;
const magazine$1c = 3;
const reserveMax$1b = 0;
const pickupAmmo$1c = 0;
const reloadTicks$1b = 0;
const raiseTicks$Y = 10;
const botDesirability$19 = 0.6;
const botRange$1d = [3, 28];
const projectile$n = { "speed": 24, "gravity": 0, "fuseSeconds": 2.4, "splashRadius": 0, "splashDamage": 0, "splashEdgeDamage": 0, "selfDamageScale": 0, "visual": "disc", "bounce": 1, "maxBounces": 6, "disc": { "push": 12, "lift": 4.5 } };
const view$1d = { "model": "guns/disc_crossbow.glb", "fallback": "weapons/disc_launcher.glb", "muzzleAt": [0, 0.075, 0.45], "held": { "medium": "guns/disc_crossbow.medium.glb", "high": "guns/disc_crossbow.high.glb" }, "viewOffset": [0.23, -0.25, 0.64], "tracer": "#7ad6ff", "sound": "fire.disc.c", "hold": { "style": "long", "grip": [0, -0.04, -0.37], "support": [0, 0.02, 0.15], "shoulder": [0, 0.07, -0.45] }, "reloadSound": "reload.scifi", "impactSound": "impact.body.3" };
const notes$1e = { "model": "The owner's Horizontal Disc Crossbow (Meshy, owned; content/guns.json, 2026-11-28): 0.9 m, its bow 0.87 m across (drawn further out and lower so it covers under 11 % of the screen), held copies a 50,000-triangle cut, its cyan lines lit (glow). The kit disc launcher is the fallback.", "design": "A variant of an existing weapon for Disc Arena and Classes. The arena disc: a Disc Launcher that shoves instead of hurting, three discs you pick up again." };
const __vite_glob_0_3 = {
  id: id$1d,
  code: code$1d,
  displayName: displayName$1d,
  kind: kind$1d,
  slot: slot$1d,
  fireMode: fireMode$A,
  fireIntervalTicks: fireIntervalTicks$19,
  range: range$$,
  magazine: magazine$1c,
  reserveMax: reserveMax$1b,
  pickupAmmo: pickupAmmo$1c,
  reloadTicks: reloadTicks$1b,
  raiseTicks: raiseTicks$Y,
  botDesirability: botDesirability$19,
  botRange: botRange$1d,
  projectile: projectile$n,
  view: view$1d,
  notes: notes$1e
};
const id$1c = "core.auto_shotgun";
const code$1c = 19;
const displayName$1c = "Auto Shotgun";
const category$12 = "shotgun";
const kind$1c = "hitscan";
const slot$1c = 4;
const family$t = "shotgun";
const damage$N = 8;
const pellets$5 = 8;
const spread$G = 0.065;
const fireIntervalTicks$18 = 18;
const range$_ = 40;
const magazine$1b = 8;
const pickupAmmo$1b = 16;
const reloadTicks$1a = 100;
const raiseTicks$X = 22;
const botDesirability$18 = 0.64;
const botRange$1c = [0, 10];
const ammo$R = "shells";
const recoil$f = { "bloom": 0.012, "maxBloom": 0.04, "recover": 15e-4 };
const view$1c = { "model": "guns/obsidian_pump.glb", "held": { "medium": "guns/obsidian_pump.medium.glb", "high": "guns/obsidian_pump.high.glb" }, "fallback": "weapons/auto_shotgun.glb", "viewOffset": [0.21, -0.21, 0.56], "tracer": "#ffb38a", "hold": { "style": "long", "grip": [0, -5e-3, -0.215], "support": [0, 0.022, 0.19], "shoulder": [0, -0.035, -0.48] }, "reloadSound": "reload.saiga", "muzzleAt": [0, 0.072, 0.49], "sound": "fire.shotgun" };
const notes$1d = { "description": "A shotgun that keeps on firing: a little less punch per blast, a lot more blasts.", "model": "The owner's own Mesoamerican Obsidian Pump Shotgun (Meshy, owned, 2026-11-27; content/guns.json; owner: the Auto Shotgun's model), sharper copies in your own hands at Medium and High; it replaced Styloo's shotgun. The kit auto shotgun is the fallback.", "range": "Best within 8 m: full damage, 2 body blasts. Down to 25 % (7 blasts) by 28 m; reaches 40 m. Body shots count every pellet on the body (hitscan pellets: by distance).", "group": "The extended arsenal: every one fires differently. 4: shotguns." };
const __vite_glob_0_4 = {
  id: id$1c,
  code: code$1c,
  displayName: displayName$1c,
  category: category$12,
  kind: kind$1c,
  slot: slot$1c,
  family: family$t,
  damage: damage$N,
  pellets: pellets$5,
  spread: spread$G,
  fireIntervalTicks: fireIntervalTicks$18,
  range: range$_,
  magazine: magazine$1b,
  pickupAmmo: pickupAmmo$1b,
  reloadTicks: reloadTicks$1a,
  raiseTicks: raiseTicks$X,
  botDesirability: botDesirability$18,
  botRange: botRange$1c,
  ammo: ammo$R,
  recoil: recoil$f,
  view: view$1c,
  notes: notes$1d
};
const id$1b = "core.baseball_bat";
const code$1b = 65;
const displayName$1b = "Baseball Bat";
const category$11 = "melee";
const kind$1b = "melee";
const slot$1b = 1;
const fireMode$z = "semi";
const damage$M = 45;
const fireIntervalTicks$17 = 42;
const range$Z = 2.5;
const magazine$1a = 0;
const reserveMax$1a = 0;
const pickupAmmo$1a = 0;
const reloadTicks$19 = 0;
const raiseTicks$W = 14;
const knockback$a = 14;
const botDesirability$17 = 0.4;
const botRange$1b = [0, 2.4];
const view$1b = { "model": "guns/baseball_bat.glb", "held": { "medium": "guns/baseball_bat.medium.glb", "high": "guns/baseball_bat.high.glb" }, "fallback": "weapons/knife.glb", "viewOffset": [0.26, -0.3, 0.42], "tracer": "#ffffff", "sound": "fire.knife", "hold": { "style": "melee", "grip": [0, 0, -0.32] }, "impactSound": "impact.melee.8" };
const notes$1c = { "description": "A slow, mighty swing that sends people flying: off ledges, into hazards, out of the fight.", "design": "The home run: a slow swing (0.7 s) for 45 that knocks the target flying (14 m/s along the swing, the Battle Axe's 6): off ledges, into hazards, out of the fight.", "model": "The owner's own Futuristic Baseball Bat (Meshy, owned; weapons intake of 2026-11-18), 0.86 m; the knife is the fallback." };
const __vite_glob_0_5 = {
  id: id$1b,
  code: code$1b,
  displayName: displayName$1b,
  category: category$11,
  kind: kind$1b,
  slot: slot$1b,
  fireMode: fireMode$z,
  damage: damage$M,
  fireIntervalTicks: fireIntervalTicks$17,
  range: range$Z,
  magazine: magazine$1a,
  reserveMax: reserveMax$1a,
  pickupAmmo: pickupAmmo$1a,
  reloadTicks: reloadTicks$19,
  raiseTicks: raiseTicks$W,
  knockback: knockback$a,
  botDesirability: botDesirability$17,
  botRange: botRange$1b,
  view: view$1b,
  notes: notes$1c
};
const id$1a = "core.battle_axe";
const code$1a = 48;
const displayName$1a = "Battle Axe";
const category$10 = "melee";
const kind$1a = "melee";
const slot$1a = 1;
const fireMode$y = "semi";
const damage$L = 85;
const fireIntervalTicks$16 = 48;
const range$Y = 2.7;
const magazine$19 = 0;
const reserveMax$19 = 12;
const pickupAmmo$19 = 4;
const reloadTicks$18 = 0;
const raiseTicks$V = 18;
const botDesirability$16 = 0.45;
const botRange$1a = [0, 2.5];
const knockback$9 = 6;
const ammo$Q = "shells";
const alt$6 = { "label": "Blunderbuss", "first": "Axe", "ammo": "own", "cost": 1, "max": 2, "pickup": 2, "fireIntervalTicks": 36, "kind": "hitscan", "damage": 11, "pellets": 9, "spread": 0.12, "range": 24, "headshot": 1.25, "falloff": { "start": 4, "end": 16, "min": 0.2, "curve": "steep" }, "reload": { "start": 16, "each": 66, "end": 14 }, "kick": { "pitch": [0.1], "yaw": [0.016, -0.012], "variance": 6e-3, "delay": 10, "settle": 4, "rate": 0.12, "visual": 1.4 } };
const view$1a = { "model": "guns/viking_battleaxe.glb", "held": { "medium": "guns/viking_battleaxe.medium.glb", "high": "guns/viking_battleaxe.high.glb" }, "fallback": "weapons/knife.glb", "viewOffset": [0.24, -0.26, 0.42], "tracer": "#ffd9a0", "sound": "fire.knife", "hold": { "style": "melee", "grip": [0, 0.08, -0.28] }, "reloadSound": "reload.end.b", "impactSound": "impact.flesh.13", "muzzleAt": [0, 0.09, 0.39], "altShot": { "sound": "fire.shotgun.b", "rate": 0.78, "flash": { "effect": "wide_flash_02", "scale": 0.32 }, "smoke": 1.2 } };
const notes$1b = { "description": "A blunderbuss first: nine pellets that tear up close, two loads; the axe head swings on the second trigger for a heavy, wide blow that shoves.", "design": "Made for the Steampunk Battle Axe model (Meshy Community; content/guns.json, pack meshy-community-arsenal), now the owner's Viking Battleaxe. A shotgun first, an axe second (owner, 2026-11-30): the black-powder blunderbuss on the trigger (two loads in the barrel, reloaded one at a time from a reserve of shotgun shells; `alt.first`: the player's controls trade places, the sim is unchanged), and a slow, wide swing that hits hard and shoves on the second trigger and the quick-melee key.", "ammo": "Powder and shot: shotgun shells (shell boxes and the general ammo box top it up), loaded into the barrel by hand.", "alt": 'The blunderbuss (docs/ARSENAL.md), on the trigger (`first`; the HUD names the second trigger "RMB Axe"): a wide, short cone of nine pellets that falls off fast (it never outreaches the Shotgun), two loads, each rammed home in a slow 1.1 s, and a big kick. Held level along the aim in first person, as a gun, by the end of its haft.', "model": "The owner's Viking Battleaxe (Meshy, owned; content/guns.json, 2026-11-28): 0.8 m, held copies a 40,000-triangle cut, its blade hanging below the haft (the edge leads the downward cut); held by the haft, 0.08 m over the model's middle. Its alt shot's flash comes from the head's front (the steampunk axe it replaced had a barrel there). The kit knife is the fallback." };
const __vite_glob_0_6 = {
  id: id$1a,
  code: code$1a,
  displayName: displayName$1a,
  category: category$10,
  kind: kind$1a,
  slot: slot$1a,
  fireMode: fireMode$y,
  damage: damage$L,
  fireIntervalTicks: fireIntervalTicks$16,
  range: range$Y,
  magazine: magazine$19,
  reserveMax: reserveMax$19,
  pickupAmmo: pickupAmmo$19,
  reloadTicks: reloadTicks$18,
  raiseTicks: raiseTicks$V,
  botDesirability: botDesirability$16,
  botRange: botRange$1a,
  knockback: knockback$9,
  ammo: ammo$Q,
  alt: alt$6,
  view: view$1a,
  notes: notes$1b
};
const id$19 = "core.battle_rifle";
const code$19 = 49;
const displayName$19 = "Battle Rifle";
const category$$ = "rifle";
const kind$19 = "hitscan";
const slot$19 = 3;
const family$s = "battle_rifle";
const fireMode$x = "semi";
const damage$K = 25;
const spread$F = 1e-3;
const fireIntervalTicks$15 = 12;
const fireModes$1 = [{ "mode": "semi", "label": "Single" }, { "mode": "burst", "label": "Burst", "fireIntervalTicks": 33, "burst": { "count": 3, "intervalTicks": 5 }, "kick": { "pitch": [7e-3, 6e-3, 0.034], "yaw": [0.015, -0.02, 2e-3], "variance": 2e-3 } }];
const range$X = 600;
const magazine$18 = 20;
const reserveMax$18 = 100;
const pickupAmmo$18 = 40;
const reloadTicks$17 = 126;
const reload$k = { "type": "magazine", "tactical": 100, "empty": 126, "out": 0.3, "in": 0.7 };
const raiseTicks$U = 22;
const ammo$P = "rifle";
const falloff$a = { "start": 40, "end": 100, "min": 0.75, "curve": "smooth" };
const kick$g = { "pitch": [0.026, 0.03, 0.034], "yaw": [4e-3, -3e-3, 5e-3, -4e-3], "variance": 4e-3, "delay": 6, "settle": 6, "rate": 0.1, "visual": 0.85 };
const botDesirability$15 = 0.66;
const botRange$19 = [8, 70];
const view$19 = { "model": "guns/scar_modular.glb", "fallback": "weapons/rifle.glb", "held": { "medium": "guns/scar_modular.medium.glb", "high": "guns/scar_modular.high.glb" }, "viewOffset": [0.21, -0.21, 0.6], "tracer": "#ffe2a0", "hold": { "style": "long", "grip": [0, -0.04, -0.17], "support": [0, 0.05, 0.16], "shoulder": [0, 0.02, -0.45] }, "muzzleAt": [0, 0.075, 0.47], "optic": { "mag": 3.5, "eye": [0, 0.1643, -0.0618], "radius": 0.0263, "relief": 0.12, "reticle": "chevron" }, "sound": "fire.rifle.6" };
const notes$1a = { "description": "Hits hard and reaches far, but it bucks: tap it, don't spray it.", "range": "Best within 40 m: full damage, 4 body shots. Down to 75 % (6 shots) by 100 m; reaches 600 m. Standard ballistics: by impact speed, the same distances.", "design": `Spec gap G2 (GUNPLAY_SPEC.md §13, "Battle Rifle": high damage, medium-low rate, high recoil, high accuracy, very high velocity, medium capacity). Four heavy rounds kill to 40 m and two to the head anywhere; a true 1 mrad first shot from the hip, 880 m/s and the family's 1800 energy (more through walls than the Assault Rifle's 1200). Never the quickest body kill of the rifles on paper (Single 0.6 s, Burst 0.55 s, against the Assault Rifle's 0.5 up close; the Precision Rifle owns 100 m and beyond): its case is the first shot, the head and what's behind cover.`, "falloff": "Its own (the family's minimum 0.8 would let five rounds kill at 100 m, quicker than the Precision Rifle's two bolts): five rounds at 50 m, six past 85 m.", "model": "The owner's Desert Storm SCAR-Type Rifle (Meshy, owned; content/guns.json, 2026-11-28): 0.96 m, held Medium/High copies a 50,000-triangle cut. It has no scope of its own: it carries the owner's Scope model on its top rail (content/optics.json rifle_scope), looked through as before.", "hold": "Read off a side view on a 5 cm grid: grip in the raked pistol grip's middle under the trigger guard, support under the handguard's lower rail, the butt plate in the shoulder.", "fireModes": "Spec §36, owner 2026-11-16 (U switches). Single: one round a press, at most every 12 ticks (300 rpm); paced, every round lands where the dot is. Burst: three rounds 5 ticks apart (720 rpm inside the burst), the next burst 33 ticks after the first round (a 0.55 s body kill against Single's 0.6). Its own kick: little climb (7 and 6 mrad) but a hard sideways jump on the second round (15 mrad right, then 20 back left), too quick to pull against: two heads in one burst (83 ms) only inside about 12 m, chest bursts all land to about 20 m, and past 35 m a burst mostly misses where Single still kills. Bots burst inside 22 m and go single past it (bots/fireModePick.ts). Measured in packages/shared/test/fireModes.test.ts.", "optic": "A real 3.5x optic, the owner's Scope model stood on its top rail (content/optics.json `rifle_scope`, its `mount`; client game/opticView.ts): the eyepiece's glass is the scope's where it stands, [0, 0.1643, -0.0618] with a 26 mm clear radius (tools/content/optics.mjs checks it against the scope model and its mount), brought to 12 cm in front of the eye." };
const __vite_glob_0_7 = {
  id: id$19,
  code: code$19,
  displayName: displayName$19,
  category: category$$,
  kind: kind$19,
  slot: slot$19,
  family: family$s,
  fireMode: fireMode$x,
  damage: damage$K,
  spread: spread$F,
  fireIntervalTicks: fireIntervalTicks$15,
  fireModes: fireModes$1,
  range: range$X,
  magazine: magazine$18,
  reserveMax: reserveMax$18,
  pickupAmmo: pickupAmmo$18,
  reloadTicks: reloadTicks$17,
  reload: reload$k,
  raiseTicks: raiseTicks$U,
  ammo: ammo$P,
  falloff: falloff$a,
  kick: kick$g,
  botDesirability: botDesirability$15,
  botRange: botRange$19,
  view: view$19,
  notes: notes$1a
};
const id$18 = "core.blast_rockets";
const code$18 = 45;
const displayName$18 = "Blast Rockets";
const category$_ = "explosive";
const kind$18 = "projectile";
const slot$18 = 8;
const fireIntervalTicks$14 = 48;
const range$W = 0;
const magazine$17 = 4;
const reserveMax$17 = 20;
const pickupAmmo$17 = 8;
const reloadTicks$16 = 110;
const raiseTicks$T = 28;
const handling$e = { "move": 0.92, "sprintExit": 12 };
const botDesirability$14 = 0.78;
const botRange$18 = [6, 40];
const vehicleDamage$5 = 2;
const ammo$O = "explosive";
const projectile$m = { "speed": 26, "gravity": 0, "fuseSeconds": 4, "splashRadius": 4.2, "splashDamage": 95, "splashEdgeDamage": 18, "selfDamageScale": 0.3, "visual": "rocket", "impactDamage": 20, "knockback": 11 };
const view$18 = { "model": "guns/rpg7.glb", "held": { "medium": "guns/rpg7.medium.glb", "high": "guns/rpg7.high.glb" }, "fallback": "weapons/rockets.glb", "muzzleAt": [0, 0.04, 0.47], "viewOffset": [0.24, -0.305, 0.415], "tracer": "#ffb347", "sound": "fire.rockets", "hold": { "style": "long", "grip": [0, -0.055, 0.085], "support": [0, -5e-3, 0.2], "shoulder": [0, 0.04, -0.3] } };
const notes$19 = { "description": "A rocket launcher with a four-rocket drum and enough kick to rocket-jump.", "model": "The owner's own Modular Classic RPG (Meshy, owned, 2026-11-27; content/guns.json), shared by Blast Rockets and the Guided Rocket; sharper copies in your own hands at Medium and High. The code-built rocket tube is the fallback.", "vehicleDamage": "Rockets hurt vehicles (owner, 2026-11-08): twice what they do to anyone else, impact and blast, before a vehicle's armour (the Tank's blasts 1.25). Against the Tank: a side hit 2 x (impact + full splash) x 1.25, so a Rocket Launcher's 160 is 400 (3 to kill it, 4 at an angle; was 6), a Guided Rocket's 165 is 412 (3). Players take the same as before.", "design": "A variant of an existing weapon for Disc Arena and Classes. Blast rockets: a Rocket Launcher with a four-rocket drum and the knockback to rocket-jump." };
const __vite_glob_0_8 = {
  id: id$18,
  code: code$18,
  displayName: displayName$18,
  category: category$_,
  kind: kind$18,
  slot: slot$18,
  fireIntervalTicks: fireIntervalTicks$14,
  range: range$W,
  magazine: magazine$17,
  reserveMax: reserveMax$17,
  pickupAmmo: pickupAmmo$17,
  reloadTicks: reloadTicks$16,
  raiseTicks: raiseTicks$T,
  handling: handling$e,
  botDesirability: botDesirability$14,
  botRange: botRange$18,
  vehicleDamage: vehicleDamage$5,
  ammo: ammo$O,
  projectile: projectile$m,
  view: view$18,
  notes: notes$19
};
const id$17 = "core.blaster_x42";
const code$17 = 60;
const displayName$17 = "Blaster X-42";
const category$Z = "rifle";
const kind$17 = "projectile";
const slot$17 = 9;
const spread$E = 6e-3;
const fireIntervalTicks$13 = 6;
const range$V = 0;
const magazine$16 = 36;
const reserveMax$16 = 144;
const pickupAmmo$16 = 48;
const reloadTicks$15 = 84;
const projectile$l = { "speed": 110, "gravity": 0, "fuseSeconds": 1.6, "splashRadius": 0, "splashDamage": 0, "splashEdgeDamage": 0, "selfDamageScale": 0, "visual": "blasterBolt", "impactDamage": 21 };
const ammo$N = "cells";
const recoil$e = { "bloom": 4e-3, "maxBloom": 0.025, "recover": 2e-3 };
const kick$f = { "pitch": [8e-3], "yaw": [2e-3, -2e-3], "variance": 2e-3, "delay": 4, "settle": 10, "rate": 0.25, "visual": 0.5 };
const botDesirability$13 = 0.66;
const botRange$17 = [3, 35];
const view$17 = { "model": "guns/blaster_x42.glb", "held": { "medium": "guns/blaster_x42.medium.glb", "high": "guns/blaster_x42.high.glb" }, "fallback": "weapons/plasma.glb", "viewOffset": [0.2, -0.2, 0.52], "tracer": "#ff8a1e", "hold": { "style": "long", "grip": [0, -0.06, -0.17], "support": [0, -0.01, 0.2], "shoulder": [0, 0.02, -0.35] }, "reloadSound": "reload.ak", "muzzleAt": [0, 0.04, 0.36], "sound": "fire.plasma.b", "impactSound": "impact.energy" };
const notes$18 = { "description": "Bright orange bolts at a steady rate. Fast, but not instant: lead anyone running past.", "design": "The Sci-fi set's automatic: bright orange bolts at 600 rpm, 21 each (five to a body, 0.4 s), fast (110 m/s) but not instant, so a moving target past 15 m needs a little lead; no splash and no drop. The Plasma Rifle lobs slower, splashing balls; the Laser Rifle burns without ammo.", "model": "The Meshy community Blaster X-42 (CC0); the kit plasma rifle is the fallback." };
const __vite_glob_0_9 = {
  id: id$17,
  code: code$17,
  displayName: displayName$17,
  category: category$Z,
  kind: kind$17,
  slot: slot$17,
  spread: spread$E,
  fireIntervalTicks: fireIntervalTicks$13,
  range: range$V,
  magazine: magazine$16,
  reserveMax: reserveMax$16,
  pickupAmmo: pickupAmmo$16,
  reloadTicks: reloadTicks$15,
  projectile: projectile$l,
  ammo: ammo$N,
  recoil: recoil$e,
  kick: kick$f,
  botDesirability: botDesirability$13,
  botRange: botRange$17,
  view: view$17,
  notes: notes$18
};
const id$16 = "core.bubble_blaster";
const code$16 = 23;
const displayName$16 = "Acid Blaster";
const category$Y = "special";
const kind$16 = "projectile";
const slot$16 = 6;
const fireIntervalTicks$12 = 22;
const magazine$15 = 6;
const reserveMax$15 = 30;
const pickupAmmo$15 = 12;
const botRange$16 = [3, 16];
const ammo$M = "chem";
const projectile$k = { "speed": 10, "gravity": -0.6, "drag": 0.12, "fuseSeconds": 7, "splashRadius": 2.4, "splashDamage": 22, "splashEdgeDamage": 8, "selfDamageScale": 0.5, "visual": "bubble", "bounce": 0.95, "maxBounces": 7, "zone": { "kind": "toxic", "radius": 3, "seconds": 5 }, "status": { "kind": "poison", "seconds": 3 } };
const view$16 = { "model": "guns/biohazard_goo_gun.glb", "fallback": "weapons/bubble_blaster.glb", "muzzleAt": [0, 0.04, 0.42], "held": { "medium": "guns/biohazard_goo_gun.medium.glb", "high": "guns/biohazard_goo_gun.high.glb" }, "viewOffset": [0.21, -0.21, 0.52], "tracer": "#7dff6a", "hold": { "style": "long", "grip": [0, -0.04, -0.15], "support": [0, -0.02, 0.12], "shoulder": [0, 0.04, -0.42] }, "sound": "fire.pulse.3", "reloadSound": "reload.scifi", "activeSound": "fire.goo.c.loop", "impactSound": "impact.flesh.15", "explosionSound": "impact.hard.3" };
const notes$17 = { "model": `The owner's Tactical Biohazard Goo Gun (Meshy, owned; content/guns.json, 2026-11-28): 0.85 m, a long gun held at the shoulder, held copies a 50,000-triangle cut, its tank lit (glow). The green gun shoots the green acid bubbles (named the Acid Blaster, 2026-12-02; the Bubble Blaster before) (owner, 2026-12-02: "swap what they shoot"; it was the Goo Gun's until then, the pink one this gun's). The kit bubble blaster is the fallback.`, "description": "Lobs bouncing acid bubbles that burst into a toxic cloud. Bounce them round corners and let the cloud do the rest.", "group": "The extended arsenal: every one fires differently. 6: lobbers." };
const __vite_glob_0_10 = {
  id: id$16,
  code: code$16,
  displayName: displayName$16,
  category: category$Y,
  kind: kind$16,
  slot: slot$16,
  fireIntervalTicks: fireIntervalTicks$12,
  magazine: magazine$15,
  reserveMax: reserveMax$15,
  pickupAmmo: pickupAmmo$15,
  botRange: botRange$16,
  ammo: ammo$M,
  projectile: projectile$k,
  view: view$16,
  notes: notes$17
};
const id$15 = "core.builder";
const code$15 = 43;
const displayName$15 = "Builder";
const kind$15 = "melee";
const slot$15 = 1;
const fireMode$w = "semi";
const fireIntervalTicks$11 = 12;
const range$U = 7;
const magazine$14 = 0;
const reserveMax$14 = 0;
const pickupAmmo$14 = 0;
const reloadTicks$14 = 0;
const raiseTicks$S = 8;
const botDesirability$12 = 0;
const botRange$15 = [0, 0];
const view$15 = { "model": "guns/fort_builder.glb", "fallback": "procedural/builder", "held": { "medium": "guns/fort_builder.medium.glb", "high": "guns/fort_builder.high.glb" }, "viewOffset": [0.22, -0.2, 0.4], "tracer": "#ffffff", "sound": "land", "hold": { "style": "pistol", "grip": [0, -0.03, -0.175], "support": [-0.02, -0.04, -0.165], "rake": 25 } };
const notes$16 = { "model": "The owner's Fort Wars Building Tool (Meshy, owned; content/guns.json, 2026-11-29): 0.42 m, held by its D-handle like a pistol, held copies a 40,000-triangle cut, its blueprint screen lit (glow); an untextured copy (guns/fort_builder_plain.glb) is built for tinting, not drawn yet. The hammer built in code is the fallback.", "description": "Fort Wars' tool: places and picks up the pieces of your fort while the build phase lasts.", "design": "Fort Wars: held through the build phase; the mode turns its clicks into placing and picking up pieces." };
const __vite_glob_0_11 = {
  id: id$15,
  code: code$15,
  displayName: displayName$15,
  kind: kind$15,
  slot: slot$15,
  fireMode: fireMode$w,
  fireIntervalTicks: fireIntervalTicks$11,
  range: range$U,
  magazine: magazine$14,
  reserveMax: reserveMax$14,
  pickupAmmo: pickupAmmo$14,
  reloadTicks: reloadTicks$14,
  raiseTicks: raiseTicks$S,
  botDesirability: botDesirability$12,
  botRange: botRange$15,
  view: view$15,
  notes: notes$16
};
const id$14 = "core.burst_rifle";
const code$14 = 15;
const displayName$14 = "Burst Rifle";
const category$X = "rifle";
const kind$14 = "hitscan";
const slot$14 = 3;
const family$r = "rifle";
const fireMode$v = "burst";
const damage$J = 17;
const spread$D = 8e-3;
const fireIntervalTicks$10 = 24;
const range$T = 160;
const magazine$13 = 24;
const reserveMax$13 = 144;
const pickupAmmo$13 = 48;
const reloadTicks$13 = 85;
const botDesirability$11 = 0.68;
const botRange$14 = [5, 45];
const burst$1 = { "count": 3, "intervalTicks": 4 };
const ammo$L = "rifle";
const recoil$d = { "bloom": 6e-3, "maxBloom": 0.03, "recover": 2e-3 };
const view$14 = { "model": "guns/desert_storm_rifle.glb", "held": { "medium": "guns/desert_storm_rifle.medium.glb", "high": "guns/desert_storm_rifle.high.glb" }, "viewOffset": [0.21, -0.21, 0.52], "tracer": "#ffd36b", "hold": { "style": "long", "grip": [0, -0.035, -0.172], "support": [0, 0.055, 0.13], "shoulder": [0, 0.03, -0.425] }, "muzzleAt": [0, 0.1, 0.43], "fallback": "weapons/burst_rifle.glb", "sound": "fire.rifle.9" };
const notes$15 = { "description": "Three rounds a pull, tight and quick. Land the whole burst and it's over fast.", "range": "Best within 25 m: full damage, 6 body shots. Down to 60 % (10 shots) by 70 m; reaches 160 m. Standard ballistics: by impact speed, the same distances.", "recoil": "The legacy spread bloom (bloom per shot, cap, recovery per tick). With a family its spread comes from the family's accuracy; `maxBloom` still sets how long bots fire their bursts.", "group": "The extended arsenal: every one fires differently. 3: rifles.", "model": "The owner's own Desert Storm Assault Rifle (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; it replaced the 3DModelsCC0 M4A1. The kit burst rifle is the fallback." };
const __vite_glob_0_12 = {
  id: id$14,
  code: code$14,
  displayName: displayName$14,
  category: category$X,
  kind: kind$14,
  slot: slot$14,
  family: family$r,
  fireMode: fireMode$v,
  damage: damage$J,
  spread: spread$D,
  fireIntervalTicks: fireIntervalTicks$10,
  range: range$T,
  magazine: magazine$13,
  reserveMax: reserveMax$13,
  pickupAmmo: pickupAmmo$13,
  reloadTicks: reloadTicks$13,
  botDesirability: botDesirability$11,
  botRange: botRange$14,
  burst: burst$1,
  ammo: ammo$L,
  recoil: recoil$d,
  view: view$14,
  notes: notes$15
};
const id$13 = "core.compact_carbine";
const code$13 = 52;
const displayName$13 = "Compact Carbine";
const category$W = "smg";
const kind$13 = "hitscan";
const slot$13 = 7;
const family$q = "smg";
const damage$I = 13;
const spread$C = 5e-3;
const fireIntervalTicks$$ = 4;
const range$S = 200;
const magazine$12 = 40;
const reserveMax$12 = 200;
const pickupAmmo$12 = 80;
const reloadTicks$12 = 76;
const reload$j = { "type": "magazine", "tactical": 60, "empty": 76, "out": 0.3, "in": 0.7 };
const ammo$K = "light";
const fireModes = [{ "mode": "auto", "label": "Auto" }, { "mode": "semi", "label": "Single", "fireIntervalTicks": 6, "kick": { "pitch": [4e-3], "yaw": [1e-3, -1e-3] } }];
const falloff$9 = { "start": 22, "end": 55, "min": 0.5, "curve": "smooth" };
const accuracy$1 = { "perShot": 5e-3, "max": 0.07 };
const botDesirability$10 = 0.62;
const botRange$13 = [2, 30];
const view$13 = { "model": "guns/compact_carbine.glb", "held": { "medium": "guns/compact_carbine.medium.glb", "high": "guns/compact_carbine.high.glb" }, "fallback": "weapons/smg.glb", "viewOffset": [0.2, -0.2, 0.5], "tracer": "#ffe9a8", "hold": { "style": "long", "grip": [0, -0.03, -0.07], "support": [0, 0.06, 0.18], "shoulder": [0, 0, -0.32] }, "muzzleAt": [0, 0.065, 0.33], "sound": "fire.smg.b" };
const notes$14 = { "description": "The SMG that reaches: a big magazine and full damage further out than its cousins.", "design": "The SMG that reaches: lighter rounds (13) but a 40-round magazine and half again the SMG's reach (full damage to 22 m); U switches to Single, a quick, low-kick tap for the middle distance. Body kill up close 8 rounds, 0.47 s.", "model": "The Meshy community Compact Tactical Carbine (CC0); the kit SMG is the fallback." };
const __vite_glob_0_13 = {
  id: id$13,
  code: code$13,
  displayName: displayName$13,
  category: category$W,
  kind: kind$13,
  slot: slot$13,
  family: family$q,
  damage: damage$I,
  spread: spread$C,
  fireIntervalTicks: fireIntervalTicks$$,
  range: range$S,
  magazine: magazine$12,
  reserveMax: reserveMax$12,
  pickupAmmo: pickupAmmo$12,
  reloadTicks: reloadTicks$12,
  reload: reload$j,
  ammo: ammo$K,
  fireModes,
  falloff: falloff$9,
  accuracy: accuracy$1,
  botDesirability: botDesirability$10,
  botRange: botRange$13,
  view: view$13,
  notes: notes$14
};
const id$12 = "core.covert_pistol";
const code$12 = 73;
const displayName$12 = "Covert Pistol";
const category$V = "pistol";
const kind$12 = "hitscan";
const slot$12 = 2;
const family$p = "pistol";
const fireMode$u = "semi";
const damage$H = 22;
const spread$B = 25e-4;
const range$R = 110;
const magazine$11 = 7;
const reserveMax$11 = 70;
const pickupAmmo$11 = 24;
const reloadTicks$11 = 66;
const reload$i = { "type": "magazine", "tactical": 50, "empty": 66, "out": 0.3, "in": 0.65 };
const raiseTicks$R = 9;
const ammo$J = "light";
const botDesirability$$ = 0.35;
const botRange$12 = [2, 25];
const view$12 = { "model": "guns/ppk.glb", "held": { "medium": "guns/ppk.medium.glb", "high": "guns/ppk.high.glb" }, "fallback": "weapons/pistol.glb", "viewOffset": [0.2, -0.18, 0.42], "tracer": "#ffe08a", "hold": { "style": "pistol", "grip": [0, -0.045, -0.047], "support": [-0.02, -0.045, -0.04], "rake": 15 }, "muzzleAt": [0, 0.035, 0.08], "sound": "fire.pistol" };
const notes$13 = { "description": "A small, quiet-looking pistol: seven rounds, quick to the hand.", "model": "The owner's own WW2-era spy pistol (Walther PPK Covert Pistol) (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; the pistol's kit model is the fallback.", "design": "Owner, 2026-11-27: a new gun on the pistol family's rules (docs/WEAPONS_INTAKE_1127.md); its numbers a step off the Pistol's." };
const __vite_glob_0_14 = {
  id: id$12,
  code: code$12,
  displayName: displayName$12,
  category: category$V,
  kind: kind$12,
  slot: slot$12,
  family: family$p,
  fireMode: fireMode$u,
  damage: damage$H,
  spread: spread$B,
  range: range$R,
  magazine: magazine$11,
  reserveMax: reserveMax$11,
  pickupAmmo: pickupAmmo$11,
  reloadTicks: reloadTicks$11,
  reload: reload$i,
  raiseTicks: raiseTicks$R,
  ammo: ammo$J,
  botDesirability: botDesirability$$,
  botRange: botRange$12,
  view: view$12,
  notes: notes$13
};
const id$11 = "core.crossbow";
const code$11 = 59;
const displayName$11 = "Crossbow";
const category$U = "sniper";
const kind$11 = "projectile";
const slot$11 = 5;
const fireMode$t = "semi";
const spread$A = 1e-3;
const fireIntervalTicks$_ = 40;
const range$Q = 0;
const magazine$10 = 1;
const reserveMax$10 = 15;
const pickupAmmo$10 = 5;
const reloadTicks$10 = 62;
const raiseTicks$Q = 20;
const projectile$j = { "speed": 75, "gravity": 7, "fuseSeconds": 20, "splashRadius": 0, "splashDamage": 0, "splashEdgeDamage": 0, "selfDamageScale": 0, "visual": "arrow", "impactDamage": 100, "sticky": "world" };
const ammo$I = "sniper";
const recoil$c = { "bloom": 0, "maxBloom": 0, "recover": 0 };
const kick$e = { "pitch": [0.02], "yaw": [3e-3, -3e-3], "variance": 2e-3, "delay": 4, "settle": 8, "rate": 0.12, "visual": 0.5 };
const botDesirability$_ = 0.55;
const botRange$11 = [6, 45];
const view$11 = { "model": "guns/repeating_arbalest.glb", "held": { "medium": "guns/repeating_arbalest.medium.glb", "high": "guns/repeating_arbalest.high.glb" }, "fallback": "weapons/marksman.glb", "viewOffset": [0.2, -0.2, 0.55], "tracer": "#e8e2d0", "hold": { "style": "long", "grip": [0, -0.01, -0.185], "support": [0, 0, 0.2], "shoulder": [0, -0.03, -0.465] }, "reloadSound": "reload.end.c", "impactSound": "impact.hard.1", "muzzleAt": [0, 0.06, 0.42], "zoomFov": 0.7, "muzzle": { "effect": "none" }, "sound": "fire.disc" };
const notes$12 = { "description": "A silent bolt that downs an unarmoured player in one hit, if you lead and lift for its flight.", "design": "A bolt you can watch fly: 100 on a hit (an unarmoured player down in one), but it flies at 75 m/s and drops, so past 20 m you lead and lift. No flash, no tracer line: the bolt itself is all anyone sees. One bolt, then a 1 s reload. The Medieval set's precision weapon.", "model": "The owner's Medieval Repeating Arbalest (Meshy, owned; content/guns.json, 2026-11-28): 0.95 m, its bow 0.68 m across, held copies a 50,000-triangle cut, the owner's plain Scope low on its top rail (content/optics.json rifle_scope since 2026-11-28: the Brass Sentinel stood out too far on its tall mount; aimed through the full-screen scope as before); its bolt in flight is drawn in code (the `arrow` look). The kit marksman rifle is the fallback." };
const __vite_glob_0_15 = {
  id: id$11,
  code: code$11,
  displayName: displayName$11,
  category: category$U,
  kind: kind$11,
  slot: slot$11,
  fireMode: fireMode$t,
  spread: spread$A,
  fireIntervalTicks: fireIntervalTicks$_,
  range: range$Q,
  magazine: magazine$10,
  reserveMax: reserveMax$10,
  pickupAmmo: pickupAmmo$10,
  reloadTicks: reloadTicks$10,
  raiseTicks: raiseTicks$Q,
  projectile: projectile$j,
  ammo: ammo$I,
  recoil: recoil$c,
  kick: kick$e,
  botDesirability: botDesirability$_,
  botRange: botRange$11,
  view: view$11,
  notes: notes$12
};
const id$10 = "core.desert_carbine";
const code$10 = 50;
const displayName$10 = "Desert Carbine";
const category$T = "rifle";
const kind$10 = "hitscan";
const slot$10 = 3;
const family$o = "rifle";
const damage$G = 17;
const spread$z = 18e-4;
const fireIntervalTicks$Z = 5;
const range$P = 300;
const magazine$$ = 30;
const reserveMax$$ = 180;
const pickupAmmo$$ = 60;
const reloadTicks$$ = 96;
const reload$h = { "type": "magazine", "tactical": 76, "empty": 96, "out": 0.3, "in": 0.7 };
const ammo$H = "rifle";
const falloff$8 = { "start": 15, "end": 45, "min": 0.5, "curve": "smooth" };
const kick$d = { "pitch": [0.013, 0.012], "yaw": [0, 2e-3, 3e-3, 2e-3, 0, -2e-3, -3e-3, -2e-3] };
const handling$d = { "move": 1, "sprintExit": 5 };
const botDesirability$Z = 0.66;
const botRange$10 = [3, 26];
const view$10 = { "model": "guns/desert_m4.glb", "held": { "medium": "guns/desert_m4.medium.glb", "high": "guns/desert_m4.high.glb" }, "fallback": "weapons/rifle.glb", "viewOffset": [0.2, -0.2, 0.53], "tracer": "#ffd36b", "hold": { "style": "long", "grip": [0, -0.045, -0.16], "support": [0, 0.045, 0.12], "shoulder": [0, 0.02, -0.41] }, "reloadSound": "reload.ak", "muzzleAt": [0, 0.05, 0.42], "sound": "fire.rifle.suppressed" };
const notes$11 = { "description": "The run-and-gun rifle: moves like an SMG, fires faster than the Assault Rifle, climbs more.", "design": "The run-and-gun rifle: moves and comes out of a sprint like an SMG (full speed, 5 ticks), fires faster than the Assault Rifle (720 rpm) and climbs more, but loses its punch past 15 m (half by 45 m). Body kill up close 6 rounds, 0.42 s.", "model": "The Meshy community Desert M4 Carbine (CC0; content/guns.json, pack meshy-community-drive-1118); the kit rifle is the fallback." };
const __vite_glob_0_16 = {
  id: id$10,
  code: code$10,
  displayName: displayName$10,
  category: category$T,
  kind: kind$10,
  slot: slot$10,
  family: family$o,
  damage: damage$G,
  spread: spread$z,
  fireIntervalTicks: fireIntervalTicks$Z,
  range: range$P,
  magazine: magazine$$,
  reserveMax: reserveMax$$,
  pickupAmmo: pickupAmmo$$,
  reloadTicks: reloadTicks$$,
  reload: reload$h,
  ammo: ammo$H,
  falloff: falloff$8,
  kick: kick$d,
  handling: handling$d,
  botDesirability: botDesirability$Z,
  botRange: botRange$10,
  view: view$10,
  notes: notes$11
};
const id$$ = "core.disc_launcher";
const code$$ = 22;
const displayName$$ = "Disc Launcher";
const category$S = "explosive";
const kind$$ = "projectile";
const slot$$ = 6;
const fireIntervalTicks$Y = 50;
const magazine$_ = 3;
const reserveMax$_ = 18;
const pickupAmmo$_ = 6;
const reloadTicks$_ = 90;
const raiseTicks$P = 26;
const botDesirability$Y = 0.72;
const botRange$$ = [6, 35];
const ammo$G = "explosive";
const projectile$i = { "speed": 34, "gravity": 0, "fuseSeconds": 3, "splashRadius": 3.8, "splashDamage": 75, "splashEdgeDamage": 10, "selfDamageScale": 0.45, "visual": "disc", "impactDamage": 25, "knockback": 10 };
const view$$ = { "model": "guns/ricochet_launcher.glb", "fallback": "weapons/disc_launcher.glb", "muzzleAt": [0, 0.06, 0.425], "held": { "medium": "guns/ricochet_launcher.medium.glb", "high": "guns/ricochet_launcher.high.glb" }, "viewOffset": [0.21, -0.21, 0.52], "tracer": "#7ad6ff", "hold": { "style": "long", "grip": [0, -0.05, -0.16], "support": [0, -0.05, 0.2], "shoulder": [0, 0.02, -0.41] }, "sound": "fire.disc.c", "impactSound": "impact.energy", "explosionSound": "fire.disc.b", "reloadSound": "reload.scifi" };
const notes$10 = { "model": "The owner's Monofilament Ricochet Launcher (Meshy, owned; content/guns.json, 2026-11-28): 0.85 m, held copies a 50,000-triangle cut. The kit disc launcher is the fallback.", "description": "Heavy discs that knock people off their feet, and off ledges.", "group": "The extended arsenal: every one fires differently. 6: lobbers." };
const __vite_glob_0_17 = {
  id: id$$,
  code: code$$,
  displayName: displayName$$,
  category: category$S,
  kind: kind$$,
  slot: slot$$,
  fireIntervalTicks: fireIntervalTicks$Y,
  magazine: magazine$_,
  reserveMax: reserveMax$_,
  pickupAmmo: pickupAmmo$_,
  reloadTicks: reloadTicks$_,
  raiseTicks: raiseTicks$P,
  botDesirability: botDesirability$Y,
  botRange: botRange$$,
  ammo: ammo$G,
  projectile: projectile$i,
  view: view$$,
  notes: notes$10
};
const id$_ = "core.duty_pistol";
const code$_ = 74;
const displayName$_ = "Duty Pistol";
const category$R = "pistol";
const kind$_ = "hitscan";
const slot$_ = 2;
const family$n = "pistol";
const fireMode$s = "semi";
const damage$F = 27;
const spread$y = 2e-3;
const range$O = 110;
const magazine$Z = 12;
const reserveMax$Z = 96;
const pickupAmmo$Z = 24;
const reloadTicks$Z = 66;
const reload$g = { "type": "magazine", "tactical": 50, "empty": 66, "out": 0.3, "in": 0.65 };
const raiseTicks$O = 9;
const ammo$F = "light";
const botDesirability$X = 0.35;
const botRange$_ = [2, 25];
const view$_ = { "model": "guns/p229.glb", "held": { "medium": "guns/p229.medium.glb", "high": "guns/p229.high.glb" }, "fallback": "weapons/pistol.glb", "viewOffset": [0.2, -0.18, 0.42], "tracer": "#ffe08a", "hold": { "style": "pistol", "grip": [0, -0.036, -0.06], "support": [-0.02, -0.042, -0.05], "rake": 15 }, "muzzleAt": [0, 0.035, 0.095], "sound": "fire.pistol" };
const notes$$ = { "description": "A full-size service pistol: a heavier round than the Pistol, a touch slower to follow up.", "model": "The owner's own SIG P229 Duty Pistol (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; the pistol's kit model is the fallback.", "design": "Owner, 2026-11-27: a new gun on the pistol family's rules (docs/WEAPONS_INTAKE_1127.md); its numbers a step off the Pistol's." };
const __vite_glob_0_18 = {
  id: id$_,
  code: code$_,
  displayName: displayName$_,
  category: category$R,
  kind: kind$_,
  slot: slot$_,
  family: family$n,
  fireMode: fireMode$s,
  damage: damage$F,
  spread: spread$y,
  range: range$O,
  magazine: magazine$Z,
  reserveMax: reserveMax$Z,
  pickupAmmo: pickupAmmo$Z,
  reloadTicks: reloadTicks$Z,
  reload: reload$g,
  raiseTicks: raiseTicks$O,
  ammo: ammo$F,
  botDesirability: botDesirability$X,
  botRange: botRange$_,
  view: view$_,
  notes: notes$$
};
const $comment = 'Weapon defaults (docs/CONTENT_PIPELINE.md, "How to add a weapon"). `defaults`: what every weapon file starts from. `families`: gunplay defaults (docs/GUNPLAY_SPEC.md §34-37) a weapon with that `family` inherits through gunplayOf; its own `ballistic` / `accuracy` / `kick` / `falloff` / `headshot` / `legshot` / `armshot` override them. `akimbo`: dual wielding (see the note). Ticks are 1/60 s. Edit, then run `node tools/content/weapons.mjs`.';
const notes$_ = { "codes": "Each weapon file carries its network `code`: never change one, never reuse one (content/codes.lock.json remembers every code ever given).", "handling": "Handling (docs/GUNPLAY_SPEC.md §27, §35): `move` is your running speed holding the weapon (a share of everyone's; sprinting is the same for every weapon), `sprintExit` the ticks from leaving a sprint to the first round. Mild on purpose (GUNPLAY_DIRECTION.md: no severe movement penalties, no slow sprint-to-fire); a weapon's own `handling` overrides its family's, and a weapon without a family moves at 1 and fires 6 ticks after a sprint (melee at once).", "akimbo": 'Dual wielding (docs/GUNPLAY_SPEC.md, "Akimbo / Dual Wield"): what holding a pair of the same gun costs. `cone`, `pattern` (a shotgun\'s pellet spread), `kick`, `reload` and `raise` multiply what one gun has; `move` is added to handling.move. The top-level `akimbo` block is where every pair starts, a family\'s `akimbo` block is its trade, and a weapon is eligible only with its own `"akimbo": true` (or an object overriding numbers; `as` names the family to take them from when the weapon has none). Step 1: data only, nothing in a match reads it yet.', "slots": "Slots: 1 melee and tools, sidearms in 2, rifles in 3, shotguns in 4, precision in 5, lobbers in 6, automatics in 7, heavy weapons in 8 and energy and chemical weapons in 9; pressing a number again cycles through what you carry in that slot. 0: mounted guns (never carried or picked up)." };
const defaults = { "damage": 0, "pellets": 1, "spread": 0, "fireIntervalTicks": 10, "range": 120, "magazine": 10, "reserveMax": 40, "pickupAmmo": 20, "reloadTicks": 80, "raiseTicks": 20, "botDesirability": 0.5, "botRange": [3, 30] };
const akimbo$4 = { "cone": 1, "pattern": 1, "kick": 1, "reload": 1, "raise": 1.25, "move": 0 };
const families = { "pistol": { "ballistic": { "velocity": 375, "drag": 1.5, "gravityScale": 1, "energy": 450, "tracerEvery": 0, "tracerFinal": 0 }, "accuracy": { "base": 2e-3, "move": 6e-3, "air": 0.02, "perShot": 3e-3, "tight": 1, "max": 0.03, "recovery": 10, "ads": 0.6, "adsTicks": 8 }, "kick": { "pitch": [0.012], "yaw": [2e-3, -2e-3], "variance": 3e-3, "delay": 4, "settle": 12, "rate": 0.35, "visual": 0.5 }, "falloff": { "start": 18, "end": 45, "min": 0.4, "curve": "linear" }, "handling": { "move": 1, "sprintExit": 3 }, "akimbo": { "cone": 1.5, "kick": 1.2, "reload": 1.35 }, "head": 2, "legs": 0.8, "arms": 0.9 }, "revolver": { "ballistic": { "velocity": 300, "drag": 0.6, "gravityScale": 1, "energy": 1800, "tracerEvery": 1 }, "accuracy": { "base": 5e-4, "move": 0.012, "air": 0.06, "perShot": 0.022, "tight": 0, "max": 0.06, "recovery": 3, "ads": 0.5, "adsTicks": 10 }, "kick": { "pitch": [0.12], "yaw": [0.012, -8e-3], "variance": 8e-3, "delay": 10, "settle": 3.5, "rate": 0.06, "visual": 1.5 }, "falloff": { "start": 25, "end": 60, "min": 0.7, "curve": "smooth" }, "handling": { "move": 1, "sprintExit": 6 }, "head": 1.75, "legs": 0.85, "arms": 0.9, "notes": { "accuracy": "A true first shot, but a round fired before the last one's spray has settled (about half a second) is a guess." } }, "machine_pistol": { "ballistic": { "velocity": 360, "drag": 1.8, "gravityScale": 1, "energy": 350, "tracerEvery": 4 }, "accuracy": { "base": 0.012, "move": 6e-3, "air": 0.03, "perShot": 6e-3, "tight": 2, "max": 0.08, "recovery": 16, "ads": 0.85, "adsTicks": 8 }, "kick": { "pitch": [6e-3], "yaw": [3e-3, 4e-3, -2e-3, -4e-3], "variance": 4e-3, "delay": 3, "settle": 14, "rate": 0.3, "visual": 0.4 }, "falloff": { "start": 8, "end": 25, "min": 0.35, "curve": "steep" }, "handling": { "move": 1, "sprintExit": 4 }, "akimbo": { "cone": 1.6, "kick": 1.25, "reload": 1.35 }, "head": 1.5, "legs": 0.85, "arms": 0.9 }, "smg": { "ballistic": { "velocity": 400, "drag": 1.5, "gravityScale": 1, "energy": 400, "tracerEvery": 3, "tracerFinal": 5 }, "accuracy": { "base": 6e-3, "move": 4e-3, "air": 0.03, "perShot": 65e-4, "tight": 5, "max": 0.09, "recovery": 40, "ads": 0.8, "adsTicks": 10 }, "kick": { "pitch": [3e-3, 3e-3, 3e-3, 3e-3, 3e-3, 6e-3, 8e-3, 0.01, 0.011], "yaw": [0, 1e-3, 2e-3, 3e-3, 4e-3, 2e-3, -2e-3, -4e-3, -4e-3, -2e-3], "variance": 4e-3, "delay": 3, "settle": 14, "rate": 0.3, "visual": 0.45 }, "falloff": { "start": 15, "end": 35, "min": 0.35, "curve": "steep" }, "handling": { "move": 1, "sprintExit": 5 }, "akimbo": { "cone": 1.7, "kick": 1.3, "reload": 1.4, "move": -0.03 }, "head": 1.5, "legs": 0.85, "arms": 0.9, "notes": { "accuracy": "Dead steady for five rounds, then it climbs and blooms hard; let go and it is steady again almost at once." } }, "rifle": { "ballistic": { "velocity": 820, "drag": 0.6, "gravityScale": 1, "energy": 1200, "tracerEvery": 3, "tracerFinal": 3 }, "accuracy": { "base": 15e-4, "move": 8e-3, "air": 0.035, "perShot": 12e-4, "tight": 3, "max": 0.025, "recovery": 8, "ads": 0.4, "adsTicks": 14 }, "kick": { "pitch": [0.01, 85e-4], "yaw": [0, 1e-3, 2e-3, 2e-3, 1e-3, 0, -1e-3, -2e-3, -2e-3, -1e-3], "variance": 2e-3, "delay": 5, "settle": 7, "rate": 0.12, "visual": 0.6 }, "falloff": { "start": 25, "end": 70, "min": 0.6, "curve": "smooth" }, "handling": { "move": 0.97, "sprintExit": 8 }, "head": 2, "legs": 0.8, "arms": 0.9 }, "battle_rifle": { "ballistic": { "velocity": 880, "drag": 0.5, "gravityScale": 1, "energy": 1800, "tracerEvery": 2 }, "accuracy": { "base": 1e-3, "move": 0.02, "air": 0.06, "perShot": 4e-3, "tight": 1, "max": 0.03, "recovery": 6, "ads": 0.3, "adsTicks": 16 }, "kick": { "pitch": [0.03], "yaw": [4e-3, -3e-3], "variance": 4e-3, "delay": 6, "settle": 6, "rate": 0.1, "visual": 0.8 }, "falloff": { "start": 40, "end": 100, "min": 0.8, "curve": "smooth" }, "handling": { "move": 0.95, "sprintExit": 9 }, "head": 2, "legs": 0.85, "arms": 0.9 }, "marksman": { "ballistic": { "velocity": 900, "drag": 0.45, "gravityScale": 1, "energy": 2e3, "tracerEvery": 1 }, "accuracy": { "base": 1e-3, "move": 0.025, "air": 0.07, "perShot": 5e-3, "tight": 0, "max": 0.035, "recovery": 5, "ads": 0.3, "adsTicks": 16 }, "kick": { "pitch": [0.035], "yaw": [3e-3, -3e-3], "variance": 4e-3, "delay": 6, "settle": 6, "rate": 0.1, "visual": 0.8 }, "falloff": { "start": 60, "end": 150, "min": 0.85, "curve": "smooth" }, "handling": { "move": 0.95, "sprintExit": 10 }, "head": 2, "legs": 0.85, "arms": 0.9 }, "precision": { "ballistic": { "velocity": 950, "drag": 0.3, "gravityScale": 2.5, "energy": 3e3, "tracerEvery": 1 }, "accuracy": { "base": 0, "move": 0.03, "air": 0.1, "perShot": 0.015, "tight": 0, "max": 0.05, "recovery": 1.2, "ads": 0.2, "adsTicks": 18 }, "kick": { "pitch": [0.07], "yaw": [6e-3, -4e-3], "variance": 5e-3, "delay": 8, "settle": 5, "rate": 0.08, "visual": 1.1 }, "falloff": { "start": 150, "end": 300, "min": 0.9, "curve": "linear" }, "handling": { "move": 0.93, "sprintExit": 12 }, "head": 3, "legs": 0.9, "arms": 0.9, "notes": { "ballistic": "Fast (least lead of all) but heavy: 12 cm of drop at 100 m, half a metre at 200 m.", "accuracy": "A shot taken the moment the bolt closes is a little off; wait a beat and it is dead on (patience)." } }, "lmg": { "ballistic": { "velocity": 760, "drag": 0.6, "gravityScale": 1, "energy": 1500, "tracerEvery": 4 }, "accuracy": { "base": 0.012, "move": 0.03, "air": 0.07, "perShot": 12e-4, "tight": 6, "max": 0.045, "recovery": 5, "ads": 0.7, "adsTicks": 20 }, "kick": { "pitch": [5e-3], "yaw": [2e-3, -1e-3, 1e-3, -2e-3], "variance": 3e-3, "delay": 4, "settle": 6, "rate": 0.12, "visual": 0.45 }, "falloff": { "start": 30, "end": 80, "min": 0.7, "curve": "smooth" }, "handling": { "move": 0.9, "sprintExit": 13 }, "head": 1.5, "legs": 0.85, "arms": 0.9 }, "shotgun": { "ballistic": null, "accuracy": { "base": 0, "move": 6e-3, "air": 0.02, "perShot": 0, "tight": 0, "max": 0.04, "recovery": 6, "ads": 0.9, "adsTicks": 10 }, "kick": { "pitch": [0.06], "yaw": [6e-3, -6e-3], "variance": 4e-3, "delay": 8, "settle": 5, "rate": 0.1, "visual": 1 }, "falloff": { "start": 8, "end": 28, "min": 0.25, "curve": "steep" }, "handling": { "move": 0.97, "sprintExit": 7 }, "akimbo": { "pattern": 1.15, "kick": 1.4, "reload": 1.5 }, "head": 1.25, "legs": 0.85, "arms": 0.9, "notes": { "ballistic": "Pellets stay hitscan (spec §3.1 allows it for performance): damage loss comes from spread and per-pellet falloff.", "accuracy": "The pellet pattern is the weapon's own `spread` (pelletCone); this is aim error on top of it." } } };
const __vite_glob_0_19 = {
  $comment,
  notes: notes$_,
  defaults,
  akimbo: akimbo$4,
  families
};
const id$Z = "core.flak";
const code$Z = 20;
const displayName$Z = "Flak Cannon";
const category$Q = "shotgun";
const kind$Z = "projectile";
const slot$Z = 4;
const pellets$4 = 7;
const spread$x = 0.08;
const fireIntervalTicks$X = 50;
const magazine$Y = 4;
const reserveMax$Y = 24;
const pickupAmmo$Y = 8;
const reloadTicks$Y = 95;
const raiseTicks$N = 24;
const botDesirability$W = 0.62;
const botRange$Z = [0, 14];
const ammo$E = "shells";
const projectile$h = { "speed": 48, "gravity": 6, "fuseSeconds": 1.2, "splashRadius": 0, "splashDamage": 0, "splashEdgeDamage": 0, "selfDamageScale": 0, "visual": "shard", "impactDamage": 13, "bounce": 0.65, "maxBounces": 2 };
const view$Z = { "model": "guns/heavy_flak.glb", "held": { "medium": "guns/heavy_flak.medium.glb", "high": "guns/heavy_flak.high.glb" }, "fallback": "weapons/flak.glb", "viewOffset": [0.23, -0.25, 0.6], "tracer": "#ffcf6a", "hold": { "style": "long", "grip": [0, -0.05, -0.29], "support": [0, -0.08, 0.06], "shoulder": [0, 0.05, -0.38] }, "reloadSound": "reload.end.c", "muzzleAt": [0, 0.09, 0.4], "sound": "fire.pulse.2" };
const notes$Z = { "description": "Bursting shards that bounce off walls: wide, messy and hard to dodge up close.", "group": "The extended arsenal: every one fires differently. 4: shotguns.", "model": "The owner's Heavy Flak Cannon (Meshy, owned; content/guns.json, 2026-11-29): 0.8 m, two barrels over a shrapnel drum (drawn further out and lower so it covers under 11 % of the screen), held copies a 50,000-triangle cut; the hands on its two pistol grips. The kit flak cannon is the fallback." };
const __vite_glob_0_20 = {
  id: id$Z,
  code: code$Z,
  displayName: displayName$Z,
  category: category$Q,
  kind: kind$Z,
  slot: slot$Z,
  pellets: pellets$4,
  spread: spread$x,
  fireIntervalTicks: fireIntervalTicks$X,
  magazine: magazine$Y,
  reserveMax: reserveMax$Y,
  pickupAmmo: pickupAmmo$Y,
  reloadTicks: reloadTicks$Y,
  raiseTicks: raiseTicks$N,
  botDesirability: botDesirability$W,
  botRange: botRange$Z,
  ammo: ammo$E,
  projectile: projectile$h,
  view: view$Z,
  notes: notes$Z
};
const id$Y = "core.flamethrower";
const code$Y = 32;
const displayName$Y = "Flamethrower";
const category$P = "special";
const kind$Y = "projectile";
const slot$Y = 9;
const spread$w = 0.05;
const fireIntervalTicks$W = 3;
const magazine$X = 100;
const reserveMax$X = 200;
const pickupAmmo$X = 100;
const reloadTicks$X = 110;
const raiseTicks$M = 24;
const handling$c = { "move": 0.95, "sprintExit": 8 };
const botDesirability$V = 0.58;
const botRange$Y = [0, 8];
const ammo$D = "fuel";
const projectile$g = { "speed": 17, "gravity": -2, "drag": 1.2, "fuseSeconds": 0.55, "splashRadius": 1.4, "splashDamage": 5, "splashEdgeDamage": 3, "selfDamageScale": 0, "visual": "flame", "impactDamage": 3, "status": { "kind": "burn", "seconds": 3 }, "ignites": true };
const view$Y = { "model": "guns/heavy_flamethrower.glb", "fallback": "weapons/flamethrower.glb", "muzzleAt": [0, 0.055, 0.475], "held": { "medium": "guns/heavy_flamethrower.medium.glb", "high": "guns/heavy_flamethrower.high.glb" }, "viewOffset": [0.21, -0.21, 0.52], "tracer": "#ff8a2a", "hold": { "style": "long", "grip": [0, -0.045, -0.21], "support": [0, -0.02, 0.2], "shoulder": [0, 0.04, -0.45] }, "sound": "fire.flame.c" };
const notes$Y = { "model": "The owner's Tactical Heavy Flamethrower (Meshy, owned; content/guns.json, 2026-11-28): 0.95 m, held copies a 50,000-triangle cut, its fuel tank lit (glow, gently). The kit flamethrower is the fallback.", "description": "A stream of fire that sets everyone in front of you burning. Short range, big panic.", "group": "The extended arsenal: every one fires differently. 9: energy and chemical." };
const __vite_glob_0_21 = {
  id: id$Y,
  code: code$Y,
  displayName: displayName$Y,
  category: category$P,
  kind: kind$Y,
  slot: slot$Y,
  spread: spread$w,
  fireIntervalTicks: fireIntervalTicks$W,
  magazine: magazine$X,
  reserveMax: reserveMax$X,
  pickupAmmo: pickupAmmo$X,
  reloadTicks: reloadTicks$X,
  raiseTicks: raiseTicks$M,
  handling: handling$c,
  botDesirability: botDesirability$V,
  botRange: botRange$Y,
  ammo: ammo$D,
  projectile: projectile$g,
  view: view$Y,
  notes: notes$Y
};
const id$X = "core.flare_gun";
const code$X = 13;
const displayName$X = "Flare Gun";
const category$O = "special";
const kind$X = "projectile";
const slot$X = 2;
const fireMode$r = "semi";
const fireIntervalTicks$V = 40;
const magazine$W = 1;
const reserveMax$W = 10;
const pickupAmmo$W = 4;
const reloadTicks$W = 50;
const raiseTicks$L = 15;
const botDesirability$U = 0.45;
const botRange$X = [5, 25];
const ammo$C = "fuel";
const projectile$f = { "speed": 30, "gravity": 9, "fuseSeconds": 5, "splashRadius": 1.6, "splashDamage": 25, "splashEdgeDamage": 10, "selfDamageScale": 0.3, "visual": "flare", "impactDamage": 20, "sticky": "any", "status": { "kind": "burn", "seconds": 4 }, "zone": { "kind": "fire", "radius": 1.8, "seconds": 4 }, "ignites": true };
const view$X = { "model": "guns/flare_pistol.glb", "held": { "medium": "guns/flare_pistol.medium.glb", "high": "guns/flare_pistol.high.glb" }, "fallback": "weapons/flare_gun.glb", "viewOffset": [0.2, -0.18, 0.42], "tracer": "#ff7a3a", "hold": { "style": "pistol", "grip": [0, -0.03, -0.1], "support": [-0.02, -0.04, -0.09], "rake": 24 }, "muzzleAt": [0, 0.055, 0.15], "sound": "fire.flare", "activeSound": "loop.flare.b" };
const notes$X = { "description": "A slow, bright flare that sets its target alight and lights up the dark.", "group": "The extended arsenal: every one fires differently. 2: sidearms.", "model": "The owner's Tactical Flare Gun (Meshy, owned; content/guns.json, 2026-11-28): 0.30 m, held copies a 40,000-triangle cut, its grip raked 24°. The kit pistol is the fallback. The Airstrike Flare is this gun's shot too (content/throwables.json): the same gun in your hands while you line it up." };
const __vite_glob_0_22 = {
  id: id$X,
  code: code$X,
  displayName: displayName$X,
  category: category$O,
  kind: kind$X,
  slot: slot$X,
  fireMode: fireMode$r,
  fireIntervalTicks: fireIntervalTicks$V,
  magazine: magazine$W,
  reserveMax: reserveMax$W,
  pickupAmmo: pickupAmmo$W,
  reloadTicks: reloadTicks$W,
  raiseTicks: raiseTicks$L,
  botDesirability: botDesirability$U,
  botRange: botRange$X,
  ammo: ammo$C,
  projectile: projectile$f,
  view: view$X,
  notes: notes$X
};
const id$W = "core.flintlock_pistol";
const code$W = 58;
const displayName$W = "Flintlock Pistol";
const category$N = "pistol";
const kind$W = "hitscan";
const slot$W = 2;
const family$m = "revolver";
const fireMode$q = "semi";
const damage$E = 100;
const spread$v = 3e-3;
const fireIntervalTicks$U = 30;
const range$N = 120;
const magazine$V = 1;
const reserveMax$V = 12;
const pickupAmmo$V = 6;
const reloadTicks$V = 96;
const raiseTicks$K = 18;
const ammo$B = "light";
const ballistic$1 = { "velocity": 210, "drag": 0.9, "gravityScale": 1.6, "tracerEvery": 1 };
const accuracy = { "base": 3e-3 };
const falloff$7 = { "start": 8, "end": 40, "min": 0.5, "curve": "smooth" };
const kick$c = { "pitch": [0.11], "yaw": [0.014, -0.01], "visual": 1.4 };
const knockback$8 = 5;
const botDesirability$T = 0.55;
const botRange$W = [2, 22];
const view$W = { "model": "guns/flintlock_pistol.glb", "held": { "medium": "guns/flintlock_pistol.medium.glb", "high": "guns/flintlock_pistol.high.glb" }, "fallback": "weapons/gilded_pistol.glb", "viewOffset": [0.2, -0.18, 0.46], "tracer": "#ffe0a0", "hold": { "style": "pistol", "grip": [0, -0.045, -0.23], "support": [-0.02, -0.055, -0.22], "rake": 30 }, "muzzleAt": [0, 0.03, 0.28], "muzzle": { "effect": "wide_flash_02", "scale": 0.3 }, "sound": "fire.revolver" };
const notes$W = { "description": "One heavy lead ball, then a long reload. Make it count: up close it's a kill.", "design": "One heavy lead ball, then a reload (1.6 s): a body kill inside 8 m (100), half that by 40 m, always a kill to the head, and a shove. The ball is slow (210 m/s) and drops, so past 20 m you lead and lob it. The Medieval set's sidearm; the Gilded Pistol stays the rare one-shot kill.", "ballistic": "A round ball: slow, falling fast, losing speed (and damage, by impact speed) quickly.", "model": "The Meshy community Ornate Flintlock Pistol (CC0), a long horse pistol, built 0.56 m long; the Gilded Pistol's kit model is the fallback." };
const __vite_glob_0_23 = {
  id: id$W,
  code: code$W,
  displayName: displayName$W,
  category: category$N,
  kind: kind$W,
  slot: slot$W,
  family: family$m,
  fireMode: fireMode$q,
  damage: damage$E,
  spread: spread$v,
  fireIntervalTicks: fireIntervalTicks$U,
  range: range$N,
  magazine: magazine$V,
  reserveMax: reserveMax$V,
  pickupAmmo: pickupAmmo$V,
  reloadTicks: reloadTicks$V,
  raiseTicks: raiseTicks$K,
  ammo: ammo$B,
  ballistic: ballistic$1,
  accuracy,
  falloff: falloff$7,
  kick: kick$c,
  knockback: knockback$8,
  botDesirability: botDesirability$T,
  botRange: botRange$W,
  view: view$W,
  notes: notes$W
};
const id$V = "core.freeze_ray";
const code$V = 33;
const displayName$V = "Freeze Ray";
const category$M = "special";
const kind$V = "hitscan";
const slot$V = 9;
const damage$D = 3;
const fireIntervalTicks$T = 3;
const range$M = 40;
const magazine$U = 0;
const reserveMax$U = 0;
const pickupAmmo$U = 0;
const reloadTicks$U = 0;
const botRange$V = [2, 30];
const heat$6 = { "perShot": 0.018, "coolPerTick": 0.01 };
const status = { "kind": "chill", "seconds": 2, "amount": 0.07 };
const alt$5 = { "label": "Freeze blast", "ammo": "heat", "cost": 60, "fireIntervalTicks": 24, "cooldownTicks": 360, "kind": "projectile", "projectile": { "speed": 14, "gravity": 0, "fuseSeconds": 2.5, "splashRadius": 0, "splashDamage": 0, "splashEdgeDamage": 0, "selfDamageScale": 0, "visual": "frost", "status": { "kind": "freeze", "seconds": 3 } } };
const view$V = { "model": "guns/viking_freeze_ray.glb", "muzzleAt": [0, 0.05, 0.18], "held": { "medium": "guns/viking_freeze_ray.medium.glb", "high": "guns/viking_freeze_ray.high.glb" }, "viewOffset": [0.2, -0.18, 0.42], "tracer": "#bff0ff", "hold": { "style": "pistol", "grip": [0, -0.025, -0.135], "support": [-0.02, -0.035, -0.125], "rake": 22 }, "fallback": "weapons/freeze_ray.glb", "sound": "fire.freeze.b", "impactSound": "fire.freeze.c", "beam": true };
const notes$V = { "description": "A cold beam that slows, then freezes. Pair it with a friend who can finish the job.", "group": "The extended arsenal: every one fires differently. 9: energy and chemical.", "model": "The owner's Viking Freeze Ray Pistol (Meshy, owned; content/guns.json, 2026-11-28): 0.36 m, held copies a 40,000-triangle cut, its ice crystals lit (glow). The kit freeze ray is the fallback.", "alt": "Freeze blast (owner, 2026-11-24): a slow cold ball (14 m/s, 35 m); whoever it hits is held in a block of ice where they stand for 3 s (can't move or act, 5 HP/s, full damage from anything else; the block solid to others). 60 % of the heat bar and its own 6 s cooldown; the beam fires on meanwhile." };
const __vite_glob_0_24 = {
  id: id$V,
  code: code$V,
  displayName: displayName$V,
  category: category$M,
  kind: kind$V,
  slot: slot$V,
  damage: damage$D,
  fireIntervalTicks: fireIntervalTicks$T,
  range: range$M,
  magazine: magazine$U,
  reserveMax: reserveMax$U,
  pickupAmmo: pickupAmmo$U,
  reloadTicks: reloadTicks$U,
  botRange: botRange$V,
  heat: heat$6,
  status,
  alt: alt$5,
  view: view$V,
  notes: notes$V
};
const id$U = "core.gilded_pistol";
const code$U = 12;
const displayName$U = "Gilded Pistol";
const category$L = "special";
const kind$U = "hitscan";
const slot$U = 2;
const fireMode$p = "semi";
const damage$C = 999;
const fireIntervalTicks$S = 45;
const range$L = 160;
const magazine$T = 1;
const reserveMax$T = 6;
const pickupAmmo$T = 3;
const reloadTicks$T = 85;
const raiseTicks$J = 25;
const botDesirability$S = 0.9;
const botRange$U = [2, 40];
const ammo$A = "light";
const recoil$b = { "bloom": 0, "maxBloom": 0, "recover": 0 };
const kick$b = { "pitch": [0.05], "yaw": [0.0125, -0.0125], "variance": 0.010000000000000002, "delay": 4, "settle": 8, "rate": 0.1, "visual": 0.75 };
const view$U = { "model": "guns/gold_ppk.glb", "held": { "medium": "guns/gold_ppk.medium.glb", "high": "guns/gold_ppk.high.glb" }, "fallback": "weapons/gilded_pistol.glb", "viewOffset": [0.2, -0.18, 0.42], "tracer": "#ffe070", "hold": { "style": "pistol", "grip": [0, -0.04, -0.053], "support": [-0.02, -0.05, -0.043], "rake": 12 }, "muzzleAt": [0, 0.03, 0.09], "sound": "fire.pistol.b" };
const notes$U = { "description": "A golden pistol with a single round that kills whatever it hits. Miss, and you're holding jewellery.", "model": "The owner's own Gold Walther PPK (Meshy, owned, 2026-11-27; content/guns.json): one shot, one kill. Sharper copies in your own hands at Medium and High; it replaced the Meshy community gilded flintlock pistol. The flat-colour kit pistol is the fallback.", "group": "The extended arsenal: every one fires differently. 2: sidearms." };
const __vite_glob_0_25 = {
  id: id$U,
  code: code$U,
  displayName: displayName$U,
  category: category$L,
  kind: kind$U,
  slot: slot$U,
  fireMode: fireMode$p,
  damage: damage$C,
  fireIntervalTicks: fireIntervalTicks$S,
  range: range$L,
  magazine: magazine$T,
  reserveMax: reserveMax$T,
  pickupAmmo: pickupAmmo$T,
  reloadTicks: reloadTicks$T,
  raiseTicks: raiseTicks$J,
  botDesirability: botDesirability$S,
  botRange: botRange$U,
  ammo: ammo$A,
  recoil: recoil$b,
  kick: kick$b,
  view: view$U,
  notes: notes$U
};
const id$T = "core.gladiator_shield";
const code$T = 68;
const displayName$T = "Gladiator Shield";
const category$K = "melee";
const kind$T = "melee";
const slot$T = 1;
const fireMode$o = "semi";
const damage$B = 30;
const fireIntervalTicks$R = 36;
const range$K = 2.1;
const magazine$S = 0;
const reserveMax$S = 0;
const pickupAmmo$S = 0;
const reloadTicks$S = 0;
const raiseTicks$I = 16;
const knockback$7 = 8;
const guard$3 = { "block": 0.75, "arc": 120, "size": [0.73, 0.73], "health": 350, "blast": 2 };
const offhand$3 = true;
const handling$b = { "move": 0.93 };
const botDesirability$R = 0.3;
const botRange$T = [0, 2];
const view$T = { "model": "guns/gladiator_shield.glb", "held": { "medium": "guns/gladiator_shield.medium.glb", "high": "guns/gladiator_shield.high.glb" }, "fallback": "weapons/knife.glb", "viewOffset": [0.75, -0.49, 0.72], "modelScale": [1.18, 1.18, 1.18], "tracer": "#d9b25a", "sound": "fire.knife", "hold": { "style": "melee", "grip": [0, 0, -0.05] } };
const notes$T = { "description": "A round bronze arena shield: hold it up to turn blows from the front, bash to shove.", "design": "A round wooden-and-bronze shield, 0.73 m across, as a hit shape on the left arm: what meets its face, or a blast in front of it, loses 75 % (side and behind get through); 350 health, worn by what it stops, it breaks at none. Raised with the Gladius (second trigger) it covers chest and face, the top of the head above it. A bash for 30 that shoves (8 m/s); you move a little slower (0.93). Pairs with the Gladius.", "model": "The Meshy community Ornate Gladiator Shield (CC0; owner's Drive, 2026-11-28), 0.62 m across; the knife is the fallback." };
const __vite_glob_0_26 = {
  id: id$T,
  code: code$T,
  displayName: displayName$T,
  category: category$K,
  kind: kind$T,
  slot: slot$T,
  fireMode: fireMode$o,
  damage: damage$B,
  fireIntervalTicks: fireIntervalTicks$R,
  range: range$K,
  magazine: magazine$S,
  reserveMax: reserveMax$S,
  pickupAmmo: pickupAmmo$S,
  reloadTicks: reloadTicks$S,
  raiseTicks: raiseTicks$I,
  knockback: knockback$7,
  guard: guard$3,
  offhand: offhand$3,
  handling: handling$b,
  botDesirability: botDesirability$R,
  botRange: botRange$T,
  view: view$T,
  notes: notes$T
};
const id$S = "core.gladius";
const code$S = 71;
const displayName$S = "Gladius";
const category$J = "melee";
const kind$S = "melee";
const slot$S = 1;
const withShield$3 = true;
const fireMode$n = "semi";
const damage$A = 55;
const fireIntervalTicks$Q = 24;
const range$J = 2.3;
const magazine$R = 0;
const reserveMax$R = 0;
const pickupAmmo$R = 0;
const reloadTicks$R = 0;
const raiseTicks$H = 12;
const botDesirability$Q = 0.4;
const botRange$S = [0, 2.2];
const view$S = { "model": "guns/gladius.glb", "held": { "medium": "guns/gladius.medium.glb", "high": "guns/gladius.high.glb" }, "fallback": "weapons/knife.glb", "viewOffset": [0.22, -0.24, 0.42], "tracer": "#ffffff", "sound": "fire.knife", "hold": { "style": "melee", "grip": [0, 0, -0.24] } };
const notes$S = { "description": "The Roman short sword: quick thrusts, two to a body.", "design": "Between the knife and the Katana: 55 a cut, two to a body, at 2.3 m, a cut every 0.4 s.", "model": "The Meshy community Ornate Roman Gladius (CC0; owner's Drive, 2026-11-28), 0.66 m long, held by its grip; the knife is the fallback." };
const __vite_glob_0_27 = {
  id: id$S,
  code: code$S,
  displayName: displayName$S,
  category: category$J,
  kind: kind$S,
  slot: slot$S,
  withShield: withShield$3,
  fireMode: fireMode$n,
  damage: damage$A,
  fireIntervalTicks: fireIntervalTicks$Q,
  range: range$J,
  magazine: magazine$R,
  reserveMax: reserveMax$R,
  pickupAmmo: pickupAmmo$R,
  reloadTicks: reloadTicks$R,
  raiseTicks: raiseTicks$H,
  botDesirability: botDesirability$Q,
  botRange: botRange$S,
  view: view$S,
  notes: notes$S
};
const id$R = "core.goo_gun";
const code$R = 24;
const displayName$R = "Goo Gun";
const category$I = "special";
const kind$R = "projectile";
const slot$R = 6;
const fireIntervalTicks$P = 12;
const magazine$Q = 20;
const reserveMax$Q = 80;
const pickupAmmo$Q = 30;
const reloadTicks$Q = 75;
const raiseTicks$G = 18;
const botDesirability$P = 0.45;
const botRange$R = [3, 20];
const ammo$z = "chem";
const projectile$e = { "speed": 22, "gravity": 12, "fuseSeconds": 3, "splashRadius": 1.8, "splashDamage": 10, "splashEdgeDamage": 6, "selfDamageScale": 0, "visual": "goo", "impactDamage": 8, "zone": { "kind": "goo", "radius": 2.4, "seconds": 7 }, "status": { "kind": "slow", "seconds": 2.5 } };
const view$R = { "model": "guns/bubble_blaster_pink.glb", "muzzleAt": [0, 0.05, 0.4], "held": { "medium": "guns/bubble_blaster_pink.medium.glb", "high": "guns/bubble_blaster_pink.high.glb" }, "viewOffset": [0.21, -0.21, 0.52], "tracer": "#ff6ad0", "hold": { "style": "long", "grip": [0, -0.04, -0.05], "support": [0, 0.03, 0.2], "shoulder": [0, 0.03, -0.38] }, "fallback": "weapons/goo_gun.glb", "sound": "fire.goo.b", "explosionSound": "fire.goo" };
const notes$R = { "description": "Sticky goo that glues people in place. Cover a doorway and watch them wade.", "group": "The extended arsenal: every one fires differently. 6: lobbers.", "model": `The owner's Pink Bubble Blaster (Meshy, owned; content/guns.json, 2026-11-28): 0.8 m, held copies a 50,000-triangle cut, its globe lit (glow, gently). The pink gun shoots the pink goo (owner, 2026-12-02: "swap what they shoot"; it was the Bubble Blaster's until then, the green Tactical Biohazard Goo Gun this gun's). The kit goo gun is the fallback.` };
const __vite_glob_0_28 = {
  id: id$R,
  code: code$R,
  displayName: displayName$R,
  category: category$I,
  kind: kind$R,
  slot: slot$R,
  fireIntervalTicks: fireIntervalTicks$P,
  magazine: magazine$Q,
  reserveMax: reserveMax$Q,
  pickupAmmo: pickupAmmo$Q,
  reloadTicks: reloadTicks$Q,
  raiseTicks: raiseTicks$G,
  botDesirability: botDesirability$P,
  botRange: botRange$R,
  ammo: ammo$z,
  projectile: projectile$e,
  view: view$R,
  notes: notes$R
};
const id$Q = "core.grapple";
const code$Q = 41;
const displayName$Q = "Grapple Hook";
const kind$Q = "melee";
const slot$Q = 1;
const fireMode$m = "semi";
const fireIntervalTicks$O = 50;
const range$I = 32;
const magazine$P = 0;
const reserveMax$P = 0;
const pickupAmmo$P = 0;
const reloadTicks$P = 0;
const raiseTicks$F = 15;
const grapple = { "speed": 17 };
const botDesirability$O = 0;
const botRange$Q = [0, 0];
const view$Q = { "model": "guns/grapple.glb", "held": { "medium": "guns/grapple.medium.glb", "high": "guns/grapple.high.glb" }, "spent": { "model": "guns/grapple_fired.glb", "held": { "medium": "guns/grapple_fired.medium.glb", "high": "guns/grapple_fired.high.glb" } }, "hookModel": "guns/grapple_hook.glb", "fallback": "weapons/flare_gun.glb", "viewOffset": [0.2, -0.2, 0.46], "tracer": "#d8d2c0", "hold": { "style": "long", "grip": [0, -0.04, -0.17], "support": [0, 0, 0.12], "shoulder": [0, 0.01, -0.31] }, "muzzleAt": [0, 0.045, 0.25], "sound": "fire.disc.c" };
const notes$Q = { "description": "Fire its claw at a wall or a ledge and it reels you in. The quickest way up.", "model": "The owner's own Steampunk Claw Grapple Gun (Meshy, owned, 2026-11-27; content/guns.json): loaded with its claw in, the unloaded one (`spent`) from a shot until it is ready again, and the claw itself (`hookModel`) drawn where it bites. The flare gun it replaced is the fallback." };
const __vite_glob_0_29 = {
  id: id$Q,
  code: code$Q,
  displayName: displayName$Q,
  kind: kind$Q,
  slot: slot$Q,
  fireMode: fireMode$m,
  fireIntervalTicks: fireIntervalTicks$O,
  range: range$I,
  magazine: magazine$P,
  reserveMax: reserveMax$P,
  pickupAmmo: pickupAmmo$P,
  reloadTicks: reloadTicks$P,
  raiseTicks: raiseTicks$F,
  grapple,
  botDesirability: botDesirability$O,
  botRange: botRange$Q,
  view: view$Q,
  notes: notes$Q
};
const id$P = "core.guided";
const code$P = 29;
const displayName$P = "Guided Rocket";
const category$H = "explosive";
const kind$P = "projectile";
const slot$P = 8;
const fireMode$l = "semi";
const fireIntervalTicks$N = 75;
const magazine$O = 1;
const reserveMax$O = 6;
const pickupAmmo$O = 3;
const reloadTicks$O = 90;
const raiseTicks$E = 32;
const handling$a = { "move": 0.92, "sprintExit": 12 };
const botDesirability$N = 0.7;
const botRange$P = [10, 60];
const vehicleDamage$4 = 2;
const ammo$y = "explosive";
const projectile$d = { "speed": 17, "gravity": 0, "fuseSeconds": 8, "splashRadius": 5, "splashDamage": 130, "splashEdgeDamage": 20, "selfDamageScale": 0.6, "visual": "rocket", "impactDamage": 35, "guided": { "turnRate": 3.2 } };
const view$P = { "model": "guns/rpg7.glb", "held": { "medium": "guns/rpg7.medium.glb", "high": "guns/rpg7.high.glb" }, "fallback": "weapons/rockets.glb", "muzzleAt": [0, 0.04, 0.47], "viewOffset": [0.24, -0.305, 0.415], "tracer": "#ff4a3a", "sound": "fire.rockets", "hold": { "style": "long", "grip": [0, -0.055, 0.085], "support": [0, -5e-3, 0.2], "shoulder": [0, 0.04, -0.3] } };
const notes$P = { "description": "The rocket flies wherever your crosshair goes. Slow, so steer it round corners.", "model": "The owner's own Modular Classic RPG (Meshy, owned, 2026-11-27; content/guns.json), shared by Blast Rockets and the Guided Rocket; sharper copies in your own hands at Medium and High. The code-built rocket tube is the fallback.", "vehicleDamage": "Rockets hurt vehicles (owner, 2026-11-08): twice what they do to anyone else, impact and blast, before a vehicle's armour (the Tank's blasts 1.25). Against the Tank: a side hit 2 x (impact + full splash) x 1.25, so a Rocket Launcher's 160 is 400 (3 to kill it, 4 at an angle; was 6), a Guided Rocket's 165 is 412 (3). Players take the same as before.", "group": "The extended arsenal: every one fires differently. 8: heavy.", "design": "Laser-guided: the rocket flies wherever you keep your crosshair. Slow, so steer it round corners." };
const __vite_glob_0_30 = {
  id: id$P,
  code: code$P,
  displayName: displayName$P,
  category: category$H,
  kind: kind$P,
  slot: slot$P,
  fireMode: fireMode$l,
  fireIntervalTicks: fireIntervalTicks$N,
  magazine: magazine$O,
  reserveMax: reserveMax$O,
  pickupAmmo: pickupAmmo$O,
  reloadTicks: reloadTicks$O,
  raiseTicks: raiseTicks$E,
  handling: handling$a,
  botDesirability: botDesirability$N,
  botRange: botRange$P,
  vehicleDamage: vehicleDamage$4,
  ammo: ammo$y,
  projectile: projectile$d,
  view: view$P,
  notes: notes$P
};
const id$O = "core.hand_cannon";
const code$O = 11;
const displayName$O = "Hand Cannon";
const category$G = "pistol";
const kind$O = "hitscan";
const slot$O = 2;
const family$l = "revolver";
const fireMode$k = "semi";
const damage$z = 58;
const spread$u = 2e-3;
const fireIntervalTicks$M = 30;
const range$H = 110;
const falloff$6 = { "start": 20, "end": 55, "min": 0.4, "curve": "smooth" };
const magazine$N = 6;
const reserveMax$N = 36;
const pickupAmmo$N = 12;
const reloadTicks$N = 100;
const raiseTicks$D = 22;
const botDesirability$M = 0.55;
const botRange$O = [3, 30];
const ammo$x = "light";
const knockback$6 = 3;
const recoil$a = { "bloom": 0.03, "maxBloom": 0.05, "recover": 12e-4 };
const view$O = { "model": "guns/desert_eagle.glb", "held": { "medium": "guns/desert_eagle.medium.glb", "high": "guns/desert_eagle.high.glb" }, "fallback": "weapons/hand_cannon.glb", "viewOffset": [0.2, -0.18, 0.42], "tracer": "#ffd08a", "hold": { "style": "pistol", "grip": [0, -0.027, -0.088], "support": [-0.02, -0.037, -0.078], "rake": 14 }, "muzzleAt": [0, 0.042, 0.135], "sound": "fire.revolver" };
const notes$O = { "description": "A heavy semi-automatic with a huge round: slow to fire, brutal when it lands.", "range": "Best within 20 m: full damage, 2 body shots. Down to 40 % (5 shots) by 55 m; reaches 110 m. Standard ballistics: by impact speed, the same distances.", "model": "The Meshy community BK 220 (CC0 per the owner; content/guns.json): a heavy semi-automatic pistol (the Heavy Revolver is the revolver), replacing the flat-colour kit revolver, now the fallback.", "group": "The extended arsenal: every one fires differently. 2: sidearms." };
const __vite_glob_0_31 = {
  id: id$O,
  code: code$O,
  displayName: displayName$O,
  category: category$G,
  kind: kind$O,
  slot: slot$O,
  family: family$l,
  fireMode: fireMode$k,
  damage: damage$z,
  spread: spread$u,
  fireIntervalTicks: fireIntervalTicks$M,
  range: range$H,
  falloff: falloff$6,
  magazine: magazine$N,
  reserveMax: reserveMax$N,
  pickupAmmo: pickupAmmo$N,
  reloadTicks: reloadTicks$N,
  raiseTicks: raiseTicks$D,
  botDesirability: botDesirability$M,
  botRange: botRange$O,
  ammo: ammo$x,
  knockback: knockback$6,
  recoil: recoil$a,
  view: view$O,
  notes: notes$O
};
const id$N = "core.heart_taser";
const code$N = 67;
const displayName$N = "Heart Seeker";
const category$F = "special";
const kind$N = "projectile";
const slot$N = 2;
const fireMode$j = "semi";
const spread$t = 4e-3;
const fireIntervalTicks$L = 30;
const range$G = 0;
const magazine$M = 4;
const reserveMax$M = 16;
const pickupAmmo$M = 8;
const reloadTicks$M = 90;
const projectile$c = { "speed": 20, "gravity": 3, "fuseSeconds": 3, "splashRadius": 0, "splashDamage": 0, "splashEdgeDamage": 0, "selfDamageScale": 0, "visual": "slime", "heal": 25, "homing": { "turnRate": 3.5, "range": 25 } };
const ammo$w = "cells";
const recoil$9 = { "bloom": 0, "maxBloom": 0, "recover": 0 };
const kick$a = { "pitch": [8e-3], "yaw": [2e-3, -2e-3], "variance": 2e-3, "delay": 3, "settle": 10, "rate": 0.3, "visual": 0.4 };
const botDesirability$L = 0;
const botRange$N = [0, 0];
const view$N = { "model": "guns/heart_seeker.glb", "held": { "medium": "guns/heart_seeker.medium.glb", "high": "guns/heart_seeker.high.glb" }, "fallback": "weapons/pulse_pistol.glb", "viewOffset": [0.2, -0.18, 0.42], "tracer": "#ff8fc8", "hold": { "style": "pistol", "grip": [0, -0.03, -0.075], "support": [-0.02, -0.04, -0.065], "rake": 20 }, "impactSound": "impact.flesh.8", "muzzleAt": [0, 0.04, 0.14], "muzzle": { "effect": "none" }, "sound": "fire.railgun.c" };
const notes$N = { "description": "The Heart Seeker: a support sidearm whose little slime seeks out a hurt teammate ahead and heals them.", "design": "A support sidearm: it fires a small slime that turns toward the nearest hurt teammate ahead (25 m) and heals them 25; it passes harmlessly through enemies and never hurts anyone. Four slimes, then a reload. Bots don't carry it (they would fire it at enemies).", "model": "The owner's Heart Seeker Health Gun (Meshy, owned; content/guns.json, 2026-11-29): 0.28 m, held copies a 40,000-triangle cut, its emerald nanite chamber lit (glow), its red crosses green as the medkit's; the slime in flight is the Meshy community slime (guns/slime.glb). The kit pulse pistol is the fallback." };
const __vite_glob_0_32 = {
  id: id$N,
  code: code$N,
  displayName: displayName$N,
  category: category$F,
  kind: kind$N,
  slot: slot$N,
  fireMode: fireMode$j,
  spread: spread$t,
  fireIntervalTicks: fireIntervalTicks$L,
  range: range$G,
  magazine: magazine$M,
  reserveMax: reserveMax$M,
  pickupAmmo: pickupAmmo$M,
  reloadTicks: reloadTicks$M,
  projectile: projectile$c,
  ammo: ammo$w,
  recoil: recoil$9,
  kick: kick$a,
  botDesirability: botDesirability$L,
  botRange: botRange$N,
  view: view$N,
  notes: notes$N
};
const id$M = "core.heat_rpg";
const code$M = 72;
const displayName$M = "Heat-Seeker";
const category$E = "explosive";
const kind$M = "projectile";
const slot$M = 8;
const fireIntervalTicks$K = 48;
const range$F = 0;
const magazine$L = 1;
const reserveMax$L = 6;
const pickupAmmo$L = 3;
const reloadTicks$L = 70;
const raiseTicks$C = 34;
const handling$9 = { "move": 0.9, "sprintExit": 12 };
const botDesirability$K = 0.8;
const botRange$M = [10, 50];
const vehicleDamage$3 = 2;
const ammo$v = "explosive";
const projectile$b = { "speed": 22, "gravity": 0, "fuseSeconds": 5, "splashRadius": 4, "splashDamage": 95, "splashEdgeDamage": 15, "selfDamageScale": 0.6, "visual": "rocket", "impactDamage": 30, "homing": { "turnRate": 2.2, "range": 55 } };
const view$M = { "model": "guns/rpg7.glb", "held": { "medium": "guns/rpg7.medium.glb", "high": "guns/rpg7.high.glb" }, "fallback": "weapons/rockets.glb", "muzzleAt": [0, 0.04, 0.47], "viewOffset": [0.24, -0.305, 0.415], "tracer": "#ff6a3d", "sound": "fire.rockets", "hold": { "style": "long", "grip": [0, -0.055, 0.085], "support": [0, -5e-3, 0.2], "shoulder": [0, 0.04, -0.3] } };
const notes$M = { "description": "One rocket that finds heat: it turns toward the nearest enemy ahead of it. Slower than a Rocket Launcher's, it can't dodge round a corner.", "model": "The owner's own Modular Classic RPG (Meshy, owned, 2026-11-27; content/guns.json), as Blast Rockets and the Guided Rocket carry it; sharper copies in your own hands at Medium and High.", "design": "Owner, 2026-11-28: a heat-seeking RPG as a new launcher, the Swarm Launcher's homing (sim/match.ts steer: the nearest enemy ahead within range) on one heavier rocket; it turns more slowly than the swarm's (2.2 rad/s against 2.6), so a sidestep late still beats it.", "vehicleDamage": "Rockets hurt vehicles (owner, 2026-11-08): twice what they do to anyone else, impact and blast, before a vehicle's armour." };
const __vite_glob_0_33 = {
  id: id$M,
  code: code$M,
  displayName: displayName$M,
  category: category$E,
  kind: kind$M,
  slot: slot$M,
  fireIntervalTicks: fireIntervalTicks$K,
  range: range$F,
  magazine: magazine$L,
  reserveMax: reserveMax$L,
  pickupAmmo: pickupAmmo$L,
  reloadTicks: reloadTicks$L,
  raiseTicks: raiseTicks$C,
  handling: handling$9,
  botDesirability: botDesirability$K,
  botRange: botRange$M,
  vehicleDamage: vehicleDamage$3,
  ammo: ammo$v,
  projectile: projectile$b,
  view: view$M,
  notes: notes$M
};
const id$L = "core.hornet";
const code$L = 62;
const displayName$L = "Hornet";
const category$D = "special";
const kind$L = "projectile";
const slot$L = 2;
const fireMode$i = "semi";
const spread$s = 0.01;
const fireIntervalTicks$J = 12;
const range$E = 0;
const magazine$K = 10;
const reserveMax$K = 60;
const pickupAmmo$K = 20;
const reloadTicks$K = 80;
const projectile$a = { "speed": 32, "gravity": 0, "fuseSeconds": 2.2, "splashRadius": 0, "splashDamage": 0, "splashEdgeDamage": 0, "selfDamageScale": 0, "visual": "stinger", "impactDamage": 16, "homing": { "turnRate": 3.2, "range": 22 }, "status": { "kind": "poison", "seconds": 2 } };
const ammo$u = "cells";
const recoil$8 = { "bloom": 0, "maxBloom": 0, "recover": 0 };
const kick$9 = { "pitch": [0.012], "yaw": [3e-3, -3e-3], "variance": 3e-3, "delay": 3, "settle": 10, "rate": 0.3, "visual": 0.5 };
const botDesirability$J = 0.55;
const botRange$L = [3, 22];
const view$L = { "model": "guns/hornet_needler.glb", "held": { "medium": "guns/hornet_needler.medium.glb", "high": "guns/hornet_needler.high.glb" }, "fallback": "weapons/pulse_pistol.glb", "viewOffset": [0.2, -0.18, 0.44], "tracer": "#ffd23a", "hold": { "style": "pistol", "grip": [0, -0.03, -0.1], "support": [-0.02, -0.04, -0.09], "rake": 30 }, "impactSound": "impact.flesh.8", "muzzleAt": [0, 0.04, 0.16], "sound": "fire.swarm.b" };
const notes$L = { "description": "Slow stingers that turn toward the nearest enemy and poison them. Easy to land, slow to kill.", "design": "Stingers that find their mark: slow (32 m/s) darts that turn toward the nearest enemy ahead within 22 m, 16 a hit and a short poison. Easy to land, slow to kill (six hits); strafing players outrun them up close. A Chaos-set oddball.", "model": "The owner's Hornet Needler (Meshy, owned; content/guns.json, 2026-11-29): 0.32 m, held copies a 40,000-triangle cut, its amber panels gently lit (glow). The kit pulse pistol is the fallback." };
const __vite_glob_0_34 = {
  id: id$L,
  code: code$L,
  displayName: displayName$L,
  category: category$D,
  kind: kind$L,
  slot: slot$L,
  fireMode: fireMode$i,
  spread: spread$s,
  fireIntervalTicks: fireIntervalTicks$J,
  range: range$E,
  magazine: magazine$K,
  reserveMax: reserveMax$K,
  pickupAmmo: pickupAmmo$K,
  reloadTicks: reloadTicks$K,
  projectile: projectile$a,
  ammo: ammo$u,
  recoil: recoil$8,
  kick: kick$9,
  botDesirability: botDesirability$J,
  botRange: botRange$L,
  view: view$L,
  notes: notes$L
};
const id$K = "core.jungle_carbine";
const code$K = 79;
const displayName$K = "Jungle Carbine";
const category$C = "rifle";
const kind$K = "hitscan";
const slot$K = 3;
const family$k = "rifle";
const damage$y = 18;
const spread$r = 15e-4;
const fireIntervalTicks$I = 6;
const range$D = 500;
const magazine$J = 20;
const reserveMax$J = 140;
const pickupAmmo$J = 60;
const reloadTicks$J = 108;
const reload$f = { "type": "magazine", "tactical": 84, "empty": 108, "out": 0.3, "in": 0.7 };
const ammo$t = "rifle";
const botDesirability$I = 0.7;
const botRange$K = [4, 35];
const view$K = { "model": "guns/jungle_carbine.glb", "held": { "medium": "guns/jungle_carbine.medium.glb", "high": "guns/jungle_carbine.high.glb" }, "fallback": "weapons/rifle.glb", "viewOffset": [0.2, -0.2, 0.57], "tracer": "#ffd36b", "hold": { "style": "long", "grip": [0, -0.05, -0.14], "support": [0, 0.03, 0.2], "shoulder": [0, 0.03, -0.49] }, "sound": "fire.rifle.ak74", "muzzleAt": [0, 0.065, 0.495] };
const notes$K = { "description": "A Vietnam-era carbine: rifle rounds from a short twenty-round magazine.", "model": "The owner's own Vietnam Jungle Carbine (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; the rifle's kit model is the fallback.", "design": "Owner, 2026-11-27: a new gun on the rifle family's rules (docs/WEAPONS_INTAKE_1127.md); its numbers a step off the Assault Rifle's." };
const __vite_glob_0_35 = {
  id: id$K,
  code: code$K,
  displayName: displayName$K,
  category: category$C,
  kind: kind$K,
  slot: slot$K,
  family: family$k,
  damage: damage$y,
  spread: spread$r,
  fireIntervalTicks: fireIntervalTicks$I,
  range: range$D,
  magazine: magazine$J,
  reserveMax: reserveMax$J,
  pickupAmmo: pickupAmmo$J,
  reloadTicks: reloadTicks$J,
  reload: reload$f,
  ammo: ammo$t,
  botDesirability: botDesirability$I,
  botRange: botRange$K,
  view: view$K,
  notes: notes$K
};
const id$J = "core.katana";
const code$J = 63;
const displayName$J = "Katana";
const category$B = "melee";
const kind$J = "melee";
const slot$J = 1;
const fireMode$h = "semi";
const damage$x = 70;
const fireIntervalTicks$H = 34;
const range$C = 2.6;
const magazine$I = 0;
const reserveMax$I = 0;
const pickupAmmo$I = 0;
const reloadTicks$I = 0;
const raiseTicks$B = 14;
const botDesirability$H = 0.4;
const botRange$J = [0, 2.4];
const view$J = { "model": "guns/katana.glb", "held": { "medium": "guns/katana.medium.glb", "high": "guns/katana.high.glb" }, "fallback": "weapons/knife.glb", "viewOffset": [0.26, -0.28, 0.42], "tracer": "#ffffff", "sound": "weapon.swing.6", "hold": { "style": "melee", "grip": [0, 0, -0.38] }, "impactSound": "impact.melee.16" };
const notes$J = { "description": "The long blade: two cuts down a body, with more reach than a knife.", "design": "The long blade: 70 a cut, two to a body, at a 2.6 m reach (the knife's 2.2), a cut every 0.57 s. Reach and a two-hit kill against the Scimitar's speed.", "model": "The Meshy community Dragon Katana 3D (CC0; weapons intake of 2026-11-18), 1 m long; the knife is the fallback." };
const __vite_glob_0_36 = {
  id: id$J,
  code: code$J,
  displayName: displayName$J,
  category: category$B,
  kind: kind$J,
  slot: slot$J,
  fireMode: fireMode$h,
  damage: damage$x,
  fireIntervalTicks: fireIntervalTicks$H,
  range: range$C,
  magazine: magazine$I,
  reserveMax: reserveMax$I,
  pickupAmmo: pickupAmmo$I,
  reloadTicks: reloadTicks$I,
  raiseTicks: raiseTicks$B,
  botDesirability: botDesirability$H,
  botRange: botRange$J,
  view: view$J,
  notes: notes$J
};
const id$I = "core.knife";
const code$I = 1;
const displayName$I = "Knife";
const category$A = "melee";
const kind$I = "melee";
const slot$I = 1;
const withShield$2 = true;
const damage$w = 55;
const fireIntervalTicks$G = 30;
const range$B = 2.2;
const magazine$H = 0;
const reserveMax$H = 0;
const pickupAmmo$H = 0;
const reloadTicks$H = 0;
const raiseTicks$A = 10;
const botDesirability$G = 0.15;
const botRange$I = [0, 2];
const view$I = { "model": "guns/combat_knife.glb", "fallback": "weapons/knife.glb", "held": { "medium": "guns/combat_knife.medium.glb", "high": "guns/combat_knife.high.glb" }, "viewOffset": [0.2, -0.2, 0.42], "tracer": "#ffffff", "hold": { "style": "melee", "grip": [0, 0, -0.08] }, "impactSound": "impact.flesh.8" };
const notes$I = { "model": "The owner's Tactical Combat Knife (Meshy, owned; content/guns.json, 2026-11-28): 0.3 m, held copies a 24,000-triangle cut, held by its handle (its edge down, as the swing cuts); an untextured copy (guns/combat_knife_plain.glb) is built for tinted colour variants, not drawn yet. The kit knife is the fallback.", "description": "Always with you, never runs dry: quick stabs for when it gets personal." };
const __vite_glob_0_37 = {
  id: id$I,
  code: code$I,
  displayName: displayName$I,
  category: category$A,
  kind: kind$I,
  slot: slot$I,
  withShield: withShield$2,
  damage: damage$w,
  fireIntervalTicks: fireIntervalTicks$G,
  range: range$B,
  magazine: magazine$H,
  reserveMax: reserveMax$H,
  pickupAmmo: pickupAmmo$H,
  reloadTicks: reloadTicks$H,
  raiseTicks: raiseTicks$A,
  botDesirability: botDesirability$G,
  botRange: botRange$I,
  view: view$I,
  notes: notes$I
};
const id$H = "core.laser_blaster";
const code$H = 61;
const displayName$H = "Laser Blaster";
const category$z = "pistol";
const kind$H = "hitscan";
const slot$H = 2;
const fireMode$g = "semi";
const damage$v = 20;
const spread$q = 2e-3;
const fireIntervalTicks$F = 8;
const range$A = 80;
const magazine$G = 0;
const reserveMax$G = 0;
const pickupAmmo$G = 0;
const reloadTicks$G = 0;
const heat$5 = { "perShot": 0.11, "coolPerTick": 0.012 };
const recoil$7 = { "bloom": 3e-3, "maxBloom": 0.015, "recover": 2e-3 };
const kick$8 = { "pitch": [0.01], "yaw": [2e-3, -2e-3], "variance": 2e-3, "delay": 3, "settle": 12, "rate": 0.3, "visual": 0.45 };
const botDesirability$F = 0.5;
const botRange$H = [2, 28];
const view$H = { "model": "guns/laser_blaster_pistol.glb", "held": { "medium": "guns/laser_blaster_pistol.medium.glb", "high": "guns/laser_blaster_pistol.high.glb" }, "fallback": "weapons/pulse_pistol.glb", "viewOffset": [0.2, -0.18, 0.42], "tracer": "#46c8ff", "hold": { "style": "pistol", "grip": [0, -0.035, -0.09], "support": [-0.02, -0.045, -0.08], "rake": 22 }, "reloadSound": "reload.bolt", "impactSound": "fx.8", "muzzleAt": [0, 0.055, 0.135], "beam": true, "sound": "fire.laser.b" };
const notes$H = { "description": "A sidearm that never reloads: instant laser shots until it overheats.", "design": "A sidearm that never reloads: blue laser shots (20, five to a body, 0.53 s), instant, but every shot heats it; nine quick shots overheat it and it locks until it cools. Pace your trigger and it never runs dry.", "model": "The owner's Laser Blaster Pistol (Meshy, owned; content/guns.json, 2026-11-29): 0.27 m, held copies a 40,000-triangle cut, its copper coils lit (glow). The kit pulse pistol is the fallback." };
const __vite_glob_0_38 = {
  id: id$H,
  code: code$H,
  displayName: displayName$H,
  category: category$z,
  kind: kind$H,
  slot: slot$H,
  fireMode: fireMode$g,
  damage: damage$v,
  spread: spread$q,
  fireIntervalTicks: fireIntervalTicks$F,
  range: range$A,
  magazine: magazine$G,
  reserveMax: reserveMax$G,
  pickupAmmo: pickupAmmo$G,
  reloadTicks: reloadTicks$G,
  heat: heat$5,
  recoil: recoil$7,
  kick: kick$8,
  botDesirability: botDesirability$F,
  botRange: botRange$H,
  view: view$H,
  notes: notes$H
};
const id$G = "core.laser_rifle";
const code$G = 16;
const displayName$G = "Laser Rifle";
const category$y = "rifle";
const kind$G = "hitscan";
const slot$G = 3;
const damage$u = 4;
const fireIntervalTicks$E = 2;
const range$z = 90;
const magazine$F = 0;
const reserveMax$F = 0;
const pickupAmmo$F = 0;
const reloadTicks$F = 0;
const botDesirability$E = 0.66;
const botRange$G = [3, 40];
const heat$4 = { "perShot": 0.022, "coolPerTick": 0.01 };
const view$G = { "model": "guns/neon_pulse.glb", "held": { "medium": "guns/neon_pulse.medium.glb", "high": "guns/neon_pulse.high.glb" }, "fallback": "weapons/laser_rifle.glb", "viewOffset": [0.21, -0.21, 0.55], "tracer": "#3ef0ff", "hold": { "style": "long", "grip": [0, -0.06, -0.08], "support": [0, 0.01, 0.25], "shoulder": [0, 0.03, -0.49] }, "impactSound": "impact.hard.5", "muzzleAt": [0, 0.07, 0.5], "sound": "fire.laser.1.fast", "beam": true };
const notes$G = { "description": "A steady beam: instant, no drop, no lead. Keep it on target and mind the heat.", "group": "The extended arsenal: every one fires differently. 3: rifles.", "model": "The Meshy community Neon Pulse Rifle (CC0; weapons intake of 2026-11-18), its cyan glow matched by a cyan beam (was red); the kit laser rifle is the fallback." };
const __vite_glob_0_39 = {
  id: id$G,
  code: code$G,
  displayName: displayName$G,
  category: category$y,
  kind: kind$G,
  slot: slot$G,
  damage: damage$u,
  fireIntervalTicks: fireIntervalTicks$E,
  range: range$z,
  magazine: magazine$F,
  reserveMax: reserveMax$F,
  pickupAmmo: pickupAmmo$F,
  reloadTicks: reloadTicks$F,
  botDesirability: botDesirability$E,
  botRange: botRange$G,
  heat: heat$4,
  view: view$G,
  notes: notes$G
};
const id$F = "core.launcher";
const code$F = 6;
const displayName$F = "Grenade Launcher";
const category$x = "explosive";
const kind$F = "projectile";
const slot$F = 6;
const fireIntervalTicks$D = 55;
const range$y = 0;
const magazine$E = 4;
const reserveMax$E = 16;
const pickupAmmo$E = 6;
const reloadTicks$E = 100;
const raiseTicks$z = 38;
const projectile$9 = { "speed": 26, "gravity": 12, "fuseSeconds": 3, "splashRadius": 4.5, "splashDamage": 100, "splashEdgeDamage": 15, "selfDamageScale": 0.6, "visual": "grenade" };
const ammo$s = "explosive";
const handling$8 = { "move": 0.95, "sprintExit": 10 };
const botDesirability$D = 0.75;
const botRange$F = [6, 22];
const view$F = { "model": "guns/revolving_launcher.glb", "muzzleAt": [0, 0.07, 0.425], "held": { "medium": "guns/revolving_launcher.medium.glb", "high": "guns/revolving_launcher.high.glb" }, "fallback": "weapons/launcher.glb", "viewOffset": [0.22, -0.23, 0.55], "tracer": "#c2c9a8", "hold": { "style": "long", "grip": [0, -0.035, -0.18], "support": [0, 0.03, 0.25], "shoulder": [0, 0.02, -0.4] } };
const notes$F = { "description": "Lobs grenades that bounce and blow. Arc them over cover.", "model": "The owner's 40mm Revolving Cylinder Grenade Launcher (Meshy, owned; content/guns.json, 2026-11-28): 0.85 m, held copies a 50,000-triangle cut. The kit launcher is the fallback." };
const __vite_glob_0_40 = {
  id: id$F,
  code: code$F,
  displayName: displayName$F,
  category: category$x,
  kind: kind$F,
  slot: slot$F,
  fireIntervalTicks: fireIntervalTicks$D,
  range: range$y,
  magazine: magazine$E,
  reserveMax: reserveMax$E,
  pickupAmmo: pickupAmmo$E,
  reloadTicks: reloadTicks$E,
  raiseTicks: raiseTicks$z,
  projectile: projectile$9,
  ammo: ammo$s,
  handling: handling$8,
  botDesirability: botDesirability$D,
  botRange: botRange$F,
  view: view$F,
  notes: notes$F
};
const id$E = "core.lever_action";
const code$E = 56;
const displayName$E = "Lever-Action";
const category$w = "sniper";
const kind$E = "hitscan";
const slot$E = 5;
const family$j = "marksman";
const fireMode$f = "semi";
const damage$t = 60;
const spread$p = 8e-4;
const fireIntervalTicks$C = 34;
const range$x = 400;
const magazine$D = 7;
const reserveMax$D = 35;
const pickupAmmo$D = 14;
const reloadTicks$D = 168;
const reload$e = { "type": "shell", "start": 14, "each": 22, "end": 14 };
const raiseTicks$y = 22;
const ammo$r = "sniper";
const falloff$5 = { "start": 50, "end": 140, "min": 0.75, "curve": "smooth" };
const kick$7 = { "pitch": [0.05], "yaw": [6e-3, -4e-3], "visual": 1 };
const botDesirability$C = 0.6;
const botRange$E = [8, 80];
const view$E = { "model": "guns/lever_repeater.glb", "held": { "medium": "guns/lever_repeater.medium.glb", "high": "guns/lever_repeater.high.glb" }, "fallback": "weapons/marksman.glb", "viewOffset": [0.2, -0.2, 0.62], "tracer": "#ffe0a0", "hold": { "style": "long", "grip": [0, 0.02, -0.235], "support": [0, 0.04, 0.12], "shoulder": [0, -0.05, -0.49] }, "muzzleAt": [0, 0.08, 0.5], "zoomFov": 0.6, "sound": "fire.sniper" };
const notes$E = { "description": "Two rounds to a body, one to the head, a lever pull between shots. Old, steady, deadly.", "design": "The Lever Action of the spec (§13): 60 a round, two to a body and one to the head, rechambered by the lever between shots (0.57 s); seven rounds loaded one at a time, so a reload can be cut short to fire. Sits between the Marksman Rifle (faster, weaker) and the Sniper Rifle (one body shot, slow).", "model": "The owner's Civil War Lever Repeater (Meshy, owned; content/guns.json, 2026-11-28): 1.0 m, held copies a 50,000-triangle cut, the owner's plain Scope low on its top rail (content/optics.json rifle_scope since 2026-11-28: the Brass Sentinel stood out too far on its tall mount; aimed through the full-screen scope as before). The kit marksman rifle is the fallback." };
const __vite_glob_0_41 = {
  id: id$E,
  code: code$E,
  displayName: displayName$E,
  category: category$w,
  kind: kind$E,
  slot: slot$E,
  family: family$j,
  fireMode: fireMode$f,
  damage: damage$t,
  spread: spread$p,
  fireIntervalTicks: fireIntervalTicks$C,
  range: range$x,
  magazine: magazine$D,
  reserveMax: reserveMax$D,
  pickupAmmo: pickupAmmo$D,
  reloadTicks: reloadTicks$D,
  reload: reload$e,
  raiseTicks: raiseTicks$y,
  ammo: ammo$r,
  falloff: falloff$5,
  kick: kick$7,
  botDesirability: botDesirability$C,
  botRange: botRange$E,
  view: view$E,
  notes: notes$E
};
const id$D = "core.lmg";
const code$D = 26;
const displayName$D = "Spin Gun";
const category$v = "smg";
const kind$D = "hitscan";
const slot$D = 7;
const family$i = "lmg";
const damage$s = 9;
const spread$o = 0.035;
const fireIntervalTicks$B = 3;
const range$w = 300;
const magazine$C = 120;
const reserveMax$C = 240;
const pickupAmmo$C = 120;
const reloadTicks$C = 210;
const raiseTicks$x = 30;
const botDesirability$B = 0.72;
const botRange$D = [3, 40];
const windupTicks$1 = 28;
const ammo$q = "rifle";
const recoil$6 = { "bloom": 2e-3, "maxBloom": 0.04, "recover": 1e-3 };
const view$D = { "model": "guns/rotary_minigun.glb", "held": { "medium": "guns/rotary_minigun.medium.glb", "high": "guns/rotary_minigun.high.glb" }, "viewOffset": [0.27, -0.36, 0.84], "tracer": "#ffd36b", "hold": { "style": "long", "grip": [0, -0.025, -0.315], "support": [0, 0, 0.14], "shoulder": [0, 0.12, -0.47] }, "impactSound": "impact.hard.3", "muzzleAt": [0, 0.075, 0.5], "fallback": "weapons/lmg.glb", "sound": "fire.heavy.5.fast", "reloadSound": "reload.scifi" };
const notes$D = { "description": "A rotary minigun: a huge belt and a long reload. Hold a corridor, don't get caught reloading.", "range": "Best within 30 m: full damage, 12 body shots. Down to 70 % (16 shots) by 80 m; reaches 300 m. Standard ballistics: by impact speed, the same distances.", "recoil": "The legacy spread bloom (bloom per shot, cap, recovery per tick). With a family its spread comes from the family's accuracy; `maxBloom` still sets how long bots fire their bursts.", "group": "The extended arsenal: every one fires differently. 7: automatics.", "design": "Huge belt, poor handling: slow to draw and a long, dangerous reload.", "model": "The owner's own Tactical Rotary Minigun (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; it replaced the Rotary Gatling Gun. Its rear frame sits at the shoulder, the right hand on its forward grip, the left under the barrels' housing. The gun-pack machine gun is the fallback.", "viewOffset": "Chunky (a tall body and a carry loop): further out and lower than a rifle, so it doesn't fill the view.", "hold": "The stock is tall: its top sits in the shoulder, so the gun rides below the face." };
const __vite_glob_0_42 = {
  id: id$D,
  code: code$D,
  displayName: displayName$D,
  category: category$v,
  kind: kind$D,
  slot: slot$D,
  family: family$i,
  damage: damage$s,
  spread: spread$o,
  fireIntervalTicks: fireIntervalTicks$B,
  range: range$w,
  magazine: magazine$C,
  reserveMax: reserveMax$C,
  pickupAmmo: pickupAmmo$C,
  reloadTicks: reloadTicks$C,
  raiseTicks: raiseTicks$x,
  botDesirability: botDesirability$B,
  botRange: botRange$D,
  windupTicks: windupTicks$1,
  ammo: ammo$q,
  recoil: recoil$6,
  view: view$D,
  notes: notes$D
};
const id$C = "core.m1_garand";
const code$C = 80;
const displayName$C = "M1 Garand";
const category$u = "rifle";
const kind$C = "hitscan";
const slot$C = 3;
const family$h = "battle_rifle";
const fireMode$e = "semi";
const damage$r = 34;
const spread$n = 1e-3;
const fireIntervalTicks$A = 10;
const range$v = 600;
const magazine$B = 8;
const reserveMax$B = 80;
const pickupAmmo$B = 24;
const reloadTicks$B = 126;
const reload$d = { "type": "magazine", "tactical": 126, "empty": 126, "out": 0.3, "in": 0.7 };
const raiseTicks$w = 22;
const ammo$p = "rifle";
const falloff$4 = { "start": 40, "end": 100, "min": 0.75, "curve": "smooth" };
const kick$6 = { "pitch": [0.026, 0.03, 0.034], "yaw": [4e-3, -3e-3, 5e-3, -4e-3], "variance": 4e-3, "delay": 6, "settle": 6, "rate": 0.1, "visual": 0.85 };
const botDesirability$A = 0.66;
const botRange$C = [8, 70];
const view$C = { "model": "guns/m1_garand.glb", "fallback": "weapons/rifle.glb", "held": { "medium": "guns/m1_garand.medium.glb", "high": "guns/m1_garand.high.glb" }, "viewOffset": [0.21, -0.21, 0.62], "tracer": "#ffe2a0", "hold": { "style": "long", "grip": [0, 0, -0.27], "support": [0, 0.03, 0.1], "shoulder": [0, -0.02, -0.54] }, "muzzleAt": [0, 0.075, 0.55], "sound": "fire.rifle.6" };
const notes$C = { "description": "An eight-round semi-automatic rifle: hard-hitting, and it reloads only when empty.", "model": "The owner's own WW2 M1 Garand (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; the battle rifle's kit model is the fallback.", "design": "Owner, 2026-11-27: a new gun on the battle_rifle family's rules (docs/WEAPONS_INTAKE_1127.md); its numbers a step off the Battle Rifle's." };
const __vite_glob_0_43 = {
  id: id$C,
  code: code$C,
  displayName: displayName$C,
  category: category$u,
  kind: kind$C,
  slot: slot$C,
  family: family$h,
  fireMode: fireMode$e,
  damage: damage$r,
  spread: spread$n,
  fireIntervalTicks: fireIntervalTicks$A,
  range: range$v,
  magazine: magazine$B,
  reserveMax: reserveMax$B,
  pickupAmmo: pickupAmmo$B,
  reloadTicks: reloadTicks$B,
  reload: reload$d,
  raiseTicks: raiseTicks$w,
  ammo: ammo$p,
  falloff: falloff$4,
  kick: kick$6,
  botDesirability: botDesirability$A,
  botRange: botRange$C,
  view: view$C,
  notes: notes$C
};
const id$B = "core.machine_pistol";
const code$B = 14;
const displayName$B = "Machine Pistol";
const category$t = "smg";
const kind$B = "hitscan";
const slot$B = 2;
const family$g = "machine_pistol";
const damage$q = 7;
const spread$m = 0.03;
const fireIntervalTicks$z = 3;
const range$u = 60;
const magazine$A = 24;
const reserveMax$A = 144;
const pickupAmmo$A = 48;
const reloadTicks$A = 60;
const raiseTicks$v = 12;
const botRange$B = [0, 14];
const ammo$o = "light";
const recoil$5 = { "bloom": 6e-3, "maxBloom": 0.07, "recover": 2e-3 };
const akimbo$3 = true;
const view$B = { "model": "guns/machine_pistol_mod.glb", "held": { "medium": "guns/machine_pistol_mod.medium.glb", "high": "guns/machine_pistol_mod.high.glb" }, "fallback": "weapons/machine_pistol.glb", "viewOffset": [0.2, -0.2, 0.42], "tracer": "#ffe9a8", "hold": { "style": "long", "grip": [0, 0.01, -0.115], "support": [0, 0.02, 0.03], "shoulder": [0, 0.06, -0.26] }, "muzzleAt": [0, 0.072, 0.16], "sound": "fire.heavy.l86.fast" };
const notes$B = { "description": "A sidearm that sprays: a fast burst for when the main gun runs dry up close.", "range": "Best within 8 m: full damage, 15 body shots. Down to 35 % (41 shots) by 25 m; reaches 60 m. Standard ballistics: by impact speed, the same distances.", "model": "The owner's own Modular Machine Pistol (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; it replaced the 3DModelsCC0 Grease Gun. No stock: held a little ahead of the shoulder, the left hand on the magazine. The flat-colour kit machine pistol is the fallback.", "group": "The extended arsenal: every one fires differently. 2: sidearms.", "hold": "Both hands on its pistol grip (the hold's points sat at the end of the wire stock, 11 cm behind the grip; a support hand on the foregrip, 15 cm further ahead, is out of reach in third person); 4 cm nearer the eye than the pistols, so the hands sit where theirs do." };
const __vite_glob_0_44 = {
  id: id$B,
  code: code$B,
  displayName: displayName$B,
  category: category$t,
  kind: kind$B,
  slot: slot$B,
  family: family$g,
  damage: damage$q,
  spread: spread$m,
  fireIntervalTicks: fireIntervalTicks$z,
  range: range$u,
  magazine: magazine$A,
  reserveMax: reserveMax$A,
  pickupAmmo: pickupAmmo$A,
  reloadTicks: reloadTicks$A,
  raiseTicks: raiseTicks$v,
  botRange: botRange$B,
  ammo: ammo$o,
  recoil: recoil$5,
  akimbo: akimbo$3,
  view: view$B,
  notes: notes$B
};
const id$A = "core.marksman";
const code$A = 17;
const displayName$A = "Marksman Rifle";
const category$s = "sniper";
const kind$A = "hitscan";
const slot$A = 3;
const family$f = "marksman";
const fireMode$d = "semi";
const damage$p = 34;
const spread$l = 1e-3;
const fireIntervalTicks$y = 18;
const range$t = 220;
const reloadTicks$z = 90;
const raiseTicks$u = 22;
const botDesirability$z = 0.6;
const botRange$A = [12, 90];
const ammo$n = "sniper";
const recoil$4 = { "bloom": 0.01, "maxBloom": 0.03, "recover": 15e-4 };
const view$A = { "model": "guns/precision_dmr.glb", "held": { "medium": "guns/precision_dmr.medium.glb", "high": "guns/precision_dmr.high.glb" }, "viewOffset": [0.21, -0.21, 0.62], "tracer": "#bfe4ff", "hold": { "style": "long", "grip": [0, -0.03, -0.235], "support": [0, 0.05, 0.17], "shoulder": [0, 0.01, -0.5] }, "muzzleAt": [0, 0.072, 0.525], "fallback": "weapons/marksman.glb", "zoomFov": 0.7, "sound": "fire.sniper" };
const notes$A = { "description": "A scoped rifle for picking people off at range, quicker between shots than a sniper rifle.", "range": "Best within 60 m: full damage, 3 body shots. Down to 85 % (4 shots) by 150 m; reaches 220 m. Standard ballistics: by impact speed, the same distances.", "recoil": "The legacy spread bloom (bloom per shot, cap, recovery per tick). With a family its spread comes from the family's accuracy; `maxBloom` still sets how long bots fire their bursts.", "group": "The extended arsenal: every one fires differently. 3: rifles.", "model": "The owner's Semi-Automatic Precision DMR (Meshy, owned; content/guns.json, 2026-11-28): 1.05 m, held copies a 50,000-triangle cut, the owner's Scope model on its rail (content/optics.json rifle_scope; aimed through the full-screen scope as before). The kit rifle is the fallback." };
const __vite_glob_0_45 = {
  id: id$A,
  code: code$A,
  displayName: displayName$A,
  category: category$s,
  kind: kind$A,
  slot: slot$A,
  family: family$f,
  fireMode: fireMode$d,
  damage: damage$p,
  spread: spread$l,
  fireIntervalTicks: fireIntervalTicks$y,
  range: range$t,
  reloadTicks: reloadTicks$z,
  raiseTicks: raiseTicks$u,
  botDesirability: botDesirability$z,
  botRange: botRange$A,
  ammo: ammo$n,
  recoil: recoil$4,
  view: view$A,
  notes: notes$A
};
const id$z = "core.medi_beam";
const code$z = 46;
const displayName$z = "Medi-Beam";
const kind$z = "melee";
const slot$z = 1;
const fireIntervalTicks$x = 12;
const range$s = 9;
const magazine$z = 0;
const reserveMax$z = 0;
const pickupAmmo$z = 0;
const reloadTicks$y = 0;
const raiseTicks$t = 15;
const botDesirability$y = 0;
const botRange$z = [0, 0];
const heal$1 = 6;
const view$z = { "model": "guns/medkit.glb", "fallback": "procedural/medkit", "viewOffset": [0.22, -0.3, 0.52], "tracer": "#7dff9a", "sound": "pickup.health", "hold": { "style": "pistol", "grip": [0, 0.1, 0] } };
const notes$z = { "description": "Heals a teammate a little at a time, from further away than a medkit.", "design": "A variant of an existing weapon for Disc Arena and Classes. The medi-beam: a Medkit that heals a little, often, from further away." };
const __vite_glob_0_46 = {
  id: id$z,
  code: code$z,
  displayName: displayName$z,
  kind: kind$z,
  slot: slot$z,
  fireIntervalTicks: fireIntervalTicks$x,
  range: range$s,
  magazine: magazine$z,
  reserveMax: reserveMax$z,
  pickupAmmo: pickupAmmo$z,
  reloadTicks: reloadTicks$y,
  raiseTicks: raiseTicks$t,
  botDesirability: botDesirability$y,
  botRange: botRange$z,
  heal: heal$1,
  view: view$z,
  notes: notes$z
};
const id$y = "core.medkit";
const code$y = 40;
const displayName$y = "Medkit";
const kind$y = "melee";
const slot$y = 1;
const fireIntervalTicks$w = 75;
const range$r = 3;
const magazine$y = 0;
const reserveMax$y = 0;
const pickupAmmo$y = 0;
const reloadTicks$x = 0;
const raiseTicks$s = 15;
const heal = 25;
const botDesirability$x = 0;
const botRange$y = [0, 0];
const view$y = { "model": "guns/medkit.glb", "fallback": "procedural/medkit", "viewOffset": [0.22, -0.3, 0.52], "tracer": "#ffffff", "sound": "pickup.health", "hold": { "style": "pistol", "grip": [0, 0.1, 0] } };
const notes$y = { "description": "Patches up you or a teammate. Not a weapon, but it wins fights.", "model": "The owner's Medkit (Meshy, owned), carried by its handle; the boxes-in-code case as the fallback." };
const __vite_glob_0_47 = {
  id: id$y,
  code: code$y,
  displayName: displayName$y,
  kind: kind$y,
  slot: slot$y,
  fireIntervalTicks: fireIntervalTicks$w,
  range: range$r,
  magazine: magazine$y,
  reserveMax: reserveMax$y,
  pickupAmmo: pickupAmmo$y,
  reloadTicks: reloadTicks$x,
  raiseTicks: raiseTicks$s,
  heal,
  botDesirability: botDesirability$x,
  botRange: botRange$y,
  view: view$y,
  notes: notes$y
};
const id$x = "core.micro_uzi";
const code$x = 76;
const displayName$x = "Micro Uzi";
const category$r = "smg";
const kind$x = "hitscan";
const slot$x = 2;
const family$e = "machine_pistol";
const damage$o = 7;
const spread$k = 0.03;
const fireIntervalTicks$v = 3;
const range$q = 60;
const magazine$x = 32;
const reserveMax$x = 144;
const pickupAmmo$x = 48;
const reloadTicks$w = 60;
const raiseTicks$r = 12;
const botRange$x = [0, 14];
const ammo$m = "light";
const recoil$3 = { "bloom": 6e-3, "maxBloom": 0.07, "recover": 2e-3 };
const view$x = { "model": "guns/micro_uzi.glb", "held": { "medium": "guns/micro_uzi.medium.glb", "high": "guns/micro_uzi.high.glb" }, "fallback": "weapons/machine_pistol.glb", "viewOffset": [0.2, -0.21, 0.45], "tracer": "#ffe9a8", "hold": { "style": "long", "grip": [0, 0.01, 0.035], "support": [0, 0.06, 0.13], "shoulder": [0, 0.07, -0.28] }, "muzzleAt": [0, 0.095, 0.285], "sound": "fire.heavy.l86.fast" };
const notes$x = { "description": "A tiny bullet hose: very fast, very wild, gone in a blink.", "model": "The owner's own Micro Uzi SMG (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; the machine pistol's kit model is the fallback.", "design": "Owner, 2026-11-27: a new gun on the machine_pistol family's rules (docs/WEAPONS_INTAKE_1127.md); its numbers a step off the Machine Pistol's." };
const __vite_glob_0_48 = {
  id: id$x,
  code: code$x,
  displayName: displayName$x,
  category: category$r,
  kind: kind$x,
  slot: slot$x,
  family: family$e,
  damage: damage$o,
  spread: spread$k,
  fireIntervalTicks: fireIntervalTicks$v,
  range: range$q,
  magazine: magazine$x,
  reserveMax: reserveMax$x,
  pickupAmmo: pickupAmmo$x,
  reloadTicks: reloadTicks$w,
  raiseTicks: raiseTicks$r,
  botRange: botRange$x,
  ammo: ammo$m,
  recoil: recoil$3,
  view: view$x,
  notes: notes$x
};
const id$w = "core.mount_mg";
const code$w = 34;
const displayName$w = "Mounted MG";
const kind$w = "hitscan";
const slot$w = 0;
const damage$n = 11;
const spread$j = 0.018;
const fireIntervalTicks$u = 4;
const range$p = 160;
const magazine$w = 0;
const reserveMax$w = 0;
const pickupAmmo$w = 0;
const reloadTicks$v = 0;
const raiseTicks$q = 0;
const botDesirability$w = 0;
const botRange$w = [0, 80];
const heat$3 = { "perShot": 0.022, "coolPerTick": 8e-3 };
const view$w = { "model": "guns/tripod_mg.glb", "fallback": "turrets/mg.glb", "viewOffset": [0, -0.35, 0.7], "tracer": "#ffd36b", "hold": { "style": "long", "grip": [0, 0, 0] }, "sound": "fire.heavy.5.fast" };
const notes$w = { "design": "A gun on a turret or vehicle (slot 0: never carried or picked up). It runs on heat, so a gunner never reloads but has to pace the trigger.", "model": "The owner's toy machine gun on a tripod (Meshy, owned), the space-kit twin gun as the fallback." };
const __vite_glob_0_49 = {
  id: id$w,
  code: code$w,
  displayName: displayName$w,
  kind: kind$w,
  slot: slot$w,
  damage: damage$n,
  spread: spread$j,
  fireIntervalTicks: fireIntervalTicks$u,
  range: range$p,
  magazine: magazine$w,
  reserveMax: reserveMax$w,
  pickupAmmo: pickupAmmo$w,
  reloadTicks: reloadTicks$v,
  raiseTicks: raiseTicks$q,
  botDesirability: botDesirability$w,
  botRange: botRange$w,
  heat: heat$3,
  view: view$w,
  notes: notes$w
};
const id$v = "core.mount_rockets";
const code$v = 35;
const displayName$v = "Mounted Rockets";
const kind$v = "projectile";
const slot$v = 0;
const fireIntervalTicks$t = 45;
const magazine$v = 0;
const reserveMax$v = 0;
const pickupAmmo$v = 0;
const reloadTicks$u = 0;
const raiseTicks$p = 0;
const botDesirability$v = 0;
const botRange$v = [0, 80];
const vehicleDamage$2 = 2;
const heat$2 = { "perShot": 0.3, "coolPerTick": 4e-3 };
const projectile$8 = { "speed": 34, "gravity": 0, "fuseSeconds": 4, "splashRadius": 5, "splashDamage": 110, "splashEdgeDamage": 20, "selfDamageScale": 0.6, "visual": "rocket", "impactDamage": 30 };
const view$v = { "model": "guns/arc_cannon_turret.glb", "fallback": "turrets/rocket.glb", "viewOffset": [0, -0.35, 0.7], "tracer": "#ffb347", "hold": { "style": "long", "grip": [0, 0, 0] }, "sound": "fire.swarm.e" };
const notes$v = { "vehicleDamage": "Rockets hurt vehicles (owner, 2026-11-08): twice what they do to anyone else, impact and blast, before a vehicle's armour (the Tank's blasts 1.25). Against the Tank: a side hit 2 x (impact + full splash) x 1.25, so a Rocket Launcher's 160 is 400 (3 to kill it, 4 at an angle; was 6), a Guided Rocket's 165 is 412 (3). Players take the same as before.", "design": "A gun on a turret or vehicle (slot 0: never carried or picked up). It runs on heat, so a gunner never reloads but has to pace the trigger." };
const __vite_glob_0_50 = {
  id: id$v,
  code: code$v,
  displayName: displayName$v,
  kind: kind$v,
  slot: slot$v,
  fireIntervalTicks: fireIntervalTicks$t,
  magazine: magazine$v,
  reserveMax: reserveMax$v,
  pickupAmmo: pickupAmmo$v,
  reloadTicks: reloadTicks$u,
  raiseTicks: raiseTicks$p,
  botDesirability: botDesirability$v,
  botRange: botRange$v,
  vehicleDamage: vehicleDamage$2,
  heat: heat$2,
  projectile: projectile$8,
  view: view$v,
  notes: notes$v
};
const id$u = "core.nailgun";
const code$u = 27;
const displayName$u = "Nailgun";
const category$q = "smg";
const kind$u = "projectile";
const slot$u = 7;
const spread$i = 0.02;
const fireIntervalTicks$s = 5;
const magazine$u = 50;
const reserveMax$u = 200;
const pickupAmmo$u = 60;
const raiseTicks$o = 18;
const botDesirability$u = 0.6;
const botRange$u = [2, 25];
const ammo$l = "light";
const projectile$7 = { "speed": 75, "gravity": 2, "fuseSeconds": 1.5, "splashRadius": 0, "splashDamage": 0, "splashEdgeDamage": 0, "selfDamageScale": 0, "visual": "nail", "impactDamage": 11, "bounce": 0.75, "maxBounces": 2 };
const view$u = { "model": "guns/scrapfire.glb", "held": { "medium": "guns/scrapfire.medium.glb", "high": "guns/scrapfire.high.glb" }, "fallback": "weapons/nailgun.glb", "viewOffset": [0.21, -0.21, 0.52], "tracer": "#d8d8d8", "hold": { "style": "long", "grip": [0, -0.04, -0.14], "support": [0, 0, 0.2], "shoulder": [0, 0.02, -0.345] }, "impactSound": "impact.flesh.4", "muzzleAt": [0, 0.1, 0.34], "sound": "fire.railgun.c.fast" };
const notes$u = { "description": "Fires nails in a quick stream that bounce off walls. They fly, so lead your target a little.", "model": "The Meshy community Scrapfire Assault Blaster (CC0 per the owner; content/guns.json): a drum-fed scrap-built gun, replacing the flat-colour kit nailgun, now the fallback.", "group": "The extended arsenal: every one fires differently. 7: automatics." };
const __vite_glob_0_51 = {
  id: id$u,
  code: code$u,
  displayName: displayName$u,
  category: category$q,
  kind: kind$u,
  slot: slot$u,
  spread: spread$i,
  fireIntervalTicks: fireIntervalTicks$s,
  magazine: magazine$u,
  reserveMax: reserveMax$u,
  pickupAmmo: pickupAmmo$u,
  raiseTicks: raiseTicks$o,
  botDesirability: botDesirability$u,
  botRange: botRange$u,
  ammo: ammo$l,
  projectile: projectile$7,
  view: view$u,
  notes: notes$u
};
const id$t = "core.nova6";
const code$t = 55;
const displayName$t = "Nova 6";
const category$p = "rifle";
const kind$t = "hitscan";
const slot$t = 3;
const family$d = "marksman";
const fireMode$c = "semi";
const damage$m = 28;
const spread$h = 1e-3;
const fireIntervalTicks$r = 10;
const range$o = 260;
const magazine$t = 20;
const reserveMax$t = 100;
const pickupAmmo$t = 40;
const reloadTicks$t = 92;
const reload$c = { "type": "magazine", "tactical": 74, "empty": 92, "out": 0.3, "in": 0.7 };
const ammo$k = "cells";
const ballistic = null;
const falloff$3 = { "start": 40, "end": 120, "min": 0.7, "curve": "smooth" };
const kick$5 = { "pitch": [0.018], "yaw": [3e-3, -3e-3], "visual": 0.6 };
const botDesirability$t = 0.62;
const botRange$t = [8, 70];
const view$t = { "model": "guns/nova6.glb", "held": { "medium": "guns/nova6.medium.glb", "high": "guns/nova6.high.glb" }, "fallback": "weapons/marksman.glb", "viewOffset": [0.21, -0.21, 0.55], "tracer": "#ffd84a", "hold": { "style": "long", "grip": [0, -0.06, -0.175], "support": [0, -0.02, 0.2], "shoulder": [0, 0.03, -0.42] }, "muzzleAt": [0, 0.06, 0.43], "zoomFov": 0.65, "beam": true, "sound": "fire.pulse" };
const notes$t = { "description": "The energy marksman: quick, precise light-speed bolts, no drop and no lead.", "design": "The energy marksman: quick semi-automatic (360 rpm cap), 28 a shot, four to a body (0.5 s), two to the head; light-speed bolts, so no drop and no lead, where the Marksman Rifle's rounds fly and fall. A 2.4x scope (zoom 0.65).", "ballistic": "null: an energy weapon, hitscan (no flight time or drop).", "model": "The Meshy community Nova 6 Scoped Carbine (CC0), its yellow cells kept; the kit marksman rifle is the fallback." };
const __vite_glob_0_52 = {
  id: id$t,
  code: code$t,
  displayName: displayName$t,
  category: category$p,
  kind: kind$t,
  slot: slot$t,
  family: family$d,
  fireMode: fireMode$c,
  damage: damage$m,
  spread: spread$h,
  fireIntervalTicks: fireIntervalTicks$r,
  range: range$o,
  magazine: magazine$t,
  reserveMax: reserveMax$t,
  pickupAmmo: pickupAmmo$t,
  reloadTicks: reloadTicks$t,
  reload: reload$c,
  ammo: ammo$k,
  ballistic,
  falloff: falloff$3,
  kick: kick$5,
  botDesirability: botDesirability$t,
  botRange: botRange$t,
  view: view$t,
  notes: notes$t
};
const id$s = "core.oil_slicker";
const code$s = 25;
const displayName$s = "Oil Slicker";
const category$o = "special";
const kind$s = "projectile";
const slot$s = 6;
const magazine$s = 12;
const reserveMax$s = 48;
const pickupAmmo$s = 24;
const reloadTicks$s = 70;
const raiseTicks$n = 18;
const botDesirability$s = 0.45;
const botRange$s = [4, 16];
const ammo$j = "fuel";
const projectile$6 = { "speed": 17, "gravity": 12, "fuseSeconds": 3, "splashRadius": 0, "splashDamage": 0, "splashEdgeDamage": 0, "selfDamageScale": 0, "visual": "oil", "zone": { "kind": "oil", "radius": 3, "seconds": 16 } };
const alt$4 = { "label": "Igniter", "ammo": "shared", "cost": 2, "fireIntervalTicks": 30, "kind": "projectile", "projectile": { "speed": 26, "gravity": 8, "fuseSeconds": 3, "splashRadius": 1.4, "splashDamage": 12, "splashEdgeDamage": 6, "selfDamageScale": 0.3, "visual": "flare", "ignites": true, "status": { "kind": "burn", "seconds": 3 }, "zone": { "kind": "fire", "radius": 1.5, "seconds": 3 } } };
const view$s = { "model": "guns/cryo_slick_sprayer.glb", "fallback": "weapons/oil_slicker.glb", "muzzleAt": [0, 0.075, 0.425], "held": { "medium": "guns/cryo_slick_sprayer.medium.glb", "high": "guns/cryo_slick_sprayer.high.glb" }, "viewOffset": [0.2, -0.2, 0.42], "tracer": "#8a7a5a", "hold": { "style": "long", "grip": [0, -0.045, -0.135], "support": [0, -0.03, 0.16], "shoulder": [0, 0.03, -0.4] }, "sound": "fire.goo.b", "impactSound": "water.splash.alt.1" };
const notes$s = { "model": "The owner's Cryo-Gel Slick Sprayer (Meshy, owned; content/guns.json, 2026-11-28): 0.85 m, held copies a 50,000-triangle cut, its cyan gel lines lit (glow). The kit oil slicker is the fallback.", "description": "Spills oil that sends anyone crossing it sliding. Set it alight for a nasty surprise.", "group": "The extended arsenal: every one fires differently. 6: lobbers.", "bots": "Bots lay puddles round their target and light them with the igniter about every three seconds (BotBrain.act), so it is worth as much to them as the flare gun or the goo gun (0.45; it was 0.3 while they never lit it)." };
const __vite_glob_0_53 = {
  id: id$s,
  code: code$s,
  displayName: displayName$s,
  category: category$o,
  kind: kind$s,
  slot: slot$s,
  magazine: magazine$s,
  reserveMax: reserveMax$s,
  pickupAmmo: pickupAmmo$s,
  reloadTicks: reloadTicks$s,
  raiseTicks: raiseTicks$n,
  botDesirability: botDesirability$s,
  botRange: botRange$s,
  ammo: ammo$j,
  projectile: projectile$6,
  alt: alt$4,
  view: view$s,
  notes: notes$s
};
const id$r = "core.p90";
const code$r = 77;
const displayName$r = "P90";
const category$n = "smg";
const kind$r = "hitscan";
const slot$r = 7;
const family$c = "smg";
const damage$l = 13;
const spread$g = 6e-3;
const fireIntervalTicks$q = 4;
const range$n = 100;
const magazine$r = 50;
const reserveMax$r = 200;
const pickupAmmo$r = 100;
const reloadTicks$r = 90;
const reload$b = { "type": "magazine", "tactical": 70, "empty": 90, "out": 0.3, "in": 0.65 };
const raiseTicks$m = 12;
const ammo$i = "light";
const botDesirability$r = 0.6;
const botRange$r = [0, 18];
const view$r = { "model": "guns/p90.glb", "held": { "medium": "guns/p90.medium.glb", "high": "guns/p90.high.glb" }, "fallback": "weapons/smg.glb", "viewOffset": [0.2, -0.2, 0.48], "tracer": "#ffe9a8", "hold": { "style": "long", "grip": [0, -0.03, 0.05], "support": [0, -0.02, 0.16], "shoulder": [0, 0.02, -0.24] }, "sound": "fire.smg.b", "muzzleAt": [0, 0.035, 0.245] };
const notes$r = { "description": "A bullpup with a fifty-round top magazine: long sprays, a slow reload.", "model": "The owner's own FN P90 Bullpup PDW (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; the smg's kit model is the fallback.", "design": "Owner, 2026-11-27: a new gun on the smg family's rules (docs/WEAPONS_INTAKE_1127.md); its numbers a step off the Submachine Gun's." };
const __vite_glob_0_54 = {
  id: id$r,
  code: code$r,
  displayName: displayName$r,
  category: category$n,
  kind: kind$r,
  slot: slot$r,
  family: family$c,
  damage: damage$l,
  spread: spread$g,
  fireIntervalTicks: fireIntervalTicks$q,
  range: range$n,
  magazine: magazine$r,
  reserveMax: reserveMax$r,
  pickupAmmo: pickupAmmo$r,
  reloadTicks: reloadTicks$r,
  reload: reload$b,
  raiseTicks: raiseTicks$m,
  ammo: ammo$i,
  botDesirability: botDesirability$r,
  botRange: botRange$r,
  view: view$r,
  notes: notes$r
};
const id$q = "core.pistol";
const code$q = 2;
const displayName$q = "Pistol";
const category$m = "pistol";
const kind$q = "hitscan";
const slot$q = 2;
const family$b = "pistol";
const fireMode$b = "semi";
const damage$k = 24;
const spread$f = 2e-3;
const range$m = 110;
const magazine$q = 12;
const reserveMax$q = 96;
const pickupAmmo$q = 24;
const reloadTicks$q = 66;
const reload$a = { "type": "magazine", "tactical": 50, "empty": 66, "out": 0.3, "in": 0.65 };
const raiseTicks$l = 9;
const ammo$h = "light";
const botDesirability$q = 0.35;
const botRange$q = [2, 25];
const akimbo$2 = true;
const view$q = { "model": "guns/glock19.glb", "held": { "medium": "guns/glock19.medium.glb", "high": "guns/glock19.high.glb" }, "fallback": "weapons/pistol.glb", "viewOffset": [0.2, -0.18, 0.42], "tracer": "#ffe08a", "hold": { "style": "pistol", "grip": [0, -0.03, -0.062], "support": [-0.02, -0.04, -0.052], "rake": 15 }, "muzzleAt": [0, 0.04, 0.1] };
const notes$q = { "description": "Your reliable sidearm: quick to draw, steady, a fast reload. Always worth having.", "range": "Best within 18 m: full damage, 5 body shots. Down to 40 % (11 shots) by 45 m; reaches 110 m. Standard ballistics: by impact speed, the same distances.", "model": "The owner's own Glock 19 Modular Sidearm (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; it replaced the 3DModelsCC0 Makarov. The flat-colour kit pistol is the fallback.", "design": "Benchmark A (service pistol): instant handling, moderate damage and velocity, low recoil, true first shot, fast reload.", "fireMode": "One shot per click; holding the trigger doesn't keep firing (the Machine Pistol is the automatic one)." };
const __vite_glob_0_55 = {
  id: id$q,
  code: code$q,
  displayName: displayName$q,
  category: category$m,
  kind: kind$q,
  slot: slot$q,
  family: family$b,
  fireMode: fireMode$b,
  damage: damage$k,
  spread: spread$f,
  range: range$m,
  magazine: magazine$q,
  reserveMax: reserveMax$q,
  pickupAmmo: pickupAmmo$q,
  reloadTicks: reloadTicks$q,
  reload: reload$a,
  raiseTicks: raiseTicks$l,
  ammo: ammo$h,
  botDesirability: botDesirability$q,
  botRange: botRange$q,
  akimbo: akimbo$2,
  view: view$q,
  notes: notes$q
};
const id$p = "core.plasma";
const code$p = 9;
const displayName$p = "Plasma Rifle";
const category$l = "rifle";
const kind$p = "projectile";
const slot$p = 9;
const spread$e = 0.01;
const fireIntervalTicks$p = 7;
const range$l = 0;
const magazine$p = 40;
const reserveMax$p = 160;
const pickupAmmo$p = 60;
const reloadTicks$p = 90;
const projectile$5 = { "speed": 55, "gravity": 0, "fuseSeconds": 2, "splashRadius": 1.2, "splashDamage": 14, "splashEdgeDamage": 8, "selfDamageScale": 0.3, "visual": "plasma", "impactDamage": 12 };
const ammo$g = "cells";
const alt$3 = { "label": "Charged orb", "ammo": "shared", "cost": 8, "fireIntervalTicks": 60, "kind": "projectile", "projectile": { "speed": 20, "gravity": 0, "fuseSeconds": 3, "splashRadius": 4, "splashDamage": 95, "splashEdgeDamage": 20, "selfDamageScale": 0.5, "visual": "orb", "impactDamage": 20 } };
const botDesirability$p = 0.7;
const botRange$p = [3, 25];
const view$p = { "model": "guns/plasma_rifle_orange.glb", "reloadSound": "reload.scifi", "impactSound": "fire.arc.c", "muzzleAt": [0, 0.085, 0.425], "held": { "medium": "guns/plasma_rifle_orange.medium.glb", "high": "guns/plasma_rifle_orange.high.glb" }, "fallback": "weapons/plasma.glb", "viewOffset": [0.21, -0.21, 0.52], "tracer": "#7dffb0", "hold": { "style": "long", "grip": [0, -0.035, -0.18], "support": [0, 0.04, 0.2], "shoulder": [0, 0.03, -0.41] }, "sound": "fire.railgun.c.fast" };
const notes$p = { "description": "Fires glowing plasma bolts; the second trigger charges an orb with a big splash.", "model": "The owner's Orange Automatic Plasma Rifle (Meshy, owned; content/guns.json, 2026-11-28): 0.85 m, held copies a 50,000-triangle cut, its orange panels lit (glow). A holographic sight on its top rail by default (content/optics.json), a red dot offered. The sci-fi kit rifle is the fallback." };
const __vite_glob_0_56 = {
  id: id$p,
  code: code$p,
  displayName: displayName$p,
  category: category$l,
  kind: kind$p,
  slot: slot$p,
  spread: spread$e,
  fireIntervalTicks: fireIntervalTicks$p,
  range: range$l,
  magazine: magazine$p,
  reserveMax: reserveMax$p,
  pickupAmmo: pickupAmmo$p,
  reloadTicks: reloadTicks$p,
  projectile: projectile$5,
  ammo: ammo$g,
  alt: alt$3,
  botDesirability: botDesirability$p,
  botRange: botRange$p,
  view: view$p,
  notes: notes$p
};
const id$o = "core.pulse_pistol";
const code$o = 10;
const displayName$o = "Pulse Pistol";
const category$k = "pistol";
const kind$o = "hitscan";
const slot$o = 2;
const fireMode$a = "semi";
const damage$j = 24;
const spread$d = 4e-3;
const fireIntervalTicks$o = 9;
const range$k = 90;
const falloff$2 = { "start": 15, "end": 45, "min": 0.3, "curve": "linear" };
const magazine$o = 15;
const reserveMax$o = 90;
const pickupAmmo$o = 30;
const reloadTicks$o = 55;
const raiseTicks$k = 12;
const botDesirability$o = 0.42;
const botRange$o = [2, 28];
const ammo$f = "cells";
const recoil$2 = { "bloom": 4e-3, "maxBloom": 0.02, "recover": 15e-4 };
const kick$4 = { "pitch": [0.012], "yaw": [3e-3, -3e-3], "variance": 0.0024000000000000002, "delay": 4, "settle": 8, "rate": 0.1, "visual": 0.18 };
const akimbo$1 = { "as": "pistol" };
const view$o = { "model": "guns/pulse_pistol_cyan.glb", "held": { "medium": "guns/pulse_pistol_cyan.medium.glb", "high": "guns/pulse_pistol_cyan.high.glb" }, "viewOffset": [0.2, -0.18, 0.42], "tracer": "#c69bff", "hold": { "style": "pistol", "grip": [0, -0.03, -0.09], "support": [-0.02, -0.04, -0.08], "rake": 25 }, "reloadSound": "reload.scifi", "muzzleAt": [0, 0.05, 0.13], "fallback": "weapons/pulse_pistol.glb", "sound": "fire.pulse.c", "beam": true };
const notes$o = { "description": "An energy sidearm: quick pulses, no drop, no lead.", "range": "Best within 15 m: full damage, 5 body shots. Down to 30 % (14 shots) by 45 m; reaches 90 m. Hitscan: by distance.", "recoil": "`kick` is the legacy camera kick folded into family-style kick (identical to what gunplayOf derived from `recoil.kick`). `recoil` is the legacy spread bloom, kept as it was: the family spread model can't reproduce it exactly (docs/CONTENT_SCALABILITY.md, step 4).", "group": "The extended arsenal: every one fires differently. 2: sidearms.", "model": "The owner's Pulse Pistol (Meshy, owned; content/guns.json, 2026-11-29): 0.26 m, held copies a 40,000-triangle cut, its cyan cells lit (glow). The kit pulse pistol is the fallback." };
const __vite_glob_0_57 = {
  id: id$o,
  code: code$o,
  displayName: displayName$o,
  category: category$k,
  kind: kind$o,
  slot: slot$o,
  fireMode: fireMode$a,
  damage: damage$j,
  spread: spread$d,
  fireIntervalTicks: fireIntervalTicks$o,
  range: range$k,
  falloff: falloff$2,
  magazine: magazine$o,
  reserveMax: reserveMax$o,
  pickupAmmo: pickupAmmo$o,
  reloadTicks: reloadTicks$o,
  raiseTicks: raiseTicks$k,
  botDesirability: botDesirability$o,
  botRange: botRange$o,
  ammo: ammo$f,
  recoil: recoil$2,
  kick: kick$4,
  akimbo: akimbo$1,
  view: view$o,
  notes: notes$o
};
const id$n = "core.railgun";
const code$n = 21;
const displayName$n = "Railgun";
const category$j = "sniper";
const kind$n = "hitscan";
const slot$n = 5;
const damage$i = 100;
const fireIntervalTicks$n = 40;
const range$j = 320;
const magazine$n = 4;
const reserveMax$n = 16;
const pickupAmmo$n = 8;
const reloadTicks$n = 110;
const raiseTicks$j = 28;
const handling$7 = { "move": 0.93, "sprintExit": 12 };
const botDesirability$n = 0.7;
const botRange$n = [15, 150];
const windupTicks = 24;
const windupResets = true;
const ammo$e = "cells";
const pierce = 3;
const knockback$5 = 6;
const recoil$1 = { "bloom": 0, "maxBloom": 0, "recover": 0 };
const kick$3 = { "pitch": [0.09], "yaw": [0.0225, -0.0225], "variance": 0.018, "delay": 4, "settle": 8, "rate": 0.1, "visual": 1.2 };
const view$n = { "model": "guns/plasma_sniper_cyan.glb", "held": { "medium": "guns/plasma_sniper_cyan.medium.glb", "high": "guns/plasma_sniper_cyan.high.glb" }, "fallback": "weapons/railgun.glb", "viewOffset": [0.21, -0.21, 0.55], "tracer": "#5fe0ff", "hold": { "style": "long", "grip": [0, -0.03, -0.195], "support": [0, 0.04, 0.2], "shoulder": [0, 0.03, -0.51] }, "impactSound": "fire.railgun.d", "muzzleAt": [0, 0.09, 0.525], "zoomFov": 0.5, "sound": "fire.railgun", "beam": true };
const notes$n = { "description": "Charges for a moment, then one body hit drops an unarmoured player. Hold still, hold your breath.", "recoil": "`kick` is the legacy camera kick folded into family-style kick (identical to what gunplayOf derived from `recoil.kick`). `recoil` is the legacy spread bloom, kept as it was: the family spread model can't reproduce it exactly (docs/CONTENT_SCALABILITY.md, step 4).", "group": "The extended arsenal: every one fires differently. 5: precision.", "design": "Charges briefly, then one body hit kills an unarmoured player.", "model": "The owner's Cyan Charge Plasma Sniper Rifle (Meshy, owned; content/guns.json, 2026-11-28): 1.05 m, held copies a 50,000-triangle cut, its cyan cells lit (glow). It has no scope of its own: the owner's Scope model stands on its flat top (content/optics.json long_scope; aimed through the full-screen scope as before). The kit railgun is the fallback." };
const __vite_glob_0_58 = {
  id: id$n,
  code: code$n,
  displayName: displayName$n,
  category: category$j,
  kind: kind$n,
  slot: slot$n,
  damage: damage$i,
  fireIntervalTicks: fireIntervalTicks$n,
  range: range$j,
  magazine: magazine$n,
  reserveMax: reserveMax$n,
  pickupAmmo: pickupAmmo$n,
  reloadTicks: reloadTicks$n,
  raiseTicks: raiseTicks$j,
  handling: handling$7,
  botDesirability: botDesirability$n,
  botRange: botRange$n,
  windupTicks,
  windupResets,
  ammo: ammo$e,
  pierce,
  knockback: knockback$5,
  recoil: recoil$1,
  kick: kick$3,
  view: view$n,
  notes: notes$n
};
const id$m = "core.revolver";
const code$m = 47;
const displayName$m = "Heavy Revolver";
const category$i = "pistol";
const kind$m = "hitscan";
const slot$m = 2;
const family$a = "revolver";
const fireMode$9 = "semi";
const damage$h = 90;
const spread$c = 5e-4;
const fireIntervalTicks$m = 40;
const range$i = 110;
const falloff$1 = { "start": 25, "end": 65, "min": 0.4, "curve": "smooth" };
const magazine$m = 5;
const reserveMax$m = 30;
const pickupAmmo$m = 10;
const reloadTicks$m = 118;
const raiseTicks$i = 16;
const botDesirability$m = 0.6;
const botRange$m = [3, 30];
const reload$9 = { "type": "shell", "start": 18, "each": 18, "end": 10 };
const ammo$d = "light";
const knockback$4 = 4;
const view$m = { "model": "guns/western_revolver.glb", "held": { "medium": "guns/western_revolver.medium.glb", "high": "guns/western_revolver.high.glb" }, "viewOffset": [0.2, -0.18, 0.42], "tracer": "#ffcf7a", "hold": { "style": "pistol", "grip": [0, -0.042, -0.133], "support": [-0.02, -0.052, -0.123], "rake": 26 }, "impactSound": "impact.flesh.14", "muzzleAt": [0, 0.053, 0.17], "fallback": "weapons/revolver.glb", "sound": "fire.revolver" };
const notes$m = { "description": "Every pull is an event: absurd damage for a handgun, six of them, then a reload.", "range": "Best within 25 m: full damage, 2 body shots. Down to 40 % (3 shots) by 65 m; reaches 110 m. A head shot kills to about 45 m, a body pair to about 50 m. Standard ballistics: by impact speed, the same distances.", "design": "Weapon of the gunplay pass (docs/GUNPLAY_SPEC.md), benchmark B: every trigger pull is an event. Absurd damage for a handgun (a head shot kills within its range, about 45 m; a body shot takes nine tenths of a life; owner, 2026-11-16: short range like the Hand Cannon, 110 m and a 40 % floor), savage kick, five rounds, a true first shot that only comes back once the last one has settled (fan it and you miss), and a slow, rhythmic round-by-round reload (each cartridge can be fired as soon as it is in).", "model": "The owner's own Western Classic 6-Shot Revolver (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; it replaced the Meshy community Revolver Rustique. The kit revolver is the fallback." };
const __vite_glob_0_59 = {
  id: id$m,
  code: code$m,
  displayName: displayName$m,
  category: category$i,
  kind: kind$m,
  slot: slot$m,
  family: family$a,
  fireMode: fireMode$9,
  damage: damage$h,
  spread: spread$c,
  fireIntervalTicks: fireIntervalTicks$m,
  range: range$i,
  falloff: falloff$1,
  magazine: magazine$m,
  reserveMax: reserveMax$m,
  pickupAmmo: pickupAmmo$m,
  reloadTicks: reloadTicks$m,
  raiseTicks: raiseTicks$i,
  botDesirability: botDesirability$m,
  botRange: botRange$m,
  reload: reload$9,
  ammo: ammo$d,
  knockback: knockback$4,
  view: view$m,
  notes: notes$m
};
const id$l = "core.rifle";
const code$l = 3;
const displayName$l = "Assault Rifle";
const category$h = "rifle";
const kind$l = "hitscan";
const slot$l = 3;
const family$9 = "rifle";
const damage$g = 18;
const spread$b = 15e-4;
const fireIntervalTicks$l = 6;
const range$h = 500;
const magazine$l = 30;
const reserveMax$l = 180;
const pickupAmmo$l = 60;
const reloadTicks$l = 108;
const reload$8 = { "type": "magazine", "tactical": 84, "empty": 108, "out": 0.3, "in": 0.7 };
const ammo$c = "rifle";
const alt$2 = { "label": "Underbarrel grenade", "ammo": "own", "cost": 1, "max": 4, "pickup": 2, "fireIntervalTicks": 50, "kind": "projectile", "projectile": { "speed": 24, "gravity": 12, "fuseSeconds": 3, "splashRadius": 3.5, "splashDamage": 85, "splashEdgeDamage": 12, "selfDamageScale": 0.6, "visual": "grenade" } };
const botDesirability$l = 0.7;
const botRange$l = [4, 35];
const view$l = { "model": "guns/ak47_modular.glb", "held": { "medium": "guns/ak47_modular.medium.glb", "high": "guns/ak47_modular.high.glb" }, "fallback": "weapons/rifle.glb", "viewOffset": [0.2, -0.2, 0.55], "tracer": "#ffd36b", "hold": { "style": "long", "grip": [0, -0.02, -0.18], "support": [0, 0.055, 0.13], "shoulder": [0, 0.03, -0.43] }, "sound": "fire.rifle.ak74", "reloadSound": "reload.ak", "muzzleAt": [0, 0.072, 0.44] };
const notes$l = { "description": "The medium-range workhorse: steady climb, real bullet travel. Learn it and it never lets you down.", "range": "Best within 25 m: full damage, 6 body shots. Down to 60 % (10 shots) by 70 m; reaches 500 m. Standard ballistics: by impact speed, the same distances.", "model": "The owner's own AK-47 Modular Assault Rifle (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; it replaced the 3DModelsCC0 AK-47. The kit rifle is the fallback.", "design": "Benchmark D: high velocity, visible long-range travel and drop, predictable vertical climb, a medium-range workhorse." };
const __vite_glob_0_60 = {
  id: id$l,
  code: code$l,
  displayName: displayName$l,
  category: category$h,
  kind: kind$l,
  slot: slot$l,
  family: family$9,
  damage: damage$g,
  spread: spread$b,
  fireIntervalTicks: fireIntervalTicks$l,
  range: range$h,
  magazine: magazine$l,
  reserveMax: reserveMax$l,
  pickupAmmo: pickupAmmo$l,
  reloadTicks: reloadTicks$l,
  reload: reload$8,
  ammo: ammo$c,
  alt: alt$2,
  botDesirability: botDesirability$l,
  botRange: botRange$l,
  view: view$l,
  notes: notes$l
};
const id$k = "core.riot_shield";
const code$k = 69;
const displayName$k = "Riot Shield";
const category$g = "melee";
const kind$k = "melee";
const slot$k = 1;
const fireMode$8 = "semi";
const damage$f = 25;
const fireIntervalTicks$k = 36;
const range$g = 2.1;
const magazine$k = 0;
const reserveMax$k = 0;
const pickupAmmo$k = 0;
const reloadTicks$k = 0;
const raiseTicks$h = 16;
const knockback$3 = 10;
const guard$2 = { "block": 0.9, "arc": 120, "size": [0.62, 1.15], "health": 500, "blast": 2 };
const offhand$2 = true;
const deploy = { "boxes": [{ "half": [0.49, 0.975, 0.08], "at": [0, 0] }, { "half": [0.315, 0.545, 0.08], "at": [-0.805, 0] }, { "half": [0.315, 0.545, 0.08], "at": [0.805, 0] }], "health": 500, "model": "guns/riot_shield_deployed.glb" };
const handling$6 = { "move": 0.88 };
const botDesirability$k = 0.3;
const botRange$k = [0, 2];
const view$k = { "model": "guns/riot_shield.glb", "held": { "medium": "guns/riot_shield.medium.glb", "high": "guns/riot_shield.high.glb" }, "fallback": "weapons/knife.glb", "viewOffset": [0.74, -0.78, 0.78], "modelScale": [1.1, 1.21, 1.1], "tracer": "#36d8ff", "sound": "fire.knife", "hold": { "style": "melee", "grip": [0, 0, -0.05] } };
const notes$k = { "description": "A tall tactical shield with a glass peek window: blocks more from the front, slows you more.", "design": "The best blocker: a hit shape 0.62 × 1.15 m on the left arm (knees to head); a round, pellet, throw or strike that meets its face (within 60 degrees of straight on) loses 90 %, as does a blast in front of it; hits from the side or behind don't. What it stops wears it (500 health, blasts twice over): cracked under half, splintered under a fifth, broken at none. Raised (second trigger) it covers chest and face. A bash for 25 that shoves hard (10 m/s); you move slower (0.88). Its peek window is clear glass (content/guns.json `glass`). Reload plants it as cover in front of you (`deploy`: a 1.95 m middle that hides someone standing, between two 1.09 m wings that hide someone crouched, 2.2 m across, with the sandbags' rules: it stops every round and throw, takes the damage, 500 health, breaks; blasts hurt it at their plain rate). Use beside your own takes it back with the wear it has.", "model": "The Meshy community Tactical Riot Shield, held (CC0; owner's Drive, 2026-11-28), 0.95 m tall, its window cut out and glazed, its cyan lines lit; the knife is the fallback. Its deployed version (guns/riot_shield_deployed.glb, Extended Wings) is what Reload plants as cover (`deploy`), stretched to fill the cover's boxes (its tall middle and lower wings match them: 1.4 × across, 2.05 × up)." };
const __vite_glob_0_61 = {
  id: id$k,
  code: code$k,
  displayName: displayName$k,
  category: category$g,
  kind: kind$k,
  slot: slot$k,
  fireMode: fireMode$8,
  damage: damage$f,
  fireIntervalTicks: fireIntervalTicks$k,
  range: range$g,
  magazine: magazine$k,
  reserveMax: reserveMax$k,
  pickupAmmo: pickupAmmo$k,
  reloadTicks: reloadTicks$k,
  raiseTicks: raiseTicks$h,
  knockback: knockback$3,
  guard: guard$2,
  offhand: offhand$2,
  deploy,
  handling: handling$6,
  botDesirability: botDesirability$k,
  botRange: botRange$k,
  view: view$k,
  notes: notes$k
};
const id$j = "core.rockets";
const code$j = 8;
const displayName$j = "Rocket Launcher";
const category$f = "explosive";
const kind$j = "projectile";
const slot$j = 8;
const fireIntervalTicks$j = 36;
const range$f = 0;
const magazine$j = 1;
const reserveMax$j = 8;
const pickupAmmo$j = 4;
const reloadTicks$j = 54;
const raiseTicks$g = 32;
const projectile$4 = { "speed": 30, "gravity": 0, "fuseSeconds": 4, "splashRadius": 5, "splashDamage": 120, "splashEdgeDamage": 15, "selfDamageScale": 0.75, "visual": "rocket", "impactDamage": 40 };
const ammo$b = "explosive";
const handling$5 = { "move": 0.92, "sprintExit": 12 };
const botDesirability$j = 0.8;
const botRange$j = [7, 40];
const vehicleDamage$1 = 2;
const view$j = { "model": "guns/heavy_rocket_launcher.glb", "held": { "medium": "guns/heavy_rocket_launcher.medium.glb", "high": "guns/heavy_rocket_launcher.high.glb" }, "fallback": "weapons/rockets.glb", "viewOffset": [0.24, -0.24, 0.5], "tracer": "#ffb347", "hold": { "style": "long", "grip": [0, -0.05, -0.045], "support": [0, -0.06, 0.11], "shoulder": [0, 0, -0.22] }, "muzzleAt": [0, 0.06, 0.55], "sound": "fire.launcher.c" };
const notes$j = { "model": "The owner's Heavy Anti-Armor Rocket Launcher (Meshy, owned; content/guns.json, 2026-11-28): 1.1 m, held copies a 50,000-triangle cut; the tube rests on the shoulder behind its pistol grip, aimed from a sight line beside the tube as on a real AT4 (content/sight-fit.json), so its wide rear flare stays out of the middle of the view. The kit rocket launcher is the fallback.", "description": "A slow rocket with a big blast. Aim where they will be, not where they are.", "vehicleDamage": "Rockets hurt vehicles (owner, 2026-11-08): twice what they do to anyone else, impact and blast, before a vehicle's armour (the Tank's blasts 1.25). Against the Tank: a side hit 2 x (impact + full splash) x 1.25, so a Rocket Launcher's 160 is 400 (3 to kill it, 4 at an angle; was 6), a Guided Rocket's 165 is 412 (3). Players take the same as before.", "design": "Benchmark rocket: rewards predicting where they will be. A slow 30 m/s rocket (a runner moves 4 m while it crosses 25 m), a 5 m blast and a direct hit that kills outright; your own blast hurts you three quarters as much. Quick to bring back: a rocket every 1.5 s, fire again as soon as it is loaded." };
const __vite_glob_0_62 = {
  id: id$j,
  code: code$j,
  displayName: displayName$j,
  category: category$f,
  kind: kind$j,
  slot: slot$j,
  fireIntervalTicks: fireIntervalTicks$j,
  range: range$f,
  magazine: magazine$j,
  reserveMax: reserveMax$j,
  pickupAmmo: pickupAmmo$j,
  reloadTicks: reloadTicks$j,
  raiseTicks: raiseTicks$g,
  projectile: projectile$4,
  ammo: ammo$b,
  handling: handling$5,
  botDesirability: botDesirability$j,
  botRange: botRange$j,
  vehicleDamage: vehicleDamage$1,
  view: view$j,
  notes: notes$j
};
const id$i = "core.runebreaker";
const code$i = 57;
const displayName$i = "Runebreaker";
const category$e = "shotgun";
const kind$i = "hitscan";
const slot$i = 4;
const family$8 = "shotgun";
const fireMode$7 = "semi";
const damage$e = 11;
const pellets$3 = 9;
const spread$a = 0.06;
const fireIntervalTicks$i = 16;
const range$e = 36;
const magazine$i = 6;
const reserveMax$i = 36;
const pickupAmmo$i = 12;
const reloadTicks$i = 144;
const reload$7 = { "type": "shell", "start": 14, "each": 20, "end": 10 };
const raiseTicks$f = 18;
const ammo$a = "shells";
const kick$2 = { "pitch": [0.045], "yaw": [8e-3, -6e-3] };
const botDesirability$i = 0.62;
const botRange$i = [0, 9];
const view$i = { "model": "guns/runebreaker.glb", "held": { "medium": "guns/runebreaker.medium.glb", "high": "guns/runebreaker.high.glb" }, "fallback": "weapons/shotgun.glb", "viewOffset": [0.2, -0.2, 0.6], "tracer": "#ff9ab0", "hold": { "style": "long", "grip": [0, -0.015, -0.19], "support": [0, 0.045, 0.14], "shoulder": [0, -0.04, -0.49] }, "reloadSound": "reload.end.b", "muzzleAt": [0, 0.08, 0.5], "sound": "fire.shotgun" };
const notes$i = { "description": "A six-shot revolving shotgun: lighter blasts than the pump, but they keep coming.", "design": "A six-shot revolving shotgun: a lighter blast than the pump (9 pellets of 11, so not a one-shot kill) that comes again in a quarter of a second, six times, then loads shell by shell. Two quick blasts beat one big one if you keep your aim.", "model": "The Meshy community Runebreaker Revolver (CC0): a revolving long gun with shells on its stock; the kit shotgun is the fallback." };
const __vite_glob_0_63 = {
  id: id$i,
  code: code$i,
  displayName: displayName$i,
  category: category$e,
  kind: kind$i,
  slot: slot$i,
  family: family$8,
  fireMode: fireMode$7,
  damage: damage$e,
  pellets: pellets$3,
  spread: spread$a,
  fireIntervalTicks: fireIntervalTicks$i,
  range: range$e,
  magazine: magazine$i,
  reserveMax: reserveMax$i,
  pickupAmmo: pickupAmmo$i,
  reloadTicks: reloadTicks$i,
  reload: reload$7,
  raiseTicks: raiseTicks$f,
  ammo: ammo$a,
  kick: kick$2,
  botDesirability: botDesirability$i,
  botRange: botRange$i,
  view: view$i,
  notes: notes$i
};
const id$h = "core.sawed_off";
const code$h = 18;
const displayName$h = "Sawed-Off";
const category$d = "shotgun";
const kind$h = "hitscan";
const slot$h = 4;
const family$7 = "shotgun";
const fireMode$6 = "semi";
const damage$d = 10;
const pellets$2 = 14;
const spread$9 = 0.085;
const fireIntervalTicks$h = 14;
const range$d = 25;
const magazine$h = 2;
const reserveMax$h = 30;
const pickupAmmo$h = 10;
const reloadTicks$h = 70;
const raiseTicks$e = 14;
const botDesirability$h = 0.62;
const botRange$h = [0, 6];
const ammo$9 = "shells";
const knockback$2 = 1.2;
const recoil = { "bloom": 0, "maxBloom": 0, "recover": 0 };
const akimbo = true;
const view$h = { "model": "guns/buffalo_cannon.glb", "muzzleAt": [0, 0.063, 0.4], "held": { "medium": "guns/buffalo_cannon.medium.glb", "high": "guns/buffalo_cannon.high.glb" }, "fallback": "weapons/sawed_off.glb", "viewOffset": [0.21, -0.21, 0.52], "tracer": "#ffb38a", "hold": { "style": "long", "grip": [0, -8e-3, -0.126], "support": [0, 0.017, 0.143], "shoulder": [0, -0.034, -0.396] }, "sound": "fire.shotgun.b", "reloadSound": "reload.end.b" };
const notes$h = { "description": "A Western break-action cannon: both barrels at once, devastating up close, useless far away.", "model": "The owner's own Western Buffalo Break-Action Cannon (Meshy, owned, 2026-11-27; content/guns.json; owner: sawed-off style), sharper copies in your own hands at Medium and High; it replaced the kit sawed-off, now the fallback.", "range": "Best within 8 m: full damage, 1 body blast. Down to 25 % (3 blasts) by 28 m; reaches 25 m. Body shots count every pellet on the body (hitscan pellets: by distance).", "group": "The extended arsenal: every one fires differently. 4: shotguns." };
const __vite_glob_0_64 = {
  id: id$h,
  code: code$h,
  displayName: displayName$h,
  category: category$d,
  kind: kind$h,
  slot: slot$h,
  family: family$7,
  fireMode: fireMode$6,
  damage: damage$d,
  pellets: pellets$2,
  spread: spread$9,
  fireIntervalTicks: fireIntervalTicks$h,
  range: range$d,
  magazine: magazine$h,
  reserveMax: reserveMax$h,
  pickupAmmo: pickupAmmo$h,
  reloadTicks: reloadTicks$h,
  raiseTicks: raiseTicks$e,
  botDesirability: botDesirability$h,
  botRange: botRange$h,
  ammo: ammo$9,
  knockback: knockback$2,
  recoil,
  akimbo,
  view: view$h,
  notes: notes$h
};
const id$g = "core.scimitar";
const code$g = 64;
const displayName$g = "Scimitar";
const category$c = "melee";
const kind$g = "melee";
const slot$g = 1;
const withShield$1 = true;
const fireMode$5 = "semi";
const damage$c = 36;
const fireIntervalTicks$g = 16;
const range$c = 2.3;
const magazine$g = 0;
const reserveMax$g = 0;
const pickupAmmo$g = 0;
const reloadTicks$g = 0;
const raiseTicks$d = 10;
const handling$4 = { "move": 1.05 };
const botDesirability$g = 0.4;
const botRange$g = [0, 2.2];
const view$g = { "model": "guns/scimitar.glb", "held": { "medium": "guns/scimitar.medium.glb", "high": "guns/scimitar.high.glb" }, "fallback": "weapons/knife.glb", "viewOffset": [0.26, -0.28, 0.42], "tracer": "#ffffff", "sound": "weapon.swing.6", "hold": { "style": "melee", "grip": [0, 0, -0.33] }, "impactSound": "impact.melee.16" };
const notes$g = { "description": "The quick blade: light, fast cuts, and you run a little faster holding it.", "design": "The quick blade: light cuts (36) every 0.27 s, three to a body (0.53 s), and you run a little faster with it (1.05). Keep slashing on the move.", "model": "The Meshy community Scimitar Sword (CC0; weapons intake of 2026-11-18), 0.9 m, stood on its edge (`roll`); the knife is the fallback." };
const __vite_glob_0_65 = {
  id: id$g,
  code: code$g,
  displayName: displayName$g,
  category: category$c,
  kind: kind$g,
  slot: slot$g,
  withShield: withShield$1,
  fireMode: fireMode$5,
  damage: damage$c,
  fireIntervalTicks: fireIntervalTicks$g,
  range: range$c,
  magazine: magazine$g,
  reserveMax: reserveMax$g,
  pickupAmmo: pickupAmmo$g,
  reloadTicks: reloadTicks$g,
  raiseTicks: raiseTicks$d,
  handling: handling$4,
  botDesirability: botDesirability$g,
  botRange: botRange$g,
  view: view$g,
  notes: notes$g
};
const id$f = "core.scorpion_evo";
const code$f = 75;
const displayName$f = "Scorpion EVO";
const category$b = "smg";
const kind$f = "hitscan";
const slot$f = 7;
const family$6 = "smg";
const damage$b = 14;
const spread$8 = 6e-3;
const fireIntervalTicks$f = 4;
const range$b = 100;
const magazine$f = 30;
const reserveMax$f = 192;
const pickupAmmo$f = 64;
const reloadTicks$f = 72;
const reload$6 = { "type": "magazine", "tactical": 54, "empty": 72, "out": 0.3, "in": 0.65 };
const raiseTicks$c = 12;
const ammo$8 = "light";
const botDesirability$f = 0.6;
const botRange$f = [0, 18];
const view$f = { "model": "guns/scorpion_evo.glb", "held": { "medium": "guns/scorpion_evo.medium.glb", "high": "guns/scorpion_evo.high.glb" }, "fallback": "weapons/smg.glb", "viewOffset": [0.2, -0.22, 0.5], "tracer": "#ffe9a8", "hold": { "style": "long", "grip": [0, 0, -0.08], "support": [0, 0.05, 0.16], "shoulder": [0, 0.07, -0.3] }, "sound": "fire.smg.b", "muzzleAt": [0, 0.095, 0.305] };
const notes$f = { "description": "A compact, fast-firing submachine gun with a folding stock.", "model": "The owner's own CZ Scorpion EVO 3 SMG (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; the smg's kit model is the fallback.", "design": "Owner, 2026-11-27: a new gun on the smg family's rules (docs/WEAPONS_INTAKE_1127.md); its numbers a step off the Submachine Gun's." };
const __vite_glob_0_66 = {
  id: id$f,
  code: code$f,
  displayName: displayName$f,
  category: category$b,
  kind: kind$f,
  slot: slot$f,
  family: family$6,
  damage: damage$b,
  spread: spread$8,
  fireIntervalTicks: fireIntervalTicks$f,
  range: range$b,
  magazine: magazine$f,
  reserveMax: reserveMax$f,
  pickupAmmo: pickupAmmo$f,
  reloadTicks: reloadTicks$f,
  reload: reload$6,
  raiseTicks: raiseTicks$c,
  ammo: ammo$8,
  botDesirability: botDesirability$f,
  botRange: botRange$f,
  view: view$f,
  notes: notes$f
};
const id$e = "core.sentry_arc";
const code$e = 39;
const displayName$e = "Arc Turret";
const kind$e = "hitscan";
const slot$e = 0;
const damage$a = 5;
const fireIntervalTicks$e = 6;
const range$a = 22;
const magazine$e = 0;
const reserveMax$e = 0;
const pickupAmmo$e = 0;
const reloadTicks$e = 0;
const raiseTicks$b = 0;
const botDesirability$e = 0;
const botRange$e = [0, 22];
const chain = { "jumps": 1, "range": 6, "falloff": 0.5 };
const view$e = { "model": "guns/arc_cannon_turret.glb", "fallback": "turrets/rocket.glb", "viewOffset": [0, 0, 0], "tracer": "#8f7bff", "hold": { "style": "long", "grip": [0, 0, 0] }, "sound": "fire.pulse.2.fast", "impactSound": "fire.pulse.b", "beam": true };
const notes$e = { "design": "A gun on a turret or vehicle (slot 0: never carried or picked up). It runs on heat, so a gunner never reloads but has to pace the trigger. The Arc Turret's locked arc (mounts.ts ArcSentrySpec): a hit every 0.1 s while it holds the lock, never a miss, but only after a 0.75 s wind-up and only while it can see you. 50 a second: 100 health is 20 hits, 1.9 s of arc (2.65 s in the open from when it starts charging); a 2 s lock does 100 at most, then it vents 1.25 s." };
const __vite_glob_0_67 = {
  id: id$e,
  code: code$e,
  displayName: displayName$e,
  kind: kind$e,
  slot: slot$e,
  damage: damage$a,
  fireIntervalTicks: fireIntervalTicks$e,
  range: range$a,
  magazine: magazine$e,
  reserveMax: reserveMax$e,
  pickupAmmo: pickupAmmo$e,
  reloadTicks: reloadTicks$e,
  raiseTicks: raiseTicks$b,
  botDesirability: botDesirability$e,
  botRange: botRange$e,
  chain,
  view: view$e,
  notes: notes$e
};
const id$d = "core.sentry_gun";
const code$d = 38;
const displayName$d = "Sentry Gun";
const kind$d = "hitscan";
const slot$d = 0;
const damage$9 = 7;
const spread$7 = 0.03;
const fireIntervalTicks$d = 7;
const range$9 = 40;
const magazine$d = 0;
const reserveMax$d = 0;
const pickupAmmo$d = 0;
const reloadTicks$d = 0;
const raiseTicks$a = 0;
const botDesirability$d = 0;
const botRange$d = [0, 30];
const view$d = { "model": "guns/sentry_turret.glb", "fallback": "turrets/sentry.glb", "viewOffset": [0, 0, 0], "tracer": "#ff6a5a", "hold": { "style": "long", "grip": [0, 0, 0] }, "sound": "fire.launcher" };
const notes$d = { "design": "A gun on a turret or vehicle (slot 0: never carried or picked up). It runs on heat, so a gunner never reloads but has to pace the trigger.", "model": "The owner's Large Sentry Gun (Meshy, owned), the space-kit turret as the fallback." };
const __vite_glob_0_68 = {
  id: id$d,
  code: code$d,
  displayName: displayName$d,
  kind: kind$d,
  slot: slot$d,
  damage: damage$9,
  spread: spread$7,
  fireIntervalTicks: fireIntervalTicks$d,
  range: range$9,
  magazine: magazine$d,
  reserveMax: reserveMax$d,
  pickupAmmo: pickupAmmo$d,
  reloadTicks: reloadTicks$d,
  raiseTicks: raiseTicks$a,
  botDesirability: botDesirability$d,
  botRange: botRange$d,
  view: view$d,
  notes: notes$d
};
const id$c = "core.shotgun";
const code$c = 4;
const displayName$c = "Shotgun";
const category$a = "shotgun";
const kind$c = "hitscan";
const slot$c = 4;
const family$5 = "shotgun";
const damage$8 = 12;
const pellets$1 = 10;
const spread$6 = 0.055;
const fireIntervalTicks$c = 45;
const range$8 = 40;
const magazine$c = 6;
const reserveMax$c = 36;
const pickupAmmo$c = 12;
const reloadTicks$c = 134;
const reload$5 = { "type": "shell", "start": 14, "each": 18, "end": 12 };
const raiseTicks$9 = 16;
const ammo$7 = "shells";
const alt$1 = { "label": "Both barrels", "ammo": "shared", "cost": 2, "fireIntervalTicks": 70, "kind": "hitscan", "damage": 12, "pellets": 16, "spread": 0.11 };
const botDesirability$c = 0.65;
const botRange$c = [0, 9];
const view$c = { "model": "guns/vietnam_shotgun.glb", "held": { "medium": "guns/vietnam_shotgun.medium.glb", "high": "guns/vietnam_shotgun.high.glb" }, "fallback": "weapons/shotgun.glb", "viewOffset": [0.2, -0.2, 0.6], "tracer": "#ffb38a", "cycle": { "sound": "fire.shotgun.pump", "at": 0.3 }, "hold": { "style": "long", "grip": [0, -0.03, -0.205], "support": [0, 0.03, 0.21], "shoulder": [0, -0.035, -0.49] }, "reloadSound": "fire.shotgun.pump", "sound": "fire.shotgun.b", "muzzleAt": [0, 0.076, 0.5] };
const notes$c = { "description": "Makes you close in: one shot kills point-blank, a few pellets reach at middle range.", "range": "Best within 8 m: full damage, 1 body blast. Down to 25 % (4 blasts) by 28 m; reaches 40 m. Body shots count every pellet on the body (hitscan pellets: by distance).", "model": "The owner's own Vietnam Tactical Breaching Shotgun (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; it replaced the 3DModelsCC0 pump shotgun; its under-barrel launcher is only looks. The kit shotgun is the fallback.", "design": "Benchmark shotgun: makes you close in. Ten pellets in a fixed 75 mrad pattern: all of them on a body out to about 5 m (one shot kills), a few at 15 m, a scratch at 25 m (pattern and steep falloff).", "reload": "Shell by shell: each one loaded can be fired straight away." };
const __vite_glob_0_69 = {
  id: id$c,
  code: code$c,
  displayName: displayName$c,
  category: category$a,
  kind: kind$c,
  slot: slot$c,
  family: family$5,
  damage: damage$8,
  pellets: pellets$1,
  spread: spread$6,
  fireIntervalTicks: fireIntervalTicks$c,
  range: range$8,
  magazine: magazine$c,
  reserveMax: reserveMax$c,
  pickupAmmo: pickupAmmo$c,
  reloadTicks: reloadTicks$c,
  reload: reload$5,
  raiseTicks: raiseTicks$9,
  ammo: ammo$7,
  alt: alt$1,
  botDesirability: botDesirability$c,
  botRange: botRange$c,
  view: view$c,
  notes: notes$c
};
const id$b = "core.singularity";
const code$b = 30;
const displayName$b = "Singularity Cannon";
const category$9 = "special";
const kind$b = "projectile";
const slot$b = 8;
const fireMode$4 = "semi";
const fireIntervalTicks$b = 90;
const magazine$b = 1;
const reserveMax$b = 4;
const pickupAmmo$b = 2;
const reloadTicks$b = 110;
const raiseTicks$8 = 34;
const handling$3 = { "move": 0.92, "sprintExit": 12 };
const botDesirability$b = 0.65;
const botRange$b = [8, 30];
const ammo$6 = "cells";
const projectile$3 = { "speed": 13, "gravity": 0, "fuseSeconds": 1.6, "splashRadius": 1, "splashDamage": 0, "splashEdgeDamage": 0, "selfDamageScale": 0, "visual": "vortex", "zone": { "kind": "singularity", "radius": 8, "seconds": 2.4 } };
const view$b = { "model": "guns/singularity_cannon.glb", "held": { "medium": "guns/singularity_cannon.medium.glb", "high": "guns/singularity_cannon.high.glb" }, "viewOffset": [0.27, -0.34, 0.64], "tracer": "#b07aff", "hold": { "style": "long", "grip": [0, -0.1, -0.24], "support": [0, -0.085, 0.14], "shoulder": [0, 0.04, -0.43] }, "fallback": "weapons/singularity.glb", "explosionSound": "fire.vortex.d", "impactSound": "fire.vortex.c", "activeSound": "explosion.alt.8", "muzzleAt": [0, 0.045, 0.425], "sound": "fire.vortex" };
const notes$b = { "description": "A slow orb that opens a small black hole, dragging everyone nearby into it.", "group": "The extended arsenal: every one fires differently. 8: heavy.", "model": "The owner's own Singularity Cannon (Meshy, owned, 2026-11-27; content/guns.json), its purple core lit; sharper copies in your own hands at Medium and High. It replaced the Plasma Blaster (Meshy community). The Quaternius sci-fi sniper is the fallback." };
const __vite_glob_0_70 = {
  id: id$b,
  code: code$b,
  displayName: displayName$b,
  category: category$9,
  kind: kind$b,
  slot: slot$b,
  fireMode: fireMode$4,
  fireIntervalTicks: fireIntervalTicks$b,
  magazine: magazine$b,
  reserveMax: reserveMax$b,
  pickupAmmo: pickupAmmo$b,
  reloadTicks: reloadTicks$b,
  raiseTicks: raiseTicks$8,
  handling: handling$3,
  botDesirability: botDesirability$b,
  botRange: botRange$b,
  ammo: ammo$6,
  projectile: projectile$3,
  view: view$b,
  notes: notes$b
};
const id$a = "core.smg";
const code$a = 7;
const displayName$a = "Submachine Gun";
const category$8 = "smg";
const kind$a = "hitscan";
const slot$a = 7;
const family$4 = "smg";
const damage$7 = 15;
const spread$5 = 6e-3;
const fireIntervalTicks$a = 4;
const range$7 = 100;
const magazine$a = 32;
const reserveMax$a = 192;
const pickupAmmo$a = 64;
const reloadTicks$a = 72;
const reload$4 = { "type": "magazine", "tactical": 54, "empty": 72, "out": 0.3, "in": 0.65 };
const raiseTicks$7 = 12;
const ammo$5 = "light";
const botDesirability$a = 0.6;
const botRange$a = [0, 18];
const view$a = { "model": "guns/mp5k_pdw.glb", "held": { "medium": "guns/mp5k_pdw.medium.glb", "high": "guns/mp5k_pdw.high.glb" }, "fallback": "weapons/smg.glb", "viewOffset": [0.2, -0.2, 0.5], "tracer": "#ffe9a8", "hold": { "style": "long", "grip": [0, -0.015, -0.09], "support": [0, 0, 0.128], "shoulder": [0, 0.05, -0.28] }, "sound": "fire.smg.b", "muzzleAt": [0, 0.065, 0.185] };
const notes$a = { "description": "A fast rate of light rounds, tight for the first few, then wild. Short bursts win.", "range": "Best within 15 m: full damage, 7 body shots. Down to 35 % (20 shots) by 35 m; reaches 100 m. Standard ballistics: by impact speed, the same distances.", "design": "Benchmark C: very high rate of weak rounds, tight for the first few then widening fast, very fast recovery, snappy reload.", "model": "The owner's own MP5K Style PDW (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; it replaced the 3DModelsCC0 Suomi KP. No stock: held a little ahead of the shoulder, the left hand on its front grip. The kit SMG is the fallback." };
const __vite_glob_0_71 = {
  id: id$a,
  code: code$a,
  displayName: displayName$a,
  category: category$8,
  kind: kind$a,
  slot: slot$a,
  family: family$4,
  damage: damage$7,
  spread: spread$5,
  fireIntervalTicks: fireIntervalTicks$a,
  range: range$7,
  magazine: magazine$a,
  reserveMax: reserveMax$a,
  pickupAmmo: pickupAmmo$a,
  reloadTicks: reloadTicks$a,
  reload: reload$4,
  raiseTicks: raiseTicks$7,
  ammo: ammo$5,
  botDesirability: botDesirability$a,
  botRange: botRange$a,
  view: view$a,
  notes: notes$a
};
const id$9 = "core.sniper";
const code$9 = 5;
const displayName$9 = "Sniper Rifle";
const category$7 = "sniper";
const kind$9 = "hitscan";
const slot$9 = 5;
const family$3 = "precision";
const damage$6 = 90;
const fireIntervalTicks$9 = 50;
const range$6 = 1e3;
const magazine$9 = 5;
const reserveMax$9 = 25;
const pickupAmmo$9 = 10;
const reloadTicks$9 = 110;
const reload$3 = { "type": "magazine", "tactical": 90, "empty": 110, "out": 0.3, "in": 0.65 };
const raiseTicks$6 = 30;
const ammo$4 = "sniper";
const headshot = 3;
const botDesirability$9 = 0.6;
const botRange$9 = [18, 120];
const view$9 = { "model": "guns/steyr_ssg69.glb", "muzzleAt": [0, 0.065, 0.565], "held": { "medium": "guns/steyr_ssg69.medium.glb", "high": "guns/steyr_ssg69.high.glb" }, "fallback": "weapons/sniper.glb", "viewOffset": [0.2, -0.2, 0.65], "tracer": "#9ad7ff", "zoomFov": 0.4, "hold": { "style": "long", "grip": [0, -0.02, -0.28], "support": [0, 0.02, 0.12], "shoulder": [0, -0.02, -0.55] } };
const notes$9 = { "description": "Patience, prediction and holdover: one well-placed round, the heavy bullet dropping at range.", "range": "Best within 150 m: full damage, 2 body shots. Down to 90 % (2 shots) by 300 m; reaches 1000 m. Standard ballistics: by impact speed, the same distances.", "design": "Benchmark precision rifle: patience, prediction and holdover. A body shot and anything else kills, a head shot kills outright; the heavy round drops half a metre by 200 m and the next shot wants a settled beat.", "model": "The owner's Steyr SSG 69 Bolt-Action Sniper (Meshy, owned; content/guns.json, 2026-11-28): 1.14 m, held copies a 50,000-triangle cut, the owner's Scope model on its receiver rail (content/optics.json long_scope; aimed through the full-screen scope as before). The gun-pack sniper rifle is the fallback." };
const __vite_glob_0_72 = {
  id: id$9,
  code: code$9,
  displayName: displayName$9,
  category: category$7,
  kind: kind$9,
  slot: slot$9,
  family: family$3,
  damage: damage$6,
  fireIntervalTicks: fireIntervalTicks$9,
  range: range$6,
  magazine: magazine$9,
  reserveMax: reserveMax$9,
  pickupAmmo: pickupAmmo$9,
  reloadTicks: reloadTicks$9,
  reload: reload$3,
  raiseTicks: raiseTicks$6,
  ammo: ammo$4,
  headshot,
  botDesirability: botDesirability$9,
  botRange: botRange$9,
  view: view$9,
  notes: notes$9
};
const id$8 = "core.space_shield";
const code$8 = 66;
const displayName$8 = "Space Shield";
const category$6 = "melee";
const hidden = true;
const kind$8 = "melee";
const slot$8 = 1;
const fireMode$3 = "semi";
const damage$5 = 30;
const fireIntervalTicks$8 = 36;
const range$5 = 2.1;
const magazine$8 = 0;
const reserveMax$8 = 0;
const pickupAmmo$8 = 0;
const reloadTicks$8 = 0;
const raiseTicks$5 = 16;
const knockback$1 = 8;
const guard$1 = { "block": 0.8, "arc": 120, "size": [0.74, 0.45], "health": 300, "blast": 2 };
const offhand$1 = true;
const handling$2 = { "move": 0.92 };
const botDesirability$8 = 0.3;
const botRange$8 = [0, 2];
const view$8 = { "model": "guns/space_shield.glb", "held": { "medium": "guns/space_shield.medium.glb", "high": "guns/space_shield.high.glb" }, "fallback": "weapons/knife.glb", "viewOffset": [0.76, -0.47, 0.74], "tracer": "#ffd36b", "sound": "fire.knife", "hold": { "style": "melee", "grip": [0, 0, -0.07] } };
const notes$8 = { "design": "Hold it up and walk in: a hit shape 0.74 × 0.45 m on the left arm; what meets its face loses 80 % (blasts and hits from the side or behind get through), raised on the second trigger in front of chest and face. A bash for 30 that shoves (8 m/s). You move a little slower (0.92). Switch to a gun to shoot back.", "model": "The Meshy community space shield (CC0; weapons intake of 2026-11-18), 0.74 m wide, its handle toward you; the knife is the fallback." };
const __vite_glob_0_73 = {
  id: id$8,
  code: code$8,
  displayName: displayName$8,
  category: category$6,
  hidden,
  kind: kind$8,
  slot: slot$8,
  fireMode: fireMode$3,
  damage: damage$5,
  fireIntervalTicks: fireIntervalTicks$8,
  range: range$5,
  magazine: magazine$8,
  reserveMax: reserveMax$8,
  pickupAmmo: pickupAmmo$8,
  reloadTicks: reloadTicks$8,
  raiseTicks: raiseTicks$5,
  knockback: knockback$1,
  guard: guard$1,
  offhand: offhand$1,
  handling: handling$2,
  botDesirability: botDesirability$8,
  botRange: botRange$8,
  view: view$8,
  notes: notes$8
};
const id$7 = "core.spear";
const code$7 = 42;
const displayName$7 = "Spear";
const category$5 = "melee";
const kind$7 = "melee";
const slot$7 = 1;
const withShield = true;
const fireMode$2 = "semi";
const damage$4 = 60;
const fireIntervalTicks$7 = 30;
const range$4 = 2.9;
const magazine$7 = 1;
const reserveMax$7 = 0;
const pickupAmmo$7 = 0;
const reloadTicks$7 = 0;
const raiseTicks$4 = 12;
const alt = { "label": "Throw", "ammo": "shared", "cost": 1, "fireIntervalTicks": 30, "kind": "projectile", "projectile": { "speed": 30, "gravity": 9, "fuseSeconds": 90, "splashRadius": 0, "splashDamage": 0, "splashEdgeDamage": 0, "selfDamageScale": 0, "visual": "spear", "impactDamage": 250, "sticky": "world", "retrievable": true } };
const botDesirability$7 = 0.6;
const botRange$7 = [0, 2.8];
const view$7 = { "model": "guns/obsidian_spear.glb", "held": { "medium": "guns/obsidian_spear.medium.glb", "high": "guns/obsidian_spear.high.glb" }, "fallback": "procedural/spear", "viewOffset": [0.28, -0.24, 0.65], "modelScale3p": [0.45, 0.45, 0.95], "tracer": "#c8a46a", "sound": "weapon.swing.3", "hold": { "style": "melee", "grip": [0, 0, -0.35], "support": [0, 0, 0.07] }, "impactSound": "impact.melee.11", "reloadSound": "pickup.armor" };
const notes$7 = { "description": "Poke with it at long reach, or throw it for a one-hit kill and go pick it up.", "design": "Two ways to use it (owner, 2026-11-18): fire pokes (60, a long 2.9 m reach, two to a body) and you keep the spear; right mouse throws it, one hit kills, and it sticks where it lands until someone picks it up, back into their hands ready to poke or throw. With no spear in hand there is nothing to poke with.", "model": 'The owner\'s Mesoamerican Obsidian Spear (Meshy, owned; content/guns.json, 2026-11-28): 2 m long and centred, held copies a 40,000-triangle cut, held a third of the way back on the plain shaft and thrown and stuck as the same model; the boxes-in-code spear (same length and grip) as the fallback. Its shaft is 6.5 cm thick as built: everywhere but first person (in a hand, Character Select, a pickup, thrown) it is drawn 0.45 as thick and 0.95 as long (`modelScale3p`: 1.9 m, a 3 cm shaft; owner 2026-12-04: "far too large"), first person as tuned.' };
const __vite_glob_0_74 = {
  id: id$7,
  code: code$7,
  displayName: displayName$7,
  category: category$5,
  kind: kind$7,
  slot: slot$7,
  withShield,
  fireMode: fireMode$2,
  damage: damage$4,
  fireIntervalTicks: fireIntervalTicks$7,
  range: range$4,
  magazine: magazine$7,
  reserveMax: reserveMax$7,
  pickupAmmo: pickupAmmo$7,
  reloadTicks: reloadTicks$7,
  raiseTicks: raiseTicks$4,
  alt,
  botDesirability: botDesirability$7,
  botRange: botRange$7,
  view: view$7,
  notes: notes$7
};
const id$6 = "core.speeder_guns";
const code$6 = 37;
const displayName$6 = "Speeder Blasters";
const kind$6 = "projectile";
const slot$6 = 0;
const spread$4 = 0.02;
const fireIntervalTicks$6 = 7;
const magazine$6 = 0;
const reserveMax$6 = 0;
const pickupAmmo$6 = 0;
const reloadTicks$6 = 0;
const raiseTicks$3 = 0;
const botDesirability$6 = 0;
const botRange$6 = [0, 60];
const heat$1 = { "perShot": 0.05, "coolPerTick": 0.01 };
const projectile$2 = { "speed": 70, "gravity": 0, "fuseSeconds": 1.5, "splashRadius": 1.5, "splashDamage": 16, "splashEdgeDamage": 8, "selfDamageScale": 0, "visual": "plasma", "impactDamage": 10 };
const view$6 = { "model": "vehicles/speeder.glb", "viewOffset": [0, -0.6, 1.4], "tracer": "#7dffb0", "hold": { "style": "long", "grip": [0, 0, 0] }, "sound": "fire.launcher.b" };
const notes$6 = { "design": "A gun on a turret or vehicle (slot 0: never carried or picked up). It runs on heat, so a gunner never reloads but has to pace the trigger." };
const __vite_glob_0_75 = {
  id: id$6,
  code: code$6,
  displayName: displayName$6,
  kind: kind$6,
  slot: slot$6,
  spread: spread$4,
  fireIntervalTicks: fireIntervalTicks$6,
  magazine: magazine$6,
  reserveMax: reserveMax$6,
  pickupAmmo: pickupAmmo$6,
  reloadTicks: reloadTicks$6,
  raiseTicks: raiseTicks$3,
  botDesirability: botDesirability$6,
  botRange: botRange$6,
  heat: heat$1,
  projectile: projectile$2,
  view: view$6,
  notes: notes$6
};
const id$5 = "core.squad_rifle";
const code$5 = 81;
const displayName$5 = "Squad Rifle";
const category$4 = "rifle";
const kind$5 = "hitscan";
const slot$5 = 3;
const family$2 = "rifle";
const damage$3 = 26;
const spread$3 = 15e-4;
const fireIntervalTicks$5 = 7;
const range$3 = 500;
const magazine$5 = 20;
const reserveMax$5 = 120;
const pickupAmmo$5 = 60;
const reloadTicks$5 = 108;
const reload$2 = { "type": "magazine", "tactical": 84, "empty": 108, "out": 0.3, "in": 0.7 };
const ammo$3 = "rifle";
const botDesirability$5 = 0.7;
const botRange$5 = [4, 35];
const view$5 = { "model": "guns/squad_rifle.glb", "held": { "medium": "guns/squad_rifle.medium.glb", "high": "guns/squad_rifle.high.glb" }, "fallback": "weapons/rifle.glb", "viewOffset": [0.22, -0.24, 0.66], "tracer": "#ffd36b", "hold": { "style": "long", "grip": [0, 0.01, -0.25], "support": [0, 0.02, 0.15], "shoulder": [0, -0.01, -0.59] }, "sound": "fire.rifle.ak74", "muzzleAt": [0, 0.07, 0.595] };
const notes$5 = { "description": "A WW2 squad automatic rifle: heavy rounds at a steady rate, twenty to a magazine, a bipod under the barrel.", "model": "The owner's own WW2 Squad Automatic Rifle (Meshy, owned, 2026-11-27; content/guns.json), sharper copies in your own hands at Medium and High; the rifle's kit model is the fallback.", "design": "Owner, 2026-11-27: a new gun on the rifle family's rules (docs/WEAPONS_INTAKE_1127.md); its numbers a step off the Assault Rifle's." };
const __vite_glob_0_76 = {
  id: id$5,
  code: code$5,
  displayName: displayName$5,
  category: category$4,
  kind: kind$5,
  slot: slot$5,
  family: family$2,
  damage: damage$3,
  spread: spread$3,
  fireIntervalTicks: fireIntervalTicks$5,
  range: range$3,
  magazine: magazine$5,
  reserveMax: reserveMax$5,
  pickupAmmo: pickupAmmo$5,
  reloadTicks: reloadTicks$5,
  reload: reload$2,
  ammo: ammo$3,
  botDesirability: botDesirability$5,
  botRange: botRange$5,
  view: view$5,
  notes: notes$5
};
const id$4 = "core.swarm";
const code$4 = 28;
const displayName$4 = "Swarm Launcher";
const category$3 = "explosive";
const kind$4 = "projectile";
const slot$4 = 8;
const pellets = 4;
const spread$2 = 0.14;
const fireIntervalTicks$4 = 70;
const magazine$4 = 4;
const reserveMax$4 = 12;
const pickupAmmo$4 = 4;
const reloadTicks$4 = 100;
const raiseTicks$2 = 30;
const handling$1 = { "move": 0.92, "sprintExit": 12 };
const botDesirability$4 = 0.78;
const botRange$4 = [8, 45];
const vehicleDamage = 2;
const ammo$2 = "explosive";
const projectile$1 = { "speed": 20, "gravity": 0, "fuseSeconds": 4, "splashRadius": 2.6, "splashDamage": 40, "splashEdgeDamage": 8, "selfDamageScale": 0.5, "visual": "swarm", "impactDamage": 10, "homing": { "turnRate": 2.6, "range": 45 } };
const view$4 = { "model": "guns/swarm_launcher.glb", "held": { "medium": "guns/swarm_launcher.medium.glb", "high": "guns/swarm_launcher.high.glb" }, "fallback": "weapons/swarm.glb", "viewOffset": [0.22, -0.26, 0.62], "tracer": "#ffb347", "hold": { "style": "long", "grip": [0, -0.07, -0.165], "support": [0, -0.09, 0.29], "shoulder": [0, 0.11, -0.45] }, "muzzleAt": [0, 0.08, 0.47], "sound": "fire.swarm.d" };
const notes$4 = { "description": "A volley of small rockets that home in on their target.", "model": "The owner's Micro-Missile Swarm Launcher (Meshy, owned; content/guns.json, 2026-11-28): 0.95 m, held copies a 60,000-triangle cut, its cyan lights lit (glow). The kit swarm launcher is the fallback.", "vehicleDamage": "Rockets hurt vehicles (owner, 2026-11-08): twice what they do to anyone else, impact and blast, before a vehicle's armour (the Tank's blasts 1.25). Against the Tank: a side hit 2 x (impact + full splash) x 1.25, so a Rocket Launcher's 160 is 400 (3 to kill it, 4 at an angle; was 6), a Guided Rocket's 165 is 412 (3). Players take the same as before.", "group": "The extended arsenal: every one fires differently. 8: heavy." };
const __vite_glob_0_77 = {
  id: id$4,
  code: code$4,
  displayName: displayName$4,
  category: category$3,
  kind: kind$4,
  slot: slot$4,
  pellets,
  spread: spread$2,
  fireIntervalTicks: fireIntervalTicks$4,
  magazine: magazine$4,
  reserveMax: reserveMax$4,
  pickupAmmo: pickupAmmo$4,
  reloadTicks: reloadTicks$4,
  raiseTicks: raiseTicks$2,
  handling: handling$1,
  botDesirability: botDesirability$4,
  botRange: botRange$4,
  vehicleDamage,
  ammo: ammo$2,
  projectile: projectile$1,
  view: view$4,
  notes: notes$4
};
const id$3 = "core.tank_cannon";
const code$3 = 36;
const displayName$3 = "Tank Cannon";
const kind$3 = "projectile";
const slot$3 = 0;
const fireIntervalTicks$3 = 80;
const magazine$3 = 0;
const reserveMax$3 = 0;
const pickupAmmo$3 = 0;
const reloadTicks$3 = 0;
const raiseTicks$1 = 0;
const botDesirability$3 = 0;
const botRange$3 = [0, 90];
const heat = { "perShot": 0.25, "coolPerTick": 4e-3 };
const projectile = { "speed": 60, "gravity": 4, "fuseSeconds": 4, "splashRadius": 6, "splashDamage": 150, "splashEdgeDamage": 25, "selfDamageScale": 0.6, "visual": "rocket", "impactDamage": 60 };
const view$3 = { "model": "vehicles/tank.glb", "viewOffset": [0, -0.9, 1.6], "tracer": "#ffd27a", "hold": { "style": "long", "grip": [0, 0, 0] }, "sound": "fire.rockets" };
const notes$3 = { "design": "A gun on a turret or vehicle (slot 0: never carried or picked up). It runs on heat, so a gunner never reloads but has to pace the trigger." };
const __vite_glob_0_78 = {
  id: id$3,
  code: code$3,
  displayName: displayName$3,
  kind: kind$3,
  slot: slot$3,
  fireIntervalTicks: fireIntervalTicks$3,
  magazine: magazine$3,
  reserveMax: reserveMax$3,
  pickupAmmo: pickupAmmo$3,
  reloadTicks: reloadTicks$3,
  raiseTicks: raiseTicks$1,
  botDesirability: botDesirability$3,
  botRange: botRange$3,
  heat,
  projectile,
  view: view$3,
  notes: notes$3
};
const id$2 = "core.twin_rifle";
const code$2 = 51;
const displayName$2 = "Twin-Shot Rifle";
const category$2 = "rifle";
const kind$2 = "hitscan";
const slot$2 = 3;
const family$1 = "rifle";
const fireMode$1 = "burst";
const damage$2 = 24;
const spread$1 = 12e-4;
const fireIntervalTicks$2 = 18;
const range$2 = 300;
const magazine$2 = 30;
const reserveMax$2 = 150;
const pickupAmmo$2 = 60;
const reloadTicks$2 = 100;
const reload$1 = { "type": "magazine", "tactical": 80, "empty": 100, "out": 0.3, "in": 0.7 };
const ammo$1 = "rifle";
const burst = { "count": 2, "intervalTicks": 3 };
const falloff = { "start": 25, "end": 70, "min": 0.6, "curve": "smooth" };
const kick$1 = { "pitch": [6e-3, 0.022], "yaw": [4e-3, -6e-3], "variance": 2e-3 };
const botDesirability$2 = 0.66;
const botRange$2 = [5, 40];
const view$2 = { "model": "guns/scoped_tactical.glb", "held": { "medium": "guns/scoped_tactical.medium.glb", "high": "guns/scoped_tactical.high.glb" }, "fallback": "weapons/burst_rifle.glb", "viewOffset": [0.2, -0.2, 0.52], "tracer": "#ffd36b", "hold": { "style": "long", "grip": [0, -0.04, -0.175], "support": [0, 0.02, 0.17], "shoulder": [0, 0.03, -0.38] }, "muzzleAt": [0, 0.045, 0.39], "sound": "fire.rifle.3" };
const notes$2 = { "description": "Every pull is a double tap: two rounds close together. Land both.", "design": "Every pull is a double tap: two rounds 3 ticks apart (the second jumps up), then 15 ticks to the next pull. Two pulls and a round kill a body (0.6 s); two head hits in one pull. Rewards a steady first round and the timing of the next pull, not holding the trigger.", "model": "The Meshy community Scoped Tactical Rifle (CC0); its red dot is a plain sight for now (the sights pass fits it). The kit burst rifle is the fallback." };
const __vite_glob_0_79 = {
  id: id$2,
  code: code$2,
  displayName: displayName$2,
  category: category$2,
  kind: kind$2,
  slot: slot$2,
  family: family$1,
  fireMode: fireMode$1,
  damage: damage$2,
  spread: spread$1,
  fireIntervalTicks: fireIntervalTicks$2,
  range: range$2,
  magazine: magazine$2,
  reserveMax: reserveMax$2,
  pickupAmmo: pickupAmmo$2,
  reloadTicks: reloadTicks$2,
  reload: reload$1,
  ammo: ammo$1,
  burst,
  falloff,
  kick: kick$1,
  botDesirability: botDesirability$2,
  botRange: botRange$2,
  view: view$2,
  notes: notes$2
};
const id$1 = "core.woodland_smg";
const code$1 = 53;
const displayName$1 = "Woodland SMG";
const category$1 = "smg";
const kind$1 = "hitscan";
const slot$1 = 7;
const family = "smg";
const damage$1 = 22;
const spread = 6e-3;
const fireIntervalTicks$1 = 7;
const range$1 = 150;
const magazine$1 = 25;
const reserveMax$1 = 150;
const pickupAmmo$1 = 50;
const reloadTicks$1 = 84;
const reload = { "type": "magazine", "tactical": 66, "empty": 84, "out": 0.3, "in": 0.7 };
const ammo = "light";
const kick = { "pitch": [9e-3, 0.011, 0.013, 0.015], "yaw": [2e-3, 4e-3, -3e-3, -5e-3] };
const botDesirability$1 = 0.6;
const botRange$1 = [2, 20];
const view$1 = { "model": "guns/wooden_smg.glb", "held": { "medium": "guns/wooden_smg.medium.glb", "high": "guns/wooden_smg.high.glb" }, "fallback": "weapons/smg.glb", "viewOffset": [0.2, -0.2, 0.5], "tracer": "#ffe9a8", "hold": { "style": "long", "grip": [0, -0.03, -0.29], "support": [0, 0.035, 0.13], "shoulder": [0, 0.05, -0.36] }, "muzzleAt": [0, 0.04, 0.37], "sound": "fire.heavy.b" };
const notes$1 = { "description": "The heavy SMG: slower and harder-hitting, each round kicking higher. Pull it down and it wins.", "design": "The heavy SMG: slow (514 rpm) and hard-hitting (22 a round, five to a body, 0.47 s), each round kicking higher than the last. Pull it down and it wins close fights; spray and it climbs off the target.", "model": "The Meshy community Wooden SMG Design (CC0), held by its rear grip with the top of the receiver at the shoulder; the kit SMG is the fallback." };
const __vite_glob_0_80 = {
  id: id$1,
  code: code$1,
  displayName: displayName$1,
  category: category$1,
  kind: kind$1,
  slot: slot$1,
  family,
  damage: damage$1,
  spread,
  fireIntervalTicks: fireIntervalTicks$1,
  range: range$1,
  magazine: magazine$1,
  reserveMax: reserveMax$1,
  pickupAmmo: pickupAmmo$1,
  reloadTicks: reloadTicks$1,
  reload,
  ammo,
  kick,
  botDesirability: botDesirability$1,
  botRange: botRange$1,
  view: view$1,
  notes: notes$1
};
const id = "core.zulu_shield";
const code = 70;
const displayName = "Zulu Shield";
const category = "melee";
const kind = "melee";
const slot = 1;
const fireMode = "semi";
const damage = 25;
const fireIntervalTicks = 36;
const range = 2.1;
const magazine = 0;
const reserveMax = 0;
const pickupAmmo = 0;
const reloadTicks = 0;
const raiseTicks = 16;
const knockback = 7;
const guard = { "block": 0.65, "arc": 120, "size": [0.55, 1.45], "health": 250, "blast": 2 };
const offhand = true;
const handling = { "move": 0.95 };
const botDesirability = 0.3;
const botRange = [0, 2];
const view = { "model": "guns/zulu_shield.glb", "held": { "medium": "guns/zulu_shield.medium.glb", "high": "guns/zulu_shield.high.glb" }, "fallback": "weapons/knife.glb", "viewOffset": [0.68, -0.76, 0.72], "modelScale": [1.46, 1.38, 1.38], "tracer": "#e8e0d0", "sound": "fire.knife", "faceFlip": true, "hold": { "style": "melee", "grip": [0, 0, -0.056] } };
const notes = { "description": "A tall cowhide war shield: light, it turns blows from the front and lets you keep moving.", "design": "A tall cowhide isihlangu, 0.55 × 1.45 m (its foot on the ground, it reaches the chin; owner 2026-12-04), as a hit shape on the left arm: what meets its face, or a blast in front of it, loses 65 % (the least of the shields; side and behind get through); 250 health, worn by what it stops, it breaks at none. A bash for 25 that shoves (7 m/s); you move nearly at full speed (0.95). Pairs with the Spear (which keeps its throw on the second trigger, so the shield stays at the side).", "model": "The Meshy community Zulu Ishlangu Shield (CC0; owner's Drive, 2026-11-28), 1.05 × 0.375 m as built, drawn 1.45 × 0.55 m (`modelScale`); drawn turned half round (`faceFlip`; owner 2026-12-04): its stick and cross-bindings toward the holder, the plain hide to the enemy, the left fist round the stick at the middle (the hold's grip, in the turned frame); the knife is the fallback." };
const __vite_glob_0_81 = {
  id,
  code,
  displayName,
  category,
  kind,
  slot,
  fireMode,
  damage,
  fireIntervalTicks,
  range,
  magazine,
  reserveMax,
  pickupAmmo,
  reloadTicks,
  raiseTicks,
  knockback,
  guard,
  offhand,
  handling,
  botDesirability,
  botRange,
  view,
  notes
};
export {
  __vite_glob_0_28 as $,
  __vite_glob_0_54 as A,
  __vite_glob_0_53 as B,
  __vite_glob_0_52 as C,
  __vite_glob_0_51 as D,
  __vite_glob_0_50 as E,
  __vite_glob_0_49 as F,
  __vite_glob_0_48 as G,
  __vite_glob_0_47 as H,
  __vite_glob_0_46 as I,
  __vite_glob_0_45 as J,
  __vite_glob_0_44 as K,
  __vite_glob_0_43 as L,
  __vite_glob_0_42 as M,
  __vite_glob_0_41 as N,
  __vite_glob_0_40 as O,
  __vite_glob_0_39 as P,
  __vite_glob_0_38 as Q,
  __vite_glob_0_37 as R,
  __vite_glob_0_36 as S,
  __vite_glob_0_35 as T,
  __vite_glob_0_34 as U,
  __vite_glob_0_33 as V,
  __vite_glob_0_32 as W,
  __vite_glob_0_31 as X,
  __vite_glob_0_30 as Y,
  __vite_glob_0_29 as Z,
  __vite_glob_0_81 as _,
  __vite_glob_0_80 as a,
  __vite_glob_0_27 as a0,
  __vite_glob_0_26 as a1,
  __vite_glob_0_25 as a2,
  __vite_glob_0_24 as a3,
  __vite_glob_0_23 as a4,
  __vite_glob_0_22 as a5,
  __vite_glob_0_21 as a6,
  __vite_glob_0_20 as a7,
  __vite_glob_0_19 as a8,
  __vite_glob_0_18 as a9,
  __vite_glob_0_17 as aa,
  __vite_glob_0_16 as ab,
  __vite_glob_0_15 as ac,
  __vite_glob_0_14 as ad,
  __vite_glob_0_13 as ae,
  __vite_glob_0_12 as af,
  __vite_glob_0_11 as ag,
  __vite_glob_0_10 as ah,
  __vite_glob_0_9 as ai,
  __vite_glob_0_8 as aj,
  __vite_glob_0_7 as ak,
  __vite_glob_0_6 as al,
  __vite_glob_0_5 as am,
  __vite_glob_0_4 as an,
  __vite_glob_0_3 as ao,
  __vite_glob_0_2 as ap,
  __vite_glob_0_1 as aq,
  __vite_glob_0_0 as ar,
  __vite_glob_0_79 as b,
  __vite_glob_0_78 as c,
  __vite_glob_0_77 as d,
  __vite_glob_0_76 as e,
  __vite_glob_0_75 as f,
  __vite_glob_0_74 as g,
  __vite_glob_0_73 as h,
  __vite_glob_0_72 as i,
  __vite_glob_0_71 as j,
  __vite_glob_0_70 as k,
  __vite_glob_0_69 as l,
  __vite_glob_0_68 as m,
  __vite_glob_0_67 as n,
  __vite_glob_0_66 as o,
  __vite_glob_0_65 as p,
  __vite_glob_0_64 as q,
  __vite_glob_0_63 as r,
  __vite_glob_0_62 as s,
  __vite_glob_0_61 as t,
  __vite_glob_0_60 as u,
  __vite_glob_0_59 as v,
  __vite_glob_0_58 as w,
  __vite_glob_0_57 as x,
  __vite_glob_0_56 as y,
  __vite_glob_0_55 as z
};
