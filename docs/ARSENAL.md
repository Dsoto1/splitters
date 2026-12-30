# Arsenal: weapons, ammo, throwables and destruction

All gameplay numbers live in `content/weapons/*.json`, `content/throwables.json`
(built into `packages/shared/src/content/weapons.generated.ts`; docs/CONTENT_PIPELINE.md,
"How to add a weapon") and `content/pickups.json` (pickups; "Pickups" there); nothing in the simulation names a specific weapon.

| Slot | Weapon | Ammo | Second trigger (right mouse) |
|---|---|---|---|
| 1 | Knife | — | — |
| 1 | Battle Axe (pickup) | Shells (12, for the barrel) | The axe swing (the blunderbuss comes first, on the trigger: 9 wide pellets, 2 loads, each loaded by hand from the shells) |
| 2 | Pistol | Light rounds | — |
| 3 | Assault Rifle | Rifle rounds | Underbarrel grenade (own ammo, 4 max) |
| 4 | Shotgun | Shells | Both barrels (2 shells, 16 pellets) |
| 5 | Sniper Rifle | Sniper rounds | Zoom |
| 6 | Grenade Launcher | Explosives | — |
| 7 | Submachine Gun | Light rounds | — |
| 8 | Rocket Launcher | Explosives | — (rockets fly straight, hit hard) |
| 9 | Plasma Rifle | Energy cells | Charged orb (8 cells, big splash) |

Right mouse fires a second trigger when the held weapon has one, otherwise it
zooms.

## EMP Pulse Disruptor (2026-12-26)

`core.emp`, code 102, a map pickup only and on no map yet: no class, no loadout, no supply, never rolled by a random pickup nor dealt as a random starting gun (`rolls: false`). Group 2's third weapon (docs/weapons/2026-12-22-group2-choices.md; docs/weapons/2026-12-26-emp-plan.md has the owner's and the lead's choices one by one).

**What it does.** Hold the trigger to charge for up to 0.6 s, let go to fire a slow orb (25 m/s, 3 s at most). Where it ends it bursts, 3 m wide from a tap, 6 m from a full charge, through no wall. In its reach, on whichever side: vehicles stop for 4 s and turrets for 6 s, planted mines switch off for 4 s and then arm again for their full time; an enemy loses their minimap, ammo count and hit markers for 3 s. Bodies take 5 damage; it is no blast, so vehicles, cover and barrels are unhurt. A second burst sets the time anew, never adds to it. Three charges; one comes back every 10 s, in the hand or not. The end of a round puts everything back.

**How it is built.** The rule is the projectile's `emp` (`{ radius, vehicle, turret, mine, display, damage }`, content/weapons/emp.json; `Match.pulse`), its charge `charge.reach` (`chargedEmp`, sim/weapons.ts). A mount that is off says so in its snapshot flags (`MOUNT_FLAG_OFF`), a jammed player in their own state (`eu`: the tick it ends), the burst is an event (`emp`: where, how wide, which mounts and mines).

**How it looks: the broken ring** (`game/empFx.ts`; docs/reviews/g2-presentation.md). One shape says it all, in one steady cyan (#4fb4d8), and nothing in it flashes, blinks or lights the room.
- The gun: three dark arcs with a lit inner edge stand open before the muzzle and slide shut as it charges, on your own gun and on everybody's you see. The HUD's pips are its charges.
- The orb: a dark core with a lit belt, a dashed ring round it (wider for a well charged one) and three thin arcs across.
- The burst: a dashed ring runs out along the ground to the true reach in 0.5 s, stands a quarter second, and fades.
- What is off: a dashed halo over it that empties clockwise as its time runs. A stopped vehicle gives a spark at most once a second. An arc sentry's glow is out; a mine lies as one not armed yet, and arms again before your eyes.
- Your own display: docs/GUNPLAY_SPEC.md and `game/empOut.ts` (step 2): the minimap a still broken ring, JAMMED with its countdown where the rounds were.

**Sounds:** docs/AUDIO.md, "The EMP's sounds".

**In a hosted match, and with the version before it** (played 2026-12-26 through a local hub on Rockfall Canyon: a host, a friend, and a friend on a page from before the EMP). The host's and the friend's shots come out alike on both new pages: the burst, the ring over the buggy, the enemy's JAMMED and its end, the sounds; held 6 m, tapped 3.8 m. The older page plays on and shows none of it (no ring, no JAMMED). A map with the pickup on it is refused by the older code ("uses unknown item"), so an older page is told to reload and an older server doesn't open it; that is what keeps the gun out of an older page's hands, which would end its match ("unknown weapon", tried by handing it one). So it goes on a map only once the site and the servers have it.

**Known:** bots don't pick it up yet (step 4) and don't use the time a thing is off. Whoever comes into a match while something is off sees a whole ring over it until its power is back: nobody has told them how much time is left. The model is recorded as Meshy Community CC0 until the owner says they made it.

**Tests:** shared/test/empWeapon.test.ts (the gun) and the emp tests of steps 1 and 2 (the rule, the display), client/test/empFx.test.ts, empShot.test.ts, empSounds.test.ts; the flicker check's `emp` and `empsplit`; `arsenal` and `warmvariants`.

## Barrier Foam Cannon (2026-12-23)

`core.barrier_foam`, code 101, a map pickup only: no class, no loadout, never rolled by a random pickup nor dealt as a random starting gun (`rolls: false`; Mixed bag's `setMainGuns` leaves it out). Group 2's first weapon (docs/weapons/2026-12-20-group2-design.md, docs/weapons/2026-12-22-group2-choices.md).

**What it does.** Fires a glob in an arc (18 m/s) that swells into a wall 2 m wide, 1 m high and 0.6 m thick where it lands, square to the shooter. The wall stops every shot from the tick it stands, its owner's too, and breaks after 120 damage from anyone. Four charges; one comes back every 8 s, in the hand or not. Two of yours stand at once: a third takes the oldest away. Where it can't stand (somebody there, a start point, something that moves, no ground) the charge comes back.

**How it is built.** The rule is the projectile's `cover` (`{ half, health, each }`, content/weapons/barrier_foam.json; `Match.deployCover`): the sandbags' own path with an owner's count. On the wire a cover row's kind is the weapon's code.

**With the version before it** (played 2026-12-23, this branch against 9d670cb84, one online match on a server, both ways). A map with the pickup on it: the older page isn't let in, its menu says "This game's map has something your page doesn't know yet. Reload the page to update"; an older server refuses to open that map ("uses unknown item"). A new page on an older server plays as ever. So an older page meets the gun only if a host puts it in play without a pickup, which nothing in the game does; forced by a test: the wall stands as sandbags in the right place and goes when it breaks; somebody else's shots each log an "unknown weapon" error and the match goes on; in its own hand there is no gun and no name to see, but it fires.

**How it looks.**
- `game/foamWall.ts`: eight cells round a dark core, all copies of two shared shapes. The whole face is there from its first picture, as it stops shots from its first tick; only its depth grows, over 0.4 s. Where its cells are rounded the box stops a shot at most 3.6 cm from drawn foam (a test holds it under 5). Damage crazes cells one at a time in an order made from the wall's id, the same on every page; a crazed cell is dented and torn, never open (a test measures that no dent reaches the core), because the wall still stops everything. Shot down, it breaks into the game's own debris in foam's colour; an oldest wall that makes room sinks instead.
- `game/foamPucks.ts`: four pucks on the gun show its charges, on your own gun; the HUD shows them as pips.
- No flash and no light anywhere in it.
- `CoverState.warmFoam` builds shapes and surfaces when the match loads (the pickup is on the map) or somebody carries the gun, so the first wall costs nothing mid-fight.

**Sounds:** docs/AUDIO.md, "The Barrier Foam Cannon's sounds".

**Known:** a door that shuts by itself shuts through foam in its doorway, as it does through sandbags. Bots don't pick the gun up and don't look for a way round a wall. Fire doesn't burn foam.

**Tests:** shared/test/barrierFoam.test.ts (the rule), client/test/foamCover.test.ts (the wall), foamSounds.test.ts, coverRefused.test.ts (a cover model that won't load leaves a drawn wall, not an invisible one).

## New guns, the other sixteen (2026-12-13)

The owner's own Meshy models of 2026-11-27 (Meshy, owned; the Laser Cutter's file is of 2026-11-22, in the same Drive
folder; docs/WEAPONS_INTAKE_1127.md #26, #27, #37-#40, #42, #44-#52; owner, 2026-12-13: "start the 16 remaining
guns"), each a new weapon on an existing family's rules (no new kinds), its numbers pushed off its family's gun so it
has its own reason to be picked up; held copies (`heldTriangles` four times the shared cut, 0.004 error) at Medium and
High; a pickup each, at the end of the list; an icon each; not in a weapon set yet (the owner places them). No dual
wielding.

| Weapon (code) | Model | Family | What it is for | Sights |
|---|---|---|---|---|
| Laser Cutter (82) | Laser Cutter Carbine, 0.8 m | Laser Rifle (beam, heat) | 7 a shot every 2 ticks to 28 m only: a body in 0.47 s, overheats after 25 shots | its own reflex sight (a window), red dot or holo mark |
| Flechette Launcher (83) | Pneumatic Flechette Launcher, 0.9 m | Nailgun (flying rounds) | 3 darts of 13 a pull at 95 m/s, every 12 ticks, stick on a miss, no bounce | a red dot (its rear flip-up is over the stock), holo, 2x |
| Hunting Rifle (84) | Classic Hunting Rifle, 1.1 m | marksman | 80 a round (a body hit and anything), a 0.87 s bolt, 4 rounds, irons only | its own irons (fitted), no rail |
| Vector SSG (85) | Futuristic Steyr SSG 69, 1.14 m | precision | 70 a round (two to a body, head kills), 0.47 s between shots, 8 rounds, flat (1250 m/s) | the long scope on its rail |
| Anti-Materiel Rifle (86) | Heavy Anti-Materiel .50 Cal, 1.4 m | precision | 150 a round (a body kill), 2.5x on vehicles, twice the energy through cover; 1.4 s between shots, slows you | the long scope on its rail |
| Revolving Rifle (87) | Civil War Revolving Percussion Rifle, 1.1 m | marksman | 50 a round, two to a body inside 30 m, 0.37 s between shots, six loaded round by round | its own irons (fitted), red dot, holo, 2x |
| Blunderbuss (88) | Pirate Blunderbuss Hand Cannon, 0.75 m | shotgun (the Sawed-Off's style) | 18 pellets of 8 in a 120 mrad cone, one charge, a 2.5 shove; gone by 16 m | its own irons (fitted), red dot |
| Net-Slug Scattergun (89) | Gladiator Net-Slug Scattergun, 0.95 m | shotgun (lever) | 6 slugs of 16 in a 28 mrad net, full to 14 m: the shotgun that reaches 20 m | a red dot (its rail blocks are over the line), holo |
| Dragon Pistol (90) | Asian Dynasty Bronze Dragon Pistol, 0.42 m | pistol | 34 a round, three to a body, 0.27 s between shots, 6 rounds | a red dot (the dragon's head blocks the irons) |
| Siege Culverin (91) | Medieval Siege Culverin Hand Cannon, 0.95 m | revolver (single heavy shot) | 110 a ball (a body kill to 15 m), a shove of 6, one charge, shells | its own irons (fitted), red dot, holo |
| Scorpio (92) | Roman Scorpio Dart Carbine, 1.0 m | Crossbow (flying bolt) | 55 a dart (two kill) at 90 m/s, 0.37 s between, four darts | its own irons (fitted), red dot, holo |
| Harpoon Bolter (93) | Viking Runic Harpoon Bolter, 1.05 m | Crossbow (flying bolt) | 90 a harpoon that reels whoever lives 3.5 m in, but 50 m/s and a steep drop; single-shot | its own irons (fitted), red dot |
| Deck-Sweeper (94) | Pirate Deck-Sweeper Volley Carbine, 0.95 m | shotgun (both barrels) | four barrels one at a time (7 pellets of 10), or the second trigger fires all of them at once | a red dot (no sight line on the rail), holo |
| Obsidian Rifle (95) | Aztec Macuahuitl Obsidian-Shard Rifle, 1.0 m | rifle | 25 a round at 600 rpm: four to a body inside 12 m (0.3 s), half damage by 30 m | its own irons (fitted), red dot, holo, 2x |
| Bamboo Rockets (96) | Dynasty Bamboo Rocket Shotgun, 0.95 m | launchers (short rockets) | 4 small rockets a pull (12 impact, 30 splash over 1.8 m), burst by 24 m, two pulls a load | its own irons (fitted), red dot, holo |
| Frost-Bore (97) | Viking Frost-Bore Shard Cannon, 1.0 m | Flak Cannon (shards) | 6 shards of 14 that bounce once, each chilling 0.08 for 2 s (the Freeze Ray's chill) | its own irons (fitted), red dot, holo |

Hold points read off side and top views on a 1 cm grid (gridview), as for the first nine. Pictures:
`docs/pictures/new-guns-2.jpg` (each gun from the side and in first person, at the hip and aimed).

**Answered (owner, 2026-12-13: "your recs are good, go with them"; `wip/frost-harpoon`).**

- **The Frost-Bore freezes on a solid hit** (shared `sim/frost.ts`). Each shard still adds its chill (the classic slow).
  `FROST_SOLID_HITS` (4) shards of one blast (the shards fired on the same tick) into the same target within
  `FROST_SOLID_WINDOW_SECONDS` (1 s) of the first freeze it solid for `FROST_SOLID_SECONDS` (1 s): no moving, turning,
  jumping, sprinting, shooting, throwing, striking or using, and every hit still lands. It is the chill bar's own freeze
  (`frozenTicks`, the `STATUS_FROZEN` bit, replicated as before; nothing new on the wire), which a full chill bar from
  the Freeze Ray's beam also gives, so both now hold the look and both leave the target immune to another chill freeze
  for `FREEZE_IMMUNE_SECONDS` (4 s) after the thaw; meanwhile chill still builds to `FREEZE_IMMUNE_CHILL_CAP` (0.9, a
  hard slow); the Freeze Ray beam's full-bar freeze holding the look and giving the immunity is the owner's OK
  (2026-12-13). The Freeze Ray's freeze blast (the block of ice) is its own thing and isn't touched by the immunity,
  but held in its ice your look is held too (owner, 2026-12-13), as in a Frost-Bore freeze. Bots
  freeze like players (their aim and feet held). Vehicles only take the shards' damage; anyone in a seat is never frozen
  solid (the seat holds them already). The look: the existing frozen shell (the crystal-shard aura, or the still ice
  block) on a frozen character, and in first person the freeze blast's gentle frost over the view's edges (`#frost-view`,
  eased in and out, paler and slower with Reduce flashing on; the flicker check's freeze moment already covers it). A
  point-blank blast (2.5 m) freezes; from 20 m it only chills.
- **The Harpoon Bolter pulls** (shared `sim/reel.ts`). A harpoon that hits a player or bot who lives reels them up to
  `HARPOON_PULL_METRES` (3.5 m) toward the shooter over about `HARPOON_PULL_SECONDS` (0.35 s), never closer than
  `HARPOON_PULL_GAP` (1.5 m): a push velocity each tick (what the Grapple Hook's reel and a disc's knock use), so walls
  and the level stop it as they stop walking. It breaks when the line between them is blocked, when either dies or is
  seated, iced or on a zipline, and after `HARPOON_PULL_MAX_SECONDS` (0.6 s) stuck. Not pulled (heavy): anyone in a
  vehicle or turret seat, held in a freeze blast's ice, or `HARPOON_HEAVY_SIZE` (1.5) or bigger (a Roulette giant);
  vehicles only take the hit. A fall while reeled is the shooter's kill. Drawn with the Grapple Hook's rope
  (`GameView.addRope`, whose end can now follow a body), from the shooter's muzzle to the one reeled in, on a new `reel`
  event (protocol addition; older clients ignore it). Its damage went from 120 (a kill) to 90 so a 100-health body lives
  through it and is reeled in (owner, 2026-12-13). Later, if it feels bad in play: a pulled human's own screen is
  corrected in tugs during the pull (the host moves them; their prediction learns it from each snapshot, as for a
  disc's knock), so predicting the reel on their client is parked.

Pictures: `docs/pictures/frost-harpoon-frozen.png` (a frozen bot, third person), `frost-harpoon-edge.png` (your own
view frozen: the frosted edge), `frost-harpoon-pull.png` (a harpoon's pull, mid-way).

**Owner questions.** The Siege Culverin is a shouldered gun on the revolver family's rules, in
slot 4 with shells: right slot? Where do the sixteen go in the weapon sets (the Historical set's periods: Rome, Vikings,
medieval, Dynasty, Mesoamerica, Pirates, Civil War)?

## New guns, first nine (2026-11-30)

The owner's own Meshy models of 2026-11-27 (Meshy, owned; docs/WEAPONS_INTAKE_1127.md #28-#36), each a new weapon on
its family's rules, its numbers a step off its family's gun (no pairs: dual wielding stays with the four guns that have it, the owner's call); held copies (`heldTriangles` four times the shared cut,
0.004 error) at Medium and High; a pickup each, at the end of the list; not in a weapon set yet (the owner places them).

| Weapon (code) | Model | Family, and how it differs | Sights |
|---|---|---|---|
| Covert Pistol (73) | Walther PPK Covert Pistol, 0.16 m | pistol: 22 damage, 7 rounds | its own irons (fitted), a red dot offered |
| Duty Pistol (74) | SIG P229 Duty Pistol, 0.19 m | pistol: 27 damage, 12 rounds | its own irons (fitted), a red dot offered |
| Scorpion EVO (75) | CZ Scorpion EVO 3, 0.62 m | smg: 14 damage, 30 rounds | a red dot (its flip-ups didn't fit: blocked), holo and 2x offered |
| Micro Uzi (76) | Micro Uzi, 0.58 m | machine pistol: 32 rounds | a red dot (its rear sight sits over the stock hinge) |
| P90 (77) | FN P90, 0.5 m | smg: 13 damage, 50 rounds, a slower reload | a red dot (a bullpup: the rail's rear is over the stock), holo and 2x offered |
| APC9 (78) | B&T APC9, 0.62 m | smg: 16 damage, a little slower, its own small climb (since 2026-12-12; on the family's pattern it had none) | its own irons (fitted), red dot, holo and 2x offered |
| Jungle Carbine (79) | Vietnam Jungle Carbine, 0.99 m | rifle: 20 rounds | a red dot (its carry-handle sight blocked the fit), holo and 2x offered |
| M1 Garand (80) | WW2 M1 Garand, 1.1 m | battle rifle, semi only: 34 damage, 8 rounds, a round every 0.25 s (0.17 s before 2026-12-12), reloads only empty | its own irons (fitted), red dot, holo and 2x offered |
| Squad Rifle (81) | WW2 Squad Automatic Rifle, 1.2 m | rifle: 24 damage (26 before 2026-12-12), slower, 20 rounds | its own irons (fitted), red dot, holo and 2x offered |

Hold points read off a side view on a 1 cm grid (gridview): the grip in the pistol grip's middle (the rifle wrist for
the Garand and the Squad Rifle), the support under the handguard, the butt in the shoulder; the pistols' grips moved
down until the hands stay out of the sight picture (sightPose.test.ts).

## Heat-Seeker (2026-11-29)

Owner, 2026-11-28: a heat-seeking RPG as a new launcher, the Swarm Launcher's homing on the RPG. **Heat-Seeker**
(`core.heat_rpg`, code 72; content/weapons/heat_rpg.json): the owner's Modular Classic RPG (rpg7, as Blast Rockets and
the Guided Rocket carry it) firing one rocket at a time that turns toward the nearest enemy ahead of it within 55 m
that it can see (`projectile.homing`, sim/match.ts `steer`, the swarm's rule) at 2.2 rad/s (the swarm's 2.6): a target
2.5 m off the line at 22 m is caught, a late sidestep still beats it. 22 m/s (the Rocket Launcher's 30), splash 95 over
4 m, impact 30, vehicles twice; one in the tube, 6 carried. A pickup (40 s) and in the Armory; not in a weapon set yet (a set's list moves every set's rolls and spawn guns: the owner's call where it goes). Aimed
over the tube, no sight (content/optics.json `none`).

### Swarm Launcher: how a volley looks (2026-12-29)

Drawing only (`game/swarmFx.ts`; `?perfoff=swarmlook` for the look before it). Behind each rocket a narrow flame, white-hot at the
nozzle and orange to its tip, and a thin grey trail that follows its turns and is gone in 0.15 s; at the four tubes a short flame
each, 10 degrees off the barrel at most; three small sparks at an impact within 40 m. All flames and trails are one mesh and one draw,
from fixed lists (64 flames within 90 m, 32 trails within 45 m, 6 volleys). Low: flames only. Reduce flashing: the tubes' flames ease
in, smaller and dim. The Bamboo Rockets share the match's look `swarm` and keep their own exhaust: the shooter's gun says whose a
rocket is (view.ts `swarmLaunched`). Pictures, cost and flicker figures: docs/verify/2026-12-29-swarm-look/.

In your own hands (`game/swarmHeld.ts`, the same switch): a shot shoves the gun back 56 mm and up 5.4 degrees at most and it rests
after 0.3 s, a picture only; the camera, the aim and the recoil are as they were. The model's four cyan lights are the volleys left:
the topmost goes out first, over 0.2 s (0.5 s with Reduce flashing), and a reload fills them from the lowest by the reload's own
clock; broken off, they show what is loaded. Dark covers over the spent ones, one mesh and one material a seat, nothing drawn with
a full gun. Pictures: docs/verify/2026-12-30-swarm-held/.

## Gunplay (GUNPLAY_SPEC.md; status in GUNPLAY_GAPS.md)

The gunplay model lives in `sim/gunplay.ts`, driven by each
`WeaponDefinition`: a `family` gives defaults and the weapon's own
`ballistic`, `accuracy`, `kick`, `reload`, `falloff`, `headshot` and
`legshot` override them. Server, client prediction and bots run the same
code.

- **Bullets fly.** Conventional guns fire ballistic bullets: the first 8 m
  are an instant ray, then the round flies at its muzzle velocity, drops
  under gravity and is integrated in two sub-steps a tick. Lag compensation
  rewinds targets for the near ray and for the ticks the shot spent reaching
  the server, then the bullet flies against the live world: you lead for
  travel, never for latency. Beams, the railgun, the gilded pistol and
  shotgun pellets stay hitscan; rockets, grenades and plasma are slow
  projectiles as before.
- **Recoil is mechanical and learnable.** Every round kicks the real aim by
  the weapon's deterministic pattern (with a small, bounded, deterministic
  sideways wobble). Let go and the aim settles back to where the spray
  started along the weapon's own curve. Pull down against it and the recoil
  is used up instead of turning your view, so it never overshoots. The
  camera shows it; the viewmodel kick and a light shake are visual only.
- **Spread** = base + movement + air + sustained fire after the first
  `tight` rounds, capped, then scaled by stance and the sights (accuracy
  blends in while the sights come up; firing is never blocked).
- **Reloads** are staged: magazine out (its rounds go back to reserve; a
  tactical reload keeps one chambered), new magazine in, then the bolt on an
  empty reload. Shotguns and the revolver load round by round and each round
  can be fired straight away. Firing (with a round ready), swapping, sprinting
  off and using something all stop a reload where it is. Tactical reloads are
  quicker than empty ones.
- **Damage** falls off with distance by family and body zones multiply by
  family (shotgun heads ×1.25, precision ×3). Lethality (arcade / standard /
  tactical) scales all of it; Ballistics (arcade / standard / advanced)
  scales velocity and drop.
- **Materials.** Free blocks, props and destructibles are glass, wood,
  drywall, brick, concrete, metal and so on; rounds go through thin cover
  with what energy they have left and come out weaker, and rarely glance off
  metal at a grazing angle. Tile structure counts as concrete.
- **Feedback.** Body hits draw a diamond, head hits a bigger red one with a
  ding, armor a blue square with a clank, kills a sharp X with a crunchy
  confirmation that climbs in pitch with each kill in a row. Tracers fly at
  real speed and only on tracer rounds (`tracerEvery`, plus the magazine's
  last rounds).

**Benchmark weapons** (spec §51 and the seven of GUNPLAY_DIRECTION.md; the
feel audit and the reasoning are in [GUNPLAY_AUDIT.md](GUNPLAY_AUDIT.md)):

| | Service Pistol | Heavy Revolver | SMG | Assault Rifle | Shotgun | Precision (Sniper Rifle) | Rocket Launcher |
|---|---|---|---|---|---|---|---|
| Weapon | `core.pistol` | `core.revolver` | `core.smg` | `core.rifle` | `core.shotgun` | `core.sniper` | `core.rockets` |
| Damage (body) | 24 | 90 (head kills at any range) | 11 | 18 | 10 pellets × 12 | 80 (head ×3) | 40 hit + 120 splash, 5 m |
| Rate | 360 rpm, semi | 90 rpm, semi | 900 rpm | 600 rpm | 80 rpm | 48 rpm | a rocket per 1.5 s |
| Magazine | 12 | 5 | 32 | 30 | 6 | 5 | 1 |
| Velocity | 375 m/s | 300 m/s | 400 m/s | 820 m/s | hitscan pellets | 950 m/s, 2.5 × gravity | 30 m/s |
| First kick | 0.012 rad | 0.12 rad | 0.003 rad, climbing to 0.011 | 0.010, 0.0085, 0.0085, then less each round down to 0.003 (since 2026-12-12; was 0.0085 a round with no end) | 0.06 rad | 0.07 rad | — |
| Spread | true first shot | true first shot, true again 0.6 s later (its own pace); 0.022 wider any sooner | tight 5 rounds, then +0.005/round to 0.05 (since 2026-12-12; was +0.0065 to 0.09) | tight 3, then +0.0012 | fixed 0.075 pattern | exact once settled; 0.03 no-scope | — |
| Reload tactical / empty | 0.83 / 1.1 s | round by round: 0.3 s + 0.3 s a round + 0.17 s | 0.9 / 1.2 s | 1.4 / 1.8 s | shell by shell | 1.5 / 1.83 s | 0.9 s |
| Equip | 0.15 s | 0.27 s | 0.2 s | 0.33 s | 0.27 s | 0.5 s | 0.53 s |
| Falloff | 18→45 m to 65% | 25→60 m to 70% | 12→35 m to 55% (steep) | 30→80 m to 75% | 6→22 m to 25% (steep) | 150→300 m to 90% | self-damage ×0.75 |

The **Heavy Revolver** (slot 2, pickup `core.weapon_revolver`) uses the Meshy community Revolver Rustique (CC0 per
the owner, `guns/revolver_rustique.glb`, since the weapons intake of 2026-11-06, below); it replaced the earlier Meshy
revolver (`guns/ironclad_revolver.glb`: the 2026-01-26 download, its lettering painted out; still built), and the
Quaternius revolver stays its fallback. Its holds are read
off the model's own grip (`grip` / `support` in the weapon's `content/weapons/<name>.json`); aiming down the sights
lines the top of the front and rear sights up under the eye.

**Training Range** (`maps/training_range.json`, built by
`maps/training_range.json`): the gunplay test arena
of GUNPLAY_DIRECTION.md, described in [GUNPLAY_AUDIT.md](GUNPLAY_AUDIT.md#gunplay-test-arena).

**Ammo boxes** (2026-11-13; `sim/resupply.ts`). A map's Ammo Box (`core.ammo`,
placed as a pickup in MapMaker) is a solid crate in play, the Weapons Cache (the owner's diorama of 2026-11-28: an
"Ammo Resupply" crate on a pallet with rockets standing by it, 1.23 × 0.95 × 1.0 m; also a MapMaker prop, Crates &
Barrels; it was the WWII Ammo Crate):
press Use beside it (within 1.5 m) to resupply, which fills every carried gun's
reserve and underbarrel rounds and tops your grenades up to their kind's most
(none carried: the weapon set's first kind; never sandbags, the airstrike flare or
another kit). Each crate holds 10 resupplies; each player waits 4 s between two.
Emptied or destroyed, it is gone until its pickup's respawn time (at least 20 s)
has passed, then back full. The **Ammo Box Kit** (`core.ammo_box_kit`, a
throwable carried like Sandbags, one at a time) sets one down where it lands: 10
resupplies for 2 minutes, one per player (setting down another takes the first
away). Shots and blasts hurt a box (80 health placed, 60 deployed); destroyed, it
**cooks off**: a round of small blasts round it over 2.6 s (16 at the centre, 3 at
the 2.4 m edge), from one for an empty box to eight for a full one, credited to
whoever destroyed it. Tanks refill their cannon pulled up beside a placed crate
(a use). Bots short of ammo walk to a box and press Use; a box being shot (under
60 % health) is off their list, and a cook-off is a hazard they wait out.
**Ammo pickups.** Typed boxes (Light, Rifle, Shells, Sniper, Explosives,
Energy Cells, Fuel, Chem; colour-coded, owner 2026-11-28: the Universal Tactical Ammo Box for rifle, explosives,
cells, fuel and chem, the Universal Cardstock Ammo Box for light rounds, shells and sniper rounds, each built in its
ammo's colour over its own shading (prepare-guns.mjs `shade`: the printing, band and wear kept), one model a type, `pickups/ammo_<type>_box.glb`; the code-built striped box only while
one loads) fill every weapon of that type
with a full pickup; Explosives also refill underbarrel grenades. (A random
pickup that rolls the general Ammo Box stays a walk-over pickup: half a pickup
to every weapon and one underbarrel grenade.)

**Throwables (G).** One kind is carried at a time, with a count shown beside
the ammo. Frag grenades bounce and go off after 2.5 s (everyone spawns with
one; packs give two, up to four). Proximity mines stick where they land, arm
after 1.2 s and go off when an enemy comes within 2.2 m. Bots throw grenades
at targets 6–18 m away. Each throwable with a model (content/throwables.json
`view`) shows it in your hands while you line up the throw (G held: the gun goes away, both hands on it), in flight
and lying as a pickup (two of it on the ring); see "Weapons intake of 2026-11-06" below.

**Destruction.** Destructible entities: crate, explosive barrel, breakable
wall, window pane (one hit), board barricade, gas cylinder (explodes) and
generator (explodes). Panes and boards snap to doorways and windows. 84 props
are breakable too, and powder kegs, machines, valves and fire baskets explode.
Explosions chain into other destructibles in range.

## The Battle Rifle: fire modes, full-quality model, a real optic (2026-11-16)

The owner (2026-11-16): fire modes for the Battle Rifle, single and a 3-round burst; "can't you just use the same one
but not reduce quality?"; and a real 3-4x scope instead of the modelled one.

**Fire modes** (spec §36; shared `sim/fireModes.ts`). A weapon may list `fireModes` (content/weapons); the first is its
own trigger (`fireMode`, `fireIntervalTicks`, `burst`, `kick`), a later one overrides the interval, the burst and the
kick. **U** switches round them (B, the usual key, is the quick-message and order key: `FIRE_MODE_KEY`, reserved for the
weapon wheel), with a small click (the magazine's metal click, quieter and higher); the HUD shows the mode under the
weapon's name (pips: one round, the burst's count, a bar for auto; then its name and U). The mode wanted rides in
every input (`PlayerInput.fireMode`, an index; absent keeps the gun's), so the host applies it (`WeaponState.mode`) and
client prediction replays it input for input like the trigger itself; an older host ignores it (first mode). A burst
fired in one mode finishes on its own timer if the mode changes mid-burst. Weapons without a list read through the
same code with their one mode: the Burst Rifle (3 × 4 ticks, 24-tick cycle) and every semi-auto fire exactly as before
(`fireModes.test.ts` checks every weapon). Bots burst inside 22 m and fire single past it, with a 3 m band either way
(`bots/fireModePick.ts`).

| Battle Rifle | Single | Burst |
|---|---|---|
| Trigger | one round a press, at most every 12 ticks (300 rpm) | 3 rounds 5 ticks apart (720 rpm), next burst 33 ticks after the first round |
| Kick per round (pitch / yaw, mrad) | 26, 30, 34 up (the weapon's) | 7, 6 up; 15 right then 20 back left (the burst's own) |
| Body kill, perfect control | 0.60 s (4 rounds) | 0.55 s (a burst and a round) |
| Two heads, perfect control | 0.20 s | 0.083 s (in one burst) |
| No recoil control, chest aim (10 / 20 / 30 / 40 m) | 0.60 / 0.40 / 0.42 / 2.8 s | 0.55 / 0.17 / 0.57 s / no kill in 3 s |
| No recoil control, head aim (10 / 20 / 30 m) | 0.20 / 0.20 / 0.22 s | 0.083 / 0.55 / 0.57 s |

(The 0.17 s and 0.40 s at 20 m: the climb walks a chest-aimed round into the head, for both.) So the burst is the
close-quarters mode: the burst's second round jumps sideways too quickly to pull against, so two heads in one burst
only work inside about 12 m and past 35 m a burst mostly misses; Single owns range. The Battle Rifle's place is kept:
never the quickest body kill of the rifles on paper (the Assault Rifle's 0.5 s up close), its case the first shot, the
head and what's behind cover. The Battle Rifle was a 300 rpm automatic before; Single is now its trigger (the owner's
"single and triple").

**The model at full quality.** Same model, the Meshy Community Frontier Rifle (provenance kept: community CC0, its post
URL). What lost its quality: the 820,000-triangle download was cut to 14,000 triangles (1.7 %, at a 3 cm error) and
its colour repainted onto new charts at 1024 px with a 512 px normal map, the metal and roughness thrown away for a
matte finish, and there was no `held` copy: your own hands drew everyone's copy. Now (`content/guns.json`,
`heldTriangles`, a new option of `tools/content/prepare-guns.mjs`): your own hands draw a second cut of the same
download, 60,000 triangles at a 0.7 mm error, in exactly the world copy's frame (the holds, muzzle and optic numbers
carry over), with the download's own metal and roughness (`pbr`); Medium 1024 px colour, 512 normal, 256 metal/roughness
(2.5 MB download); High 2048 / 1024 / 512 (3.3 MB). Everyone else's copy stays 14,000 triangles with its 2,796-triangle
lower level of detail from 12 m, now with metal and roughness too (0.95 MB, was 0.98). Cost in your hands at High:
about 29 MB of video memory for the maps (as every held gun: docs above) and about 2 MB of geometry, one draw call;
the extra triangles are one mesh near the eye. The held copies have their own budget tier, `heldHero` (80,000
triangles, 9 MB).

| Copy | Triangles | Colour | Normal | Metal/roughness | File |
|---|---|---|---|---|---|
| Before: everyone's and yours | 13,988 (+2,796 LOD) | 1024 | 512 | none (matte) | 0.98 MB |
| Everyone's | 13,988 (+2,796 LOD) | 1024 | 512 | 256 | 0.95 MB |
| Yours, Medium | 60,000 | 1024 | 512 | 256 | 2.5 MB |
| Yours, High | 60,000 | 2048 | 1024 | 512 | 3.3 MB |

**A real 3.5x optic** (`view.optic`, client `game/opticView.ts`). The Frontier Rifle's own scope tube is straight and
level on the bore's line (side and rear views on a 1 cm grid): its eyepiece glass is at [0, 0.133, -0.262] on the
model, 14 mm clear radius. Aiming brings that eyepiece 12 cm in front of the eye (beyond the camera's 10 cm near
plane); once the sights are up the eye eases onto it (0.12 s): the camera narrows to 3.5 times the hip view (the
scene's own rendering, post-processing, fog and level of detail: no second render), while the gun is drawn at a field
of view of its own by squashing it across the view axis (a node between the camera and the gun), so the eyepiece's
glass fills 62 % of the screen's half-height. A depth-only disc on the glass, drawn first in the gun's rendering group,
keeps the tube's inside from covering the view; the HUD draws the reticle (since the optics pass a chevron between
three posts, its tip the aim, with the holdover ticks under it: spec §15, "Optics by gun") inside the glass and shades everything round it (the eyepiece's shadow), fading in over
the second half of the move. Scope sway and Shift to hold your breath work as on the scoped rifles; zoomed look speed
follows the zoom (spec §15). It is not a `zoomFov` scope to the sim: hip fire keeps the rifle's true first shot (no
no-scope penalty) and the sights tighten it like any rifle's (spec §15: ADS never mandatory). No glint or bright
moment (Reduce flashing unaffected).

## Gunplay pass 2 (2026-11-08): identities, readouts, the Battle Rifle

The owner-approved candidates 1-6 of docs/GUNPLAY_AUDIT.md (its "Pass 2" section has every number, before and after):
- **SMG vs Assault Rifle:** SMG 15 damage (falloff from 15 m): 0.40 s to 15 m. The rifle family falls off 25-70 m to
  60 %: it owns 20-50 m; the Precision Rifle is quickest from 100 m.
- **Shotguns:** pump 10 × 12 in 55 mrad, family falloff 8-28 m: one shell kills to 9 m. Sawed-Off 14 × 10 in 85 mrad
  (both barrels to 9 m), Auto Shotgun 8 × 8 in 65 mrad (three shells at 10 m).
- **Long guns:** Precision Rifle 90 damage, 50-tick bolt (two body shots in 0.83-0.97 s); Marksman 34 at 200 rpm
  (three to 60 m); the Pulse Pistol's beam falls off 15-45 m to 45 %.
- **Reloads:** a quick-melee press breaks a reload (host and prediction); auto-reload (Options → Controls, on by
  default, `BUTTON_AUTO_RELOAD`); Spin Gun draw 0.93 s (was 1.23).
- **Readouts** (Options → HUD, both off by default): damage numbers over what you hit (bodies, and on boards, crates
  and barrels what the round would do to a body) and a spray-pattern panel (`game/combatReadouts.ts`).
- **The Battle Rifle** (`core.battle_rifle`, code 49, slot 3, rifle ammo, the `battle_rifle` family's first weapon;
  spec gap G2): model the Meshy Community Frontier Rifle (built 2026-10-29, CC0 per the owner, provenance already
  recorded; unused since 2026-11-06). Pickup `core.weapon_battle_rifle` (20 s); in the Military set and on the Training
  Range's front rack (x -2, z 20, placed in MapMaker). Sound `fire.heavy`. Holds read off a 5 cm grid and checked on
  the grip sheet. The 3DModelsCC0 pack has no FAL, M14, G3 or SCAR (its 19 models are listed in IMPORT_LIST.md), and
  the Drive's newest Meshy downloads (2026-11-08) are vehicles: TNR, Cyber Fang and an unnamed one rendered as bikes
  and a buggy, and Sky Cruiser, Dust Runner and Recon Trike by name (not downloaded).
- **Lever action: not made.** The Frontier Rifle is a scoped modern rifle, not a lever gun, and no lever-action model
  is in the repo or the Drive.

## Weapon replacements of 2026-11-29 (batch 5)

The owner's uploads of 2026-11-28 (Meshy, owned; QUEUE Features "Weapon replacements batch 5"), built by
`tools/content/prepare-guns.mjs` in pack `meshy-owned-drive-1127` as batches 1-4 were. Every weapon keeps its rules,
numbers, sounds and sets; its model, held copies, hold and muzzle changed (the Heart Taser also its name). Lit parts glow
steadily (Reduce flashing has nothing to calm). The models they replaced are no longer built (the kit models stay the
fallbacks).

| Download | Now the model of | Build (everyone / held) | Sight |
|---|---|---|---|
| Hornet Needler | Hornet | 9k / 40k, 0.32 m, grip raked 30°, its amber panels gently lit | none: its spiked crest covers its top (no optic, as before) |
| Heavy Flak Cannon | Flak Cannon | 12k / 50k, 0.8 m, both hands on its two pistol grips; drawn further out and lower (under 11 % of the screen) | a holographic sight on its flat top as before, a red dot offered |
| Laser Blaster Pistol | Laser Blaster | 9k / 40k, 0.27 m, its copper coils lit | its post sights, fitted (red dot offered on its mini-rail) |
| Pulse Pistol | Pulse Pistol | 9k / 40k, 0.26 m, its cyan cells lit | its notch sights, fitted |
| Heart Seeker Health Gun | Heart Seeker (was the Heart Taser; id `heart_taser` kept, owner 2026-11-28) | 9k / 40k, 0.28 m, its emerald chamber lit, its red crosses green (as the medkit's) | its sights, fitted now (was aimed with the gun's top) |
| Fort Wars Building Tool | Builder | 9k / 40k, 0.42 m, held by its D-handle like a pistol, its blueprint screen lit; an untextured copy `guns/fort_builder_plain.glb` (`flat`, 7.5k) for tinting, not drawn yet | — (a tool) |

## Weapon replacements of 2026-11-28 (batch 4, the last)

The intake's last "Replace" rows (docs/WEAPONS_INTAKE_1127.md), the owner's own Meshy models (Meshy, owned), built by
`tools/content/prepare-guns.mjs` in pack `meshy-owned-drive-1127` as batches 1-3 were. Every weapon keeps its rules,
numbers, sounds and sets; its model, held copies, hold and muzzle changed. Lit and liquid parts glow (`glow`: a steady
emissive map of the parts in the glow's hue; nothing flickers, so Reduce flashing has nothing to calm). The models they
replaced are no longer built (the kit models stay the fallbacks).

| Download | Now the model of | Build (everyone / held) | Sight |
|---|---|---|---|
| Cryo-Gel Slick Sprayer | Oil Slicker | 12k / 50k, 0.85 m, its cyan gel lines lit | its flip-ups, fitted (no optic) |
| Monofilament Ricochet Launcher | Disc Launcher | 12k / 50k, 0.85 m | its tall flip-up aperture and front post, fitted by hand (a holo or red dot on its rail stood behind one or the other: irons only now) |
| Horizontal Disc Crossbow | Arena Disc | 12k / 50k, 0.9 m (its bow 0.87 m across), its cyan lines lit | a holographic sight on its rail as before, a red dot offered |
| Pink Bubble Blaster | Goo Gun (the Bubble Blaster's until 2026-12-02) | 12k / 50k, 0.8 m, its globe (and pink panels) gently lit | a red dot on its rail as before, a holo offered |
| Tactical Biohazard Goo Gun | Acid Blaster (the Goo Gun's until 2026-12-02) | 12k / 50k, 0.85 m, its tank lit; a long gun at the shoulder | its flip-ups, fitted |
| Viking Freeze Ray Pistol | Freeze Ray | 10k / 40k, 0.36 m, grip raked 22°, its ice crystals lit | its nubs, fitted |
| Tactical Combat Knife | Knife | 6k / 24k, 0.3 m; an untextured copy `guns/combat_knife_plain.glb` (`flat`) for tinted colour variants, not drawn yet | — |
| Viking Battleaxe | Battle Axe | 10k / 40k, 0.8 m, its blade below the haft (the edge leads the cut); its alt shot's flash from the head | — |
| Mesoamerican Obsidian Spear | Spear, held and thrown | 12k / 40k, 2 m, gripped at z -0.35 as before | — |
| MK2 Fragmentation Grenade | the Frag Grenade (the Military set keeps its M67) | 3k, 0.11 m tall | — |
| AN-M8 HC Smoke Grenade | the Smoke Grenade (the Sci-fi set keeps its own) | 3k, 0.15 m tall | — |
| 40mm Grenade Round | the Grenade Launcher's (and the underbarrel's) round in flight, pointing along its flight now (it tumbled) | 2k, 0.11 m | — |
| Micro Swarm Rocket | the Swarm Launcher's rockets in flight (the coded exhaust kept) | 2k, 0.32 m | — |
| RPG-7 PG-7V Rocket | every `rocket` round in flight (Rocket Launcher, Blast Rockets, Guided Rocket, the mounted launcher, the Tank's shell; the coded flame kept) | 2.5k, 0.7 m | — |
| Heavy Anti-Armor Rocket Launcher | Rocket Launcher (back from batch 3) | 12k / 50k, 1.1 m | aimed as an AT4 is, from a sight line beside the tube (content/sight-fit.json: 16 cm left of the bore, level with the tube's top, parallel to it), so its wide rear flare sits low on the right, out of the middle of the view |

**Each gun shoots what its colour says (owner, 2026-12-02: "swap what they shoot").** The pink model fired green bubbles and the green one pink goo, so the models swapped weapons, not the shots: `core.goo_gun` (code 24, its goo, its pink tracer `#ff6ad0`) now carries the Pink Bubble Blaster model, and `core.bubble_blaster` (code 23, its bouncing gas bubbles, its green tracer `#7dff6a`) the Tactical Biohazard model. Each model took what belongs to it: held copies, hold (grip, support, shoulder), `muzzleAt`, the sights (content/optics.json, content/sight-fit.json: the Biohazard model's fitted flip-ups now the Acid Blaster's, the pink model's red dot the Goo Gun's), the glow (content/guns.json) and the icon (by model). Ids, codes, names and saved loadouts stay (a saved optic the new model doesn't offer falls back to its default); the kit fallbacks stay with the weapon they depict. The same day the Bubble Blaster was renamed the **Acid Blaster** (owner; its id `core.bubble_blaster`, code and loadouts kept). Test: packages/shared/test/shotMatchesModel.test.ts.

**Plain scopes** (owner, 2026-11-28: the Brass Sentinel "protrudes out too far"; scopes "more universal", not
steampunk): the Lever-Action and Crossbow carry the owner's plain Scope (`rifle_scope`) at 0.7, low on their rails, the
zoom unchanged; the Brass Sentinel kind stays built but no gun carries it (its own tall mount can't sit low).

**Pictures** (lane B's scratchpad `weapons4/`): the raw downloads (`raw/`), gridded side and top views (`grid/`),
before/after inspect views, first person hip and aimed (melee: swing frames), third person (`before/`, `after/`), the
after side views on one sheet (`sheet.png`), grip sheets (`grips-before/`, `grips-after/`) and the scopes (`scopes/`).

## Drawn size and the spear's hold (2026-12-04)

A weapon's model can be drawn at another size than it was built: `view.modelScale` in every view (the shields, grown
with their `guard.size`), `view.modelScale3p` on top of it everywhere but first person (`game/weaponScale.ts`:
others' hands, your own third person, Character Select, pickups, a thrown spear). Character Select used neither
before, so it drew the shields at their old size. The Spear's model (the owner's Obsidian Spear, 2 m) has a 6.5 cm
shaft and a 13 × 26 cm feathered head, a ceremonial piece: `modelScale3p` [0.45, 0.45, 0.95] draws a 1.9 m spear
with a 3 cm shaft; first person keeps the model as tuned. Beside a shield the spear stands nearly upright in the right
hand, the point above the head (`SPEAR_SHIELD_3P`; owner, 2026-12-04: held level at the hip it read as a huge pole
across the shield, and from the front as a stub). Two-handed without a shield it keeps the low guard.

## Wrists on melee weapons, third person (2026-12-14)

Owner, 2026-12-14, from Character Select: "those wrists though..." (Kato Emberline's battle axe, Shaka Mpande's spear
beside his shield, Decimus Stonejaw's gladius). Measured with the grip sheet (`?mode=grips`: `__grips.pose(look,
'loadout', 'third')` holds the look's thematic loadout as Character Select does, `__grips.wrists()` gives each wrist's
bend off its rest, `__grips.meleeWrist(false)` puts the old hold back), the right wrist bent 177° (Kato), 165° (Elder
Tomo's katana), 157° (Emir Tariq's scimitar), 153 to 171° (the Vikings' axes), 113 to 127° (the spears beside a
shield: Shaka, the Zulu Warrior, the Gladiatrix). Not a rig problem: two causes in the hold (`game/shieldArm3p.ts`).

- **The fist was half a turn off on an axe, a Scimitar or a katana** (edge along the model's y). The third-person guard
  keeps those weapons' own turn, but the hand took first person's fist for a blade turned a quarter, so its fingers
  pointed back at the elbow and its palm out. `fist3p` closes the fist for the turn the guard gives: the fingers round
  the front, the palm in. A sword (edge along x) is turned edge-forward and keeps first person's fist.
- **The spear beside a shield hung at the arm's full length** with the hand turned to the shaft, so the wrist folded a
  quarter turn. It is now held in that fist, the hand up and forward (`SPEAR_SHIELD_FIST_3P`: the elbow bent, the
  forearm reaching forward under it, as one holds a staff upright), the shaft as upright as before.
- The elbow's bend (`straightWristPole`) now points where the forearm lines up with the fist, so the arm follows the
  hand rather than the wrist folding to meet it.

After: every right wrist on a held loadout weapon bends 27 to 55° (two-handed spears and the gladius were already
there, 44 to 52°, and barely move). The free left hand by the thigh (about 94°) is its relaxed rest and unchanged.
Pictures (top row before, bottom after; hand, front, side): docs/pictures/fixes-1214-wrists-kato.jpg, -shaka.jpg,
-gladiator.jpg, -others.jpg (Elder Tomo, the Emir, both Vikings, the Zulu Warrior, the Gladiatrix), and in a match
(-match.jpg: a bot with the spear and shield, then the gladius and shield).

## The shield arm (2026-11-29)

**Since 2026-12-02 (`wip/shields-block`) a worn shield blocks as a hit shape** (docs/GUNPLAY_SPEC.md, "Shields that
block"): only what meets its face loses the block share (riot 90 %, space 80 %, gladiator 75 %, zulu 65 %), the second
trigger raises it, and in first person it sits face forward, out at the lower left. The guard
numbers in the tables below are the earlier ones.

Owner's lead, 2026-11-29: the shields covered too much of the first-person view. A shield (`offhand` in its weapon
file: the Gladiator, Riot, Zulu and Space Shields) is now worn on the **left arm**, out to the side:

- **First person:** drawn as a pair's second gun is (game/view.ts `stepShield`, game/pairView.ts `shieldPlace`): under
  its own mirror of the camera's space, your look's arms made a left arm holding it, at the shield's `viewOffset` there,
  its face forward and a little out from the body as a forearm through its straps holds it (`SHIELD_ARM_TURN` in
  shared sim/offhand.ts: 0.1 rad outward; owner, 2026-12-04: the Roman shield read as turned in, its face toward the
  middle, as the 0.45 rad inward edge-on turn of 2026-11-29 had it), the middle of the screen kept clear by where it
  sits: further out to the left and lower (`viewOffset`: Gladiator 0.75, -0.49; Riot 0.74, -0.78; Zulu 0.68, -0.76;
  Space 0.76, -0.47). The cover test (`viewmodelCover.test.ts`) measures each shield turned and at its drawn size
  (`modelScale`, since 2026-12-04: before, the grown Riot and Zulu Shields reached above the aim unmeasured): under the
  11 % budget, its inner edge at least a third of the way out from the centre, its top below the aim. Raised, bash and
  the swing tuck unchanged. While a shield is worn, full-body first person draws the arms.
- **Facing out, a plain inside, the grip held, out of the swing (owner, 2026-12-04: it looked backwards, the sword's
  swing passed over it; fix batch 2026-12-04a).** The shield models face +z as built (third person holds them so), so
  first person has no half turn (`SHIELD_FACE_YAW` 0; the half turn of 2026-12-02 put the face toward the eye): you see
  the shield's inside. The Meshy models are textured alike both sides (the back a mirror of the face), so the view
  draws each opaque part again in a plain colour 6 mm nearer you (game/shieldView.ts `addShieldInside`: dark leather,
  dark polymer behind the Riot Shield, its window kept clear); the face in front still hides it from the front. The
  left hand closes as a fist round an upright grip bar (`shieldHold`, the WeaponHold `handle: 'y'`; the fist is
  game/meleeFist.ts's). While a blade beside it swings, the shield tucks down, out and edge-on (`shieldTuck`,
  `SHIELD_TUCK`: in by a fifth of the swing, back by nine tenths) so the cut passes in front of it, never through it
  (shieldView.test.ts traces every blade beside every shield through the swing). View only: the shield's hit shape and
  guard in the match are unchanged.
- **The Zulu Shield turned round (owner, 2026-12-04).** Its model faces +z as built with its stick and cross-bindings
  on that side; the owner wants those toward the holder and the plain hide toward the enemy (both sides are textured).
  Its weapon file's `view.faceFlip` turns the model half round about its upright inside its own node
  (game/weaponScale.ts `faceFlipModel`, run by `scaleWeaponModel`, which every view calls: first and third person,
  Character Select, a pickup), so everything placed from that node (the first-person place and swing tuck, the
  third-person hold, the hand's grip, the wear marks on the node's +z) sees it as any other shield. First person draws
  no plain inside for it (its own stick side shows); its hold's grip is the stick's middle at the middle height, in
  the turned frame (`[0, 0, -0.056]`), so the left fist closes round the stick. Its hit shape (sim/shieldShape.ts, an
  oval) and guard are unchanged. Another shield can be turned the same way with `faceFlip` alone.
- **In hand by itself** the right hand is free (no right-hand copy); a bash (its melee) drives the shield forward.
- **With a one-handed blade** (`withShield`: the Gladius, Spear, Scimitar and Knife) in hand, a shield you carry is on
  the left arm at the same time and **guards as if it were in hand** (sim/offhand.ts `shieldGuard`, used by the match's
  damage); the blade is held in the right hand alone. Others see it by the snapshot's `oh` (the shield's code; binary
  snapshot version 5, docs/MULTIPLAYER_PROTOCOL.md section 30). With two shields carried, the first in your inventory.
- **Third person:** on the left forearm (CharacterAnimator `holdShield`/`placeShield`): out from the left shoulder,
  forward and down (`SHIELD_HOLD_3P`), turned a little outward, the left hand solved onto its grip.
- **The menu** (Home; until 2026-12-26 Character Select too) shows a character holding its thematic loadout's last weapon (the
  rifle without one) and its shield on the left arm where the loadout has one beside a blade (frontend/menuScene.ts). On
  Characters' stage they stand empty-handed, as the owner's pictures draw them; the weapon is on the card beside them.

A pistol beside a shield (Sgt. Mackie's riot shield and pistol) stays one or the other: the pistol is not a
`withShield` weapon. Making guns work beside a shield would be its own balance question (a guard while shooting).

## Shields and the gladius (2026-11-28, thematic loadouts)

Four melee weapons from the owner's Drive models (Meshy community CC0: pack `meshy-community-drive-1128` in
content/guns.json; built by `tools/content/prepare-guns.mjs`), given first to the characters they suit
(docs/CHARACTERS.md, "Thematic loadouts") and in the Armory like any weapon. The shields guard like the Space Shield
(`guard`: share of damage blocked from the front, within its arc) and slow you a little (`handling.move`).

| Weapon | Model | Guard | Notes |
|---|---|---|---|
| Gladiator Shield | a round Roman parma, 0.62 m | blocks 60 % within 120° | move 0.93 |
| Riot Shield | the owner's SWAT shield, 0.95 m, its peek window cut out and glazed | blocks 70 % within 110° | move 0.88, a strong shove (knockback 10); Reload plants it as cover; see below |
| Zulu Shield | an Ishlangu hide shield, 1.05 m | blocks 55 % within 120° | move 0.95 |
| Gladius | a Roman short sword, 0.66 m | — | 55 damage, quick (24 ticks), 2.3 m reach |

**Glass.** A model entry's `glass` (rules of `light` and `chroma`, like `glow`) moves the triangles whose texture
there is window-coloured into their own clear, two-sided, see-through material (`glaze` in prepare-guns.mjs): the
Riot Shield's window shows what is behind it from both sides. The deployed SWAT shield (`guns/riot_shield_deployed.glb`,
the same glass) is what Reload plants as cover: docs/GUNPLAY_SPEC.md, "A planted shield" (2026-12-03).

## Weapon replacements of 2026-11-28 (batch 3)

Ten more of the owner's own Meshy models (Meshy, owned; docs/WEAPONS_INTAKE_1127.md, the "Replace" rows) and two of
the owner's scope models, built by `tools/content/prepare-guns.mjs` in pack `meshy-owned-drive-1127`. Every weapon keeps
its rules, numbers, sounds and sets; its model, held copies (`heldTriangles`, `heldMaxError` 0.004, 1024/2048 px), hold
and muzzle changed. The models they replaced are no longer built (the kit models stay the fallbacks).

| Download | Now the model of | Build (everyone / held) | Sight |
|---|---|---|---|
| Desert Storm SCAR-Type Rifle | Battle Rifle | 12k / 50k, 0.96 m | the owner's Scope on its top rail (`rifle_scope`), looked through as before (3.5x): its eyepiece the scope's, the scope far enough forward that the rear flip-up stays out of the lens |
| Semi-Automatic Precision DMR | Marksman Rifle | 12k / 50k, 1.05 m | the Scope on its rail (`rifle_scope`), the full-screen scope as before (2.19x, 5.04x on the wheel) |
| Steyr SSG 69 Bolt-Action Sniper | Sniper Rifle | 12k / 50k, 1.14 m | the Scope at 1.1 on its receiver rail (`long_scope`: the fine crosshair, glint), the full-screen scope as before |
| Cyan Charge Plasma Sniper Rifle | Railgun | 12k / 50k, 1.05 m, its cyan cells lit (`glow`) | the Scope on its flat top (`long_scope`), the full-screen scope as before |
| Civil War Lever Repeater | Lever-Action Rifle | 12k / 50k, 1.0 m | the owner's Scope at 0.7 low on its top rail (`rifle_scope`; the Brass Sentinel until 2026-11-28: it stood out too far), the full-screen scope as before |
| Medieval Repeating Arbalest | Crossbow | 12k / 50k, 0.95 m (its bow 0.68 m across) | the owner's Scope at 0.7 low on its rail (`rifle_scope`; the Brass Sentinel until 2026-11-28), the full-screen scope as before |
| Orange Automatic Plasma Rifle | Plasma Rifle | 12k / 50k, 0.85 m, its orange panels lit (`glow`) | a holographic sight on its top rail (the tool's mount), a red dot offered; was the old model's own sight box |
| Tactical Flare Gun | Flare Gun, and the Airstrike Flare in your hands | 9k / 40k, 0.30 m, grip raked 24° | its notch and post, fitted (no optic: the HUD's dot kept) |
| 40mm Revolving Cylinder Grenade Launcher | Grenade Launcher | 12k / 50k, 0.85 m | its flip-ups, fitted (no optic) |
| Micro-Missile Swarm Launcher | Swarm Launcher | 14k / 60k, 0.95 m, its cyan lights lit (`glow`); taller than the kit launcher: drawn further out and lower (11 % of the screen at most) | its nubs, fitted (no optic) |
| Scope | the rifle scope and long-range scope | 5k / 24k, 0.32 m | — |
| Brass Sentinel Scope | the Brass Sentinel scope (no gun carries it since 2026-11-28) | 6k / 30k, 0.30 m | — |

**Scopes of our own** (GUNPLAY_SPEC §15, "A scope of our own"): an optic kind in content/optics.json may carry a
`scopeModel` (the model, its base's middle `foot` and, looked through, its eyepiece `eye` and `radius` at scale 1); each
gun that carries it gives a hand-set `mount` (`at` on its rail, `scale`), and the scope is drawn there for everyone, your
own copy from its sharper model. A different scope is a different kind: a gun swaps by its `default` and `allowed`.

**Not done in this batch:** rockets (the Heavy Anti-Armor Rocket Launcher was built and dropped: its wide rear flare sits 0.2 m ahead of the eye when aimed, as every gun's rear end does, and filled the middle of the aimed view; taken in batch 4, aimed from beside the tube), oil_slicker, disc_launcher, arena_disc, bubble_blaster, goo_gun, flamethrower, freeze_ray,
knife, battle_axe, spear, the frag and smoke grenades and the projectile models (40mm, micro rocket, RPG round): left for a
later batch (HANDOFF).

**Pictures** (lane B's scratchpad `weapons3/`): the raw downloads (`raw/`), gridded side and top views (`grid/`, the
scoped guns with their scope in place: `*_scoped.png`), before/after inspect views and first person hip and aimed and
third person (`before/`, `after/`), the after side views on one sheet (`sheet.png`) and the grip sheets (`grips-before/`,
`grips-after/`).

## Weapon replacements of 2026-11-28 (batch 2)

Twelve more of the owner's own Meshy models (Meshy, owned; docs/WEAPONS_INTAKE_1127.md, the "Replace" rows), built by
`tools/content/prepare-guns.mjs` in the same pack as batch 1 (`meshy-owned-drive-1127`). Every weapon keeps its rules,
numbers, sounds and sets; its model, held copies, hold and muzzle changed. Each everyone-copy has a lower level of
detail from 12 m; your own hands get a finer cut (`heldTriangles`, `heldMaxError` 0.004) at 1024/2048 px with its own
metal and roughness. None has glowing parts. The models they replaced are no longer built (the kit models stay the
fallbacks).

| Download | Now the model of | Build (everyone / held) | Sight |
|---|---|---|---|
| AK-47 Modular Assault Rifle | Assault Rifle | 12k / 50k, 0.88 m | its irons (a rear leaf and a hooded front post) on a railed cover: irons, red dot, holographic, 2x as before |
| MP5K Style PDW | Submachine Gun | 10k / 40k, 0.37 m | flip-up nubs at the ends of its top rail: irons and the same choice; no stock, so held a little ahead of the shoulder, the left hand on its front grip; its sight picture is no longer drawn larger (the rear sight is already near the eye) |
| Glock 19 Modular Sidearm | Pistol | 9k / 40k, 0.20 m | two nubs on a slide-top rail: irons (a hand correction: the tool read the front nub low), red dot |
| Vietnam Tactical Breaching Shotgun | Shotgun | 12k / 50k, 1.0 m | a bead and a receiver rail: irons; its under-barrel launcher is looks only |
| Desert Storm Assault Rifle | Burst Rifle | 12k / 50k, 0.86 m | low flip-up sights on a flat top, level with its stock, so aimed down them the butt fills the bottom of the view: a red dot on the rail by default now (same zoom), irons, holographic and 2x to choose (the old model's front sight stood in a red dot's window; this one's is clear) |
| Western Buffalo Break-Action Cannon | Sawed-Off (owner: sawed-off style) | 10k / 40k, 0.80 m | a bare top rail with a front bead: the red dot on the rail, as before |
| Mesoamerican Obsidian Pump Shotgun | Auto Shotgun | 12k / 50k, 0.98 m | a leaning front post and a rear hump: irons (a hand correction on the front post) |
| Western Classic 6-Shot Revolver | Heavy Revolver | 9k / 40k, 0.34 m | its notch and blade: irons; grip raked 26° (a curved grip) |
| Desert Eagle Modular Hand Cannon | Hand Cannon | 9k / 40k, 0.27 m | irons on its slide rail |
| Modular Machine Pistol | Machine Pistol | 10k / 40k, 0.32 m | irons; no stock, the left hand on the magazine |
| Gold Walther PPK | Gilded Pistol | 9k / 40k, 0.18 m | now on its own irons with a red dot offered (the flintlock's cock stood in the line, so it had no sights) |
| Tactical Rotary Minigun | Spin Gun | 14k / 60k, 1.0 m | none, as before (fired from the hip) |

**Not done in this batch:** the scoped guns whose new models carry no scope (the Battle Rifle's SCAR, the Marksman's DMR, the
Sniper's Steyr, the Lever-Action's Civil War repeater, the Crossbow's arbalest: each aims through a scope today, the
Battle Rifle through its model's own tube) wait on the owner's call on how they aim; the launchers, the specials, melee,
grenades and projectiles are left for a later batch (HANDOFF).

**Pictures** (lane B's scratchpad `weapons2/`): the raw downloads (`raw/`), gridded side and top views of the built models
(`grid/`), before/after inspect views and first person (`before/`, `after/`), the after side views on one sheet
(`sheet.png`) and the grip sheets (`grips-before/`, `grips-after/`).

## Weapon replacements of 2026-11-27 (batch 1)

The owner's own Meshy models (Meshy, owned; docs/WEAPONS_INTAKE_1127.md, the "Replace" rows), built by
`tools/content/prepare-guns.mjs` (pack `meshy-owned-drive-1127`). Each weapon keeps its rules, numbers, sounds and sets;
only the model, its holds and its muzzle changed, the old model kept as the fallback.

| Download | Now the model of | Build | Sight |
|---|---|---|---|
| Singularity Cannon | Singularity Cannon | 14k triangles (2.8k from 12 m) for everyone; your own hands a finer cut, 60k (`heldTriangles`, `heldMaxError` 0.004) at 1024/2048 px; its purple core lit (`glow`, now on the held tiers too) | top rail with flush nubs, no sight of its own (`hasSight` false): a red dot by default, holographic allowed, on the rail (`mount` set by hand: the tool's pick was the stock) |
| Modular Classic RPG | Blast Rockets, Guided Rocket | 12k / 2.4k; held 50k | its leaf sights are not fitted: launchers still aim over the tube (content/optics.json `none`) |
| Steampunk Claw Grapple Gun, Loaded and Unloaded; Deployed Grapple Hook | Grapple Hook (now held as a long gun) | 10k / 2k; held 30k, both poses; the claw 4k | none (a tool) |
| Tactical Combat Medkit | Medkit, Medi-Beam, small health pickup | 7.4k, 1024 px; red crosses recoloured green (owner, 2026-11-03); your own hands a finer cut, 24k (`heldTriangles`, `heldMaxError` 0.005) at 1024/2048 px (2026-12-19), the world copy (also the pickup) left exactly as built (`plainWorld`) | — |
| Weapons Ammo Cache | the Ammo Box pickup (the general one) | 7.5k, its stencilled lettering painted out | — |

**The grapple's two poses.** The loaded gun (claw in) is `view.model`; from a shot until the grapple can fire again
(its fire interval) your own first-person gun shows the unloaded one (`view.spent`, built in the loaded one's frame:
`frameOf` and `align`, CONTENT_PIPELINE "The weapons intake's options"), and the fired claw (`view.hookModel`) is
drawn where the rope bites, its tip in the surface and its cable trailing back along the rope, gone with the rope.
Other players' guns keep the loaded look.

**Untextured copies.** `pickups/ammo_cache_plain.glb` and `pickups/medkit_plain.glb` (`flat`: one light grey, the
normal map kept) ship for tinting (team colours, ammo types, themes); nothing draws them yet.

**Pictures** (lane B's scratchpad `weapons1/`): the raw downloads (`raw/`), gridded side and top views of the built
models (`grid/`), before/after inspect views, first person on High (hip and aimed) and the grip sheets (`batch/`,
`singularity/`).

## Weapons intake of 2026-11-18: thirteen new guns, four new models

The owner's Drive folder `weapons and stuff` (24 Meshy models, 2026-11-18; QUEUE "Weapons intake 11-18"). All Meshy
community CC0 (owner, 2026-11-18) but the Futuristic Baseball Bat (the owner's own: Meshy, owned). This first batch is
the guns; the melee weapons, the Space Shield, the Heart Taser and its slime, the grenade and the spear's poke and throw
come in a second batch (`wip/weapons-1118b`, below). Built by `tools/content/prepare-guns.mjs` (pack `meshy-community-drive-1118`
in content/guns.json: 8-12k triangles, a fifth of that from 12 m, the download's own metal and roughness, `held` copies
for your own hands at Medium and High), holds read off gridded side and top views of each built model and checked on
the grip sheet (`tools/content/grip-sheet.mjs`) on three characters; sight fits and optics as below. No sounds came
with the folder: each gun uses one of ours (content/sounds.json), named in its file.

GUNPLAY_DIRECTION's rule against statistically similar guns shaped what became a weapon: five of the downloads became
the models of weapons that were still on kit or code models (each keeps the old one as its fallback, and fires as
before); the other thirteen are new weapons, each with a reason to pick it up.

| Download | Weapon | Slot · set | Why pick it up |
|---|---|---|---|
| Desert M4 Carbine | **Desert Carbine** (`core.desert_carbine`) | 3 · Military | Moves and leaves a sprint like an SMG, 720 rpm, 6 to a body (0.42 s), but half damage by 45 m |
| Scoped Tactical Rifle | **Twin-Shot Rifle** (`core.twin_rifle`) | 3 · Military | Every pull a double tap (2 rounds, 3 ticks apart, the second jumps): two pulls and a round kill (0.6 s) to 50 m |
| Compact Tactical Carbine | **Compact Carbine** (`core.compact_carbine`) | 7 · Military | The SMG that reaches: 40 rounds, full damage to 22 m, U switches to a low-kick Single |
| Wooden SMG Design | **Woodland SMG** (`core.woodland_smg`) | 7 · Military | The heavy SMG: 514 rpm, 22 a round (5 to a body, 0.47 s), each round kicking higher |
| Amarillo Carbine | **Amarillo** (`core.amarillo`) | 7 · Military | The bullet hose: 1,800 rpm, no climb, 40 rounds gone in 1.3 s, a quick reload; fades past 10 m |
| Nova 6 Scoped Carbine | **Nova 6** (`core.nova6`) | 3 · Sci-fi | Energy marksman: quick semi-auto (4 to a body, 2 to the head), no drop, no lead; a 2.4x scope |
| Scoped Lever-Action Rifle | **Lever-Action** (`core.lever_action`) | 5 · Military | Spec §13's Lever Action: 60 a round (two to a body, one to the head), the lever between shots, loaded round by round |
| Runebreaker Revolver | **Runebreaker** (`core.runebreaker`) | 4 · Chaos | A six-shot revolving shotgun: a lighter blast than the pump (no one-shot kill) that comes again in a quarter second |
| Ornate Flintlock Pistol | **Flintlock Pistol** (`core.flintlock_pistol`) | 2 · Medieval | One slow lead ball (210 m/s, falls fast): a body kill inside 8 m, always to the head, a shove; then 1.6 s to reload |
| Break-Action Crossbow | **Crossbow** (`core.crossbow`) | 5 · Medieval | A bolt you watch fly (75 m/s, drops): 100 on a hit, no flash or tracer line; a 2.3x scope |
| Blaster X-42 | **Blaster X-42** (`core.blaster_x42`) | 9 · Sci-fi | Orange bolts at 600 rpm (5 to a body, 0.4 s), fast (110 m/s) but not instant, no splash |
| Laser Blaster Gun | **Laser Blaster** (`core.laser_blaster`) | 2 · Sci-fi | A sidearm that never reloads: instant blue shots, 5 to a body within 15 m, fading to 30 % by 45 m like the Pulse Pistol (since 2026-12-12); nine quick ones overheat it |
| Hornet Carbine | **Hornet** (`core.hornet`) | 2 · Chaos | Stingers that turn toward the nearest enemy ahead (22 m): easy hits, a short poison, slow kills |
| Neon Pulse Rifle | the Laser Rifle's model; its beam cyan to match (was red) | 3 | — |
| Arcstorm Carbine | the Arc Caster's model | 9 | — |
| Coppercoil Sentinel | the Railgun's model | 5 | — |
| Rustworn Pulse Carbine | the Flak Cannon's model | 4 | — |

Times are body kills at 10 m, Standard, ideal aim (`pnpm gun-report`). Each new gun has a weapon pickup
(content/pickups.json, at the end: earlier rolls unmoved) and lies in its sets (content/weapon-sets.json): Medieval
now rolls a crossbow for a rifle or sniper pickup and a flintlock pistol for a pistol, and its one main gun (what a
mode's own gun falls back to) is the Crossbow. New projectile looks drawn in code (`PROJECTILE_VISUALS`, added last):
`arrow` (the Crossbow's bolt), `blasterBolt` (a steady orange streak) and `stinger` (the Hornet's dart); none of them
flickers, so Reduce flashing needs nothing new (no new kind of bright moment: the Laser Blaster's and Nova 6's beams are
the Laser Rifle's kind, drawn by the same code and calmed the same way). A weapon's `view.muzzle` may be `none` (the
Crossbow: no flash).

**Sights.** `tools/content/sight-fit.mjs` fitted the iron sights of the Amarillo, Compact Carbine, Flintlock Pistol,
Laser Blaster and Runebreaker; the Nova 6, Lever-Action and Crossbow aim through a scope (`view.zoomFov`, the 2-3x kind);
five keep the plain aim over the top of the gun until the sights pass fits them, each with its reason in
content/sight-fit.json and content/optics.json: the Desert Carbine and Twin-Shot Rifle (their own holographic and red-dot
sights are not on the bore), the Blaster X-42 (its own scope, no sights under it), the Woodland SMG (its rear block stands
in the line) and the Hornet (no line along its top). The Laser Rifle, Arc Caster and Flak Cannon keep their red dot or
holographic sight, mounted on the new models by `tools/content/optics.mjs`.

**Batch 2 (`wip/weapons-1118b`): melee, the shield, the Heart Taser, the grenade, the spear.**

| Download | Weapon | Slot · set | Why pick it up |
|---|---|---|---|
| Dragon Katana 3D | **Katana** (`core.katana`) | 1 · Medieval | The long blade: 70 a cut (two to a body) at 2.6 m reach, a cut every 0.57 s |
| Scimitar Sword | **Scimitar** (`core.scimitar`) | 1 · Medieval | The quick blade: 36 every 0.27 s (three to a body, 0.53 s), and you run a little faster (1.05) |
| futuristic baseball bat (the owner's own: Meshy, owned) | **Baseball Bat** (`core.baseball_bat`) | 1 · Chaos | The home run: 45 and a 14 m/s shove along the swing, off ledges and into hazards |
| space shield stylize | **Space Shield** (`core.space_shield`) | 1 · Sci-fi | Held up, it takes 60 % of hits from attackers within 60° of where you face (`guard`); a bash for 30 that shoves; you move at 0.92 |
| Heart Taser, and slime | **Heart Taser** (`core.heart_taser`) | 2 · (pickups) | A support sidearm: its slime turns toward the nearest hurt teammate ahead (25 m) and heals them 25; it passes through enemies and never hurts anyone (`projectile.heal`). Bots don't carry it |
| "A stylized PBR 3D gam…" (a pinecone-shaped grenade with glowing green seams) | the Gas Grenade's model (Toxic Splash is its fallback) | — | — |

**The Spear's two attacks** (owner, 2026-11-18). Fire is a poke: a plain melee strike (60, two to a body, 2.9 m reach)
and the spear stays in your hands. Right mouse throws it (as before: one hit kills, it sticks where it lands). A thrown
spear leaves nothing to poke with (`inHand` in sim/weapons.ts: a melee weapon you carry one of; the first-person view
shows empty hands) until you walk over it, or any lying spear, which puts it back in your hands ready to poke or throw.
Bots poke within reach and throw at a target a few steps beyond it, up to 22 m (they lead and lift for the drop).

**Pictures** (lane B's scratchpad `weapons1118/shots/`): the raw downloads, gridded views of every built model, the
grip sheets (Ranger, Iron Knight; third and first person) and the contact sheet.

## Weapons intake of 2026-11-06: new models, sharper textures, smoke

The owner: "Added a bunch of new weapons, all Meshy community"; the 3DModelsCC0 kit "has good ones too, not sure we
need the nuclear bomb or flare gun though"; "We can replace our tommy gun with the 3DModelsCC0 one, and bring in those
others to replace any one-off originals we have"; and "we want these weapons to look a little sharper, clearer, better
resolution". Every model below was rendered and checked by eye first. Each weapon's `view.fallback` stays the model
built from the repo (always there), as earlier swaps did; the downloads that were replaced stay built in the repo
(content/guns.json), so going back is a one-line change. Built by `tools/content/prepare-guns.mjs`
(content/guns.json: the pack's own PBR maps, `held` copies, `pbr`); holds read off gridded side views of each built
model (CHARACTERS.md, "Holding weapons").

| New model | Source | Weapon | Replaced |
|---|---|---|---|
| Suomi KP (`guns/suomi_kp.glb`) | 3DModelsCC0 | Submachine Gun (`core.smg`) | Meshy Tommy Gun |
| AK-47 (`guns/ak47_cc0.glb`) | 3DModelsCC0 | Assault Rifle (`core.rifle`) | Styloo AK-47 |
| M4A1 (`guns/m4a1.glb`) | 3DModelsCC0 | Burst Rifle | Meshy Neon Flux |
| Makarov (`guns/makarov.glb`; its magazine, laid out beside it in the download, put back in the grip) | 3DModelsCC0 | Pistol (`core.pistol`) | flat kit pistol |
| Grease Gun (`guns/grease_gun.glb`; held as a compact long gun) | 3DModelsCC0 | Machine Pistol | flat kit machine pistol |
| Shotgun (`guns/shotgun_cc0.glb`) | 3DModelsCC0 | Shotgun | Styloo shotgun |
| Sniper (`guns/scoped_rifle.glb`: posed nose-up in the download, built levelled, magazine seated) | 3DModelsCC0 | Marksman Rifle | Meshy Frontier Rifle |
| BK 220 (`guns/bk220.glb`) | Meshy Community | Hand Cannon (a heavy semi-automatic: the Heavy Revolver is the revolver) | flat kit revolver |
| Revolver Rustique (`guns/revolver_rustique.glb`) | Meshy Community | Heavy Revolver | Meshy revolver (2026-01-26) |
| gilded flintlock (unnamed download, `guns/flintlock.glb`) | Meshy Community | Gilded Pistol (one shot, one kill) | flat kit pistol |
| Plasma Defender (`guns/plasma_defender.glb`) | Meshy Community | Pulse Pistol | Meshy ornate handgun |
| Scrapfire Assault Blaster (`guns/scrapfire.glb`) | Meshy Community | Nailgun (a drum-fed scrap gun) | flat kit nailgun |

Grenades (the owner's picks, 2026-11-06), one model each in the hand, in flight and on the pickup:

| Model | Throwable | Replaced |
|---|---|---|
| Globe Grenade (`guns/globe_grenade.glb`) | Frag; the 3DModelsCC0 frag (`guns/frag_m67.glb`) is its look in the Military weapon set | Styloo frag (the fallback) |
| Countdown Sphere (`guns/countdown_sphere.glb`; the blinking light kept on top) | Sticky | shapes in code |
| "just a grenade" (`guns/vortex_grenade.glb`, its own projectile look `vortexNade`: the Singularity Cannon keeps `vortex`) | Gravity Grenade (id `vortex`) | shapes in code |
| Emergency Flare (`guns/dynamite.glb`; Meshy Community CC0, Drive file `Meshy_AI_Emergency_Flare_1110164645_texture.glb`, 2026-11-10; red stick with a fuse) | Dynamite (hand, flight and pickup; mechanics unchanged) | shapes in code |
| Gold and silver toned orb (`guns/holy_bomb.glb`; Meshy Community CC0, Drive file `Meshy_AI__Gold_Silver_Toned_Hi_1110164632_texture.glb`, 2026-11-10; an ornate gold grenade with a cross gem) | Holy Bomb (hand, flight and pickup; mechanics unchanged) | shapes in code |
| mur de sacs 12 (`guns/sandbags.glb` small, for hand, flight and pickup; `guns/sandbag_wall.glb` the deployed 1.9 x 0.64 x 1 m wall; Meshy Community CC0, Drive file `Meshy_AI_mur_de_sacs_12_1110164725_texture.glb`, 2026-11-10) | Sandbags (`view.cover` is the wall's model, `CoverState`) | stacked capsules in code |
| Sheep (`guns/sheep.glb`, rigged and animated; Meshy Community CC0, Drive file `sheep_walking.glb` with the walk clip `Armature|Unreal Take|baselayer`, 2026-11-10; `view.fit` 0.7 m tall) | Sheep (flight and walking: the clip plays while it moves, paused while it is still; mechanics unchanged) | a bobbing shape in code |
| Sunburst Grenade (`guns/sunburst_grenade.glb`) | Cluster Bomb (its bomblets stay small shapes) | shapes in code |
| Toxic Splash (`guns/toxic_splash.glb`) | Gas | shapes in code |
| 3DModelsCC0 Molotov (`guns/molotov.glb`) | Incendiary | shapes in code |
| 3DModelsCC0 smoke grenade (`guns/smoke_m18.glb`) | **Smoke Grenade** (new, below); the Meshy sci-fi canister (`guns/smoke_scifi.glb`) is its Sci-fi set look | — |
| 3DModelsCC0 anti-tank mine (as before) | Proximity Mine (now also its pickup) | coloured discs on the pickup |

Still drawn in code (no model fits yet): the airstrike flare. Spare, kept out of the game: the pack's Luger, C4, claymore,
pipe bomb and M24 (docs/IMPORT_LIST.md). Not imported: the nuclear bomb and the flare gun (the owner), the flashbang
(dropped over seizure risk: nothing in the game flashes the whole screen white).

**Texture tiers.** The weapon in your own hands draws a sharper copy of its model by graphics setting; everyone else's
copy (other players' hands, drops, pickups, Low) stays small:

| Copy | Colour map | Normal map | Metal/roughness | Loaded |
|---|---|---|---|---|
| everyone's (`guns/<name>.glb`, with its lower level of detail) | 512 px | 512 | 256 | with the match, for every gun it can hold |
| Medium, in your hands (`guns/<name>.medium.glb`) | 1024 | 512 | 256 | only for the guns you hold |
| High, in your hands (`guns/<name>.high.glb`) | 2048 | 1024 | 512 | only for the guns you hold |

- The held copy is the same mesh (same holds, muzzle and sights), named in the weapon's `view.held`. Your gun shows
  everyone's copy at once and the sharper one is swapped in when it has loaded (`View.sharpenViewmodel`); a gun you no
  longer carry frees its held copy's video memory (`View.trimViewmodels`, `ModelLibrary.release`). The swap takes the
  old copy's own on/off switch (`takeOverViewmodel`), never `isEnabled()` (which asks its parents): a copy that came in
  while you were scoped or in third person (the view's root off) stayed hidden, and the gun vanished from your hands
  when the scope came down (owner, 2026-11-07).
- **Measured** (five guns held: pistol, rifle, SMG, shotgun, hand cannon; textures counted at 4 bytes a texel with
  mipmaps): **High +140 MB** (28 MB a gun: its 2048 px colour map 22.4, normal 5.6, metal/roughness 1.4), **Medium
  +35 MB** (7 MB a gun), **Low +0** (everyone's copies are already loaded with the match). For scale, the whole scene's
  textures at High were 292 MB before (the level, characters, shadow maps). Over 1024 px metal/roughness maps at High
  measured +160 MB and showed nothing more, so they ship at half the normal map's size.
- Downloads: see the table in HANDOFF ("Weapons intake of 2026-11-06"): a held High copy is 0.2-1.5 MB, fetched once
  per gun you pick up.
- **GPU-compressed textures (KTX2 / Basis):** not used. Babylon 9.32 reads them through its KTX2 decoder, whose wasm
  transcoders it serves only from cdn.babylonjs.com (the npm package holds just the 24 KB decoder); the game must not
  load code from a third-party CDN (offline and LAN play, the site's policy), and this environment can't reach it to
  vendor them. The encoder side is workable (`ktx2-encoder` on npm, 3.3 MB wasm). With the transcoders vendored, a
  2048 px colour map would take about 5.6 MB of video memory instead of 22 (UASTC to BC7/ASTC).

**Kept metal and roughness.** The new models keep their source's metal and roughness (`pbr` in content/guns.json)
instead of a forced matte finish. The game's scenes have no environment map (bare metal drew black), so a weapon's
metal materials reflect a soft gradient in the map's own light (`game/weaponFinish.ts`): dim at night, a bright band
above, blurred by roughness.

**Smoke Grenade** (`smoke`, code 12, pickup `core.smoke_grenades`; owner, 2026-11-06). Thrown like a frag; after 1.5 s
a cloud billows out where it lies to 5 m across its radius over 2.5 s (`SMOKE`, `smokeRadius` in `sim/weapons.ts`),
sits, and thins over its last 3 s: 18 s in all. It is only sight:
- **Bots and the match** (`Match.sees`, `smokeBlocks`): a sight line crossing 1.6 m or more of a cloud is blocked:
  bots don't see (or shoot at) whoever is behind it, sentries and arc turrets don't lock through it, homing missiles
  don't steer to someone behind it, and a spawn point behind it counts as unseen. Someone a metre off inside the cloud
  is still seen.
- **Players:** the cloud is soft grey puffs (`ZoneVisuals`, a steady mid grey scaled by the map's light, never white);
  with your eye in it, the scene's fog eases to a mid grey you see 2-3 m through (`View.updateSmokeFog`, eased in and
  out over about two thirds of a second: no flash, no white-out, no flicker), and the sky, which draws without fog,
  fades to the same grey (else the skyline, and anyone against it, showed through); an enemy's marker behind smoke
  isn't drawn. Left as it is: at High the screen-space shading still picks out faint, low-contrast shapes of the
  scenery past the cloud. A map without haze (the space maps: Halcyon Station, Twin Spires and Void Yard,
  all Sci-fi, where the set hands smoke out, and the retired Creature Lab, Obsidian Orb and Skyward) draws with the
  scene's fog on at density 0 (`BackdropVisuals.build`), so a cloud, or water, only changes its colour and thickness.
  With the fog off there, the first step into smoke switched it on, and every material in view was built again with
  Babylon's FOG define in that frame: on Halcyon Station at Medium, 31 and 38 programs (22 and 31 of them materials
  already in view), 8.0 and 12.4 s inside WebGL's compile and link calls on the agents' software renderer, and the
  frames stepping in 4.8 s longer than inside the cloud; at High 45 programs (36), 12.3 s and 6.1 s. With the fog
  on at nothing: no program, and 0.35 s (Medium) and 0.12 s (High) (`ws/stall3.mjs` in the weapon sets session's
  scratchpad).
- **Shots, blasts and movement go through it** (they use the physics' own lines).
- **Bots use it:** a hurt bot caught in the open by an enemy 10-45 m off throws one a few metres toward it, so the
  cloud stands between them while it moves on; bounding cover to cover (Phase B), the moving half sends one ahead
  before it crosses open ground (`considerSmoke`, `BotBrain.smokeScreen`; docs/BOTS.md, "Smoke").
- **Weapon sets:** among Military's and Sci-fi's grenades (after the frag and the sticky, which everyone spawns with;
  their grenade pickups roll it, so a bot there that picks one up has smoke; docs/WEAPON_SETS_PLAN.md). The match's
  set picks each grenade's look in your hands, in flight and on its pickups (`throwableModel(kind, set)`: the Meshy
  canister in Sci-fi, the pack's frag in Military), and the loading screen fetches those.

## Extended arsenal (32 weapons)

Several weapons now share each slot: a number key picks the slot and pressing
it again cycles through what you carry there (the weapon bar shows a pip per
extra weapon). Weapons are keyed by a small code on the wire (`weaponCode`).
Models are Quaternius Modular Sci Fi Guns (CC0; each energy weapon gets its
own accent colour on the kit's orange trim, and its hold points are placed on
the model's own grip, handguard and stock) and Quaternius Ultimate Gun Pack
guns (CC0). Since the weapons intake of 2026-11-06 (above) most of these have newer models. The assault rifle, shotgun, rocket launcher and frag grenade use
Styloo's Guns Asset Pack (CC0: AK-47, pump shotgun, RPG, frag;
`content/guns.json`), each keeping its Quaternius model as `view.fallback` in
case the pack's file is missing. No weapon stats changed with these models.

**Meshy models from the owner's Drive** (Meshy Community CC0 per the owner's rule of 2026-11-06, recorded as owned
before; pack `meshy-community-arsenal` in `content/guns.json`, built from the textured GLB downloads by
`prepare-guns.mjs`, 3–6k triangles, a 512 px rebaked colour map each). Each
falls back (`view.fallback`) to a model built from the repo (the Quaternius or
Kenney one, the knife, or the medkit built in code), and its holds are read off
its own grip, handguard and stock:

| Model | Weapon or turret | Replaced |
|---|---|---|
| Tommy Gun | Submachine Gun (`core.smg`) until 2026-11-06, replaced by the Suomi KP (still built) | Styloo MAC-10 |
| Rotary Gatling Gun | Spin Gun (`core.lmg`) | Meshy community plasma spin gun |
| Military sniper rifle | Sniper Rifle (`core.sniper`) | Styloo AWP |
| Neon Flux | Burst Rifle until 2026-11-06, replaced by the M4A1 (still built) | Quaternius rifle |
| Frontier Rifle | Marksman Rifle until 2026-11-06, replaced by the scoped rifle; the Battle Rifle (`core.battle_rifle`) since 2026-11-08 | Quaternius rifle |
| Futuristic Blaster | Plasma Rifle | Quaternius sci-fi rifle |
| Ornate energy handgun | Pulse Pistol until 2026-11-06, replaced by the Plasma Defender (still built) | Quaternius sci-fi pistol |
| Freeze Gun | Freeze Ray | Quaternius sci-fi gun |
| Mystical Glue Gun | Goo Gun | Quaternius sci-fi gun |
| Steampunk Battle Axe | Battle Axe (new) | — (the knife as the fallback) |
| Plastic toy machine gun on a tripod | Heavy MG Turret (`turret_mg`, `core.mount_mg`) | Kenney twin turret |
| Large Sentry Gun | Sentry Gun (`sentry`, `core.sentry_gun`) | Kenney turret |
| Medkit | health pickups, Medkit and Medi-Beam | boxes built in code |

Also Meshy community models (CC0 per the owner, pack `meshy-community-weapons`):
the carved spear (download "T Pose Figure") is the Spear's (`core.spear`; held, pickup,
thrown and stuck), replacing the spear built in code, which stays as its fallback; and the
Plasma Blaster (download of 2026-11-02) is the Singularity Cannon's (`guns/plasma_blaster.glb`,
0.66 m, 13.7k triangles plus a LOD, 1024 px colour map), replacing the Quaternius sci-fi sniper
(`weapons/singularity.glb`, the fallback). Its orange glowing panels and muzzle ring are recoloured
to the cannon's purple (`#b07aff`) with an emissive map of them (`glow` in guns.json,
prepare-guns.mjs). Holds: grip on the rear handle with the fingers through the guard, support
under the front shroud, shoulder at the back, muzzle at the front ring; checked with
`grip-sheet.mjs` (WEAPONS=core.singularity) and `grip-audit.mjs` (WEAPONS_ADD=singularity:core.singularity:
no flag the rifle doesn't raise on the same characters). Its behaviour is unchanged.

The Freeze Gun, Glue Gun, Futuristic Blaster and toy machine gun became the
models of the Freeze Ray, Goo Gun, Plasma Rifle and Heavy MG Turret rather than
new weapons: each already does what the model shows, and a second freeze or
glue gun would be one of the "statistically similar" weapons
GUNPLAY_DIRECTION.md warns against. Sounds come from our own synthesiser
recipes.

| Slot | Weapon | How it fires |
|---|---|---|
| 2 | Pulse Pistol | Semi-auto energy bolts (cells) |
| 2 | Hand Cannon | Semi-auto, 58 damage, heavy recoil, pushes the target |
| 2 | Heavy Revolver | Five rounds, 90 damage, savage kick, loaded round by round |
| 2 | Gilded Pistol | One shot, one kill; slow reload, rare pickup |
| 2 | Flare Gun | Arcing flare that sticks to what it hits, burns and lights oil |
| 2 | Machine Pistol | Very fast, blooms wide |
| 3 | Burst Rifle | Three-round bursts per trigger pull |
| 3 | Laser Rifle | Continuous beam, no ammo: overheats, then locks until cool |
| 3 | Marksman Rifle | Semi-auto, 0.7 zoom |
| 3 | Battle Rifle | Heavy rifle (25 damage, 20 rounds), Single (300 rpm) or a 3-round Burst (U), a real 3.5x optic: a true first shot, two head hits kill (2026-11-08; modes and optic 2026-11-16) |
| 4 | Sawed-Off | Two barrels, 14 pellets, knockback |
| 4 | Auto Shotgun | Automatic, big recoil |
| 4 | Flak Cannon | Seven shards that ricochet twice |
| 5 | Railgun | Charges for 0.4 s, then pierces up to four players; one body hit kills an unarmoured player |
| 6 | Disc Launcher | Fast disc, big knockback (disc-jumping works) |
| 6 | Acid Blaster | Slow, floating toxic bubbles that bounce off walls up to 7 times, then burst into a poison cloud |
| 6 | Goo Gun | Lobbed goo that slows and leaves a sticky puddle |
| 6 | Oil Slicker | Oil puddles you slide on; right mouse fires an igniter that sets them alight |
| 7 | Spin Gun | Spins up before firing, 120-round belt |
| 7 | Nailgun | Fast ricocheting nails |
| 8 | Swarm Launcher | Four homing mini-missiles per shot |
| 8 | Heat-Seeker | One RPG rocket that turns onto the nearest enemy ahead (the swarm's homing, a little slower to turn) |
| 8 | Singularity Cannon | A field that drags players in for 2.4 s, then collapses with a blast |
| 9 | Arc Caster | Lightning that jumps to three more enemies; heat instead of ammo |
| 9 | Freeze Ray | Beam that chills; enough chill freezes the target solid for 1.4 s. Second trigger, **freeze blast** (owner, 2026-11-24): a slow cold ball (14 m/s) that holds whoever it hits in a block of ice for 3 s (can't move or act, 5 HP/s, every other hit in full; the block a force field: solid to others, never to shots; melts at the end, shatters if they die); 60 % of the heat bar and its own 6 s cooldown (AltFire `ammo: heat`, `cooldownTicks`), the beam free meanwhile |

**Battle Axe** (`core.battle_axe`, slot 1, pickup `core.weapon_battle_axe`,
category melee). An axe with a blunderbuss in its haft, so it is both; **a
shotgun first, an axe second** (owner, 2026-11-30, fix batch 2026-12-02):
the blunderbuss is on the trigger and the swing on the second trigger
(`alt.first: "Axe"`: the player's controls trade places in client input.ts;
the sim takes the buttons as ever). In first person it is held as a gun at
rest, level along the aim by the end of its haft, the support hand ahead on
the haft (game/meleeView.ts `GUN_REST`); the swing winds up from there and
comes back level. Third person is unchanged (it rides in the right hand).

- **Blunderbuss** (left mouse, RT, touch's Fire): 9 pellets of 11 (99 at most) in a wide 0.12 rad cone,
  24 m reach, steep falloff (full to 4 m, down to a fifth at 16 m), head ×1.25.
  Measured on a still target: 99 at 2 m, ~85 at 4 m, ~43 at 6 m, ~26 at 8 m,
  ~16 at 10 m, ~6 at 14 m (the Shotgun kills to about 6 m and still does ~40
  at 10 m). Shots 0.6 s apart; a heavy kick (0.1 rad up, settling over about
  a second), a big flash and a cloud of black-powder smoke from the barrel's
  mouth (`view.muzzleAt`, first and third person), the Shotgun's report
  pitched down.
- **Swing** (right mouse with the axe in hand, LT, middle mouse, and the
  quick-melee key): 85 damage, one swing per 0.8 s, 2.7 m reach, a 6 m/s shove
  along the swing. Spends nothing.
- **Ammo**: the barrel holds 2 loads (`alt.max`; HUD: loads big, shells small,
  "RMB Axe"; the Armory's tags: Blunderbuss, Melee, Shells ammo). Loads come from a reserve of **shotgun shells** (12 at
  most, 4 from a pickup, filled by shell boxes and the general ammo box), one
  at a time: R, or the alt trigger on an empty barrel, loads them (0.27 s
  open, 1.1 s a load, 0.23 s close: 1.6 s for one, 2.7 s for two). A swing
  stops loading at once (loads already in stay); the alt trigger fires as
  soon as one is in. Shells rather than an ammo type of its own: shell boxes
  already lie on the maps and a shotgun's shot is what it fires; a "powder
  and shot" type would need its own boxes everywhere for one weapon.
- **Bots** value it at 0.45 for 0–2.5 m, and out to ~7 m while the barrel is
  loaded (`barrelReach`): they fire the barrel first, at arm's length too
  (`alt.first`), swing when it is empty, and load it again when nobody is near.

It answers "why pick this up?" with a two-hit kill up close that throws people
off ledges, and a blast for the step just out of reach (blast and swing kill
together).

## Gunsmith (2026-11-29)

Owner's lead, 2026-11-29: "attachments, sights and (later) camo on one screen per gun, with the gun turning live." The
Armory's **Gunsmith** button (G; on a gun with a sight choice or an attachment slot) turns the Armory into the
Gunsmith for the gun shown (a mode of `frontend/design/armoryPage.ts`; its picks `frontend/gunsmithPanel.ts`, which the
pause menu's Loadout… draws too; its data `frontend/gunsmithData.ts`):

- **Slots** in the list's place: Sights (its optic choices), then each attachment slot the gun has (content/attachments.json:
  Muzzle, Underbarrel, Side rail, Magazine), then **Camo, coming later**. A slot shows its pick; picking it lists its
  choices with what each changes ("less climb", "more rounds, slower reload"). A pick goes on the gun on the stage at
  once, and off it again. At most `perGun` attachments (3), as in the Armory.
- **The gun** turns slowly by itself, but not where less motion is asked for (drag or , . still turn it), and is drawn
  larger than in the Armory, so the attachments read.
- **Stats** beside its name, with your picks against the gun as it comes (armoryData.ts `armoryStats(def, mods)`: the
  magazine and reload as fitted, the aim time and falloff as modded; a **Stability** bar, each shot's climb): green
  better, amber worse, the white mark the gun's own; over them how many attachments are on it, and which.
- What you pick is your loadout's (opticPrefs.ts, the same picks as the Armory's selects and the Profile), so everyone
  sees it on your gun; nothing new is stored or sent.
- Esc (controller B) or ← Armory goes back to the list, one step a press; arrows or the d-pad move over the slots (left,
  right; LB, RB) and their choices (up, down), and on down to Try it.

## Armory (2026-11-27; its page anew 2026-12-26)

The main menu's **Armory** (owner, 2026-11-27: "a weapons page like Character Select") lists every weapon a player can
hold and shows one at a time, live. Since December 2026 it is the Collection's other tab, in the design's looks
(docs/design/MENU_REDESIGN.md, "The Armory"): `frontend/design/armoryPage.ts` (the page and its Gunsmith), `weaponStage.ts`
and `frontend/weaponModels.ts` (the weapon on its stage), `weaponCard.ts` (what is said of it), `armoryPage.css`, in a chunk
of their own fetched soon after the menu is up; `frontend/armoryData.ts` (what it lists and the numbers). Frame, list and
turntable are the ones Characters has (`collectionFrame.ts`, `pickList.ts`, `turntable.ts`); `frontEnd.ts` keeps what is
locked, whose look you have, and the way into the range.

- **What's listed** (`inArmory`): weapons in a hand (slot > 0: no mounted guns or vehicles' guns), not hidden (the
  Weapon Manager's hide), with a pickup category or swung (melee and tools); a mode-only weapon with neither (the arena
  disc) is left out. Sections are the weapon wheel's eight categories (`game/wheelCategories.ts`, the same rule), each
  by name.
- **It opens** on the weapon asked for (Characters' card, back from the range), else the one shown last this visit, at
  first the one you start a match with, which wears the tick and says EQUIPPED (`startKit.ts`: what Characters' card names).
- **The list**: the word under it names the category in view and opens the list of them (Q / E, LB / RB step through),
  search by name, Favourites only (the star on a tile, `tiletrigger.armoryFavs` in this browser; controller Y stars the
  one shown), arrow keys or d-pad over the tiles. A click shows a weapon; Enter or A once more on the one picked, or a
  double-click, goes into the range with it; a key held down never does.
- **The weapon on show**: its own model, the held high copy where it has one (`view.held.high`, else the shared one), side
  on with the muzzle to the left, the sight and attachments you carry on it, 0.95 m long whatever it is. Until it is there
  its still picture stands in its place, with a bar at the plinth once that takes longer than 0.15 s; if it can't be had
  the picture stays, a sentence says so, and Try again asks anew. What is fitted on it comes with it (it waits at most 4 s
  for that); a part that can't be had is said the same way. Never another weapon than the one asked for: no stand-in,
  and the one before goes at once. Drag, the turn signs, `,` `.` or LT / RT turn it; a flick keeps it turning. Its file
  comes through Character Select's `FileFetcher`: resting on a tile fetches it (`soon`) and its neighbours (`later`).
  One is in memory at a time; leaving the page, or a match, frees it.
- **What is said**: whether you have it and its category, name, whose signature weapon it is, or its role (by family, else
  from its category and data: `armoryRole`). Behind the "i" the rest: its description (`notes.description`, edited in the
  Weapon Manager) and range note (`notes.range`), tags, and
  stat bars from the weapon tuning page's numbers (`tools/weaponTuningData.ts` weaponStats, on `arsenalMax`'s scale):
  damage, fire rate, range (where its falloff ends), handling (sights up), mobility, magazine, reload; longer is better
  on every bar. **Sight and attachments**: its own, or a choice of those content/optics.json and content/attachments.json
  allow, kept for your loadout (the same setting as Profile → Favourite loadout → Optics). **Fire sound** plays its shot
  (controller X). A locked weapon says how it opens where Try it stands, in reach of the focus.
- **Try it in the range** (the button, Enter or controller A on the one shown): the Practice range alone, as Quick
  Play's link opens it, with the weapon in hand now and at every spawn (`playRange('practice_range', weapon)`, host
  option `hand`, shared `Match.holdOnSpawn`). Its pause menu's "Back to the Armory" comes back here, on the weapon you
  held last in the range.
- **In the range: the weapon picker** (owner, 2026-11-28: "I really dislike having to load into the level just to test
  it"; client `game/rangePicker.ts` + `.css`, its own chunk loaded at the first opening). On the Practice range and Test my
  loadout, **P** (controller **View**, a phone's **Guns** button under II) opens every weapon this page lists, by the same
  categories, your Armory favourites first, a search; each tile has the weapon's picture, name, damage a pull and fire
  rate (else range); the one in focus shows its role and every bar. A click, tap, Enter or A puts it in your hands at once
  (the page's `hand` message → `MatchHost.hand` → `Match.holdOnSpawn(me, id, swap)`: in hand now and each life, and the
  last pick's weapon goes so the slots don't fill up), and the picker closes; the map never reloads. **Q / E** (LB / RB)
  in it, and **[ / ]** in play, put the previous or next weapon in hand straight away. **Esc** (B, ✕) closes it: back to
  "Click to fight" (the browser won't hand the mouse back on Esc), not the pause menu. Q and E stay lean in play (the
  range's peek wall). Ranges only: the host ignores `hand` in any other match.
- **Test my loadout** (the header, owner 2026-11-28; it was Profile → Favourite loadout → Test weapons): the Training
  Range with your favourite class's loadout and optic picks (main.ts `playRange()`); its pause menu's Back ("◀ Armory")
  and "Back to the Armory" come back here, the button focused. Profile's Favourite loadout has a **Weapons** button here.
- **Descriptions**: a first pass for every listed weapon (`notes.description`, 2026-11-28), short and in the game's voice,
  for the owner to edit in the Weapon Manager.
- Tests: `client/test/armoryData.test.ts`, `shared/test/holdOnSpawn.test.ts`, e2e `armory`.

## Weapon categories and random pickups

Every weapon a pickup can hold has a `category` (`WEAPON_CATEGORIES` in
`sim/weapons.ts`): pistols, SMGs and machine guns, rifles, shotguns, snipers,
explosives, melee, specials. Tools (medkit, medi-beam, grapple, builder),
mode-only weapons (arena disc) and mounted guns have none and never roll.

- **Random from category** (MapMaker: select a weapon pickup → Weapon →
  "Random from category: …"; map field `random` on the pickup, format v24):
  the pickup holds a weapon of that category, rolled again each time it is
  taken (so it comes back as something new; with more than one in the
  category it never repeats the last). MapMaker shows a weapon of the category.
- **Mix up weapon pickups** (`MatchRules.mixPickups`: match setup → Advanced
  rules → Weapons, pickups & vehicles; the pause menu's Host tab, where Apply
  now applies it at once): every weapon pickup not
  marked **Keep fixed** (`keepFixed`) rolls within the category of the weapon
  placed there. Off by default.
- **Variety (2026-12-24):** guns rolled by a weapon set or the mix-up are dealt together at the opening (`dealOpening`) and
  later favour what nobody near holds and no spot near shows (`rollVaried`): docs/weapons/2026-12-24-pickup-variety.md.
- Rolls are `rollPickup(seed, pickup id, roll number)` (`sim/pickupRoll.ts`),
  so a match replays the same; the snapshot's `pw` lists the pickups that hold
  something other than what was placed, and clients draw that. Bots read what
  lies there now. Validation warns when a random pickup shows a weapon of
  another category (`pickup.random_item`).

## Weapon sets

A **weapon set** (docs/WEAPON_SETS_PLAN.md; data `content/weapon-sets.json`, built by
`tools/content/weapon-sets.mjs`; behaviour `sim/weaponSets.ts`) decides what a match spawns with, what its weapon and
grenade pickups hold and what drops. Each map has a default (MapMaker → Map properties → **Weapon set**, map field
`weaponSet`, format v28; absent: Standard); the host picks another in Match setup → Advanced rules → Weapons (a
**Weapon set** row, "Map default (…)" naming the map's own), the pause menu's Host tab (applies at once) or a
server's `set` rule (`MatchRules.weaponSet`).

| Set | Spawn (the last held) | Grenade at spawn | The set's weapons | Its grenades |
|---|---|---|---|---|
| **Standard** | the mode's own (knife, pistol; co-op, Zombies, Bomb and Hostage add a rifle) | frag | as placed on the map | as placed |
| **Military** | knife, pistol, assault rifle; sniper-role bots a marksman rifle instead | frag | rifle, burst rifle, SMG, machine pistol, spin gun, shotgun, auto shotgun, sawed-off, sniper, marksman, grenade launcher, rockets, pistol, revolver, hand cannon | frag, mine, smoke |
| **Sci-fi** | knife, pulse pistol, plasma rifle; sniper-role bots the railgun instead | sticky | plasma, laser rifle, railgun, pulse pistol, arc caster, disc launcher, swarm, guided | sticky, gravity, smoke |
| **Medieval** | knife, spear | incendiary | spear, battle axe, knife | incendiary, holy bomb |
| **Chaos** | knife, pistol, a random oddball each life | sheep | swarm, singularity, freeze ray, goo gun, bubble blaster, oil slicker, flare gun, nailgun, flak, blast rockets, gilded pistol | sheep, holy bomb, cluster bomb |
| **Mixed bag** | knife, pistol, a random main gun each life | frag | every weapon a pickup can hold | every grenade |

- **Random spawn guns** (Chaos, Mixed bag): one of the set's main guns (slots 3-9 with a pickup) each life, dealt
  from a deck of them shuffled from the match seed and the slot (`randomGunFor`): every one comes up once before any
  comes up again (Chaos's nine oddballs in nine lives), never the same twice running, and a match replays the same.
- **Pickups:** a weapon pickup holds a weapon of the set of its own category (its `random` category, else its
  weapon's), else of the nearest categories the set has (`nearCategories`: ties together; a sniper pickup in Sci-fi
  is the railgun, a battle axe in Military a shotgun, everything in Medieval a spear or a battle axe), rolled again
  each time it comes back. One marked **Keep fixed** stays as placed when its weapon is of the set. A grenade pickup
  holds one of the set's grenades the same way; Chaos deals its Gravity Inverter once in every eight, to pickups and at
  spawn, the others evenly between (the set's `rare`, `dealRare`; owner, 27 December 2026: half as often as before). Health, armor, ammo, tools, powerups and the rest stay as placed;
  Standard keeps the old rules ("Random from category", "Mix up weapon pickups"), which the other sets make moot.
- **Drops:** only the set's weapons, never what everyone spawns with (a Chaos or Mixed bag life's random gun does
  drop: it's that player's own).
- **Never in a set:** tools, mode-only weapons and mounted guns (no category). **Classes** keep their loadouts
  (pickups still roll within the set). **Spears or discs only** and **Disc Arena** play no set.
- **Bots:** they weigh every set weapon as they weigh any (range, splash, flight, beams, heat: `weaponScore`). For the
  sets they also throw the sheep (thrown short along an open line to an enemy 6-20 m off, it walks the rest), throw a
  big blast with a long fuse (the holy bomb) half its blast away and run clear, and light their oil slicks with the oil
  slicker's igniter. Sniper-role bots spawn with the set's scoped gun (`Match.sniperGun`).
- **Scorecard:** `pnpm bot-report … --set=military,scifi,…` plays each match in each set, and every report (and the
  nightly scorecard) lists kills by weapon per set, with the set's weapons and grenades that got none.

## Weapon drops

**Drop weapon on death** (`MatchRules.dropWeapons`, default on: match setup →
Advanced rules → Weapons, pickups & vehicles; the pause menu's Host tab, where
Apply now applies it at once and off clears the drops lying about): when a player or bot dies (not NPCs), `chooseDrop`
(`sim/drops.ts`) picks the weapon in hand, else the most desirable one, that
has a pickup item and a category (not a tool, mode-only weapon or mounted gun),
isn't a fetched-back throw (spear), isn't in the starting loadout (weapon set or
rules, and class), is one of the weapon set's and has ammo (magazine + reserve; heat weapons always count, plain melee
never). It lies on the ground straight below the body (a raycast; none over
the void) for `DROP_LIE_SECONDS` (30), at most `MAX_DROPS` (24, oldest first),
carrying exactly that ammo (and second-trigger rounds). Everything else is
discarded. A pickup (same radius as map pickups) gives the weapon whole to
someone without it (coming up like a map pickup's), or tops up the reserve of
someone with it (`takeDropAmmo`), the rest staying on the ground. Never in
Disc Arena or spears/discs only (`dropsInPlay`). The snapshot's `dw`
lists the drops lying ([id, item, x, y, z, yaw]; repeated fields, sent when
they change); clients draw the pickup's weapon on its side on a small ring.
Bots see drops as weapon pickups.

**Variants for Classes and Disc Arena** (added last, so older weapon codes
are unchanged; each has a pickup like every weapon):

| Slot | Weapon | Variant of | How it fires |
|---|---|---|---|
| 6 | Arena Disc | Disc Launcher | Three discs that bounce and drop where they stop, picked up again like ammo; a hit shoves, never hurts (Disc Arena) |
| 8 | Blast Rockets | Rocket Launcher | Four-rocket drum, smaller blast, knockback: rocket-jump (Rocketeer) |
| 1 | Medi-Beam | Medkit | Heals the teammate in your sights 6 HP five times a second, 9 m (Medic) |

**Grenades (G):** frag, proximity mine, sticky (rides on whoever it hits),
incendiary (a pool of fire), gas (a toxic cloud), the Gravity Grenade (id `vortex`: a small
singularity) and dynamite (Style Pack 02 Frontier Dust: a 3 s fuse, a 6 m
blast that throws people about; pickup `core.dynamite`). And the Smoke Grenade (a cloud that hides whoever is
behind it, 18 s; pickup `core.smoke_grenades`): see "Weapons intake of 2026-11-06".

**Mechanics** (all data on `WeaponDefinition` / `ProjectileSpec`):

- **Triggers.** `fireMode` is auto, semi or burst. `windupTicks` adds spin-up
  or charge (`windupResets` charges every shot). `heat` replaces ammo.
  `recoil` (weapons without a gunplay family) is a deterministic camera climb
  plus spread bloom on the server; family weapons use `kick` and `accuracy`.
- **Hitscan.** `pierce`, `chain` (jumps, range, falloff), `status` and
  `knockback`.
- **Projectiles.** `pellets` (several projectiles per shot), `bounce` and
  `maxBounces`, `sticky` (to the world, or riding on players), `homing`,
  `drag`, `knockback`, `status`, `zone` (a hazard left where it bursts) and
  `ignites`.
- **Status effects.** Burn (12 dps) and poison (9 dps) do damage over time,
  credited to whoever caused them. Slow is 55% speed. Chill builds up, then
  freezes the target solid: no moving or firing.
- **Hazards.** Zones live on the server and go out in snapshots (`zn`):
  - fire: burns you and does damage while you stand in it;
  - toxic: poisons;
  - goo: slows;
  - oil: slick ground, where running feeds a slide;
  - singularity: pulls players in, then implodes.
  Flames, flares and explosions set oil alight, and fire spreads along it.
- **Movement.** `MoveState.vx/vz` is a push velocity (knockback, pulls,
  slides) that dies away on the ground. Client prediction replays it with the
  server's status speed and the oil under your feet.

## Jetpack

Not a weapon but a pickup (`core.jetpack`): hold jump in the air to fly, with fuel that refills while you are not thrusting. See [SET_PIECES.md](SET_PIECES.md).
