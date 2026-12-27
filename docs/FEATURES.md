# What's in the game (inventory, 29 Oct 2026)

Everything players can use, checked against the code, and what exists but isn't reachable yet.

"Maps" counts placements in `maps/*.json`, retired maps included. Retired maps (`shared/src/map/retired.ts`) still ship but no menu offers them. They are phase0_arena, m3_vault, m4_outpost, sky_islands, creature_lab, dead_reel, pharaohs_reach, skyward and sandsweep. Citadel joined them on 2026-11-24 (owner): a saved Match Setup that names a retired map plays Sandgate instead, with a line saying so.

**Training maps** (`TRAINING_MAPS` in the same file; owner, 2026-11-24: "its just training and testing"): the Training Range. No map list, category, featured list, Quick Play, vote, rotation, playlist, host page or launcher, or online listing offers it, and it has no modes to pick. **Armory → Test my loadout** (the Armory's header; on Profile → Favourite loadout as Test weapons until 2026-11-28, owner: "it should be in a different location"; Profile's loadout now has a **Weapons** button into the Armory) opens it alone, offline: your favourite class's loadout (the class screen can swap it), every other gun on the range's racks, your optic picks, no bots, no score or clock, nothing counted in your career. Esc opens the pause menu and Esc again (its "◀ Armory", controller B) or "Back to the Armory" comes back to the Armory, Test my loadout focused (Enter or controller A goes again), on the weapon you held last; a phone uses the II button. The tutorial plays on it too. `isUnlistedMap` (retired or training) is the filter every list uses.

**The Practice range** (`maps/practice_range.json`, a training map; owner, 2026-11-19: "a quiet map to try every weapon, the scopes and slide and peek, with targets at marked distances"): **Quick Play → Practice range** (the panel's foot, beside the tutorial; `?range=practice` from the URL) opens it alone, offline, like Test my loadout, and the pause menu's "◀ Menu" or "Leave the range" goes back to the menu. Behind the firing line every weapon waits on eight racks, one per kind, each row signed (they come back a second after you take one, and the host's Mix up leaves them as placed); ammo, grenades, armour and health at the line's ends. Downrange, steel silhouettes at 10, 25, 50, 75, 100, 150 and 200 m (staggered so none hides another), each under a sign with its distance; five plates at 15 m; a silhouette at 20 m that stays up for sprays; a peek wall with a target behind either edge (Q / E); and a slide lane with low cover at its end and a target past it. The targets are MapMaker's Practice Targets (docs/MAPMAKER_SCENARIO.md, "Practice Targets"): each of your hits reads out the zone, your distance, what that round would do to a player there and how many such hits down a fresh one ("Head · 42 m · 96 · 2 hits to down"). Built in MapMaker only.

**The ranges' weapon picker and the lean range** (owner, 2026-11-28: "I really dislike having to load into the level just to test it… give them the weapon picker… not running code that is unnecessary"; docs/ARSENAL.md, "In the range: the weapon picker"): on the Practice range and Test my loadout, **P** (controller View, a phone's **Guns** button) opens every Armory weapon by category, favourites first; a pick is in your hands at once and each life, no reload of the map; Q / E (LB / RB) in it and [ / ] in play step to the previous or next weapon; Esc closes it. From the Armory (Try it in the range, Test my loadout), "Back to the Armory" lands on the weapon you held last. Played alone, the range is a lean match (docs/PERF_96.md, "The lean range"; `?perfoff=rangelean` plays it as any match): no navmesh unless something asks for one, no bot tick, no countdown, and only the guns you hold at once warmed before the start (the racks' others warm out of sight after it); everything a shot does (recoil, spread, ballistics, the targets' read-outs, sights, sounds, flashes, impacts, reloads) is as in any match.

**Ways a player gets a weapon:**
- the mode's starting weapons (`sim/rules.ts`);
- a class loadout (`sim/classes.ts`);
- a map pickup;
- a weapon dropped by the fallen (rule "Drop weapon on death", default on: `sim/drops.ts`);
- the "Spears only" / "Discs only" rule.

MapMaker's pickup palette lists every item, so **anything below can be placed in a custom map**.

## Weapons (`content/weapons/*.json`, behaviour in `shared/src/sim/weapons.ts`)

| Weapon | Kind | Slot | Players get it from | Notes |
|---|---|---|---|---|
| Knife | melee | 1 | every loadout except Discs | |
| Pistol | hitscan | 2 | default loadout; Breacher, Mechanic | no pickup item |
| Assault Rifle | hitscan | 3 | Co-op/Zombies/Bomb/Hostage loadout; 109 pickups | alt: underbarrel grenade |
| Shotgun | hitscan | 4 | 112 pickups; Rocketeer, Torch, Bulwark, Mechanic | alt: both barrels |
| Sniper Rifle | hitscan | 5 | 73 pickups | 3× headshot |
| Grenade Launcher | projectile | 6 | 59 pickups; Breacher | |
| Submachine Gun | hitscan | 7 | 114 pickups; Marksman | |
| Rocket Launcher | projectile | 8 | 64 pickups | |
| Plasma Rifle | projectile | 9 | 27 pickups | alt: charged orb |
| Burst Rifle | hitscan, 3-round | 3 | 69 pickups | |
| Marksman Rifle | hitscan | 3 | 57 pickups | zoom |
| Auto Shotgun | hitscan | 4 | 41 pickups | |
| Spin Gun (LMG) | hitscan, spin-up | 7 | 43 pickups; Bulwark | |
| Railgun | beam, charge | 5 | 30 pickups; Marksman | pierces 3 |
| Hand Cannon | hitscan | 2 | 19 pickups; Shade | |
| Sawed-Off | hitscan | 4 | 19 pickups; Runner | |
| Machine Pistol | hitscan | 2 | 9 pickups; Runner | |
| Laser Rifle | beam, heat | 3 | 7 pickups | no ammo, overheats |
| Gilded Pistol | hitscan | 2 | 6 pickups | 999 damage, 1 round |
| Spear | thrown, retrievable | 1 | Spears-only rule; 6 pickups | one-hit kill; fetch it back |
| Nailgun | projectile | 7 | 4 pickups; Medic | |
| Disc Launcher | projectile | 6 | 4 pickups (frost_basin) | |
| Arena Disc | disc | 6 | Disc Arena / Discs-only rule | shoves, never hurts; picked up like ammo |
| Flare Gun | sticky projectile | 2 | 2 pickups (cinder_foundry) | fire zone |
| Goo Gun | projectile | 6 | 2 pickups (cinder_foundry) | slow zone |
| Oil Slicker | projectile | 6 | 2 pickups; Torch | oil zone, alt: igniter |
| Freeze Ray | beam (alt: freeze blast) | 9 | 2 pickups (cinder_foundry, serene_city) | chill, then freeze; the blast holds them in ice 3 s |
| Revolver | hitscan | 2 | 1 pickup (training_range) | |
| Pulse Pistol | beam | 2 | 1 pickup (ironhold_prison) | |
| Flak Cannon | bouncing shards | 4 | 1 pickup (reactor) | |
| Grapple Hook | tool | 1 | 1 pickup (serpent_gorge) | |
| Builder | tool | 1 | Fort Wars build phase | places fort pieces |
| Blast Rockets | projectile | 8 | Rocketeer class only | rocket jumps |
| Medi-Beam | heal beam | 1 | Medic class only | |
| **Medkit** | heal | 1 | **MapMaker only** | |
| **Acid Blaster** | bouncing projectile | 6 | **MapMaker only** | toxic zone |
| **Swarm Launcher** | homing | 8 | **MapMaker only** | |
| **Guided Rocket** | guided | 8 | **MapMaker only** | |
| **Arc Caster** | chain lightning | 9 | **MapMaker only** | |
| **Singularity Cannon** | projectile | 8 | **only on a retired map** | pulls players in |

**Vehicle and turret guns** (never carried):
- Mounted MG
- Mounted Rockets
- Tank Cannon
- Speeder Blasters
- Sentry Gun (also the Mechanic's sentry)
- Arc Turret (the arc sentry's locked arc: docs/VEHICLES.md, "Arc Turret")

### Weapon Manager (the owner's, `?mode=weapons` → Manage)
An owner and team tool on the weapon tuning page (`?mode=weapons&view=manage`; client `tools/weaponManager.ts`, loaded only when opened, never in the menu's bundle). It changes nothing in the game by itself: it makes a change file, and a session applies it in the repo.

**What it shows**, for every weapon: its picture, name, category and family, description (`notes.description` in its content file; the design note shows in grey where there is none yet), stats, sounds and weapon sets. Filters: All, Edited, Hidden; a search box. One column on a phone.

**What the owner can do** (Edit on any weapon):
1. **Rename** it (its display name; a name another weapon has is refused).
2. **Hide** it, and **Unhide** with one click. A hidden weapon leaves random pickups and the host's mix-up, weapon sets' lists (Mixed bag's "all" too), class loadouts (a class never loses all its weapons), Roulette's signatures (the plain signature or the rifle instead) and MapMaker's palette. **A map that places it still spawns it there**, as placed (in a weapon set with its own list, a placed pickup swaps like any weapon outside the set), and MapMaker's inspector marks it "Hidden". The base kit can't be hidden: a mode's starting weapons, a set's spawn and sniper guns, the rifle (Roulette's fallback); the page says why.
3. **Pick its sounds**: fire, alt-fire (weapons with a second-trigger shot) and reload, from the game's own sound library (`content/sounds.json`, in content provenance), with ▶ to hear each. No uploads. Also (owner, 2026-11-24) **Explosion** (only a weapon that fires something that blows up: played in place of the shared `explosion`, the debris still under it; `view.explosionSound`) and **Impact sound** (its own hit sound, layered on the struck surface's own; `view.impactSound`). Both are none until picked, so nothing changes until the owner picks one; "None" in the picker takes one away. **Throwables** (listed after the weapons) pick their Explosion the same way (`explosionSound` in `content/throwables.json`; the change file's `throwables` block).
4. **Edit** its category, description and weapon sets (the sets with a list: Military, Sci-fi, Medieval, Chaos; a set's spawn and sniper guns stay).
5. **Edit its stats** as the data has them: damage, pellets, fire interval, magazine, reserve, reload times, draw, range, falloff, headshot, spread, bullet or projectile speed, splash, move speed, sprint to fire, and recoil (a multiplier on every round's kick). Each value stays within its range (`STAT_FIELDS` in `tools/content/weapon-edits-format.mjs`); the game's value shows beside each edited one; the live comparison (stat bars, recoil path, spread cones, damage and time to kill) draws the game's weapon and the edit side by side.
6. **Choose its ballistics** (owner, 2026-11-27; guns that fire rounds): its **Round** is its family's (as now), one of the families' own round profiles (pistol, revolver, machine pistol, SMG, rifle, battle rifle, marksman, precision, LMG: speed, drag, drop, punch through cover, tracers; written into its file as that profile's numbers, a bullet speed edit on top) or hitscan (`ballistic: null`). A beam has no round. Its **Impact look** is the struck surface's own (hole, sparks, dust) or one of the looks projectiles already land with (energy scorch orange or cyan, nail, shard, disc, arrow, stinger dart, spear, slime, frost; `view.impact`, drawn by client `game/projectileLand.ts`, each calm under Reduce flashing as it is there). Only the game's own profiles and looks are offered: a blast on impact would be a new mechanic, not a look. The live comparison flies the chosen round; hitscan takes the bullet speed off the stats. The change file's `ballistics: { round, impact }`.
7. **Add a note** or suggestion ("make this louder", "needs a scope") for the team.
8. **Reset** a weapon, or everything, to how it is in the game.

**Character loadouts** (owner, 2026-11-28; after the throwables): every character with a thematic loadout (docs/CHARACTERS.md, "Thematic loadouts"), a card each; a card opens up to four picks of hand-held weapons, the last in hand, and **Add a character** gives one to another. They go out in the change file's `characters` block, which `apply-weapon-edits.mjs` writes into the character manifests.

**How a change reaches the game, in plain steps:**
1. The edits stay in the owner's browser (this device only) until sent.
2. **Send changes** shows what changed and the change file (JSON, versioned): **Download** it (put it in Google Drive) or **Copy** it (paste it to a session in chat).
3. The session saves it and runs `node tools/content/apply-weapon-edits.mjs <file>` (`--check` to only check). It refuses the whole file if anything is wrong (unknown weapon or sound, a stat out of range, a newer version, hiding the base kit, a round or impact look the game doesn't have), warns where the repo changed since the page saw it, writes the edits into `content/weapons/<name>.json` and `content/weapon-sets.json` (untouched lines stay as they were), adds each note to docs/QUEUE.md under "Weapon notes from the owner", rebuilds the weapon, pickup, set and Roulette tables and prints a summary.
4. The session runs `pnpm content:rebuild` (and rewrites the resolved-weapons fixture the tool names), checks and lands it like any change (a check run, then a train). Until it lands, the game is unchanged.

### Character Manager (the owner's, `?mode=characters&view=manage`)
An owner and team tool beside the character viewer (`?mode=characters&view=manage`, or the viewer's **Manage ▸**; client `tools/characterManager.ts` and `tools/characterManagerData.ts`, loaded only when opened, never in the menu's bundle). Like the Weapon Manager, it changes nothing in the game by itself: it makes a change file, and a session applies it in the repo.

**What it shows:** every character by its Character Select row (each row in Character Select's order, a character's variants after it, dashed), then MapMaker only, NPC only and Marked for removal; its picture; Edited and Removed badges. Filters: All, Edited; a search box. The picked character stands on the right in 3D at its (edited) size, turning (◀ ▶ step it, Turning / Still), holding a weapon picked from a list (empty-handed, pistol, rifle, shotgun, sniper, Spin Gun, launcher, knife). A phone stacks the view over the list.

**What the owner can do** (pick a character):
1. **Rename** it (1-24 characters; refused if another character, a bot (botNames.ts) or an NPC role (content/npcs.json) has the name).
2. **Row**: its group (Character Select's rows; Soldiers & Spies asks for Army or Agency). Its variants move with it.
3. **Order**: drag its card within its row (or Earlier / Later). The row's order becomes one list in `CHARACTER_NEIGHBOURS` (looks.ts).
4. **Size** (small, standard, large), **blood**, **voice** (by its body, man, woman, deep, high, child, elder, robot, creature, spirit, silent: kept as `voice` in its manifest for the character voices to come; nothing speaks yet) and **movement**: walker (walks), floater (hovers clear of the ground, `locomotion: hover`), glider (rolls or glides on what it has, `locomotion: roll`).
   **Bot names** (its `nameTheme`: what kind of creature its bots are named as, the name themes of botThemes.ts, or By its row) and its **bio** (Character Select's line about it, 1-200 characters) (2026-12-01: Vex Scrapjaw made a robot through the page).
5. **Variants**: make it a variant of a character in the same row (its label on the variant picker; the base gets "Classic" until named), or a character of its own again.
6. **Mark for removal**, naming who plays instead (a saved pick, setup or map naming it plays that one); undo with Keep it.
7. **Note** for the team; **Reset** one, or **Reset all**.
8. **Portrait** (its own tab beside **Details**; `&tab=portrait` opens it; client `tools/characterPortraitTab.ts`, loaded only when opened): frame the character's Character Select portrait. The picked character stands in a live view drawn by the portrait renderer itself (frontend/portraits.ts), so what is framed here is what ships. **Drag** turns it (and tilts a little), the **wheel** zooms, **Shift-drag** or right-drag (arrow keys) moves it up, down and sideways; sliders for Turn, Tilt, Zoom and Height do the same. **Pose**: standing (idle), standing (bind pose), the menu's idle (its weapon in hand) or a frame of one of its animations (clip and time). Over a wider view, the orange square is the picture and the dashed square what a Character Select tile shows (the name along the bottom; a dotted eye line); the previews show the crop as Character Select's tile (120 px) and the small badge (46 px) draw it. Each change is kept as the look's `portrait` edit; **Reset to automatic** takes it away (the look goes back to today's automatic framing), **Back to the game's** drops the change. A look never framed keeps the automatic framing; a player's own designs are always framed automatically. Before and after for two looks: `docs/pictures/portrait-framing-before-after.png`; the tab: `docs/pictures/portrait-framing.png`.

**Framing a portrait** (owner's steps): open `?mode=characters&view=manage`, pick the character, open **Portrait**, drag, scroll and Shift-drag until the face sits in the dashed square above the name (the 46 px preview should still read), pick a pose if standing doesn't suit it, then **Send changes** with the rest. Once applied and the **Capture portraits** workflow has run, Character Select shows the new picture.

**How a change reaches the game:**
1. The edits and dragged rows stay in the owner's browser (this device only) until sent.
2. **Send changes** shows what changed and the change file (JSON, `tiletrigger.character-edits` v1; the format is `tools/content/character-edits-format.mjs`): **Download** it or **Copy** it (paste it to a session).
3. The session runs `node tools/content/apply-character-edits.mjs <file>` (`--check` to only check, `--no-build` to skip the generator). It refuses the whole file if anything is wrong (unknown looks, values off the lists, a taken name, a variant without a base of its row, a removal without a current replacement, then every manifest check on the manifests as they would be), and otherwise writes `content/characters/<id>.json` (untouched lines kept), `CHARACTER_NEIGHBOURS` and, for a removal, `RETIRED_LOOKS` (older entries that led to the removed look lead to its replacement, one step) and `NPC_ONLY_PLAYS`, and deletes the removed character's manifest, built files (by `content/meshy.lock.json`), portrait (and its `portraitIndex.ts` line) and grip fit; notes go to docs/QUEUE.md under "Character notes from the owner"; a `portrait` framing goes into the manifest as `portrait` (null takes it away; docs/CHARACTERS.md, "Portrait framing"). It rebuilds the character tables and lists files that still name a removed look (tests, NPC roles, Roulette: point them at a current look).
4. The session runs `pnpm content:rebuild`, checks and lands it like any change. A change set with portrait framings: once landed, run the **Capture portraits** workflow (for just those looks: `node tools/content/capture-portraits.mjs <url> core.<look> …`) so the shipped pictures follow.

### Throwables

| Throwable | Players get it from |
|---|---|
| Frag | 1 to start (2 in Zombies, none in Discs); 159 pickups; Rocketeer |
| Mine | 20 pickups; Breacher |
| Dynamite | 8 pickups |
| Incendiary | 7 pickups |
| Toxic gas | 5 pickups |
| Sandbag | 2 pickups |
| Sheep | 1 pickup (primeval_park) |
| Airstrike | 1 pickup (iron_compound); 9-kill streak |
| **Sticky, Gravity, Holy, Cluster** | **MapMaker only** |

## Pickups, power-ups and abilities (`content/pickups.json`, `sim/items.ts`)

| Item | Where |
|---|---|
| Health 25 / 50 | 439 / 160 pickups |
| Armour 25 / 75 (absorbs 2/3, max 100) | 188 / 91 pickups |
| Ammo box (half refill, all weapons) | 184 pickups |
| Typed ammo: light, rifle, shells, sniper, explosive, cells, fuel, chem | various (chem only on cinder_foundry) |
| Double Damage (×2, 15 s) | 33 pickups |
| Speed Boost (×1.35, 15 s) | grand_marquee, void_yard |
| **Overdrive, Regen, Rapid Fire, Phantom, Moon Boots, Vampire, Bottomless Mag** (below) | **MapMaker only** (and the coverage map) |
| Jetpack | pantry_raid only |
| Glider | eagle_spires, fernwood_moon, frost_basin |
| Disc powers: fast, triple, split, freeze (3 throws each) | the 3 Disc Arena maps |
| **UAV Uplink** | **MapMaker only** (the UAV itself is the 3-kill streak) |

- **Kill streaks** (on/off in the menu): 3 kills UAV, 5 Supply Pulse, 7 Counter-UAV, 9 Airstrike.
- **Phantom** is the one invisibility pickup, and only partly (a shimmer); the Shade class's cloak is the other.

### Power-ups (owner, 2026-11-24; `content/pickups.json`, `sim/powerups.ts`)

Nine, each with its own pickup model, HUD line (icon, seconds, a bar of the time left), sound, bot value and a host
switch (Match setup → Power-ups, one chip each; a dedicated server's rules `speedboost`, `doubledamage`, `overdrive`,
`regen`, `rapidfire`, `phantom`, `moonboots`, `vampire`, `bottomless`; all on by default, off: its pickups aren't on
the map). The numbers are starting points (`rules.powerup` in the pickups file), to tune in play:

| Power-up | Lasts | Respawn | Bot value | Does |
|---|---|---|---|---|
| Speed Boost | 15 s | 60 s | 0.6 | ×1.35 speed |
| Double Damage | 15 s | 60 s | 0.85 | ×2 damage |
| **Overdrive** (rare) | 8 s | 120 s | 0.95 | nothing hurts you (a fall out of the map still kills); ×1.15 speed; running into an enemy knocks them 9 m/s back and 4.5 m/s up for 10 damage, once a second each (a fall soon after is your kill: "Overdrive" in the kill feed). A steady gold glow on you that swells and settles at 0.8 Hz (held still with Reduce flashing); no rainbow, no flicker |
| **Regen** | 20 s | 45 s | 0.55 (more when hurt) | 5 health a second, up to full |
| **Rapid Fire** | 15 s | 60 s | 0.75 | fire cooldown ×1.5 faster, reloads ×1.5; with Double Damage on too the fire rate is ×1.2, so the two make 2.4× the damage a second, not 3× (GUNPLAY_SPEC §10: moderate TTK; one systemic multiple, every gun keeps its shape) |
| **Phantom** | 12 s | 60 s | 0.6 | enemies see 12 % of you (a slow shimmer, steady with Reduce flashing), no name tag; teammates a ghost (40 %); firing shows you for 1 s; bots only spot you up close (as in a bush) |
| **Moon Boots** | 15 s | 45 s | 0.4 | gravity ×0.45, jump ×1.35 (about four times as high), no fall damage |
| **Vampire** | 15 s | 60 s | 0.65 | 25 % of the damage your hits deal (never more than they had) comes back as health, up to full |
| **Bottomless Mag** | 12 s | 60 s | 0.7 | the gun in hand stays full: no ammo used, no reloads (a reload under way stops); heat guns still heat |

Bots go for power-ups like any pickup (Regen most when hurt) and back away from an enemy in Overdrive within 16 m
(`OVERDRIVE_KEEP_AWAY`). Others see Overdrive, Double Damage, Speed, Vampire and Rapid Fire as a glow on the body
(`game/powerupGlow.ts`); Regen, Moon Boots and Bottomless don't show. Prediction runs them all as the host does (speed,
gravity, jump, the faster cooldowns and reloads, the full magazine).

A power-up's glow now reaches the character's own meshes (it only lit the stand-in capsule, so Double Damage and Speed
showed only as the flame at the feet). A see-through body (Phantom, and the Shade's cloak) wears a blended copy of an
opaque character material while see-through: the characters' PBR materials are OPAQUE, which ignores a mesh's
`visibility`, so a cloaked Shade had been drawn solid (`view.ts` `seeThrough`).

### Classes (match setting "Classes")

Not available in Co-op, Zombies, Forts, or with Spears/Discs only.

| Class | Role | Notes |
|---|---|---|
| Runner | offence | double jump |
| Rocketeer | offence | |
| Torch | offence | |
| Breacher | defence | |
| Bulwark | defence | 200 HP |
| Mechanic | defence | G builds a sentry that heals and restocks |
| Medic | support | Medi-Beam; G overcharge |
| Marksman | support | |
| Shade | support | G cloak; backstab |

## Game modes (`sim/rules.ts`)

A map offers its listed modes, plus these automatically:
- CTF and Fort Wars wherever there are flag bases;
- King of the Hill with hills;
- Elimination wherever Team Deathmatch is;
- Bomb with bombsites;
- Hostage with hostages and a rescue zone;
- Zombies on every map.

| Mode | Rules | Live maps |
|---|---|---|
| Deathmatch | free-for-all, 15 kills | 69 |
| Team Deathmatch | team kills to 40, 2–8 teams; optional Leader hunt | 70 |
| Elimination | rounds, no respawn | 71 |
| King of the Hill | moving hill, 120 points | 53 |
| Capture the Flag | 3 captures | 48 |
| Fort Wars | 150 s build phase with the Builder, then CTF | 48 (only fort_meadow lists it) |
| Bomb | plant/defuse at A/B, rounds | 14 |
| Hostage Rescue | lead hostages out | 8 |
| Co-op | players vs the map's NPCs | 3 (blackout (retired), mercy_ward, primeval_park) |
| Zombies | endless waves | all 77 |
| Disc Arena | knock players into the void, 10 knock-offs | 3 (erosion, grid_rings, sushi_belt_sumo) |
| (Race, removed 2026-11-08) | tracks stay: NPC traffic laps them in every mode | 5 with a track (apex_ring, neon_spire, sandsweep, serene_city, undergate_transit) |

Match setting **Weapons**: Normal / Spears only / Discs only (any mode).

## Other features

### Vehicles
- 16 kinds (the Arc Turret, new, on no official map yet; the rest all used on maps): MG and rocket turrets, sentry, arc turret, speeder, buggy, hauler, skyfighter, dropship, tank, gun jeep, armored rover, hover bike, gunship, snow sled, troop truck. The Go-Kart and the Ice Cream Truck were retired on 2026-11-12: maps that name them get a Hover Bike and a Buggy (VEHICLES.md, "Retired vehicles").
- Vehicles have skins.
- Airdrop plane with parachutes and gliders (eagle_spires, frost_basin, runway_nine).

### NPCs
- 18 kinds. Official maps use trooper, gunner, heavy, imp, puglin, cyclops, oculus, scolitex and zombie.
- **Never placed on any map** (MapMaker only): sniper, goblin, otter, boglurker, warlord, hyena, alien (Visitor), pirate, titan.
- Squads take orders and enter through vents, hatches, burrows or breaches.

### Scenario objects (MapMaker)
- door (5 styles), button, destructible, zone, trap (6 kinds), jump pad, ladder;
- block (solid, breakable, crumble, trapdoor);
- liquids (water, lava, acid, swamp);
- light, mover, portal, glass;
- flag, hill, bombsite, hostage, rescue.

Portals appear only on pantry_raid and sandfall_colosseum.

### Map logic (WHEN → IF → DO)
- **Events never used on official maps:** door opened/closed, trap fired, objective completed, NPC killed.
- **Actions never used:** next map, light toggle.

### Horde
- **Horde** (owner's request, 2026-11-29; docs/GAME_MODES.md, "Horde"): you and your bot squad against waves of armed soldiers (troopers, then gunners, snipers and heavies), each wave bigger and tougher; between waves a breather in which everyone is healed and resupplied and the fallen come back; it ends when nobody is standing, with the wave reached and the squad's kills. **Quick Play → Horde** (you and three bots), or **Local → Match setup** on a map that plays it (Horde's own list of maps: data, no map edits).

### Play and its quick picker
- **Play** (the main menu's first entry, its one highlighted button; the player's menus P1, 2026-12-10, replacing one-tap Play of 2026-11-29 and the separate Quick Play entry; frontEnd.ts `openQuickPlay`, `quickPanel`): opens a small picker: **Again** (your last mode and map, focused; shown once you have played one), then **Team Deathmatch**, **Deathmatch** and **Capture the Flag**, each naming the map it plays ("on Sandgate": official, fits this device, not last time's; kept the same between visits until that mode is played, `quickPlay.ts` `steadyNext`), then **Pick map and rules…** (Custom match). Its foot keeps the tutorial and the Practice range. One click on a mode starts a match against bots; Esc or its ✕ closes it. Matches started from Custom match on TDM, DM or CTF count for Again too. **A new player's first three matches are against Easy bots, then Normal** (owner, 2026-12-11, core-feel review decision 11a; `quickPlay.ts` `quickSkill`, `QUICK_EASY_MATCHES`): Normal bots hit three shots in four up close, hot for someone still finding the keys. The picker says so while it lasts ("Your first three are against Easy bots."), the count is of matches started (from Play, from Custom match or a Story stage, any mode; watching doesn't count) and is kept in this browser with the picker's own prefs; someone who had already played before the count is not sent back to Easy. Custom match's **Bot skill** follows the same three matches for a new player (Easy, then Normal) until they pick a skill or load a saved setup, and is theirs from then on (`FrontEnd.followSkill`; while it follows, `tiletrigger.botSkillFollows` is `1`, so a setup saved by some other change doesn't keep Easy for good); the skill can be changed during a match as before (Pause → Match → Bots & AI). A Story stage is one of the three too and is against Easy bots while they last (decision 17a, owner 2026-12-13); hosts and the bots themselves are unchanged.
- In the new design (docs/design/MENU_REDESIGN.md, "Home") Play is **Quick Match**, its picker stands in the list's place, and **Custom Match**, **Split Screen**, **Online**, **Story**, **Collection** and **MapMaker** stand under it, what each leads to as its tooltip.
- **Custom match** (the player's menus P2, 2026-12-10; frontEnd.ts `arcade`, `setupFoot`, `savedList`): one row above the maps: **All**, **Favourites** and **Recent**, each with its count (LB / RB on a controller), search and **Filter…** (the collections All, Story, Arenas, Arcade, Battlegrounds, Mine and Community, the game modes, the categories, the sort and grid or list; its badge counts what's on). Under the mode's name every mode the map plays is a button; **All modes** opens the page with all thirteen. The **Presets** tab saves the setup by name and lists the saved ones (Load, Delete); the foot bar says where it runs, **Here** or **Host for friends**, beside Spectate and Start. The map's own **Edit a copy in MapMaker** (your own maps: Edit) opens it in MapMaker: a copy named "<map> Remix" to save as your own, or your map itself.
- **Online** (P2): **Host for friends…** first (Custom match set to host), then a friend's code, your network (LAN) and, folded, joining a server by its address; the game list says "No games listed right now" when empty, another community's list folded under it.
- **One place each** (the player's menus P3, 2026-12-10): sights and attachments are picked in the Armory's **Gunsmith** only. Profile's **Loadout…** opens the Armory in its Gunsmith; the pause menu's Settings → **Loadout…** opens the same Gunsmith panel (`frontend/gunsmithPanel.ts`, loaded on demand) for the gun in your hands, mid-match, Back returning to the settings. A guest's **name and clan tag** are edited in Profile under a name card (you as players see you); Options shows the name with Change in Profile. The Armory's range buttons: **Try it in the range** (the weapon shown) and **Try my loadout in the range** (your class).
- **Preloaded while the menu sits idle** (main.ts `prefetchPlay`; docs/LOADING.md, "One-tap Play"): Again's match, else Team Deathmatch's: that map's file, the match code, a match worker with the map's navmesh built for those rules, and the weapon files. The picker starts that preloaded match when you pick it. `?perfoff=playpreload` turns the preload off.
- **The match one press away** (frontEnd.ts `directMatch`): what you played last, as it was, where it can still be played (**Play again**), else the featured map's first quick mode (**Featured map**). It says what it starts: mode, map, size, and how good the bots are where that isn't the usual.

### The first match's key card
- (The player's menus P4, 2026-12-10; game/keyCard.ts.) In your first match a calm card at the left shows the keys to move, shoot, aim, reload, dodge and pause (your bindings, a controller's or the touch buttons) for the first 8 seconds of play (paused, dead or before "Click to fight" don't count), then fades over half a second; nothing blinks. **Options → HUD → Key card**: First match (the default), Every match or Off. Not in the tutorial or a range; browser tests ask with `&keycard=1` (or `&newplayer=1`).
- **Pause → Settings → Keys** lists every key by group (read-only; Options → Controls changes them); the performance tools (overlay, report, recording) sit folded under **Advanced: performance**.

### Movement: mantle and vault
- **Mantle** (owner's request, 2026-11-29; docs/GUNPLAY_SPEC.md, "Mantle and vault"): jump (held) moving into a wall whose top is in reach (about 2.1 m from the ground, about 1.3 m above your feet in the air) and you climb onto it; **vault**: jump at low cover (1.15 m or lower) on the run and you sail over it, landing running. You keep your gun and aim throughout. The host, your own prediction and bots step it alike; bots' routes climb ledges up to the mantle's reach. Try it on the Practice range's slide lane (its low cover at the end).
### First launch
- **Set up for the device, no questions** (owner's request, 2026-11-29; client `firstLaunch.ts`): the first time the game runs in a browser with no saved graphics or render scale, it picks them for the device and saves them: a phone Low at Performance (75 %); a tablet Medium at Auto (owner, 2026-11-28); a computer by its graphics chip (WebGL's renderer name: the big discrete cards and Apple's Pro / Max chips High, a software renderer Low at Performance, the rest Medium), at Auto. Controls follow the device as always (touch controls on a phone or tablet; keyboard and mouse, or a controller, on a computer). One steady line on the menu says what was set ("Set up for this computer: High graphics · keyboard and mouse or a controller") with **Change in Options** and ✕; it shows on that launch only. On a first visit the same line also offers the tutorial, **Tutorial · 2 min** or **Not now** (P1, 2026-12-10), asked once; Not now closes the line, and Options → General keeps the tutorial. Anything saved (graphics or render scale) counts as set up already and is never changed. Browser tests skip it unless they ask (`&firstlaunch=1`).

### Playlists
**Night Shift is unreachable.** 3 of its 4 maps are retired, so the menu and the Host Service drop it. Only a dedicated server's `PLAYLIST=` setting still loads it.

### Bots
- Easy, normal and hard.
- Mixed, arena and tactical styles, with per-character personalities.
- They drive vehicles.
- They take over for players who are away.

### Characters
- 38 looks plus NPC looks.
- (The Character Designer was removed on 2026-11-25: over 200 characters to choose from; docs/CHARACTERS.md.)
- Body-size setting.

### MapMaker
- Every item, NPC and prop.
- Style packs: military, frontier, imperial, orbital, gothic, jungle, neon, suburban, egypt.
- Paths: one tool for roads, the track (NPC traffic) and AI routes (loops, one-way, direction arrows); squads patrol routes, driving bots follow them. Roads and paths that meet are joined by themselves: rounded corners, one height, road lines that open and go round.
- Logic panel.
- Owner-only Publish.

### Hosting
- In the browser (join codes, relay option).
- Dedicated server: `packages/server`, with `MAP`, `MODE`, `BOT_FILL`, `PLAYLIST` and `ADMIN_TOKEN`.
- LAN discovery.
- Host Service with console and launcher.
- `/host` page.
- Official listed servers are still to come.

### Accounts
- Google sign-in.
- Profiles with a username and region.
- Region-sorted game browser.
- Away/reconnect.

### Progression (XP and levels)
- **After the match only** (owner, 2026-11-28; docs/PLAYER_PROFILES_PLAN.md, "Progression"): the scoreboard first, then for the intermission's last seconds the post-match screen: the match's XP line by line (Score, Win, Match played), your level's bar filling to where the match took it, a level-up (a calm gold glow on the panel's edge, eased in once; Reduce flashing slower and dimmer), the match's stats (kills, deaths, assists, accuracy, headshots, best streak, waves survived in a wave mode, time) and an **Unlocked** row (empty until unlocks). Tab or touch's Scores brings the board back. Nothing shows during play. Its buttons (the player's menus P5, 2026-12-10; `game/afterMatch.ts`): offline **Play again** · **Next map** (the rotation's next, else another map of the mode's pool) · **Edit a copy in MapMaker** · **Menu**, and the card waits for you (the intermission held while it shows; Esc opens pause); online **Ready** / **Vote** and Menu, the host's rotation as before. A controller moves between them with the d-pad and picks with A.
- **XP**: the match's score in rank points (kill 10, assist 5, objective play 30, a wave survived 30; Fireteams' points where higher), +50 for a win, +25 for a match that counts (30 s or more). **Levels**: 400 XP to level 2, 100 more each level, at most 2500 a level; level 999 at most. The profile card (Tab board, end of match) shows your level.
- **Kept with the career**: XP is worked out from the career's totals (a guest's in this browser, a signed-in player's on the hub), so nothing new is stored and the hub is unchanged.

### Unlocks
- **LittleBigPlanet-style rewards** (owner, 2026-11-29; docs/PLAYER_PROFILES_PLAN.md, "Unlocks"): a few characters, weapons, maps, modes and MapMaker Style Packs are earned by reaching a level, a challenge (win 5 matches, down 100 enemies, 25 headshot kills, 5 kills in one life, 3 Capture the Flag wins, 50 down in Zombies, 3 finished Zombies matches) or finding a **Prize Bubble** on a map. Everything core stays open: Quick Play, the main modes, every starting weapon, the Chrono Crew and nearly every character.
- **Locked things show**, never hidden: a silhouette or dimmed card with a padlock and how to earn it in Character Select, the Armory, Match Setup's maps and modes and MapMaker's Style Pack picker and tiles. Only your own picks are gated: joining a match on a locked map or mode, bots in locked characters, themed loadouts and pickups all work.
- **Revealed after the match** on the post-match screen's Unlocked row: a card for each, easing in (slower with Reduce flashing). Nothing pops up in play.
- **Prize Bubble** (MapMaker, Objects → Prizes; map format v58): its inspector picks the reward. Walking into it in play finds it; it's then gone for you. St. Jasper's has one.

### Spectating
- **Kill cam**: as you die the view turns to your killer and follows them from behind your body (3.5 s, or until you respawn), with a banner: who, the weapon, their health left. A killer out of view: it looks where the shot came from. Any spectator key skips it.
- **Ping wheel** (owner's request, 2026-11-29): a tap of **T** (controller: d-pad up) pings what you aim at, as before: an enemy in your sights, else an item lying at the spot, else the spot. **Held**, T (d-pad up; a phone's **Ping** button, team and co-op matches) opens the ping wheel: **Mark**, **Enemy**, **Go here**, **Danger**, **Item** (the pickup nearest the spot, named on the marker) and **Defend**; with a controller a last slice, **Quick chat…**, opens the quick-chat wheel (A sends, d-pad up closes; leading a Fireteams squad, d-pad up held is still the order wheel). Your team sees each as a steady marker in its colour and icon (no blinking or flash: reduce-flashing safe) and a dot on the minimap, for 4-10 s, one per player, at most one ping every 0.75 s (the host's limit). An enemy pinged is heard by every bot it is an enemy of (a loud noise where it stands), so your side's bots go and look.
- **Death recap** (owner's request, 2026-11-29; client `game/deathRecap.ts`, its own chunk; gone with your next life's `spawn` event, so also when both came between two pictures): while you are down, under the kill cam's banner, who downed you, with what, their health left, and the damage you took in your last 10 s by source (player and weapon: damage, hits, head hits; falls and hazards by name), most first, counted no further than you had left. The match sends it to the one who went down (the `recap` event, docs/MULTIPLAYER_PROTOCOL.md §30). It goes as you respawn. A phone shows the rows only, between the banner and the watch buttons.
- **Watching while dead** (after the kill cam; the whole round in Elimination, Bomb, Hostage): follow a player over the shoulder (click / → next, right click / ← previous; a controller's RB / LB), or fly a free camera (Space or Y; WASD, E/Q up and down, Shift faster), kept inside the map's bounds. Touch: ◀ Camera ▶ buttons.
- **Spectate by choice**: pause menu → Spectate (a bot fills your place, your slot and score wait); Join game (or J) puts you back.
- **Rule**: in team modes a dead player follows only their team, no free camera; pure spectators, free-for-all modes, offline matches and whoever runs the match may follow anyone and use the free camera.
- Watching with the controls counts as activity: the away and idle rules leave you alone (docs/MULTIPLAYER_PROTOCOL.md §15).

### Hidden entry points
| URL flag | What it does |
|---|---|
| `?offline=<map>` | the only way into retired maps |
| `?range` | Test my loadout straight from the URL (the Training Range with your loadout); `?range=practice` the Practice range |
| `?mode=editor` | open MapMaker directly |
| `?mode=assets`, `?mode=characters` | asset and character viewers; `?mode=characters&view=manage` is the owner's Character Manager (above) |
| `?mode=weapons` | weapon tuning: up to three weapons side by side (stat bars, recoil path, spread cones, damage and time to kill over distance, drop and holdover); `&w=core.smg,core.revolver&ballistics=advanced&hp=100`. Its Manage tab (`&view=manage`) is the owner's Weapon Manager (above) |
| `?test=1`, `?god=1` | localhost only |
| `?stats` | stats overlay |
| `?sim=main` | runs the match on the page's main thread |
| `?renderer=` | forces a renderer |

### Planned but not built
See `docs/STAGED_IDEAS.md`:
- Dustwater trains;
- Runway Nine airplane set piece;
- Blackout enemies;
- Mercy Ward rooftop zombies;
- map rework batches.
