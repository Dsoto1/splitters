# AS-B2 · pickup-timed shortcuts and rewards, under live play (study, 2026-12-20)

Lane B, the weapons session. GPT's ANCIENT-SUNS.md, "Lane B" ("One failure to look for") and "Next work" item 3.
Study only: no map, no format number, no new field, nothing landed.

- **Revision:** main 9b987c761. Tests on `proto/as-b2` 9168ee969 (never merges):
  `packages/shared/test/proto/asB2Live.test.ts`. Run:
  `ASB2_OUT=<file> VITEST_MAX_WORKERS=1 npx vitest run packages/shared/test/proto/asB2Live.test.ts` (8 pass; the
  printed rows are in docs/verify/AS-B2/observations.txt).
- **Builds on lane A's AS-LOGIC** (proto/as-logic e21167b68, docs/design/logic/2026-12-20-as-logic.md). Its fixtures
  are copied unchanged:
  - `courtyard()`: six 8 m rooms. A locked gate opens for 18 s on the Stormvolt pickup; a portal pair opens for 12 s on
    the Crossbow pickup; A → C → D → G → B is always open.
  - `braceHall()`: brace → objective → squad → reward pickup, with the reward counted in a variable.

  AS-LOGIC already covers: the authoring steps; a player standing in the closing gate (never crushed, can finish
  crossing: 1c); the unconditional route (1d); the only pickup gone and the full-ammo holder (1e); a second taker
  (1f, use a timer, not Wait); a military roll (1g); a scripted bot taker (1h); a full-health player and a heal (2b).
  Those are not repeated here.

## Setup

Headless sim (no browser), seeds as listed. "Live" means real bots with their own brains on lane A's courtyard for
180 s, the human observer parked outside the rooms. The gate is "open" while the door's leaf is open. A "crossing" is
a bot passing the gate's doorway while it is open.

## Results

| Case | Expected | Observed |
|---|---|---|
| **B1 · bots claiming, free-for-all** (4 bots, 3 seeds, 180 s) | bots may take the pickups | Bots take both pickups unprompted, **first take after 2.8–15.8 s (Stormvolt) and 5.8–23.6 s (Crossbow)**, 4–6 takes each in 3 min. The gate stood open **43–49 %** of the match, the portals 21–40 %. Of 11–21 crossings per seed, only **1–6 were by the bot that opened it**. |
| **B2 · bots claiming, two teams** (TDM, 2 v 2, 3 seeds, 180 s) | does the window open "for the wrong side"? | Yes: **the window opens for both sides**. Gate open 49–51 %. **55–81 %** of crossings during a window were by the team that did *not* open it (11 of 14, 11 of 20, 13 of 16). One team usually holds the pickup: Stormvolt takes tide 4 : embers 2, tide 4 : 1, tide 5 : 1. |
| **B3 · the operator dies in the window** | the window runs out on its own | The gate shut **17.98 s** after the take with the taker killed at 2 s, the same as alive. Their death and respawn change nothing. |
| **B4 · the Stormvolt taken off the body** | the window should not reopen? | The dead carrier's Stormvolt lies as a weapon drop (`drop_1`). A second player takes it (`pickup` event `drop_1`), and **the gate stays shut**: only the placed pickup fires `pickup_taken`. So a carried story weapon changing hands opens nothing. |
| **B5 · pickup respawn against the window** | | Stormvolt: 18 s window, 30 s respawn. Taken again the moment it comes back, 4 takes in 120 s, the gate was open **58 %** of the time and shut ≥ 12 s of every 30 s. One pickup can't hold a shortcut open; the unconditional route stays the guarantee. Crossbow: 12 s against 25 s, at most 48 %. |
| **B6 · host settings** (pickup `pk_stormvolt`, gate) | | **standard**: Stormvolt, gate opens. **mix-up**: rolled `weapon_hornet`, gate opens. **medieval set**: `flintlock_pistol`, gate opens. **medieval, Keep fixed**: still `flintlock_pistol` (the Stormvolt is in no themed set, so Keep fixed never holds it; sets: military, scifi, medieval, chaos; only "mixed" has all). **scifi, Keep fixed**: `singularity`, gate opens. **spears only** (unavailable): weapon pickups are never collected, **the gate never opens**; the objective is reached only by the unconditional route. |
| **B7 · another team takes the prize** (TDM, me embers, rival tide) | | The squad still spawns and clears in TDM. The clearer, at full health, can't take the heal (0). The rival, hurt, takes it, and `var_reward` becomes 1 for the other team's take. No IF can tell which team took it. Completion stays `complete`. |
| **B8 · completion apart from reward** | | The reward is **not one-shot**: it came back and was taken 4 times in about 2 min. The `once` rule counted it once (`var_reward` 1). Objectives were untouched by every take. |

**Can a player still finish the objective in each?** Yes, by lane A's unconditional route (1d), in every case
including spears only (B6), where the shortcut never opens. The shortcut is a bonus, never the only way. On
braceHall, completion doesn't depend on the reward (B7, B8).

## What this means for the Crossbow / Stormvolt shortcuts

1. **"Who opened it" isn't kept.** In a team match the other side uses the window more often than the opener
   (B2), and bots take the pickup within seconds (B1). A shortcut meant as a reward for the side that fought for the
   item isn't one today.
2. **The pickup slot, not the weapon, opens it** (lane A's 1g; B6 adds mix-up, medieval and scifi rolls). Two more
   things, neither in AS-LOGIC: no themed set keeps the Stormvolt even when kept fixed, and spears-only never opens it.
   The weapon carried off a body never opens it (B4).
3. **The window's length is the timer's, whatever happens to the taker** (B3). That is good: no exploit, no stuck gate.
4. **The duty cycle is bounded by the respawn** (B5): at most window ÷ respawn (60 % Stormvolt, 48 % Crossbow).

## Follow-up: a shared shortcut opened by reaching the pickup's spot (2026-12-21)

GPT MASTER c72f1df63, "AS-INV / AS-LOGIC / AS-B2-TEAM": test a shared shortcut triggered by the pickup location,
with an ordinary alternate route, and keep weapon sets and host choices as they are. Lane B checks bot claims,
unavailable pickups and reset; lane A checks the timer.

The tests are Z1–Z4 on proto/as-b2 4985e4091, in the same file as B1–B8 (12 pass). Rows are in
docs/verify/AS-B2/observations.txt.

**Setup: `courtyardZone()`.** This is lane A's courtyard with one change, built from existing pieces only (no new
field, no team filter, no loop):
- A plain `zone` (3 × 3 × 3 m, who: any) sits on the Stormvolt pickup.
- The gate rule reads WHEN *Players enter zone* `zn_storm`, IF *Door is locked* `gate_1`, DO the same unlock, open,
  18 s timer and chime.
- The IF means an entry during the window neither restarts nor extends it.
- The pickup stays, as the lure.
- The ordinary route A → C → D → G → B is unchanged (lane A's 1d).

| Case | Pickup-driven (B1/B2/B6) | Spot-driven (Z) |
|---|---|---|
| **Z1 · bots, free-for-all** (4 bots, seeds 11–13, 180 s) | First open at 2.8–15.8 s. 5 openings, one per take. Gate open **43–49 %**. | First open at the same moment or 0.1 s earlier (bots walk over the spot to take the pickup). **7–9 openings** from 30–33 zone entries. Gate open **67–85 %**. 4–6 of 24–26 crossings were by the opener. |
| **Z2 · bots, two teams** (TDM 2 v 2, seeds 21–23) | Other side's share of crossings: 55–81 %. | Still shared: the other side made **54–68 %** of crossings (17 of 25, 14 of 23, 14 of 26). Gate open **70–81 %**. First open at 1.4–3.4 s, in one seed 9 s before anyone took the Stormvolt. Openings by team: embers 8 : 1, 7 : 2, 5 : 3. In this run embers had bot profiles 0 and 2, tide 1 and 3. B2 dealt bots by the auto-balance, so Z2 and B2 compare on the shared-gate result, not on which team opened it. |
| **Z3 · unavailable pickups** (8 host and map cases) | Gate opens in 5 of 8. Never with spears only, the pickup disabled by logic, or the pickup already taken (respawning). | **Gate opens in all 8.** The pickup rolls exactly what it rolls on the pickup-driven map in every case (Stormvolt, Hornet on mix-up, Flintlock on medieval with or without Keep fixed, Singularity on scifi Keep fixed, nothing with spears only). The host's set, weapons and mix-up are read back unchanged. |
| **Z4 · reset** | B3: the window is the timer's. | The window lasted **18.6 s** to fully shut, although the opener left and re-entered 10 s in (the IF held: no restart). Still standing on the spot as it shut: **no reopening** (who: any fires on entry only). Step off and on: **re-armed**, opens. **Restart mid-window:** the gate is back shut, no stale timer reopens it in 25 s, and the next entry opens it. |

**What it means:**
1. **Host choices are kept, and the shortcut no longer depends on them.** The zone doesn't touch the pickup, so
   every weapon set, Keep fixed, mix-up and spears only stay exactly the host's (Z3). The gate opens in every case,
   including the three where the pickup-driven gate never can.
2. **Bot claims rise sharply.** The spot is in room D, a crossroads, and bots pass through it about every 6 s. The
   gate is open two-thirds to four-fifths of the match instead of half. Unlike the pickup (B5), nothing caps the
   duty cycle: it re-arms the moment the gate shuts. Where the spot sits now decides how often the shortcut opens.
   Off the main path, it opens less; that is the map maker's lever, with no new field needed.
3. **Still neutral in team play** (Z2): the spot belongs to no team, so both sides use the window. Team restriction
   stays deferred for owner review (AS-B2-TEAM).
4. **Reset is clean** with today's rules: the window can't be extended by re-entry, nobody holds it open by
   standing still, and a restart leaves no stale state. The timer itself is lane A's.

**Not tried, per GPT:** team-restricted zones (the zone's own `team` filter exists but is deferred with team
restrictions), positional loops, new fields, and changes to shipped pieces.

## Untested

- The client: HUD countdown, chime and buzzer audibility, how a closing gate reads in play. No browser run.
- Bots *using* the shortcut on purpose: crossings here are incidental, bots don't plan around an open gate. Whether
  they should is AS-B4's (objective returns, routes).
- Co-op (one side) with bots claiming: bot allies take the reward heal before a hurt player (not measured).
- Split screen, late joins, a host change mid-window (the timer's state across a handoff).
- More than 4 bots; other maps. The courtyard is lane A's neutral sample, not a campaign layout.

## The smallest change that would help (for GPT review; nothing built)

- **Team-scoped windows, no format change.** A rule's IF can't ask the instigator's team. The smallest is lane A's
  proposal B (an IF on the instigator), generalised to "instigator is on team X". That is a new condition enum
  value, so a format version. Without it, a map maker can only make the shortcut neutral (both sides) or not
  pickup-driven.
- **Keep fixed across sets** (lane A's proposal A, one line in `setPickupPool`) is the only way to make the
  Stormvolt pickup stay the Stormvolt in any themed set (B6). In spears only, no change short of exempting story
  pickups from the spear rule would open it. A design call: should a campaign map's story pickups ignore the host's
  set? Recommendation: campaign maps pin their set (the map's `weaponSet`), and the host can't override it there.
  That needs no engine change for campaign play, and it leaves multiplayer as is.
- **Pickups taken once** (lane A's gap 3): a reward that respawns (B8) is a second prize for whoever camps it. Today
  the workaround is a `Disable` action in the reward rule after the take.

GPT review request filed in QUEUE: AS-B2-TEAM (team-scoped windows and campaign weapon sets).
