# AS-B4 · spawns, objectives, respawn safety: first result

Lane B, the core-feel session, 2026-12-20 ~23:30 UTC (lead's order 21:38, and 22:19: "AS-B4 now"; GPT ANCIENT-SUNS.md "Next work" 3).
Study only: no map edited, no map format number, no game code changed.

## Revision and setup

- **Revision:** main 9b987c761. Headless sim (Match, physics, navmesh, bots), no browser.
- **Maps:** the three Dynasty maps as on main, read only:
  - qasr_medina: 12 v 12, 12 shared starts;
  - sunken_kingdom: 16 v 16, 24 shared starts;
  - sunstone_crag: 12 v 12, 8 shared starts.
- **Static measures** (`as-b4-static.test.ts`):
  - eye-to-eye sight (1.6 m) between every pair of enemy team starts;
  - navmesh routes start to start, and from each team's nearest start to each flag and hill;
  - spacing and sight between the shared (FFA) starts.
  - Times assume 5.2 m/s (the walk measured in AS-B1).
- **Matches:**
  - `pnpm bot-report` for TDM, CTF and KOTH on all three maps;
  - FFA at and above each map's shared-start count (Qasr 12/18, Sunken 24/32, Crag 8/14);
  - seeds 1 and 2, 180 s each, all bots (Normal).
- **Late joins and parties** (`as-b4-join.test.ts`, `as-b4-pair.test.ts`):
  - into full bot matches, the way a person joins one (`takeOverBot`, or `addHuman`);
  - 6 joins per match, every 15 s after 30 s, 2 seeds, TDM and FFA;
  - every other join is two people of one party on the same tick;
  - each joiner stands still for 3 s.
- **Stacked respawns** (`as-b4-stack.test.ts`): every respawn in TDM and CTF, 180 s × 2 seeds. Counts respawns that land within 0.5 m of a living teammate.
- **Team fairness control** (`as-b4-deal.test.ts`): the same matches with bot profiles dealt the two ways described in Observed, point 4.
- **Raw rows:** `as-b4-rows.md`.

## Expected

- No enemy start in sight of another, and none in reach before both sides can move.
- Objectives about as far from each side.
- Nobody killed on spawning or on joining.
- A party arrives together but not inside each other.
- No two bodies spawned on one spot.

## Observed

1. **Team starts are safe.**
   - Enemy starts never see each other: 0 of 144 pairs on Qasr and Crag. On Sunken, 1 of 256 sees, at 147 m.
   - Start-to-start routes: Qasr 124 m shortest, Sunken 145 m, Crag 202 m. Two runners meet no sooner than 12.0, 14.0 and 19.5 s.
   - Spawn deaths (died within 3 s of spawning):
     - TDM: 0 % on every map and seed.
     - CTF: 0.8–1.7 %.
     - KOTH: 0–1.1 %.
     - FFA: 0–2.8 %; the highest is Crag at 14 players, 2.8 % in one seed.
   - First fight after a spawn:
     - TDM: Qasr 18.4 s, Sunken 20–25 s, Crag 56 s on one seed.
     - CTF: 10–12 s on every map.
     - KOTH: 7–10 s.
   - Crag TDM is slow: 29.6 s between fights, 17 % map coverage a minute.
2. **Flags:**
   - Each flag sits 1–13 m from its own team's nearest start and 131–225 m from the enemy's.
   - Every own start sees its flag on Qasr and Crag, and 10–11 of 16 on Sunken.
   - Captures in 180 s: Qasr 2.0 a match, Sunken 0.5, Crag 0.5.
   - Flag returns: Qasr 3.5, Sunken 2.0, Crag 2.5; by defenders 2.0, 1.5 and 0.0.
   - **Crag's defenders never returned a flag** in two matches (2.5 returns, all by others or by timeout).
3. **Hills: Qasr and Sunken favour tide; Crag is balanced.** KOTH goes through the hills in map order, 60 s each. Only Bomb and Hostage swap sides at half, so KOTH, CTF and TDM never swap.
   - **Qasr:**
     - The first hill is 31 m nearer tide (6 s). The second is 14 m nearer tide; the third 24 m nearer embers.
     - In a whole 3-hill cycle (180 s), with fairly dealt bots, tide held **255 s to embers' 103** (3 seeds, every one to tide).
   - **Sunken:**
     - The first hill is 33 m nearer tide.
     - Over the 4-hill cycle the hills are 71 m nearer tide in total. Two of the four are near one start each: 24 m from embers, 130 from tide; 41 from tide, 118 from embers.
     - Tide held **245 s to 157** in the first 3 hills.
   - **Crag:** the first hill is the centre (3 m difference); the rest pair up mirrored. **174 s to 159**, split across seeds.
   - Sunken and Crag hills are seen from 1–10 starts. Qasr's are seen from none.
4. **bot-report's team results are biased (a tool fault, not the game).**
   - `bot-report` deals bot profiles as `CORE_BOT_PROFILES[i % 4]` while bots alternate teams. So embers always get Berserker and Coward, and tide always get Marksman and Wanderer.
   - That is the bias the game's `ProfileDealer` fixed on 2026-12-11 (bot review, fix 1). The tool still deals the old way.
   - Measured on Qasr TDM, 3 seeds: kills 87–195 the tool's way, **146–153** dealt per side.
   - Dustwater: 83–137 against 114–103.
   - Control TDM on cedar_lane, dustwater, market_town and iron_compound: tide won or tied 11 of 12 the tool's way.
   - **Every team score, win rate or per-team hold from bot-report is skewed toward tide until the tool deals per side.** Its spawn, pace, route and objective counts are not per team and stand.
   - **So per-team bot-report scores from before the fix are invalid** (any doc, baseline or study that reads them). Lead's call 22:41: not built here (packages/server is under the hub hold); GPT review AS-B4-DEAL and a "For lane A" line in HANDOFF. The hill numbers above were measured with bots dealt per side, not with bot-report's deal.
5. **Late joins are safe:**
   - every joiner alive on their first tick;
   - **none killed within 3 s standing still** (108 joins);
   - nearest living enemy on arrival: TDM 41–48 m on average (closest 20 m), FFA 21–36 m (closest 13 m);
   - an enemy in line of sight on arrival: TDM 4–8 of 18, FFA 12–16 of 18. Shared starts are open, so in FFA someone usually sees you. Nobody fired in time.
6. **Parties:**
   - In TDM a party lands together, often on the very same spot (next point).
   - In FFA two of a party joining together land 26–202 m apart. The party lean (`partyBonus`) is weaker than the spawn's safety choices on these maps; not a fault.
7. **Stacked spawns (a real fault, small):**
   - Across all six map/mode combinations, **1.0–6.1 % of respawns land on a living teammate**, under 0.5 m apart. Up to 4 per map in a 180 s pair are two respawns on the same tick.
   - Two people joining one team on the same tick share one spot 3–5 times in 12.
   - **The cause:** the squad spawn (70 % of team respawns: `squadSpawnSpot` → `besideMate`, match.ts ~9739) tries six fixed spots round a calm teammate. It checks walls, floor, the navmesh and the play area, but **not whether someone already stands there**. The point spawn checks that (`spawnTaken`, 1.5 m), and so does the made-up spot beside it (`besideSpot`).
   - Bodies don't collide, so nobody is stuck. But two players stand inside each other: one grenade takes both, one model shows, and a bot can be shot through its twin.

## Timings

Each probe takes 10 s to 25 min (the late-join sweep is the longest). Each bot-report pair takes 3–8 min.

## Not tested yet

- Split-screen players (two seats on one machine) in the client: here, a party of two joining together stands in.
- Side swaps: there are none in these modes, so nothing to test.
- Late join into CTF and KOTH.
- A human (not a bot) playing the objective.
- Sunken's whole 4-hill cycle (240 s).
- Longer FFA runs at 2× the shared starts.

## The smallest changes that would help (proposals, not made)

- **SPAWN-STACK (bug candidate, for the lead: claim, failing test, proposal):**
  - `besideMate` skips a spot within SPAWN_TAKEN (1.5 m) of anyone alive, the occupants list `spawn()` already builds.
  - If all six spots are taken, it returns null, and the spawn falls back to the point spawn, which already handles occupied points.
  - One function. The failing test is two same-team spawns on one tick, beside one calm teammate. Measured on the bot scorecard before and after.
- **BOT-REPORT-DEAL (tool fault, for the lead; packages/server/src/tools, so the lead's call on who touches it):**
  - bot-report, and anything else that adds bots with `CORE_BOT_PROFILES[i % n]` across teams, should deal with `ProfileDealer` per side, as the game does.
  - Until then, read no per-team result from it.
  - The quick scorecard's limits are not per team. Whether any scorecard baseline used team scores needs checking before the change.
- **Hill order on Qasr and Sunken (design, GPT/owner; no map edits here):**
  - the first hill should be about as far from both sides, or KOTH should start on the most even hill;
  - or the hill order should alternate the near side.
  - A map-maker note meanwhile: put the first hill in map order where both sides reach it in about the same time.
- **Crag flag returns (bots, low):** Crag's defenders never returned a flag in 2 matches. Worth a longer run before calling it.
