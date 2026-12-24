# DARTS-STRIKE: what seven guns do to things with health (24 December 2026)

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
