# Mode review, 2026-12-12

Lane B, measurement only. The owner (2026-12-12): "queue the mode review after the bot fixes". Like the bot review
(docs/bots/2026-12-11-review.md), but per mode: whole bot matches of every mode on its maps, measured from outside the
bots. No gameplay was changed; the numbers are main's bots after `wip/bot-fixes-3` (review fixes 4, 5, 9 and 10).

**How:** `tools/bots/modes.ts` plays a whole headless match of Player Bots (normal skill, each bot as its character)
set up as Match Setup starts one: the map's own team sizes, the suggested score and time for that size (scoreAuto and
timeAuto: `normalizeSetup` + `rulesFromSetup`). Free-for-all and co-op modes play 6 (the setup's fill for these maps).
It reads the match's state and events after every tick and wraps nothing, so a match plays exactly as without it.
`node tools/bots/modeTables.mjs <dir> [--maps]` makes the tables (appendix). 147 matches: 13 modes, 49 mode-map pairs,
seeds 1–3. Horde is hidden (HIDDEN_MODES) and was left out.

**What the words mean:**
- *Ended by:* score (a side reached the limit), time (the match clock ran out), mode (the mode ended it itself:
  Breakthrough, Fort Wars, co-op, Zombies), cap (the tool stopped a match with no end at 20 min).
- *Comeback:* lead changes (the side ahead changes; ties skipped) and the winner's largest deficit on the way.
- *Spawn kill:* a death within 3 s (or 5 s) of spawning. Deathmatch and Team Deathmatch have 3 s of spawn protection
  (Roulette 2 s), so in those the 5 s figure is the one to read.
- *Walk to first contact:* from spawning to the first shot fired, hit taken or death.
- *Lull:* a quiet stretch of more than 5 s between two contacts in one life; *time in a fight*: share of time alive
  within 3 s of a contact.
- *Near an objective:* within 25 m (flat distance) of a flag base, the hill, a bomb site, a live Breakthrough objective.

## 1. Headlines

| Mode | Matches | Length (median) | Ended by | What stands out |
| --- | --- | --- | --- | --- |
| Deathmatch | 12 | 9.2 min | score 7, time 5 | 11 % of deaths 3–5 s after spawning (just after protection) |
| Roulette | 9 | 6.9 min | score 6, time 3 | 15 % of deaths within 5 s of spawning; very close finishes |
| Team Deathmatch | 15 | 14.4 min | score 10, time 5 | healthy race; nobody wins from 10 % behind; big maps run to time |
| Capture the Flag | 15 | 15 min | **time 12**, score 3 | 1.9 captures a match, 6 draws; 3 % of bots ever by the enemy flag |
| King of the Hill | 15 | 12.3 min | score 10, time 5 | hill **empty 69 %** of the time; 4 % of bots on it, 51 % within 25 m |
| Elimination | 12 | 8 min | score 7, time 5 | fine on small maps; St. Jasper's rounds hit the 120 s clock 77 % |
| Bomb | 15 | 10 min | **time 14**, score 1 | 6.4 rounds in a 10-minute match against a limit of 7 wins |
| Hostage Rescue | 15 | 10 min | **time 12**, score 3 | same clock problem; 0 rescues on Iron Tide, 21 % to 86 % by map |
| Breakthrough | 6 | 5.8 min | mode 6 | attackers win 5 of 6; Iron Coast falls in 5–6 min, every time |
| Fort Wars | 9 | 7.5 min | mode 9 | **7 of 9 draws**, 0.3 captures; Fort Meadow: no flag ever taken |
| Disc Arena | 9 | 2 min | score 9 | 10 knock-offs in 2 minutes: over almost before it starts |
| Zombies | 6 | 20 min | mode 3, cap 3 | Cedar Lane stuck in wave 1 for 20 min (12 zombies downed) |
| Co-op | 9 | 1.9 min | mode 5, cap 4 | Creature Lab won in 37 s; Blackout never ends with bots alone |

Across every mode, a bot's life has the same rhythm: lulls of 8–10 s (median) between fights, in a fight 25–60 % of
its time alive. Team kills: none in any match.

## 2. Per mode

### Deathmatch (Citadel, Ironworks, Sandsweep, St. Jasper's; 6 players, first to 30 or 10 min)

- Length 9.2 min; 7 by score, 5 by time (all 3 on St. Jasper's, too big for 6: 3.2 kills/min, a 110 s kill drought,
  walk p90 85 s). Sandsweep ends in 3 min (34.5 kills/min).
- Lead changes median 7; final margin 20 % of the winner's score.
- **Spawn kills: 1 % within 3 s but 11 % within 5 s** (Sandsweep 23 %, Ironworks 10 %): protection holds, then the
  same enemies finish the job.
- Walk to contact 2.3 s (median); lull 8.7 s; in a fight 48 %.

### Roulette (Breakyard, Canyon, Cedar Lane; 6 players, 35 points or 10 min)

- 6.9 min; 6 by score, 3 by time (Canyon, all three).
- The closest finishes of any mode: margin 6 % (Breakyard 17 lead changes a match).
- **Spawn kills 5 % within 3 s, 15 % within 5 s** (Breakyard 20 %, Cedar Lane 17 %): its 2 s protection is shorter.
- Walk 2.4 s; in a fight 61 %: the busiest mode.

### Team Deathmatch (Razor Edge 5v5, Maple Court 8v8, St. Jasper's 12v12, Capitol Mall 16v16, Iron Coast 24v24)

- 14.4 min; 10 by score, 5 by time (St. Jasper's 3 of 3, Iron Coast 2 of 3). Razor Edge ends in 4.2 min (limit 50).
- Close races: lead changes 6 (Iron Coast 11, up to 29), final margin 7 % (Iron Coast 1 %, Capitol 2 %). But the side
  behind never comes back from 10 % of the limit: the winner's worst deficit is 5–12 points.
- Spawn kills 0 % / 2 %: spawns are fine here.
- Walk 8.9 s median, **p90 43 s** (St. Jasper's 62 s, Capitol 54 s). Lull 9.8 s.

### Capture the Flag (Cinder Foundry 6v6, Maple Court 8v8, Twin Spires 8v8, Norman Shores 12v12, Capitol Mall 16v16)

- **12 of 15 end on the clock, 6 are draws.** Only Maple Court (5 captures a match) reaches the limit of 3.
- 9.2 flag takes, 1.9 captures, 7 drops, 4.1 returns a match. Only **20 % of carries get home** (Norman Shores 8 %).
- First take after 170 s (median); **Capitol Mall 650 s**: 11 minutes of a 15-minute match before anyone touches a flag.
- **Where bots stand:** by their own flag 27 %, **by the enemy's 3 %**, in between 69 %. The attack role exists
  (ctfBots.ts: all but 2–3 attack), but attackers get pulled into the midfield fight and stay there.
- Escorts work once a run starts: a carrier has a teammate within 15 m 74 % of carry time (1.8 escorts); a defender
  chases within 30 m 58 % of it.
- Pace is high (33 kills/min, lull 9 s): it plays as Team Deathmatch round two flags.

### King of the Hill (Cedar Lane 7v7, Maple Court 8v8, Express Lobby 8v8, Sunstone Crag 12v12, Capitol Mall 16v16)

- 12.3 min; 10 by score, 5 by time (Express Lobby 3 of 3).
- **The hill is empty 69 % of the time**, held 31 %, contested under 1 %. On average 0.7 bots stand on it: **4 % of
  living bots, while 51 % are within 25 m of it.** Bots gather round the hill and fight there but rarely step on it;
  whoever does is shot off before the other side steps on too.
- **Express Lobby: empty 94 %**, one side scored 0 in all three, 25 hills moved before anyone stood on them, though
  77 % of bots were within 25 m: they stand beside or under the hill on another floor (flat distance). The map's hill
  spots and the hill's height window (−1 m to +3.5 m) need a look in MapMaker.
- Comebacks happen here more than anywhere: Sunstone Crag 7 lead changes; 13 % of matches won from 10 % behind.

### Elimination (Gallows Yard 4v4, Razor Edge 5v5, Maple Court 8v8, St. Jasper's 12v12; first to 5 rounds, 10 min)

- 8 min; 7 by score, 5 by time. 6.1 rounds a match, 60 s each (median); survivors when a round is won: 3.
- Small maps are good (Gallows Yard 51 s rounds, Razor Edge 46 s). **St. Jasper's: 77 % of rounds run to the 120 s
  clock** (walk to first contact 37 s), all three matches end on time at 4.3 rounds.
- One-sided: final margin 75 % of the winner's rounds, lead changes 0.

### Bomb (Crossroads, Sandgate 8v8; Diamond Park, Iron Tide, Shingle Point 12v12; first to 7 rounds, 10 min)

- **14 of 15 end on the 10-minute clock**: 6.4 rounds a match (81 s each), and 7 wins needs 7–13 rounds. The suggestion
  (`suggestedLimits`' default: the mode's 7, 10 min) can't be reached; the mode's own default was 25 min.
- Attackers win 46 % of rounds overall (Shingle Point 25 %, Diamond Park 67 %).
- Planted in 31 % of rounds, 51 s in; blew 27 %, **defused 3 %**. Crossroads: planted in 4 % of rounds; attackers spend
  23 % of their time near a site, defenders 93 %.
- Walk 13 s median, p90 52 s; 9 % of lives never meet anyone.

### Hostage Rescue (Crossroads, Dockside Depot 8v8; Runway Nine 10v10; Glasswork Office, Iron Tide 12v12)

- **12 of 15 end on the clock**, as Bomb: same limits (7 rounds, 10 min), 6.4 rounds a match.
- Rescuers win 48 %, but by map 21 % (Dockside) to 86 % (Runway Nine). **Iron Tide: no hostage ever rescued**; the
  first one is led off 122 s into a 150 s round (73 % of rounds to the clock).
- A hostage is led in 76 % of rounds, 27 s in; 0.8 rescued a round; 0.7 left behind a round (the leader stopped to
  fight or died; the leader's goal isn't one it keeps to).

### Breakthrough (Iron Coast 24v24; the test map 8v8)

- Ends by the mode in 5.8 min. **Attackers won 5 of 6** (Iron Coast 3 of 3: three sectors in 4.8–6 min, a sector
  falling every ~100 s against a 300 s sector clock; the reinforcements never ran low enough to warn).
- Objective play is real: 42 % of attackers and 45 % of defenders within 25 m of a live objective; an attacker in a
  zone 30 % of the time; plants 21, defuses 8, destroyed 12 in 6 matches.
- Busy: 44 kills/min, walk 5 s, in a fight 41 %.

### Fort Wars (Fort Meadow 6v6, Maple Court and Twin Spires 8v8; 2.5 min build, 5 min combat)

- Always 7.5 min; **7 of 9 draws, 0.3 captures a match**. On Fort Meadow (the mode's own map) no flag was taken in any
  of the three matches; 53 % of bot time at their own flag.
- 8 % of deaths within 3 s of spawning (12 % within 5 s): the most of any team mode.
- The kill drought median 159 s is the build phase.

### Disc Arena (Erosion, Grid Rings, Sushi Belt Sumo; 6 players, 10 knock-offs or 10 min)

- **2 minutes** a match, all by score: 10 knock-offs is reached almost at once (22.5 kills/min). 32 % of lives never
  meet anyone (knocked off without a contact we can see: the disc's push isn't a hit).

### Zombies (Maple Court, Cedar Lane; 6 players)

- Maple Court: best waves 11, 9, 6; ends when everyone is down at 7–18 min. Good.
- **Cedar Lane: wave 1 for 20 minutes in all three** (12–13 zombies downed): a wave that can't be finished. Likely
  zombies stuck where nobody reaches them.

### Co-op (Blackout, Creature Lab, M4 Outpost; 6 bots, no person)

- Creature Lab won in 37 s every time (its logic is met at once); M4 Outpost won in 1.6–1.9 min twice, capped once;
  Blackout capped at 20 min every time. Bots alone don't play a mission's logic; this says little about people.

## 3. Answers to the questions asked

- **Ends by score or time?** Team Deathmatch, KOTH, Elimination on small maps, Roulette and Deathmatch mostly by score.
  **CTF, Bomb and Hostage end on the clock** almost every time (12, 14, 12 of 15). Big maps run every mode to time.
- **Comebacks:** only Team Deathmatch and KOTH have them in the race sense (6 and 1 lead changes); nobody comes back
  from 10 % behind in Team Deathmatch. Round modes are one-sided (lead changes 0, margin 50–75 %). CTF has 0.
- **Spawn kills:** fine in team modes (≤3 % within 5 s; Fort Wars 12 %). Free-for-all: 11 % (Deathmatch), 15 %
  (Roulette) within 5 s, just past the protection.
- **Walk-back:** 2–6 s in free-for-all and the busy team modes, 9 s Team Deathmatch, 13 s Bomb; the long tail is the
  problem: p90 40–60 s on St. Jasper's, Capitol Mall, Iron Coast, and 37 s *median* in Elimination on St. Jasper's.
- **Time between fights:** a lull is 8–10 s in every mode (p75 13–18 s). Not a problem anywhere.
- **Objective play:** Breakthrough yes; CTF escorts yes, but attacks don't reach the flag; **KOTH: bots ring the hill
  instead of standing on it**; Bomb plants in a third of rounds and almost never defuses; Hostage leads hostages but
  drops them.

## 4. Ranked fix list for the owner

Most impact first. Size: S (a day or less), M (a few days), L (a week or more).

1. **Round modes' clock (Bomb, Hostage)** · S. Suggested limits that can be reached: first to 4 rounds (or 7 with a
   20–25 minute clock, as the mode's own default had), and sides swap at half. Changes `suggestedLimits` for
   `core.bomb` / `core.hostage` (and Elimination on big maps: rounds 150 s from 12 a side). Today 26 of 30 matches end
   on a clock nobody sees coming, the winner decided by who led at minute 10.
2. **KOTH: bots stand on the hill** · M. The hill goal (koth.ts `botGoal`) is a spot to reach, and fighting near it
   comes first; make it a goal to keep to (`push`, as CTF's carriers have) for a share of the side, stepping on to
   contest when the other side holds it, and counting the hill's floor (height) not only its flat radius. Plus look at
   Express Lobby's hill spots in MapMaker (94 % empty). Would take the hill from empty 69 % to mostly held/contested.
3. **CTF: attacks that reach the flag** · M. A side's attackers get pulled into the midfield fight (3 % of bot time by
   the enemy flag; first take at 170 s, 650 s on Capitol Mall). A run group (3–4 bots, the team brain's flank trips)
   that keeps to the flag trip and doesn't stop for fights off its way, and a timer that sends it again when no flag
   has been taken for 60 s. Expected: more takes, captures and fewer draws.
4. **Overtime and tiebreaks** · S–M. CTF 6 of 15 draws, Fort Wars 7 of 9, Elimination 3 drawn rounds. CTF / Fort
   Wars: sudden death after time (next capture wins, up to 2–3 min), then the side whose flag was away least; KOTH:
   overtime while the trailing side is on the hill; round modes: a deciding round. Changes the modes' end checks and
   the HUD's clock line.
5. **Breakthrough balance** · S. Attackers 5 of 6, Iron Coast always in ~5 min. Fewer reinforcements per attacker at
   24 a side (5 → 3–4), or the sector clock with the defenders' fallback: tune `breakthroughPoolFor` /
   `breakthroughMinutesFor`, and default to two rounds with sides swapped (`btSwap`) so both sides attack.
6. **Free-for-all spawns that read the fight** · M. 11–15 % of Deathmatch and Roulette deaths come 3–5 s after
   spawning. Spawn scoring (sim/spawns.ts) weighs enemies near and in sight now; add where living enemies are heading
   and recent fights within 2–5 s' run, and keep protection until the player moves 5 m or fires (not a flat 3 s).
7. **Fort Wars attacks through forts** · M. 0.3 captures, no flag taken on Fort Meadow. Bots need a "breach" goal
   (shoot the weakest piece on their route, `botInput` exists for this) and the combat phase may be too short (5 min).
8. **Zombies: a wave that can't end** · S. Cedar Lane stays on wave 1 for 20 min. Find the unreachable zombies (spawner
   or walk), and as a guard: stragglers after 60 s come to the players or are counted done.
9. **Hostage leaders keep to it** · S–M. The leader's goal as a goal to keep to (`push`), the nearest rescuers escort
   (CTF's escort code), and a look at Iron Tide (0 rescues: the first hostage is led off only 122 s into the 150 s round).
10. **Score limits by map size** · S. Team Deathmatch on Razor Edge ends in 4 min (50), St. Jasper's and Iron Coast
    run to time; Disc Arena ends in 2 min (10 knock-offs: 20–25 suits it); Deathmatch with 6 on St. Jasper's: 3
    kills/min. The suggestion could read the map's area or its measured kills a minute, not only the head count.
11. **After-match card: key moments** · S–M. What the matches actually have to show: lead changes (Team Deathmatch 6,
    Roulette 7–17), the closest finish (Team Deathmatch margin 1–9 %), the winner's biggest comeback (KOTH up to 23
    points, 13 % of matches), first capture and the capture that won, a round's last survivor (Elimination: 3 left
    when a round is won, so a 1-left win is rare and worth a line), sectors taken with time to spare. The tool's
    comeback and lead-change counts are cheap to keep in the match (one comparison a second).
12. **New modes from built pieces** · M each. *Domination* (three of KOTH's hills held at once; 58 maps have hill
    spots) would answer item 2's "nobody stands on it" with several smaller jobs; *Kill Confirmed* (Team Deathmatch
    where a kill counts when a tag is picked up; drops on death already exist) would pull bots to fights' ends and
    break the 9 s walk-back; *Gun Game* (a weapon per kill, from weapon sets and Roulette's per-life loadout) suits
    the small free-for-all maps that already end by score.

## 5. What this couldn't measure

- **People.** Bots only; a person changes every number, most of all in co-op and Hostage.
- **Spawn kills in the strict sense** (the killer waiting at the spawn): counted by time since spawning, not by where.
- **Disc Arena contact:** a disc's push isn't a hit the tool sees, so its walk and spawn-kill numbers are low.
- **Free-for-all at 6 players** (the setup's fill for these maps); bigger free-for-all wasn't run.
- **Horde** (hidden) and **Fireteams, Classes, Leaders** (variants) weren't run.
- **Seeds:** 3 per map; a per-map number from 3 matches is a sign, not a measurement. The mode totals (9–15 matches)
  are steadier.

## Appendix: the tables

From `node tools/bots/modeTables.mjs <dir>` (per map: `--maps`). To repeat a mode:
`packages/server/node_modules/.bin/tsx tools/bots/modes.ts --mode=core.koth cedar_lane maple_court --seeds=1,2,3 --out=dir`.

#### core.bomb (all maps: crossroads, diamond_park, iron_tide, sandgate, shingle_point)

- Matches: 15 (16/24 bots); limits 7 / 10 min
- Length: median 10 min (6.2–10); ended by time 14, score 1
- Comebacks: lead changes median 0 (max 2); winner's largest deficit median 0 (max 2, 27 % of matches won from ≥10 % of the limit behind); final margin median 50 % of the winner's score; draws 0
- Pace: 9.2 kills/min (0.5 per player); median gap between kills 2.9 s, longest kill drought median 52.9 s
- Spawn kills: 1 % of deaths within 3 s of spawning (3 % within 5 s; 0 before the victim fired or was hurt first); team kills 0
- Walk to first contact: median 13.1 s (p75 30.3, p90 52.3); lives with no contact at all 9 %; median life 50.9 s
- Between fights: median lull 9.8 s (p75 17.9); time in a fight 24.5 % of time alive
- Rounds: 6.4 a match, median 81.2 s (p90 115); 24 % ran to the round clock (115 s); draws 0
- The first team (attackers) won 46 % of rounds
- Bomb: planted in 31 % of rounds (median 51.2 s in), blew 27 %, defused 3 %; 1 drops a round; attackers within 25 m of a site 33 % of their time, defenders 63 %

#### core.breakthrough (all maps: iron_coast, test_breakthrough)

- Matches: 6 (48/16 bots); limits pool 5/attacker, 300 s a sector; pool 6/attacker, 240 s a sector
- Length: median 5.8 min (3.4–7.2); ended by mode 6
- Comebacks: lead changes median 0 (max 0); winner's largest deficit median 0 (max 0, 0 % of matches won from ≥10 % of the limit behind); final margin median 100 % of the winner's score; draws 0
- Pace: 43.7 kills/min (1.6 per player); median gap between kills 1.1 s, longest kill drought median 11.8 s
- Spawn kills: 1 % of deaths within 3 s of spawning (4 % within 5 s; 0 before the victim fired or was hurt first); team kills 0
- Walk to first contact: median 5.2 s (p75 10.9, p90 19.1); lives with no contact at all 2 %; median life 22.3 s
- Between fights: median lull 9.4 s (p75 15.6); time in a fight 40.5 % of time alive
- Sectors taken 2.8 a match (median 98 s each); captures 17, plants 21, defuses 8, destroyed 12; round results embers, embers, embers, tide, embers, embers
- Attackers within 25 m of a live objective 42 % of their time, defenders 45 %; an attacker in a zone 30 % of the time, contested 12 %

#### core.coop (all maps: blackout, creature_lab, m4_outpost)

- Matches: 9 (6 bots); limits – / no time
- Length: median 1.9 min (0.6–20); ended by cap 4, mode 5
- Comebacks: lead changes median 3 (max 6); (free-for-all: the leader only) winner's largest deficit median 0 (max 0, 0 % of matches won from ≥10 % of the limit behind); final margin median 21 % of the winner's score; draws 2
- Pace: 0.8 kills/min (0.1 per player); median gap between kills – s, longest kill drought median 36.6 s
- Spawn kills: 3 % of deaths within 3 s of spawning (3 % within 5 s; 0 before the victim fired or was hurt first); team kills 0
- Walk to first contact: median 1.6 s (p75 3.1, p90 5.3); lives with no contact at all 0 %; median life 39.2 s
- Between fights: median lull 7.6 s (p75 10.7); time in a fight 30.7 % of time alive
- Outcomes: cap, cap, cap, victory, victory, victory, cap, victory, victory

#### core.ctf (all maps: capitol_mall, cinder_foundry, maple_court, norman_shores, twin_spires)

- Matches: 15 (32/12/16/24 bots); limits 3 / 15 min; 3 / 10 min
- Length: median 15 min (10–15); ended by time 12, score 3
- Comebacks: lead changes median 0 (max 1); winner's largest deficit median 0 (max 1, 20 % of matches won from ≥10 % of the limit behind); final margin median 33 % of the winner's score; draws 6
- Pace: 32.8 kills/min (1.7 per player); median gap between kills 1.5 s, longest kill drought median 13.5 s
- Spawn kills: 0 % of deaths within 3 s of spawning (3 % within 5 s; 2 before the victim fired or was hurt first); team kills 0
- Walk to first contact: median 6.1 s (p75 12, p90 20); lives with no contact at all 1 %; median life 21.6 s
- Between fights: median lull 9.1 s (p75 15.6); time in a fight 38.1 % of time alive
- Flags: 9.2 takes, 1.9 captures, 7 drops, 4.1 returns a match; first take after median 170.1 s; 20 % of carries reach home (capped carry median 20.4 s)
- Escorts: a carrier had a teammate within 15 m 74 % of carry time (mean 1.8 escorts); chased by a defender within 30 m 58 % of carry time; a flag was away from home 9 % of the time
- Where bots stand: by their own flag 27 %, by the enemy's 3 %, in between 69 %

#### core.deathmatch (all maps: citadel, ironworks, sandsweep, st_johns)

- Matches: 12 (6 bots); limits 30 / 10 min
- Length: median 9.2 min (2.3–10); ended by time 5, score 7
- Comebacks: lead changes median 7 (max 10); (free-for-all: the leader only) winner's largest deficit median 0 (max 0, 0 % of matches won from ≥10 % of the limit behind); final margin median 20 % of the winner's score; draws 1
- Pace: 16.6 kills/min (2.8 per player); median gap between kills 4.5 s, longest kill drought median 16.6 s
- Spawn kills: 1 % of deaths within 3 s of spawning (11 % within 5 s; 0 before the victim fired or was hurt first); team kills 0
- Walk to first contact: median 2.3 s (p75 6.3, p90 14.7); lives with no contact at all 1 %; median life 13.2 s
- Between fights: median lull 8.7 s (p75 16); time in a fight 47.7 % of time alive

#### core.discs (all maps: erosion, grid_rings, sushi_belt_sumo)

- Matches: 9 (6 bots); limits 10 / 10 min
- Length: median 2 min (1.8–3); ended by score 9
- Comebacks: lead changes median 7 (max 9); (free-for-all: the leader only) winner's largest deficit median 0 (max 0, 0 % of matches won from ≥10 % of the limit behind); final margin median 20 % of the winner's score; draws 0
- Pace: 22.5 kills/min (3.8 per player); median gap between kills 2.3 s, longest kill drought median 10.8 s
- Spawn kills: 0 % of deaths within 3 s of spawning (7 % within 5 s; 2 before the victim fired or was hurt first); team kills 0
- Walk to first contact: median 5.9 s (p75 8, p90 13.8); lives with no contact at all 32 %; median life 9.7 s
- Between fights: median lull 9.2 s (p75 16.1); time in a fight 20.5 % of time alive

#### core.elim (all maps: gallows_yard, maple_court, razor_edge, st_johns)

- Matches: 12 (8/16/10/24 bots); limits 5 / 10 min
- Length: median 8 min (4.3–10); ended by score 7, time 5
- Comebacks: lead changes median 0 (max 1); winner's largest deficit median 0 (max 1, 25 % of matches won from ≥10 % of the limit behind); final margin median 75 % of the winner's score; draws 0
- Pace: 8 kills/min (0.6 per player); median gap between kills 4.5 s, longest kill drought median 40.2 s
- Spawn kills: 1 % of deaths within 3 s of spawning (2 % within 5 s; 0 before the victim fired or was hurt first); team kills 0
- Walk to first contact: median 10.8 s (p75 27.7, p90 47.1); lives with no contact at all 4 %; median life 43.1 s
- Between fights: median lull 9.7 s (p75 15.5); time in a fight 37 % of time alive
- Rounds: 6.1 a match, median 60 s (p90 120); 21 % ran to the round clock (120 s); draws 3
- Survivors when a round is won: median 3

#### core.forts (all maps: fort_meadow, maple_court, twin_spires)

- Matches: 9 (12/16 bots); limits 3 / no time
- Length: median 7.5 min (7.5–7.5); ended by mode 9
- Comebacks: lead changes median 0 (max 0); winner's largest deficit median 0 (max 0, 0 % of matches won from ≥10 % of the limit behind); final margin median 0 % of the winner's score; draws 7
- Pace: 16.9 kills/min (1.2 per player); median gap between kills 1.9 s, longest kill drought median 159.1 s
- Spawn kills: 8 % of deaths within 3 s of spawning (12 % within 5 s; 2 before the victim fired or was hurt first); team kills 0
- Walk to first contact: median 5.7 s (p75 11.1, p90 22.9); lives with no contact at all 19 %; median life 17.5 s
- Between fights: median lull 9.1 s (p75 14.8); time in a fight 24.2 % of time alive
- Flags: 5 takes, 0.3 captures, 4.1 drops, 2 returns a match; first take after median 265.3 s; 7 % of carries reach home (capped carry median 28.2 s)
- Escorts: a carrier had a teammate within 15 m 95 % of carry time (mean 2.6 escorts); chased by a defender within 30 m 77 % of carry time; a flag was away from home 10 % of the time
- Where bots stand: by their own flag 53 %, by the enemy's 12 %, in between 35 %

#### core.hostage (all maps: crossroads, dockside_depot, glasswork_office, iron_tide, runway_nine)

- Matches: 15 (16/24/20 bots); limits 7 / 10 min
- Length: median 10 min (7.9–10); ended by time 12, score 3
- Comebacks: lead changes median 0 (max 1); winner's largest deficit median 0 (max 1, 7 % of matches won from ≥10 % of the limit behind); final margin median 67 % of the winner's score; draws 2
- Pace: 8.7 kills/min (0.5 per player); median gap between kills 3.7 s, longest kill drought median 58.8 s
- Spawn kills: 1 % of deaths within 3 s of spawning (4 % within 5 s; 0 before the victim fired or was hurt first); team kills 0
- Walk to first contact: median 5.9 s (p75 15, p90 34.1); lives with no contact at all 3 %; median life 37.6 s
- Between fights: median lull 9.8 s (p75 16.4); time in a fight 30 % of time alive
- Rounds: 6.4 a match, median 70 s (p90 150); 21 % ran to the round clock (150 s); draws 0
- The first team (rescuers) won 48 % of rounds
- Hostages: a hostage led in 76 % of rounds (first after median 26.9 s), rescues 0.8 a round, 0.7 left behind a round; rescuers within 25 m of a hostage 59 % of their time

#### core.koth (all maps: capitol_mall, cedar_lane, express_lobby, maple_court, sunstone_crag)

- Matches: 15 (32/14/16/24 bots); limits 180 / 15 min
- Length: median 12.3 min (7.1–15); ended by score 10, time 5
- Comebacks: lead changes median 1 (max 9); winner's largest deficit median 7 (max 23, 13 % of matches won from ≥10 % of the limit behind); final margin median 68 % of the winner's score; draws 0
- Pace: 23.6 kills/min (1.2 per player); median gap between kills 1.8 s, longest kill drought median 23.5 s
- Spawn kills: 1 % of deaths within 3 s of spawning (5 % within 5 s; 1 before the victim fired or was hurt first); team kills 0
- Walk to first contact: median 6.2 s (p75 13.3, p90 29.8); lives with no contact at all 2 %; median life 26.8 s
- Between fights: median lull 9.6 s (p75 16.6); time in a fight 33.8 % of time alive
- Hill: held 31 %, contested 0 %, empty 69 % of the time; 0.7 bots on it on average, 4 % of living bots on it, 51 % within 25 m; hills nobody reached before they moved: 27

#### core.roulette (all maps: breakyard, canyon, cedar_lane)

- Matches: 9 (6 bots); limits 35 / 10 min
- Length: median 6.9 min (5.4–10); ended by score 6, time 3
- Comebacks: lead changes median 9 (max 18); (free-for-all: the leader only) winner's largest deficit median 0 (max 0, 0 % of matches won from ≥10 % of the limit behind); final margin median 6 % of the winner's score; draws 0
- Pace: 20.3 kills/min (3.4 per player); median gap between kills 2.3 s, longest kill drought median 9.9 s
- Spawn kills: 5 % of deaths within 3 s of spawning (15 % within 5 s; 1 before the victim fired or was hurt first); team kills 0
- Walk to first contact: median 2.4 s (p75 4.6, p90 7.5); lives with no contact at all 1 %; median life 11.6 s
- Between fights: median lull 7.3 s (p75 9.8); time in a fight 60.7 % of time alive

#### core.tdm (all maps: capitol_mall, iron_coast, maple_court, razor_edge, st_johns)

- Matches: 15 (32/48/16/10/24 bots); limits 240 / 15 min; 500 / 20 min; 120 / 15 min; 50 / 10 min; 180 / 15 min
- Length: median 14.4 min (4.1–20); ended by score 10, time 5
- Comebacks: lead changes median 6 (max 29); winner's largest deficit median 6 (max 36, 0 % of matches won from ≥10 % of the limit behind); final margin median 7 % of the winner's score; draws 0
- Pace: 28.3 kills/min (1.2 per player); median gap between kills 1.8 s, longest kill drought median 22.4 s
- Spawn kills: 0 % of deaths within 3 s of spawning (2 % within 5 s; 0 before the victim fired or was hurt first); team kills 0
- Walk to first contact: median 8.9 s (p75 21.5, p90 42.9); lives with no contact at all 2 %; median life 31.7 s
- Between fights: median lull 9.8 s (p75 18.1); time in a fight 33.4 % of time alive

#### core.zombies (all maps: cedar_lane, maple_court)

- Matches: 6 (6 bots); limits – / no time
- Length: median 20 min (7.3–20); ended by cap 3, mode 3
- Comebacks: lead changes median 7 (max 19); (free-for-all: the leader only) winner's largest deficit median 0 (max 0, 0 % of matches won from ≥10 % of the limit behind); final margin median 40 % of the winner's score; draws 1
- Pace: 0.9 kills/min (0.2 per player); median gap between kills 10 s, longest kill drought median 1200 s
- Spawn kills: 0 % of deaths within 3 s of spawning (0 % within 5 s; 0 before the victim fired or was hurt first); team kills 0
- Walk to first contact: median 9.9 s (p75 14.3, p90 20); lives with no contact at all 0 %; median life 72.8 s
- Between fights: median lull 8.4 s (p75 15.9); time in a fight 28 % of time alive
- Best wave reached: 1, 1, 1, 11, 9, 6; zombies downed a match: 13, 12, 12, 574, 416, 234
