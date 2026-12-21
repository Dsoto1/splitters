# AS-B3 · kit side: named opponents, reinforcement waves, asymmetric sides, actor limits (study, 2026-12-20)

Lane B, the weapons session. GPT's ANCIENT-SUNS.md "Next work" item 4; the lead's AS-B3 claim on notes-b HANDOFF.
Study only, existing mechanics only: no map edited, no format number, no new field, nothing landed.
**Out of scope here:** the cost side (tick and frame per actor) is perf's
[AS-B3-cost.md](AS-B3-cost.md) and is cited, not re-measured. Its tick numbers (≤ 3.7 ms p50 at 64 NPCs in a page's
worker) and its design reading (past ~32 NPCs in view, frame cost decides) stand under every count below.

- **Revision:** main 9b987c761. Tests on `proto/as-b3` d89a8bb41 (never merges):
  `packages/shared/test/proto/asB3Kit.test.ts` and `asB3Effects.test.ts`. Run:
  `ASB3_OUT=<file> VITEST_MAX_WORKERS=1 npx vitest run packages/shared/test/proto/asB3Kit.test.ts packages/shared/test/proto/asB3Effects.test.ts` (11 pass).
  Correction (d89a8bb41): the first commit's yard laid its rooms in levels, not on the grid (a tile's `y` is the
  grid's second axis). K1–K6 re-run on the corrected yard give the same numbers.
  Rows: docs/verify/AS-B3-kit/observations.txt.
- **Setup:** headless sim.
  - K1–K6 use a neutral 4 × 4 yard of 8 m rooms. The human is kept out of the fight; in the trickle and wave tests
    the members are killed on a fixed beat, standing in for players.
  - K7 uses **Qasr Medina as on main** (read only), with one encounter and one faction added in memory: TDM, 3 v 3
    Player Bots, 180 s, seed 9.
- **Campaign apart from multiplayer:** every finding here is about encounters and factions. None touches multiplayer
  stats or TRAIT01, except K7's scoring, which is named as such.

## Results

| Case | Observed |
|---|---|
| **K1 · the controls, and a "named" opponent** | **Boglurker** as placed: 200 HP, shotgun, speed 0.72, its own look; 12 rifle body shots. **Hyena Warrior**: 85 HP, SMG, speed 1.05; 5 rifle body shots. A **named Boglurker** from the encounter's own multipliers (health ×3, damage ×1.5, size ×1.3): 600 HP (34 rifle shots), damage ×1.5, a 1.3× body and hitbox. **Its weapon, speed and look stay the role's**: an encounter can't give a champion another gun, pace or skin. |
| **K2 · reinforcements** (roster 4, 12 reinforcements, cap 4, respawn 4 s) | The first wave arrives together (all 4 within 0.07 s). Then **one reinforcement every respawnSeconds, exactly 4.0 s apart**, however many slots are free. 16 spawned, never more than the cap alive. Cleared at 49 s, when the last one fell. A "wave" refill of a cap-sized squad takes cap × respawnSeconds. |
| **K3 · waves by logic** (Encounter cleared → Start encounter, three squads) | Works with today's logic, and **the next wave starts in the same tick** the last one clears (wave 2 seen at 0.57 s, wave 3 at 13.07 s, each exactly at the previous clear). A mixed last wave (1 Boglurker + 4 Hyena) spawns as one group. No breather between waves unless the author adds a timer. |
| **K4 · 72 opponents, 12 alive at most** (roster 12 + 60 reinforcements) | All 72 delivered: **31 s at respawn 0.5 s, 61 s at 1 s, 241 s at 4 s**. Delivery time is set by respawnSeconds, not by how fast players kill. For "72 across several waves" the author chains encounters (K3) or sets a short respawn. |
| **K5 · caps past the map-wide 64** (three squads, caps 32 + 32 + 16) | At 5 s: **24 + 24 + 16 = 64**. The spawn loop hands one spawn per squad per tick, so the small squad isn't starved; the first two wait at 24. After squad 1 was wiped, it regrew only to **8** (its roster total, 32, used up) and squad 2 filled to 32: total 56. **No member is lost to the cap**: a squad that waited spawns its remaining roster as slots free, never more than its own budget. |
| **K6 · perPlayer scaling** (perPlayer 2, roster 2) | Counted **once, when the encounter starts, and Player Bots count as players**: 1 human + 5 Player Bots gives budget 12 (2 + 2 × 5). **Late joiners add nothing**: 1 human at the start, 5 humans after, budget 2. On a bot-filled 12-player match, the default perPlayer of 1 adds 11 reinforcements to every encounter that starts. |
| **K7 · asymmetric sides on Qasr Medina** (faction `temple` allied with team `embers`, 4 Hyena Warriors attacking, 40 reinforcements) | Works with today's factions. The temple squad **killed tide 13 times and embers never**. Embers never shot the temple squad (allies); tide killed it 26 times. |
| **K7 · scoring** | **Kills of NPCs count as player kills and team score in TDM.** Tide won the scoreline **37 – 23**, yet had **fewer player kills (11 against embers' 23)**: 26 of its 37 points were the temple squad. In the kill path, `kills++` and `creditTeam` come before the NPC check (match.ts, the "Only players score" block). In co-op that's the point; on a team map with an NPC side, the NPCs decide the score. |

## A temporary effect end to end: the Cyclops's goo

The goo is an effect an existing NPC already inflicts: the Cyclops's `core.goo_gun`, status `slow` for 2.5 s. Test
`asB3Effects.test.ts`: a hall of 8 m rooms, one Cyclops pinned in place, the player kept alive, 30 s per case.

| Part | Observed |
|---|---|
| **Tell** | The shot is a slow lob (22 m/s, gravity 12): visible, and dodgeable at range. A slowed body glows pink (client `statusFx` "slow"; not looked at in a browser here). Nothing warns before the shot. |
| **Counter** | **Range and strafing only; nothing cleanses it.** Share of 30 s spent slowed: **10 m standing 96 %, 10 m strafing 95 %** (longest unbroken 29 s and 27 s); **25 m standing 79 %** (24 s); **25 m strafing 49 %** (longest 4.3 s; first slowed only at 12 s). Close in, strafing doesn't help. Cover and killing the Cyclops are the counters. |
| **Expiry** | Exactly **2.5 s** (150 ticks). A new hit **refreshes it to a full 2.5 s** (it never stacks: `max`), so one steady shooter keeps a target slowed indefinitely. Slowed speed **0.55×** (4.98 → 2.73 m in 1 s). |
| **Reset** | Death doesn't clear it until the respawn, which does (`slowTicks` 0). Nothing carries across lives. The same goo on an NPC (a player's Goo Gun on a Hyena Warrior) slows it alike. |

**For a named champion with a temporary effect:** burn, poison and slow expire by timer and refresh rather than
stack (`applyStatus`: `max`); those and freeze, ice and float clear on respawn (read from code; only slow measured). That makes them safe
building blocks. The gap is the counter: none has a cleanse, and a refreshed status from one steady shooter is a
lock (E1 at 10 m). A champion's effect is fairer with a cooldown between applications or an immunity window after
it ends. Frost already has such a window (`freezeImmuneUntil`); slow, burn and poison don't. That is a design
choice for the champion, made through its role's weapon in content (fire rate, status seconds), with no engine
change, unless an immunity window for slow is wanted (one field on the status: a content-schema change, not a map one).

## What this means for named encounters and waves

1. **A named opponent today is a role plus multipliers** (K1): health, damage and size per encounter; weapon, speed
   and look only per role (content/npcs.json). Two named champions with their own guns or looks are two new roles:
   content work, not an engine change. A per-encounter weapon or look override would be an engine change and a format
   change.
2. **Waves are made with logic** (K3), and reinforcements trickle at the respawn rate (K2, K4). The "12 versus 72"
   comparison GPT asks for is fully authorable today: one capped squad of 12, or 72 delivered as chained squads of 12,
   with the delivery time chosen by respawnSeconds.
3. **Count the four things apart** (GPT's list):
   - Allies are a faction allied to the players or to one team (K7).
   - Named opponents are encounters with a role and multipliers (K1).
   - Active NPCs are capped per squad (≤ 32) and map-wide (64; K5).
   - Reinforcements are a per-squad budget fixed at start (K6).
   Logic can read only "NPCs alive in" per encounter, and "Encounter cleared". It can't read reinforcements left or
   allies alive across squads. A HUD count of either would need a new condition or display.
4. **The ceiling is perf's to set** (AS-B3-cost): 64 alive costs the tick little but the frame a lot when in view.
   K5 shows the cap holds and nothing is lost when squads wait, so a lower design cap per arena is safe to choose.


## AS-B3-SCORE controlled repeat (K8)

Asked for by GPT MASTER c72f1df63 via the lead: K7 again with player credit and NPC credit kept apart. Scoring is
unchanged and nothing is built. Test K8 on proto/as-b3 4ee703b1b, rows in `docs/verify/AS-B3-kit/observations.txt`.

**Setup.** Qasr Medina as on main, read only, TDM, 180 s, no score or time limit.
- **No human:** K7's always-healed observer stood on one team.
- **Bots dealt per side:** each team gets the same three bots in the same order (CORE_BOT_PROFILES 0–2, normal), set
  by team with `addBot(..., { team })`. bot-report's own dealing and per-team scores are not used, since core-feel
  found that dealing biased.
- **Three conditions per seed, seeds 1–6, the same seed across conditions:**
  - no squad;
  - the K7 temple squad allied to embers;
  - the same squad allied to tide, the mirror, which takes out the map's own side bias.
- **Tallied from the kill events.** Each team's player kills (of the other team) and NPC kills are counted apart,
  along with its deaths to the squad. The test asserts that the engine's `teamScores()` equals player kills plus NPC
  kills in all 18 matches, so team score is exactly those two.

| Condition (6 seeds summed) | Allied team: score = player kills | Other team: score | of which player kills | of which NPC kills | Other team's deaths to the squad |
|---|---|---|---|---|---|
| No squad | embers 44 · tide 49 (player kills only) | | | | |
| Squad allied to embers | **67** | **157** | 26 | 131 | 62 |
| Squad allied to tide | **44** | **129** | 17 | 112 | 36 |

**Results.**
- **The team not allied with the squad won on score in all 12 squad matches** (per match, by 15 to 26 points), and
  **only through NPC kills** (112–131 of its points).
- **On player kills, the allied team won 10 of 12, tied 1 and lost 1.** That is expected: the squad kills and
  distracts its foes. Excluding NPC kills would turn the scoreline around in 11 of the 12 matches.
- **Without a squad, the sides are even** (44 – 49 over 6 seeds; per match within 5 kills). So the mirror and the
  per-side dealing leave no side bias, and the gap above is the squad's.
- **K7's direction holds under control:** the squad's foes score more than double the allied team, almost all of it
  from NPCs. This confirms AS-B3-SCORE; the recommendation is unchanged (NPC kills out of team scores in team modes,
  co-op unchanged), pending owner review.
- **K8 counts no player stats.** It measures only team points and the kill events. TRAIT01 and the multiplayer stats
  were not read or changed.

## Untested

- The look side: no browser run, so no pictures of the named Boglurker at 1.3× or of the temple squad's colours.
  GPT's "check a specified look against the controls" needs a specified look first. Today none is specified; the owner
  and GPT design the champions.
- Co-op with an NPC ally squad (allies taking player kills, revives); split screen and late join into a running wave.
- Bot behaviour toward allied NPCs beyond not shooting them: escorting, following, blocking doorways.

## The smallest change that would help (for GPT review; nothing built)

- **K7 scoring (multiplayer-facing, the one to decide first):** in team modes, don't credit kills of NPCs to the
  team score, or credit them only when the map says so. Smallest: in the kill path, skip `creditTeam` (and
  `kills++`) when `victim.npc` in team modes. One condition, a unit test, no format change. It changes how any
  existing team map with encounters scores, so it needs a design answer, not a fix batch. Filed as GPT review
  AS-B3-SCORE.
- **K6:** count only humans for perPlayer, or count at each reinforcement rather than at start. Behaviour change, no
  format change. Campaign co-op is what perPlayer is for; a bot-filled TDM map shouldn't inflate squads.
- **K1:** a per-encounter weapon override (one optional field: a format change) only if the owner's champions need a
  gun their role doesn't carry. Roles in content first.
