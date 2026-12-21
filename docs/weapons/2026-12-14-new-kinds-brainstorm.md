# New kinds of weapon: brainstorm (lane B lead, 2026-12-14)

The owner, 2026-12-14: "start brainstorming the new weapons and how we want to use/implement them and what their ballistics and theme are, etc. many are quite unique". These are the parked **New kind** rows of docs/WEAPONS_INTAKE_1127.md (#53–#59), plus the unique guns from the models audit (docs/content/2026-12-14-owner-models-audit.md on `wip/models-audit`). Nothing here is decided; every number is a starting point for bot matches and the owner's hands.

Ground rules, from docs/GUNPLAY_DIRECTION.md and CLAUDE.md:
- Fun tools first: each one has a clear identity, a readable effect and a counter. Responsiveness beats realism.
- Reuse what exists. Mines and proximity triggers (Proximity Mine), placed cover (Sandbags, Builder), pulls (Gravity Grenade `vortex`, Singularity, the Harpoon Bolter's pull), statuses (Frost-Bore's chill and freeze with immunity, Goo Gun's glue, Oil Slicker's slick floor), arcs (Arc Caster, Arc Turret) and turrets (Sentry Gun).
- Reduce flashing: no full-screen flash or white-out, no fast flicker. Time and EMP effects use a steady tint and a slow pulse at most once a second. Each new kind of bright moment gets a moment in the flicker check.
- Bots must be able to use each one, and to see and avoid it.

## A theme to hang them on

Three families, which fit the weapon sets and periods the owner assigns in Weapon Manager:
- **Chrono** (time tech): Temporal Rewind Mine, Temporal Stasis Cube Trap. Cool blue-violet, clock-tick sound, glass-and-brass shells.
- **Field** (gravity and force): Repulsion Cannon, Gravity Inverter Floor Mine, Vacuum Implosion Rifle, Kinetic Pinball Mortar. Warm amber distortion rings, deep hum.
- **Arc and pulse** (electric): EMP Pulse Disruptor, Arc-Tether Pylon Launcher, Stormvolt Blaster, Neon Pulse Cannon, Hyper Lumen Rifle X. Cyan and white, crackle (calmed to a steady glow with Reduce flashing on).
- **Builder kit**: Barrier Foam Cannon (with Sandbags and the Builder).

## The weapons

Size: S under a day, M a few days, L a week or more. "Reuses" names the existing system it is built on.

### Repulsion Cannon (#53): the shove
- **Plays:** a short-range cone blast that knocks people back several metres and up. It does little damage (about 15), but a shove off a ledge, into fire or out of a capture zone wins fights. One charge holds 3 blasts, and it recharges slowly.
- **Ballistics:** instant cone, 8 m, 40°. Knock-back falls off with distance and is scaled by the target's weight (riot shields and heavies move less). It also pushes grenades, mines and ragdolls, so you can deflect a grenade.
- **Look (owner, 2026-12-14):** a sound wave, nearly invisible, "like Banshee (X-Men)": no beam, no glow, only wavy distortion lines rolling out in the cone, as the fire's heat haze bends the air (game/heatHaze.ts), plus dust kicked up and cloth whipping where it passes. A low, rising wail sells it.
- **Counter:** keep distance. The wind-up is heard (a rising wail, 0.25 s) and shows as a faint ripple at the muzzle.
- **Reuses:** the vortex grenade's impulse code, the other way round; the Harpoon's server-side forced movement; the heat haze's distortion pass for the wave. M.

### ~~Kinetic Pinball Mortar Launcher (#54)~~: dropped (owner, 2026-12-14)
- **Plays:** lobs a heavy ball that bounces off walls and floors, gaining a little speed each bounce, and blasts on the 4th bounce or on touching a player. Rewards bank shots round corners.
- **Ballistics:** arcing projectile, full gravity, restitution about 0.9 plus 5 % per bounce. A dotted arc preview shows up to the first bounce only, so skill decides the rest.
- **Counter:** you can hear it bounce coming; the ball is big and slow.
- **Reuses:** the Acid Blaster's bouncing bubbles and the grenade launcher's explosion. S–M.

### EMP Pulse Disruptor (#55): shut down the tech
- **Plays:** charge and release a slow pulse orb. Where it bursts (6 m), vehicles stall for 4 s, turrets and sentries go offline for 6 s, mines are disarmed, and players' HUDs scramble (no minimap, no hit markers, no ammo count) for 3 s. Scopes and red dots go dark, so you fall back to iron sights. Almost no damage to bodies.
- **Ballistics:** slow orb (25 m/s, no drop). Hold to charge (0.6 s) for a bigger radius.
- **Counter:** dodge the slow orb; spread your gadgets out.
- **Flashing:** the HUD scramble is a steady static texture faded in over 0.3 s, never a flash.
- **Reuses:** vehicles' disable state (the tank's broken-down state), the Sentry Gun's on/off. M.

### Arc-Tether Pylon Launcher (#56): fence the room
- **Plays:** fires a pylon that sticks to any surface. Two or more of your pylons within 12 m join with an electric tether that shocks and slows anyone crossing it (about 20 damage a crossing, a slow of 0.8 s). Up to 3 pylons at a time. Lock a doorway, fence a flag, or cut a route.
- **Ballistics:** fast spike (60 m/s, slight drop), sticks where it lands. A pylon has 40 health and can be shot down.
- **How many join (proposal for the owner):** each player carries 3 pylons, and each pylon links to at most 2 others within 12 m, so one player makes a line of 2, a chain of 3 or a closed triangle (3 tethers). Teammates' pylons join yours too (a team can fence a wider area) up to 6 pylons in one network, so a doorway can be locked but a whole map can't be. Placing a 4th pylon removes your oldest.
- **Counter:** shoot a pylon, EMP it, or jump the line (the tether sits at waist height).
- **Reuses:** the Sticky Grenade's stick, the Arc Caster's arc and its look, Goo's slow. M–L (the tether's hit test along a line is new).

### Surface Temporal Rewind Mine (#57): undo
- **Plays:** a mine. An enemy who steps on it is snapped back to where they stood 3 s earlier, along with their health and ammo from then. Your own team can use it on purpose: lay it where you'll retreat, and it rewinds you to safety. **Owner, 2026-12-14: it rewinds anyone who steps on it** (enemies, allies, the one who laid it).
- **Ballistics:** thrown like a mine, arms after 1 s, 1.5 m trigger.
- **Counter:** it's visible on the floor (a slow blue clock face), and a shot destroys it.
- **Fun:** a sniper rewound into the open, a flag carrier rewound 3 s back towards the enemy.
- **Flashing:** a steady blue tint for the 0.4 s snap, no flash.
- **Reuses:** the Proximity Mine; the server's lag-compensation history already keeps past positions (3 s fits it). M.

### Temporal Stasis Cube Trap (#58): freeze in time
- **Model (owner, 2026-12-14):** the Drive's "Temporal Stasis Cube Trap" model is the owner's Gravity Inverter. One model serves both: the Gravity Inverter in the Field family's amber, the Stasis Cube recoloured in the Chrono family's blue-violet (a tint of the same model, so they're never confused at a glance; each keeps its own sound). The owner made the Stasis Cube its own model the same day (Meshy, owned; the lead's brief: a brass-and-glass clockwork hourglass lantern with a frozen blue-violet crystal, about 45 cm): Drive `Meshy_AI_Time_Stasis_Trap_15k_20261214_texture_remesh_tri.glb` (id 1p4nIGaWoJgB4ZGoz5rT3znJm3z04Fyzl, 54 MB, the gadgets folder). The cube stays the Gravity Inverter's alone.
- **Plays:** a placed cube. When triggered it throws a 4 m bubble where time almost stops for 2.5 s: players inside freeze in place, bullets entering slow to a crawl and then resume, and grenades hang. Shoot into the bubble to queue up a volley that hits when it ends. Afterwards there's an immunity window, as with Frost-Bore.
- **Ballistics:** placed or thrown (short arc), triggered by proximity.
- **Counter:** see it (it hums and slowly glows), shoot it, EMP it.
- **Reuses:** Frost-Bore's freeze, hold and immunity (same rules, different look). Slowing projectiles inside a volume is new. M–L.

### Gravity Inverter Floor Mine (#59): fall up (model: the Drive's "Temporal Stasis Cube Trap", amber)
- **Plays:** a floor mine. Anyone over it when it triggers floats up for 2 s (low gravity, upward drift to about 4 m), then drops. In the air they can still shoot, but can't jump or sprint, so they're easy targets. Indoors they bump the ceiling.
- **Counter:** visible, shootable; a Grapple or Harpoon can pull you down.
- **Reuses:** the Gravity Grenade's area, and the movement code's air state with gravity scaled. S–M.

### Barrier Foam Cannon: build cover anywhere
- **Plays:** shoots a foam glob that swells into a waist-high barrier (2 m × 1 m) where it lands. It stops bullets for 120 damage, then crumbles. 4 globs, slow recharge. Instant cover for crossing open ground, blocking a doorway, or capping a site.
- **Ballistics:** arcing glob (30 m/s, full drop); the barrier faces the shooter.
- **Counter:** explosives break it fast; foam burns.
- **Reuses:** Sandbags (placed cover with health) and the Builder's pieces. M.

### Vacuum Implosion Rifle: pull, then pop
- **Plays:** charge a shot that makes a small vacuum where it hits. It drags people and loose things in for 1 s, then pops (moderate damage). Pull a group out of cover.
- **Ballistics:** hitscan beam on release; 0.8 s charge.
- **Counter:** the charge whine; move sideways out of the pull.
- **Reuses:** the Singularity and the Gravity Grenade (a smaller, quicker version). M.

### Stormvolt Blaster: the chain gun of lightning
- **Plays:** a burst of short bolts. Each hit can jump to a second target within 5 m for half damage. Strong against groups and weak alone; water makes the jumps longer.
- **Ballistics:** fast projectile (120 m/s, no drop), 3-shot burst.
- **Reuses:** the Arc Caster's chain. S–M.

### Neon Pulse Cannon: the heavy
- **Plays:** a slow, heavy energy round that pierces thin cover and leaves a short burning pulse on the ground (2 s). A power weapon pickup.
- **Ballistics:** 80 m/s, slight drop, pierces like the Railgun's penetration on thin materials.
- **Reuses:** the Plasma and Railgun families. M.

### Hyper Lumen Rifle X: charged precision
- **Plays:** a marksman beam. Hold to charge from a weak tap to a full shot that one-shots to the head and leaves a fading trace showing where it came from (a give-away).
- **Ballistics:** hitscan, charge 0–1 s.
- **Reuses:** the Laser Rifle, with the Railgun's charge. S–M.

### The four normal guns (not new kinds)
Handheld Flak Pistol, Rivet DMR, Hardlight Prism Carbine and Workshop ADS Carbine sit on existing families. They need no brainstorm, only the intake as for the 16 new guns. M together.

## Where they appear (a proposal)
- **Pickups first.** Every new kind starts as a map pickup (fought over, as the direction wants), not a loadout item. Loadouts can carry the milder ones later (Foam, Pylon, Stormvolt).
- **Gadget slot.** The mines and traps (Rewind, Stasis, Inverter) could share the throwable slot with grenades, one at a time.
- **Modes.** CTF loves Rewind and Pylons; Bomb/Hostage love Foam and EMP; Deathmatch loves Repulsion, Pinball and Inverter.
- **Sets.** A "Chrono & Field" weapon set for wacky matches; the owner places them in periods in Weapon Manager.

## Order (a recommendation)
1. Cheap and high-fun, on existing code: **Repulsion Cannon**, **Gravity Inverter**, **Stormvolt**, **Hyper Lumen**.
2. Then the map-changers: **Barrier Foam**, **Rewind Mine**, **EMP**.
3. Then the new mechanics: **Arc-Tether Pylons**, **Stasis Cube**, **Vacuum Implosion**.

## Questions for the owner
1. Turn new weapon kinds back on (they're paused), and start with group 1?
2. ~~Rewind Mine~~ answered (owner, 2026-12-14): anyone who steps on it.
3. ~~Pickups or loadouts~~ answered (owner, 2026-12-14): pickups first.
4. ~~Gravity Inverter's model~~ answered: it's the cube; the Stasis Cube is the same model recoloured (owner, 2026-12-14).
5. Any of these you imagined differently? The names suggest much of it; the owner's picture wins.
