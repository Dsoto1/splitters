# MODE-02: Capture the Flag, Fort Wars and King of the Hill

**Status: Complete, 2026-12-23 UTC.** Replaces the first-finding version (8bd140a18). **Owner's decision added 2026-12-23 02:51 UTC:** level Fort Wars matches use CTF's overtime and tie-break (F1).

- **Base:** `main` 0405fcfc89a9b94b91d0a89c85c539079dafe481; every line number is that commit's. Main has since moved to 0c05cf848, which changes no file cited here.
- **Brief:** GPT's `docs/audits/gpt/MASTER.md`, 0097077e3 and 8cb62761d ("Game mode polish", "Mode worker briefs"). Lane notes read: `wip/notes-b` 725e430db, `wip/notes-lead` affac1fc8.
- **Method:** source, tests, docs and stored results, read only. No build, test, game, measurement run or picture was made. **"By source" means the code path is complete in source; none of it has been reproduced in a running match.** Each repair should start with the failing case named for it.
- **Kept as decided:** 50% carrier armour, 85% carrier speed, "no further capture lever now" (2026-12-13), CTF overtime and its tie-break, no spawn within 20 m of your own flag, returns and thefts before captures, the full final tick, unlocks, Classes as a setting. No new default, mode or map edit is proposed.

## Ranked findings

| Rank | ID | Mode | What a player meets | Kind | Size | Likely lead |
|---|---|---|---|---|---|---|
| 1 | C1 | CTF | You carry the flag home and nothing happens; nobody says your own flag must be home | Gap, by source | S | B, HUD (already in MODE-SCREEN) |
| 2 | X1 | Hill, Fort Wars | The host leaves: Fort Wars starts again at an empty build phase, the hill jumps back to the first | Fault, by source | M | A, continuity |
| 3 | F1 | Fort Wars | A level match is simply a draw (7 of 9 in full matches) | Gap in the approved fix 4 | S to M | B, mode rules |
| 4 | H1 | Hill | "X hold the hill!" and its sound repeat each time the hill changes hands | Fault, by source; frequency from bot runs | S | B, HUD and audio |
| 5 | C2 | CTF | Overtime is mostly decided by flag time, which no one can see | Gap, by source | S to M | B, HUD; A reviews the field |
| 6 | H2 | Hill | You learn where the next hill is only once it has moved | Design idea | S to M | B, HUD; A reviews the field |
| 7 | X2 | CTF, Hill | Flags and the hill are on no map: minimap, whole map or couch panel | Gap, by source | S | B, HUD |
| 8 | F2 | Fort Wars | Bots stop building early and wait for the barrier | Observed in 4 bot runs | S to M | B, bots |
| 9 | F3 | Fort Wars | You may respawn right beside your flag, inside the fight | Gap, by source | S | B, mode rules |

**One improvement per mode:** CTF **C1**, Fort Wars **F1**, King of the Hill **H1**. X1 matters more than any of the smaller HUD items when it happens, but it needs a host to leave.

**Conflicts.** Lane B's MODE-SCREEN claim (`wip/fix-mode-screen`, 01:18 UTC) holds `modeHud.ts`, `matchGoal.ts` and `sessionAudio.ts` (its `bt` case only). C1 is already its item 1. C2, H1, H2 and X2 touch the same files, so they belong with that writer or after that landing. X1 touches the checkpoint, which is lane A's. F1 and F3 touch `sim/modes/forts.ts`; no live claim on it was found (ROUND-START-SPAWNS, which covers both Fort Wars phases, is already in this base).

---

## Capture the Flag

### Now

- Touch the enemy flag to take it, and bring it to your base while your own flag is home (`packages/shared/src/sim/modes/ctf.ts:245`). A dropped flag goes home when a teammate touches it or after 30 s. Default: 3 captures or 15 minutes.
- Level at time: overtime of 2 to 3 minutes, next capture wins, then flag time, then kills (`ctf.ts` `overtime`, `stepOvertime`).
- Bots: run groups of 3 or 4, up to 3 escorts, 2 defenders (3 from 12 a side). A carrier waiting at base with its own flag away guards the base while the other attackers hunt the enemy carrier (`ctfBots.ts:406`, `:415`). **Bots already know how to break a standoff; people are not told.**
- Built already: mode fixes 2 to 4 and 6 (run groups, overtime, spawns off the flag, tie-break, armour). Thirteen bot variants for the carrier's way home were tried in fixes 3 and none beat chance; this review does not suggest repeating them.

### Short runs against full matches

| | 180 s scorecard (76 runs, 38 maps) | Full matches at 50% armour (30, 5 maps) |
|---|---|---|
| Captures a match | 1.3 | 2.6 |
| Carries that got home | 23% of finished carries | 20% |
| No capture | 23 of 76 | not published per match |
| How it ended | cut at 180 s | score 12, time 13, overtime 5, no draw |

- **A short run with no capture is not evidence of a stalemate.** At 1.29 captures a run, chance alone leaves about 28% of runs with none; 30% had none. MASTER's 22 of 66 is the same data on the served maps.
- **Distance between the flags explains most of the difference between maps:**

| Flag to flag | Runs | Captures a run | Takes a run | Runs with no capture |
|---|---|---|---|---|
| under 80 m | 18 | 2.11 | 8.9 | 4 |
| 80 to 130 m | 28 | 1.50 | 6.9 | 6 |
| 130 to 180 m | 10 | 0.70 | 3.3 | 4 |
| 180 m and over | 20 | 0.55 | 3.8 | 9 |

- **Norman Shores is slow, not broken:** no capture in its short runs, 2.0 a match in full ones.
- **Underdrain is still open:** no take on either seed. Its flags are about 184.5 m apart, just past the 180 m where a run group fights its way instead of running. No full match of it was found, so whether that threshold is the cause is unproven.

### C1 · The carrier isn't told what blocks the score

- **Path.** While you carry, the marker at your base always reads "Home" (`packages/client/src/game/modeHud.ts:301`) and the message is "You have the flag! Take it home!" (`:156`), whether or not your flag is there. The status line says "Your flag: Taken" or "Dropped" and a marker points at it, but nothing connects that to scoring. The rule is told only in the menu's mode tip (`packages/client/src/frontend/frontEnd.ts:447`).
- **How often.** Both flags were being carried at once for 10.8% of match time in the short runs (53 of 76 had some). The longest spell was 30 s or more in 7 runs, and 4 of those had no capture: Apex Ring 143 s, Iron Maw 80 s, Eagle Spires 70 s, Rail Stockyard 63 s. Time with your flag dropped comes on top.
- **Smallest change.** With your own flag away, the base marker reads "Get your flag back first", and the pick-up message says the same if it is already away. Text only; no rule, bot or protocol change.
- **Accept.** A `ModeHud` unit test, run once for each team: own flag home gives "Home"; taken and dropped give the new text; returned gives "Home" again. In split screen each seat reads its own team. The two teams share one code path (`mine` is the viewer's team), so a difference between them would be a new fault.
- **Disproved if** another cue in the match already states the rule. None was found in `modeHud.ts`, `hud.ts` or `sessionAudio.ts`.

### C2 · Overtime is decided by a number nobody sees

- **Evidence.** Over the 120 armour-study matches 25 went to overtime: 9 were decided by a capture, **16 on flag time**. Players see "Overtime! The next capture wins" for 5 s and then an ordinary clock; `ModeSnapshot` (`packages/shared/src/protocol.ts:744`) has neither an overtime state nor the flag times. The numbers appear only once it is over.
- **Why it matters.** A side that is ahead on flag time can hold back, and the side behind should know it has to act.
- **Smallest change.** During overtime only, an optional snapshot field with overtime on and each side's whole flag seconds; the status line reads "Overtime · next capture wins · flag time 83 s to 58 s". An older page ignores it. The rule stays as it is.
- **Accept.** Shown from the first overtime tick to the end; the last value equals the "Overtime over" message; still right after a host handoff and for a late joiner; absent in regulation time.
- **Disproved if** people find it distracting in a playtest, or a persistent overtime label already exists (none found).

### Scoring and edge cases that hold by source

- Same-tick returns, thefts and captures are ordered, and both sides reaching the limit on one tick is a draw (`ctfSameTick.test.ts`).
- The tie-break survives a handoff (`carry`, `kt`), and so does overtime (`ot`). **Flag positions do not:** both flags go home, so a carry in progress is lost. That costs one run, not a match; low priority, noted under X1.
- Flag returns earn no scoreboard credit. `noteObjectives` (`match.ts:9935`) counts captures only. Design idea: a "Returns" award. Not a fault.

---

## Fort Wars

### Now

- 150 s of building behind a barrier, then 300 s of CTF over the forts, one cycle, 420 build points a side. The mode wraps `CtfMode` (`packages/shared/src/sim/modes/forts.ts`) and passes on some of its hooks, not all.
- The carrier's armour is left out on purpose (`docs/GAME_MODES.md`, "The carrier's armour").
- Planned already: free upright placement and 8 new pieces (QUEUE, lane A, owner 2026-11-29); the mode review's fix 4 (overtime) and fix 7 (bots that breach).

### Short runs against full matches

- **The four 180 s runs say nothing about the fight.** 150 s are the build, so each holds about 30 s of combat. MASTER's "barely reach combat" is the length of the run, not a fault of the mode.
- **Full matches (9, on 2026-12-12):** always 7.5 minutes, 7 draws, 0.3 captures, 5 takes, first take at a median 265 s (about 115 s into combat), 7% of carries home, 53% of bot time at their own flag. Fort Meadow, the mode's own map, had no take in three matches.
- **These are older than CTF fixes 2 to 6**, some of which reach Fort Wars through the shared bots. No full match since was found. Measure the mode again before tuning its length or its bots.

### F1 · A level match has no ending

- **Path.** `endCombat()` ends the round with no winner named (`forts.ts:148`), so level captures are a draw. The wrapper passes on none of `overtime`, `inOvertime`, `clock` or `creditKill`.
- **Already decided?** The mode review's fix 4 names "CTF / Fort Wars"; only the CTF half was built. Lane B's QUEUE records those recommendations as adopted (owner, 00:49 UTC 23 Dec). The later flag-time tie-break was decided for CTF by name; asked whether Fort Wars takes it too, the owner said **"Use CTF's tie-break"** (2026-12-23 02:51 UTC). So: overtime, next capture wins, then flag time, then kills.
- **Smallest change.** After the last cycle's combat, a level match goes on under CTF's own overtime and tie-break.
- **Traps.** (1) `flagsHome()` (`forts.ts:159`) calls `ctf.reset()` at each phase change and restores only the captures, so flag time and kills from earlier cycles would be lost. (2) Kills never reach the tie-break: `creditKill` isn't passed on. (3) The panel's phase clock (`fo`) must show overtime's seconds. (4) Fort Wars has no match time limit: it ends itself, so the hook in `match.ts:2888` never asks it, and `Match.resume` restores overtime only when there is a time limit.
- **Accept.** Level at the end of the last combat: overtime starts and pieces stay standing; a capture ends it at once; otherwise flag time over **all** cycles, then kills. Not level: ends as today. Two cycles: no overtime after the first. The banner's reason and the career result agree with the winner.
- **Disproved if** new full matches are rarely level.

### F2 · The build phase runs out of things to do

- **Evidence.** Bots build from fixed lists worth at most 167 points (58 + 109, `fortsBots.ts:27`, `:55`) of the 420 allowed. On Fort Meadow their first idle spell of 3 s or more starts 16 to 51 s in. That leaves roughly 100 s of waiting (an inference from two runs of one map, bots only).
- **A person building alone may well want the whole 150 s**, so shortening the default is not proposed.
- **Smallest change.** Bots spend more of the budget: a third list for the approach to the flag. Then a clear 10, 5, 3, 2, 1 before the barrier drops, using the existing countdown look (steady, no flash).
- **Larger idea, for the owner:** when every person on both sides says they are ready, the barrier drops early.
- **Accept.** On Fort Meadow, Maple Court and Twin Spires, bots still place pieces in the last 60 s, all pieces keep today's placement rules, and a way to each flag remains. Compare first take and first breach over whole cycles, before and after.
- **Disproved if** more pieces only lower takes further. In that case fix 7 (breaching) has to come first.

### F3 · Respawning on top of your own flag

- **Path.** CTF keeps respawns 20 m from their own flag with `spawnSpots` and `spawnBeside` (`ctf.ts:291`, `:299`); Fort Wars passes on neither. It had the most deaths soon after spawning of any team mode in the review: 8% within 3 s, 12% within 5 s.
- **Smallest change.** Pass both on during combat only. In the build phase spawning at the fort is right.
- **Needs a yes.** The owner's rule names CTF, and here the fort is round the flag, so a spawn outside your own walls could be worse.
- **Accept.** In whole matches, fewer deaths within 5 s of spawning, and nobody spawning inside a sealed piece or past the midfield.
- **Disproved if** the early deaths happen away from the flag.

### Smaller notes

- **Breaches don't reach the bots' map.** Navigation is rebuilt when combat starts (`forts.ts:143`) and not when a piece falls, so bots keep planning round walls that are gone. Bots do shoot a piece that is directly in their way (`fortsBots.ts:216`). This belongs in fix 7; rebuild cost is the risk, so measure it first.
- **The assault message** is one 4 s line, "The barrier is down: capture their flag!". Together with F2's countdown that is enough; no new screen is needed.
- **Fireteams' roles** (`squadRole`, `botUnits`) aren't passed on, so squads in Fort Wars don't get CTF's jobs. Low priority.

---

## King of the Hill

### Now

- One hill at a time, moving every 60 s in the map's order. A side alone on it scores a point a second; two sides on it score nothing (`packages/shared/src/sim/modes/koth.ts:62-90`). No overtime: level at time is a draw.
- When a side holds the hill, half of its bots stay on it; when it doesn't, all of them go for it (`hillKeepers`).
- Built already: mode fix 1 (bots stand on the hill). Planned already: fix 4's "overtime while the trailing side is on the hill"; AS-B4-HILLS (first hills nearer one side).

### Short runs against full matches

- **The bot fix worked.** The hill was empty 69% of the time in the review; after the fix, 31% in 15 full matches and 26% in the current 94 short runs (held 68%, contested 6%).
- **Full matches after the fix (15):** 13 ended on score, 2 on time (both Express Lobby), median 11.3 minutes, 33% won from 10% or more behind. The mode's length and comebacks look healthy.
- **Don't use the scorecard's wins by side.** The second team wins far too often there because the tool deals bot skill by turns (AS-B4-DEAL, known, repair waiting). That is the counter, not the mode.

### An empty hill has two different causes

Share of living bots' time, emptiest maps of the short runs:

| Map | Hill empty | Travelling to it (lifts included) | Fighting | Reading |
|---|---|---|---|---|
| Express Lobby | 64% | 60% | 21% | walk |
| Cinder Foundry | 58% | 20% | 54% | fight beside it |
| Primeval Park | 54% | 36% | 36% | both |
| Diamond Park | 49% | 45% | 37% | mostly walk |
| Apex Ring | 48% | 51% | 32% | walk |
| Serpent Gorge | 47% | 28% | 49% | fight beside it |
| Neon Spire | 42% | 50% | 28% | walk, lifts |
| Capitol Mall | 41% | 54% | 23% | walk |

- **Walking** is the map's hill places (notes below) or leaving late: bots and people learn of the next hill only when it moves (H2).
- **Fighting beside it** is bot choice. Cinder Foundry is the map to watch first. It needs a trace of what holds them there before any change to `hillKeepers`.

### H1 · The hill's messages repeat too often

- **Path.** Every change of holder sends an event (`koth.ts:76`). Each one naming a side shows a line for 2 s (`modeHud.ts:174`) and plays a chime or buzzer (`sessionAudio.ts:869`), with no pause between them. The HUD has one message line and a new one replaces the last (`hud.ts:1323`), so these can wipe out others.
- **How often.** Changes of holder in 180 s: median 47, one run in ten about 99, most 164 (Cedar Lane); 30 of 94 runs had 60 or more. Changes to "contested" or "nobody" are silent, so what a player hears is fewer; the stored data doesn't say how many.
- **What is missing.** Losing the hill, or its becoming contested, has no message of its own, though that is when a player must act.
- **Smallest change.** Client only. Announce a holder that has kept the hill for about 1.5 s and differs from the last one announced; at most one such line every 5 s. The status line and marker keep changing at once. Tell "Hill contested" once, to the side that was holding it.
- **Accept.** Ten changes in 5 s give at most one line and one sound; a steady capture is announced within 2 s; a hill move resets it; "The hill has moved!" is never replaced by a hold line in its first 2 s; captions follow the sounds. Scoring is untouched.
- **Disproved if** counting only the events that name a side gives fewer than about one in 10 s on typical maps.

### H2 · Nobody can leave early for the next hill

- **Path.** The snapshot carries the hill in play and its seconds left (`koth.ts:101`), not the next one. The status line counts down ("moves in 12s"), then "The hill has moved!".
- **Smallest change.** An optional field for the next hill; in the last 10 s a second, dimmer marker "Next hill", still and not blinking. With one hill, nothing.
- **The marker's own words.** It always reads "Hill". "Hold", "Contest" or "Take", from the holder already in the snapshot, would say what to do. An up or down arrow when the hill is a storey away would help on Express Lobby and Neon Spire.
- **Bots, afterwards and separately:** the part of the holding side that isn't keeping the hill could set out for the next one in the last 10 to 15 s. That changes matches, so it needs whole-match numbers before and after.
- **Accept.** The marker points at the hill that is really next, in map order with wrap-round, and is gone the moment it moves; right for late joiners. For bots: less empty time in each hill's first 15 s, with no more empty time in its last 15.
- **Disproved if** the empty time falls mostly late in each hill's minute. Stored totals don't split it by time, so check that first.

### Overtime

Fix 4's rule (play on while the trailing side is on the hill) is planned, not built. Only 2 of 15 full matches ended on time, so it is worth less than H1 or H2. **Decide first:** whether it also applies to a level score, and a limit such as 2 minutes. The board shows whole seconds, so a "level" match may differ by part of a second (`koth.ts` `teamScores` rounds down); leave it so, because board and result agree.

### Smaller notes

- **Players in vehicles count on the hill** (`koth.ts`, `step`), while CTF leaves them out of flag touches. It may be intended; ask before changing it.
- **No scoreboard credit for time on the hill** except squad points with Fireteams. Design idea: hill seconds in the objective column, which King of the Hill leaves empty today (`hud.ts:253`).

---

## Shared findings

### X1 · A host leaving loses the mode's state

- **Path.** `Match.resume` resets the mode (`packages/shared/src/sim/match.ts:9283`), then puts back scores, CTF's flag time and kills, and Breakthrough's own state (`bt`). The checkpoint (`packages/shared/src/net/handoff.ts`) has nothing for the other modes:
  - **Fort Wars:** `reset()` (`forts.ts:117`) removes every piece, returns to cycle 1 and starts a new build phase. Captures stay. A match 20 s from its end gets a whole new 7.5 minutes with no forts.
  - **King of the Hill:** back to the map's first hill with a fresh 60 s and no "moved" event (`koth.ts:55`). Scores stay.
  - **CTF:** both flags home (see above).
- **Not found in either QUEUE.** It belongs beside HC01 to HC04 and MODE-03's F2.
- **Smallest change.** Follow `bt`: one optional field each. Hill: which hill, seconds left. Fort Wars: phase, cycle, seconds left and the pieces (kind, side, place, turn, health, as the snapshot's `fp` already lists them). Older successors ignore it and do as today. Hill is S and can land alone; Fort Wars is M.
- **Traps.** Take the checkpoint's age off the clock. If the hill's or phase's time ran out meanwhile, move on once. Fort Wars must also put back the barrier or its absence and rebuild navigation in combat. Check the checkpoint's size with two full forts.
- **Accept.** Hand over in the third hill's 40th second: same hill, about 20 s left. Hand over in combat with damaged pieces: same pieces and health, barrier down, clock carried on; in cycle 2's build: still cycle 2. Two handovers in a row give the same.
- **Disproved if** a handover test shows the state arriving by another path. A search of the handoff, continuity and takeover tests found no case for either mode.
- **Also (low, by source):** a score change sends a checkpoint at once (`matchHost.ts:483`). In King of the Hill the score changes every held second, so that is about one a second instead of one every 3 s. The size was not measured; settle it before adding forts to the same message.

### X2 · The objective is missing from the maps

- **Path.** `minimapBlips()` (`modeHud.ts:102`) returns only Breakthrough's objectives. The same list feeds the minimap, the whole map and the couch panel (`session.ts:4447`, `:5001`).
- **Smallest change.** Add the hill, both flag bases, and a flag that is away. World markers already show the hill, the enemy flag and your own flag when it is away, and the bases never move, so nothing new is given away. The next hill joins with H2.
- **Accept.** Apart from the two fixed bases, a blip only where that viewer has a world marker; colours and labels match it; each seat its own; still readable at the rim when far; radar jamming hides them as it does the rest.
- **Disproved if** leaving them off was a decision. None was found in the docs read.

### Winner and score on the board, banner and career

- **They agree by source.** One `round_end` event carries the winning team (`match.ts:9075-9110`). The banner reads it, and the career result reads the same event (`careerTally.ts`, `matchResult`); a draw is a draw in both. CTF's reason ("on flag time") is passed with it.
- **Wording** ("wins the round" for a whole match, "Round over" for a draw) is MODE-01's M1-D4 and M1-X2; it applies here too.
- **Rematch by source:** a new match resets captures, flag time, kills, hills, pieces and phases. F1 has to keep that true for overtime.

## Replayability

One idea a mode, none of them needed for the repairs above:

- **CTF:** the after-match card names the capture that won and the longest carry (the review's fix 11; the times are already counted).
- **Fort Wars:** two cycles as a suggested setup in Match Setup's Fort Wars panel, once F1 is in: the second build answers what the first assault showed. The default stays one.
- **King of the Hill:** the closest finish or biggest comeback on the after-match card. A third of full matches (bots) were won from 10% or more behind.

## Map notes

For each map's own rework; nothing to build from this review.

- **Express Lobby:** hills of radius 2.4 m, 20 and 36 m up. 64% empty, and most of the time goes on travel and lifts. `docs/bots/2026-12-12-mode-fixes1.md` already proposes a lower spot, bigger hills or a longer hill time for it.
- **Cinder Foundry, Serpent Gorge:** bots fight beside the hill; look at cover on it against cover round it.
- **Capitol Mall, Apex Ring, Diamond Park, Neon Spire:** long ways between hills.
- **Underdrain:** flags about 184.5 m apart, no take in two short runs. Try a full match before moving anything.
- **Hills nearer one side** (straight-line distance, mean over a cycle, so a pointer for AS-B4-HILLS and not a verdict): Glacier Line 152 m, Iron Maw 104, Capitol Mall 101, St. Jasper's 71, Shingle Point 63, Primeval Park 54, Serpent Gorge 51, Underdrain 46, Iron Compound 45 (a single hill), Maple Court 43. Walking distance may differ.

## Suggested order

1. C1, with MODE-SCREEN as claimed.
2. H1, then X2 and C2, in the same HUD group or the next.
3. X1's hill half, then its Fort Wars half (lane A).
4. F1 (decided by the owner); then F3 if the owner agrees.
5. Full Fort Wars matches on current main, then F2 and fix 7.
6. H2's marker, then its bot half with whole-match numbers.

## Questions for a lead or the owner

1. **F1: answered.** Fort Wars takes CTF's overtime and tie-break (owner, 2026-12-23 02:51 UTC).
2. **F3:** does the 20 m spawn rule apply in Fort Wars' combat? Recommended: measure first, then decide.
3. **Vehicles on the hill:** intended?

## What this review did not do

No match, picture or test was run, and no person's play was available; every rate above comes from bots. The scorecard is two seeds of 180 s a map, so a single map's figures are pointers. Sources: `docs/core-feel/2026-12-22-bot-own-eye/scorecard/`, `docs/bots/2026-12-12-mode-review.md`, `docs/bots/2026-12-12-mode-fixes1.md` to `docs/bots/2026-12-13-mode-fixes6-ctf.md`.
