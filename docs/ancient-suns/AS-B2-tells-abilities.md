# AS-B2 remaining items: telegraphed attacks, temporary abilities, what is buildable (study, 2026-12-21)

Lane B, the weapons session. This is the lead's task 3 after the AS-B2 follow-up. It covers what E1–E4 (the goo:
tell, counter, expiry, reset) and lane A's AS-LOGIC (authoring, the timer) did not, using only existing mechanics. It
is a study: no map, no format number, no new field, nothing landed.

- **Revision:** main 9b987c761, headless sim.
- **Tests:** on `proto/as-b2` 80b5a0f82 (never merges): `packages/shared/test/proto/asB2Tells.test.ts` (T1–T4) and
  `asB2Abilities.test.ts` (A1). Run:
  `ASB2_OUT=<file> VITEST_MAX_WORKERS=1 npx vitest run packages/shared/test/proto/asB2Tells.test.ts packages/shared/test/proto/asB2Abilities.test.ts`.
  The printed rows are in docs/verify/AS-B2/tells-abilities.txt.
- **Campaign apart from multiplayer:** nothing here changes multiplayer stats or TRAIT01. Section (b) checks that
  the timed effects leave nothing on a player's record.

## (a) Telegraphed attacks: the warning a player gets, and the counters

**Setup.** One NPC of each of the 18 roles faces the player 10 m and 25 m down an open lane of five 8 m rooms. Order
is attack, difficulty normal, seed 7, 15 s per trial. The player is kept alive.
- **Tell:** the first thing the player can see or hear before the damage. That is the shot itself (hitscan), the
  projectile in flight, or the run-in (melee).
- **Counter, dodge:** strafing that switches direction every 0.8 s.
- **Counter, range:** walking backwards at full speed for 6 s.
- **Counter, stagger:** a full-power stagger every 0.7 s, the most stopping power any gun gives.

| Role (weapon) | Kind of tell | Tell before damage | Hits in 15 s, standing → strafing (10 m · 25 m) | Counter that works |
|---|---|---|---|---|
| Trooper (rifle) | none: hitscan | 0 (first shot 0.7 s after appearing; first hit 1.9 s at 10 m) | 7→6 · 12→8 | cover only |
| Gunner (shotgun) | none: hitscan | 0 | 7→5 · **1 shot, then holds cover at 20 m** | range (see the stand-off below) |
| Heavy (launcher) | projectile | **0.61 s at 10 m, 0.93 s at 25 m** of flight | 4→1 · 2→1 | dodge |
| Sniper (sniper) | none: hitscan, **and no scope glint** | 0 | 3→2 · 4→3 | cover only |
| Imp (knife) | the run-in | **1.7 s from 10 m, 4.1 s from 25 m**; no wind-up on the strike | 27→23 · 22→19 | range (backing away: 0 hits) |
| Puglin (knife) | the run-in | 1.6 s · 3.7 s | 27→24 · 23→19 | range, but it gains (closed to 6.8 m in 6 s) |
| Cyclops (goo gun) | projectile | 0.29 s · 0.70 s | **10→0** · 3→3 | dodge at 10 m (E1: slow lasts 2.5 s) |
| Oculus (plasma) | projectile | 0.22 s · 0.36 s | 10→2 · 6→1 | dodge |
| Scolitex (knife) | the run-in | 2.2 s · 5.4 s | 26→23 · 20→15 | range |
| Zombie (knife) | the run-in | 2.6 s · 6.2 s | 25→20 · 18→16 | range |
| Goblin (knife) | the run-in | 1.6 s · 3.9 s | 27→21 · 23→18 | range (closed to 8.8 m in 6 s) |
| Wealthy Otter (marksman) | none: hitscan | 0 | 7→6 · 2→2 | cover only |
| **Boglurker** (shotgun) | none: hitscan | 0 | 8→4 · **never attacks from 25 m** | dodge at 10 m; range |
| D-Newts (launcher) | projectile | 0.60 s · 0.93 s | 4→2 · 4→0 | dodge |
| **Hyena Warrior** (SMG) | none: hitscan | 0 | 10→5 · 2→3 | dodge at 10 m |
| Visitor (laser rifle) | none: hitscan | 0 | 18→7 · 19→10 | dodge |
| Pirate (sawed-off) | none: hitscan | 0 | **1 shot in 15 s at either range** | it never engages (see below) |
| Strongman (LMG) | none: hitscan | 0 | **34→2** · 13→0 | dodge |

**Results:**
1. **No role has a wind-up.** A melee strike lands in the same tick as its swing. A gun's round lands at the trigger
   pull (hitscan) or after its flight (projectiles: 0.2–0.9 s). The only warnings are the run-in (melee: 1.6–2.6 s
   from 10 m) and the projectile in flight.
2. **No usable tell (hitscan, nothing in flight):** Trooper, Gunner, Sniper, Wealthy Otter, Boglurker, Hyena Warrior,
   Visitor, Pirate, Strongman. Against these, dodging only helps where the gun sprays (Strongman 34 → 2 hits, Visitor
   18 → 7, Hyena 10 → 5). Single aimed shots (rifle, marksman, sniper) hit about as often while strafing. Cover is the
   counter.
3. **The NPC Sniper has no glint.** The client's scope glint skips NPC slots (`session.ts` `updateGlints`:
   `p.slot >= NPC_ID_BASE`), so the one built-in sniper warning never appears for an NPC. This is a client gap, for
   the owner to decide whether NPC snipers should glint.
4. **Stagger doesn't cancel a melee attack.** A full stagger every 0.7 s delays a melee role's first hit by 0.7–1.2 s
   and removes only 1–2 of 25–27 hits in 15 s, because the stagger caps and immunity apply (IMPACT, no stun-lock).
5. **Range works against melee, for a while.** Walking backwards at full speed for 6 s, no melee role landed a hit.
   Puglin and Goblin, faster than a player, gained 3.2 m and 1.2 m. With a wall behind the player, range runs out.
6. **Short-range NPCs settle into cover out of their range (candidate bug, not fixed).**
   - The Pirate (Sawed-Off, `botRange` 0–6 m) at 10 m backs off to 13.4 m, takes cover there and stays. It fires
     once in 15 s.
   - The Boglurker and Gunner (shotgun) from 25 m stop in cover at about 21 m and never close in.
   - The brain trace shows state `cover`, its cover spot fixed, the whole 8 s.
   - A Player Bot given only the Sawed-Off or Shotgun closes to 1.5–5 m and fires 6–12 times (T3). So this is how
     the NPC brain picks cover, not the guns.
   - Reproduced with the player standing in the open; a moving player may unstick it.
   - Follow-up (proto/as-b2 5f120616f, main 6a977924c):
     - A strafing player doesn't unstick it (T5).
     - On m4_outpost (co-op as on main, 4 Player Bots, 240 s, 3 seeds), Gunners spend 12–19 % of their alive time
       in cover beyond their gun's reach (T6).
     - Cause: `wantCover`'s `(dist > 11 && !push)` in bots/brain.ts, plus `lowAmmo` after one shot from a 2-shell
       gun.
     - A failing test is ready: `npcCoverRange.test.ts`.
     - Filed as GPT review NPC-COVER-RANGE, with a "For lane A" line on ownership. Not fixed.

**A champion's gun on today's brain (T4).** A new role in content would give its gun to the same NPC brain. Here
each gun is swapped onto a Trooper in memory; nothing is written to content.
- **Crossbow:** fires (7 hits of 8 at 10 m).
- **Railgun:** 3 of 4 hits at 10 m; 0 of 3 at 25 m.
- **Net Scattergun:** 5 of 9 hits.
- **Lumen:** fires 14–17 times for 1–4 hits. It taps rather than charges.
- **Spear:** thrown once, missed, and **never retrieved**. The NPC stands unarmed for the rest of the trial. The
  ANCIENT-SUNS counter for Balam, "a missed throw leaves him retrieving the spear", doesn't happen today.

## (b) Temporary abilities for players: power-ups and the UAV

**Setup.** Each of the nine power-ups and the UAV is given as its pickup gives it (`applyItem`).

| Effect | Duration | Second take 5 s in | Death | Restart | Portal | Vehicle | No input for 3 s |
|---|---|---|---|---|---|---|---|
| Speed Boost, Double Damage, Rapid Fire, Moon Boots, Vampire (15 s), Phantom, Bottomless Mag (12 s), Regen (20 s) | as listed, exactly | **refresh** to full (10 → 15; no stacking) | kept while dead, **cleared on respawn** | **cleared** | **carried** (counts on: 15 → 13 over 2 s) | **carried** (counts on in the jeep: 15 → 12 over 3 s) | **paused** (15 → 15) |
| Overdrive (8 s) | 8 s | refresh (3 → 8) | the holder takes no damage; only a kill (a fall out of the map) ends the life, and it is cleared on respawn | cleared | carried | carried | paused |
| UAV (20 s, the team's) | 20 s | refresh (15 → 20) | **kept**: it is the side's, not the player's (19 → 17 after respawn) | cleared | carried | carried | **counts on** (match time) |

**Results:**
- Every timed effect refreshes rather than stacks, ends exactly on time, and is gone after a round restart. Each
  personal effect is cleared on respawn; the UAV stays with the side.
- **Power-ups count down per input received, not by match time.** A player who sends no input (a stalled
  connection, a paused tab) keeps the whole remainder. The UAV counts match time. This looks deliberate
  (`powerups.ts`: "Inputs of each one left", shared with client prediction). It matters for a campaign effect meant
  to run on a clock: a power-up is the wrong carrier for that, and a logic timer is the right one.
- **No leak:** taking any of them leaves kills, deaths, objective and assists unchanged. Nothing in awards or
  character stats reads them (`awards.ts`, `characterStats.ts`). TRAIT01 is not implemented; these effects live on
  the combatant's own tick counters, apart from a look's character stats.
- **Untested:** a vehicle's own speed under Speed Boost, and NPCs taking power-ups.

## (c) Named-encounter ideas in ANCIENT-SUNS.md: what is buildable today

These are the pitches from GPT's ANCIENT-SUNS.md (first treatment, 20 Dec). "Content alone" means a map in MapMaker
with today's entities, logic and roles. A role is a row in content/npcs.json: its weapon, speed, scale, look and bot
traits.

| Idea (where) | Content alone | Needs a new role in content | Needs engine or format work |
|---|---|---|---|
| Optional Boglurker guarding a heal, with a way past (Cradle) | **Yes**: encounter + pickup + route. Note it never attacks from 25 m (a6). | | |
| Two river guardians, two Boglurkers defending boats (Vinefall) | **Yes**: an encounter with `defend` and an orderTarget. | | |
| A Heavy and two Boglurkers in the court (Step Temple) | **Yes** | | |
| A named champion as a tougher control | **Partly**: health, damage and size multipliers per encounter (AS-B3 K1). | A different gun, pace or look per champion | |
| Balam's spear rush, with a missed throw leaving him retrieving it | | A spear role | **Yes**: NPCs never pick their spear back up (T4), and nothing makes a "rush". |
| Balam's speed boost on the marked lane; opening the shutter cancels it | Shutter: **yes** (block drop/restore, a door) | | **Yes**: no zone or logic action changes an NPC's speed. Power-ups count per input and aren't given to NPCs by logic. |
| Aurelio's sun disc pointing before a charged shot; push while he reloads | Tell as a set piece: **partly** (logic `light_flash`/`light_blink`, `sound`, a mover turning a disc, on a timer the shot doesn't follow) | A Lumen or railgun role (the Lumen taps, T4) | **Yes**, for the tell to follow the NPC's own shot: no event fires before an NPC shoots, and no wind-up exists. |
| Talon's vane tilting before a high flank; his return is on foot | Vane as a mover on a timer: **partly** | A flanking role | **Yes**: no logic tells an NPC to take a given route at a given moment beyond `encounter_order` (patrol, defend, attack). |
| Tetl's lintel lowering as he takes a choke; breach a side panel | Lintel and panel: **yes** (block, destructible) | | **Partly**: "as he takes it" needs a zone the NPC enters. Zones count players only (`stepZones` uses players), so an NPC can't trigger it. |
| Pharaoh charges the beacon while his side holds it; a vane before a barrage | Barrage: a launcher role on a timer-driven order; the vane as a mover | A launcher champion | **Yes**: the vane can't follow his real shots (as Aurelio). |
| Anoobys's scales tipping toward the crowded side before a net shot | | A Net Scattergun role (fires; 5 of 9 hits, T4) | **Yes**: no condition counts players per side of a room. `zone_count` counts players in a zone, so **two zones plus a compare could choose the side**; the "before his shot" part has no hook. |
| A movement slowdown that leaves a fair escape | **Yes**: the goo gun's slow (E1–E4) | | |
| Finite relief wave, a single squad first, the countdown paused while the bowl is lost (Two Suns) | **Yes**: encounter budget, `encounter_start`, timers, a zone_count IF (K2–K4). Pause and resume is lane A's timer question. | | |
| Never draw an ally and the same unique champion against each other | | | **Yes**: nothing ties a look to a single side across a match. |

**In short.** Squads, guards, waves, shutters and set-piece tells on a timer can be built today.
- Champion *signatures* need a role row each: a gun, a pace, a look.
- Tells that follow the champion's own attack, a retrieved spear, a lane speed bonus, and NPC-triggered zones need
  engine or format work. Those are for owner and GPT review, not lane B.
