# SPEAR-COMPARE: Medieval bot weapon use, before and after BOT-MELEE-SEMI (bot-only)

Lead, 16:52 UTC 2026-12-21, on the owner's decision (GPT MASTER d8ef7aaf62, "Weathering and spear balance"): the spear keeps 250 throw damage and the 22 m bot throw reach. Repeat the same 14 Medieval matches with the melee fix, then report attempts, hits, kills, range, pickups and weapon share. **Bot-only:** the repo has no per-weapon record of human players, so there's no human comparison.

**Set-up.**
- Code compared: main 3dcd041de, and `wip/fix-bot-melee-semi` a7f50e4e2 (that same main with the one-line aim.ts fix). Nothing else changed: the spear's 250, SPEAR_THROW_REACH 22 and the hit logic are untouched.
- The same 7 map-modes as `2026-12-21-bot-guns/spear.json`: diamond_park ctf, market_town ctf and koth, sandfall_colosseum koth and tdm, gallows_yard tdm, fernwood_moon tdm.
- Medieval set, Normal bots, the map's own team sizes, seeds 1 and 2, 180 s each: 14 matches per side.
- A scratch counter (never committed) read the match events:
  - shots and spear throws: the `shot` event (a throw is the spear's second trigger, `alt`);
  - throw hits: `land` with a victim;
  - strikes and strike hits: `melee` events (punches and kicks left out), credited to the weapon in hand;
  - kills: the `kill` event. A strike kill is a kill the same tick the killer struck. Range is the killer-to-victim distance at the kill.
  - retrievals: `pickup` of a lying spear (`spear_<id>`).
- Rows: `2026-12-21-spear-compare/*.json`. The hit column for guns' shots is left out: the shot event lists every impact (walls too), not only players.

## Per weapon (main → melee fix)

Totals: kills 2186 -> 2137; spear retrievals (a lying spear picked up) 2931 -> 2883; spear pickups from the map 2 -> 4

| Weapon | kills (share) | shots | throws | strikes | throw hits | strike hits | strike kills | kills by range <3 / 3-7 / 7-12 / 12-17 / 17-22 / 22+ |
|---|---|---|---|---|---|---|---|---|
| `core.spear` | 1415 (64.7%) → 1349 (63.1%) | 0 → 0 | 4670 → 4623 | 249 → 286 | 1350 → 1270 | 174 → 182 | 74 → 92 | 73 / 367 / 374 / 358 / 175 / 68 → 92 / 380 / 339 / 331 / 149 / 58 |
| `core.lever_action` | 213 (9.7%) → 216 (10.1%) | 1115 → 1142 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 2 / 13 / 23 / 32 / 47 / 96 → 3 / 14 / 30 / 40 / 34 / 95 |
| `core.knife` | 235 (10.8%) → 183 (8.6%) | 0 → 0 | 0 → 0 | 1058 → 894 | 0 → 0 | 628 → 521 | 235 → 183 | 235 / 0 / 0 / 0 / 0 / 0 → 183 / 0 / 0 / 0 / 0 / 0 |
| `core.crossbow` | 117 (5.4%) → 132 (6.2%) | 0 → 0 | 0 → 0 | 1 → 1 | 0 → 0 | 1 → 1 | 0 → 0 | 2 / 16 / 32 / 30 / 22 / 15 → 2 / 17 / 36 / 38 / 17 / 22 |
| `core.flintlock_pistol` | 60 (2.7%) → 58 (2.7%) | 254 → 263 | 0 → 0 | 1 → 1 | 0 → 0 | 0 → 1 | 0 → 0 | 9 / 28 / 14 / 8 / 1 / 0 → 11 / 28 / 15 / 2 / 1 / 1 |
| `core.revolver` | 54 (2.5%) → 64 (3.0%) | 177 → 206 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 2 / 7 / 18 / 18 / 7 / 2 → 1 / 14 / 23 / 13 / 7 / 6 |
| `core.laser_blaster` | 23 (1.1%) → 35 (1.6%) | 962 → 1002 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 3 / 4 / 9 / 3 / 4 / 0 → 5 / 10 / 10 / 7 / 2 / 1 |
| `core.holy` | 16 (0.7%) → 32 (1.5%) | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 2 / 1 / 5 / 4 / 1 / 3 → 0 / 5 / 20 / 3 / 4 / 0 |
| `core.incendiary` | 18 (0.8%) → 20 (0.9%) | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 1 / 2 / 4 / 4 / 2 / 5 → 0 / 2 / 9 / 7 / 1 / 1 |
| `core.battle_axe` | 10 (0.5%) → 10 (0.5%) | 36 → 39 | 0 → 0 | 7 → 9 | 0 → 0 | 5 → 5 | 3 → 4 | 5 / 5 / 0 / 0 / 0 / 0 → 7 / 3 / 0 / 0 / 0 / 0 |
| `core.mount_mg` | 9 (0.4%) → 9 (0.4%) | 1477 → 1515 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 / 0 / 2 / 1 / 1 / 5 → 0 / 0 / 0 / 0 / 1 / 8 |
| `core.pistol` | 7 (0.3%) → 9 (0.4%) | 152 → 147 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 / 0 / 0 / 4 / 0 / 3 → 0 / 0 / 3 / 4 / 2 / 0 |
| `core.katana` | 4 (0.2%) → 8 (0.4%) | 0 → 0 | 0 → 0 | 21 → 30 | 0 → 0 | 13 → 18 | 4 → 8 | 4 / 0 / 0 / 0 / 0 / 0 → 8 / 0 / 0 / 0 / 0 / 0 |
| `core.zulu_shield` | 3 (0.1%) → 4 (0.2%) | 0 → 0 | 0 → 0 | 22 → 39 | 0 → 0 | 8 → 22 | 3 → 4 | 3 / 0 / 0 / 0 / 0 / 0 → 4 / 0 / 0 / 0 / 0 / 0 |
| `core.scimitar` | 1 (0.0%) → 4 (0.2%) | 0 → 0 | 0 → 0 | 8 → 33 | 0 → 0 | 8 → 23 | 1 → 4 | 1 / 0 / 0 / 0 / 0 / 0 → 4 / 0 / 0 / 0 / 0 / 0 |
| `core.gladiator_shield` | 1 (0.0%) → 1 (0.0%) | 0 → 0 | 0 → 0 | 6 → 15 | 0 → 0 | 3 → 9 | 1 → 1 | 1 / 0 / 0 / 0 / 0 / 0 → 1 / 0 / 0 / 0 / 0 / 0 |
| `core.gladius` | 0 (0.0%) → 2 (0.1%) | 0 → 0 | 0 → 0 | 9 → 11 | 0 → 0 | 4 → 7 | 0 → 2 | 0 / 0 / 0 / 0 / 0 / 0 → 2 / 0 / 0 / 0 / 0 / 0 |
| `core.mount_rockets` | 0 (0.0%) → 1 (0.0%) | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 / 0 / 0 / 0 / 0 / 0 → 0 / 0 / 0 / 0 / 0 / 1 |


## The scorecard on the same matches (`bot-report`, `--judge`)

Every limit held on both (15 measures).

| Mode | idle out of a fight | frozen | stuck a bot-min | kills/min | objective |
|---|---|---|---|---|---|
| ctf (4) | 2.7% → 2.9% | 0.5% → 0.6% | 1.68 → 1.71 | 55.0 → 52.6 | captures 1.3 → 1.8, takes 7.8 → 10.0, returns 3.3 → 4.3 a match |
| koth (4) | 1.0% → 1.3% | 0.2% → 0.2% | 1.48 → 1.38 | 85.9 → 82.8 | hill held 65.4% → 69.6% |
| tdm (6) | 7.8% → 8.5% | 1.4% → 1.6% | 0.70 → 0.72 | 29.5 → 30.8 | — |

## What it shows

- **The spear's share barely moves:** 64.7% → 63.1% of bot kills. Its throws stay about the same (4670 → 4623; 1350 → 1270 hit someone, 29% → 27%). Bots retrieve a lying spear about 0.6 times a throw (2931 → 2883).
- **Spear kill range:** most at 3–17 m on both builds (1099 → 1050 of 1415 → 1349, 78%). The 22 m+ kills (68 → 58) are victims who moved after the throw.
- **The melee fix shows where it should:**
  - the one-strike melee pickups strike more: Katana 21 → 30, Zulu Shield 22 → 39, Scimitar 8 → 33, Gladiator Shield 6 → 15, Gladius 9 → 11;
  - their kills go 9 → 19 (strike kills only; the axe's are mostly throws);
  - spear strike kills go 74 → 92.
  - Small in absolute terms: in a match a target seldom stands still in reach.
- **Knife kills fall** (235 → 183). Bots now keep striking with a semi blade they hold rather than going back to the knife. That reading is a guess: two seeds can't tell it from noise.
- **Totals:** kills 2186 → 2137 (−2%). The scorecard moves are within two-seed noise either way (ctf captures up, tdm idle up 0.7 points), and every limit holds.
- **No reason for a balance change** follows from the after-fix numbers. With the owner's decision (spear unchanged), I'm making **no recommendation**. For owner review only: in bot-only Medieval play, the spear throw stays about two thirds of all kills with or without the melee fix.

## Repeated on main after the landing (core-feel, 2026-12-22)

Main 4032b904c (0.12.0, with `wip/fixes-b-corefeel2-20261221` in it): the same 14 matches, same settings, spear untouched.
Rows: `2026-12-21-spear-compare/main-4032b904c.json`.

- **The same matches as the melee fix gave on its branch, one for one.** In all 14, for every weapon, these are equal to `melee-fix-a7f50e4e2.json`:
  kills, kills by range, shots, spear throws (4623) and throw hits (1270), strikes (1319), strike kills, spear
  retrievals (2883) and map pickups (4). Total kills 2137; the spear's share 63.1%.
- **Expected:** the only other change to bot code on main since is how bots shoot Gravity Inverter mines, and none of that arises here.
- **Scorecard on these matches:** every limit held (15 measures), the same figures as in the table above.
- **Two counting differences, not play:** the first counter wasn't kept, so this one was rebuilt from the description above. It puts
  crossbow hits under throw hits (the first had them under shots' hits). It counts 817 strike hits against 789, from the
  same strikes and the same strike kills; why isn't known (leaving out strikes a shield blocked doesn't explain it).
- **The same main with only the melee fix taken out** (aim.ts of 13f4ed7fe reversed; `main-4032b904c-without-melee-fix.json`): all 14
  matches equal the first table's "main" side in the same way, with every limit held. So the first table's before and after
  is what the fix does on the integrated main too.
