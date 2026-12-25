# DARTS-STRIKE: what seven guns do to things with health (24 December 2026)

**Built (24 December, the owner's yes): `wip/darts-strike`.** What follows this section is the list from before the change.

## What it does now (`Match.stepProjectiles`)
The seven guns and the thrown Spear hurt the thing with health that they strike, as a bullet does:
1. **Once a projectile, at its first strike.** Every pellet and nail for itself; nothing at a bounce after that.
2. **Armour as against a bullet:** a tank takes a tenth.
3. **Crates, barrels and blocks by the bullets' scale** (`MATERIAL_BALLISTICS`: thin wood 1.5, thin metal 0.8, concrete 0.4);
   Fort Wars pieces by their own (wood 0.5, bags 0.3, metal 0.15). A damage boost counts as for a bullet.
4. **A bolt or spear whose own strike breaks the thing falls to the ground beneath** instead of hanging in the air
   (15 to 30 s); the spear is picked up there. What somebody else
   breaks later: below.

| damage taken by, one pull | Crossbow | Flechette L. | Scorpio | Harpoon B. | Flak | Nailgun | Frost-Bore | thrown Spear |
|---|---|---|---|---|---|---|---|---|
| sandbags, foam, planted shield, ammo box, jeep, truck, mounted guns, sentries | 100 | 39 | 55 | 90 | 91 | 11 | 84 | 250 |
| tank | 10 | 3.9 | 5.5 | 9 | 9.1 | 1.1 | 8.4 | 25 |
| crate | 150 | 58.5 | 82.5 | 135 | 136.5 | 16.5 | 126 | 375 |
| barrel | 80 | 31.2 | 44 | 72 | 72.8 | 8.8 | 67.2 | 200 |
| breakable block | 40 | 15.6 | 22 | 36 | 36.4 | 4.4 | 33.6 | 100 |
| fort wall, block, plank (wood) | 50 | 19.5 | 27.5 | 45 | 45.5 | 5.5 | 42 | 125 |
| fort sandbags | 30 | 11.7 | 16.5 | 27 | 27.3 | 3.3 | 25.2 | 75 |
| fort metal wall, crate | 15 | 5.9 | 8.3 | 13.5 | 13.7 | 1.7 | 12.6 | 37.5 |

All were 0. The same at 0, 45 and 75 degrees off square (shield, sandbags, foam, slab, fort wall). Pistol and Stormvolt as before.
**The Spear is the strong one:** two throws break fresh sandbags (300), one breaks foam (120).

Unchanged: hits on players, grenades, the flare (it hurts things when it goes off), how far things bounce, glass and mines,
whose kill a barrel's blast is. No damage numbers show for these strikes, as for the Stormvolt's.

**Tests:** `dartsStrike.test.ts`, 17 (12 of them failed on main): every weapon on nine kinds of thing and three fort
pieces, one strike only, boost and credit, same place of rest, a joined player's page. `barrierFoam.test.ts` listed these guns
as harmless; now only oil and the push are.

**Matches** (the scorecard's 368, played on a38a02999: the rule without the fall to the ground, which came after and is
covered by tests only): all 20 limits hold. 344 of 368 matches have the same kills, deaths and route searches as main's; in the
other 24 kills go 2,124 to 2,111. Over all: kills a minute 30.26 to 30.24, idle out of a fight 6.84 to 6.88 %, stuck moments a
bot-minute 1.26 both times. Tick 3.64 to 4.02 ms, but the 344 equal matches rose as much (+0.39 ms) as the 24 others
(+0.34): other work ran on the machine, so this run cannot say what the rule costs. Fort Wars' four matches are equal: no such gun was fired there.

## What somebody else breaks later (HANGS-IN-THE-AIR)
A bolt, dart, harpoon or spear remembers which body it stuck in (`Projectile.in`). When something solid of the level goes
(`PhysicsWorld.structureVersion` moved: a crate, block, wall or fort piece broken, planted cover taken down, a door fully
open, a wreck gone), each asks once whether that body still stands, and falls onto the ground beneath if not
(`Match.loosened`, `dropStuck`); what fell can fall again. Nothing is asked in a tick in which nothing went. A thing stuck
elsewhere stays, and so do mines. Not covered, as before: a flare (it has a blast of its own; its fuse runs where it
stuck), a bolt in a vehicle that drives away, and a spear or disc that was only lying on top of the thing.

# The list from before

A list only; nothing is changed. Measured on main adf661a1f with `2026-12-24-darts-strike.mts`: one pull of the trigger from
7 to 8 m, square on the thing, its health read before and after.

| damage taken by | Pistol | Stormvolt (three bolts) | Crossbow, Flechette Launcher, Scorpio, Harpoon Bolter | Flak Cannon, Nailgun, Frost-Bore |
|---|---|---|---|---|
| sandbags | 24 | 54 | **0**, sticks | **0**, bounces off |
| barrier foam | 24 | 54 | **0**, sticks | **0**, bounces off |
| ammo box set down | 24 | 54 | **0**, sticks | **0**, bounces off |
| breakable block | 9.6 | 54 | **0**, sticks | **0**, bounces off |
| crate | 36 | 54 | **0**, sticks | **0**, bounces off |
| barrel | 19.2 | 54 | **0**, sticks | **0**, bounces off |
| jeep, troop truck | 24 | 54 | **0**, sticks | **0**, bounces off |
| tank | 2.4 | 67.5 | **0**, sticks | **0**, bounces off |
| mounted gun, rocket turret | 24 | 54 | **0**, sticks | **0**, bounces off |
| sentry, arc sentry | 24 | 54 | **0**, sticks | **0**, bounces off |

- **The thrown Spear is the eighth:** also 0 on all of them (thrown in the same script; it sticks in the surface).
- **By reading, not tried:** wall sections go through the same line, so 0 as well.
  Breakable glass and mines are asked before it, so these rounds do break and set them off.
- **Why:** `Match.stepProjectiles` sends a round that sticks or bounces on its way before the line that deals damage to what it struck.

## A planted shield, Fort Wars pieces, and glancing hits
GPT asked for these; `2026-12-24-darts-strike-2.mts <worktree>`, from 6 m. The angle is off square: 0° is straight at it, 75°
nearly along it. The seven guns and the thrown Spear dealt **0 in every row**, and each was seen to stick or bounce there.

| damage taken by | angles tried | Pistol | Stormvolt | the seven, and the Spear |
|---|---|---|---|---|
| planted shield | 0, 45, 75° | 24 | 54 | **0** |
| sandbags, barrier foam | 45, 75° | 24 | 54 | **0** |
| breakable slab, 0.3 m thick | 0, 45, 75° | 9.6 | 54 | **0** |
| fort wall (wood) | 0, 45, 75° | 12 | 27 | **0** |
| fort block, plank (wood) | 0° | 12 | 27 | **0** |
| fort sandbags | 0° | 7.2 | 16.2 | **0** |
| fort metal wall, crate (metal) | 0° | 3.6 | 8.1 | **0** |

- **The angle makes no difference** to any gun here: not to the bullets and bolts, which do damage, and not to the eight.
- **Fort pieces have scales of their own** by what they are made of (wood 0.5, bags 0.3, metal 0.15 of a pistol's bullet, and the
  same for the Stormvolt's bolt). Damage for these rounds would go through them.

## What it would mean at face value
Pulls of the trigger to break fresh cover if each round dealt its full damage on striking, every pellet hitting:

| | damage a pull | sandbags (300) | foam (120) |
|---|---|---|---|
| Crossbow | 100 | 3 | 2 |
| Harpoon Bolter | 90 | 4 | 2 |
| Flak Cannon | 91 | 4 | 2 |
| Frost-Bore | 84 | 4 | 2 |
| Scorpio | 55 | 6 | 3 |
| Flechette Launcher | 39 | 8 | 4 |
| Nailgun | 11 | 28 | 11 |
| Pistol, for comparison (today) | 24 | 13 | 5 |

## Questions before anything is built
1. **Once or at every bounce?** Flak and nails bounce up to twice. Once, at the first strike, is the simplest, and keeps a
   nail from hurting two things.
2. **Armour:** should an arrow count as a bullet (a tank then takes a tenth) or as a blast, as the Stormvolt's bolt does today (a
   tank takes more than its face value)? A bullet fits an arrow better.
3. **Crates and blocks:** the pistol's bullet has its own scale there (36 and 9.6 of 24); these rounds have none.

## 368 matches and the tick (25 December)
On the gameplay round 1cb2bcc8d, against that round alone, same maps and seeds: **all 20 limits hold.** 345 of the 368 matches are the same in
kills, deaths and searches; the other 23 are on six maps (Breakyard, Cinder Foundry, Flatpack Depot, Market Town, Neon Galleria, Primeval Park).
Kills a minute 30.34 to 30.39 (+0.05 ± 0.06), idle 6.69 to 6.68 %, stuck 1.24 both.

**Tick: no cost that can be measured, +0.03 ± 0.04 ms on 3.35.** Seven matches, three times each, both versions side by side, the order swapped
each round. The two whole sets can't answer this: played one after the other, the second was slower by 0.36 ms in the 345 equal matches, half
of it in the bots' thinking, which this change doesn't touch. That was the machine.
