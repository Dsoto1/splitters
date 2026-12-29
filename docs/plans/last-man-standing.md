# Last Man Standing, and bots that want to survive: plan

28 December 2026, weapons session, from main 486b98f5a. Read from the code only: nothing built, nothing measured unless a source is named.
The owner's frame: everyone for themselves, one life, the dead watch, the last one alive wins, every weapon set; survival bots here and in
Elimination; Deathmatch and Elimination's rounds and scoring as they are; nothing of a Battle Royale.

## 1. The mode, and its rounds

A mode of its own, `core.lastman`, in a new `sim/modes/lastMan.ts`. From Elimination it takes as they are: `respawnEveryone` and
`roundSecondsLeft` (`roundStart.ts`), the 3 s break, "the fallen wait" (`onKill`), the round's number and clock in the snapshot. It
can't be Elimination with teams of one: `ElimMode` counts by team everywhere (`alive`, `wins`, `teamScores`, `botTrips`).

`sim/match.ts` ties four things to teams. Each needs a line or two, and without them the mode is wrong:

| Place | Today | Needed |
|---|---|---|
| `onKill`'s end, 9217 | without teams, `kills >= scoreLimit` ends the match | rounds won decide: a limit of 2 would end it at the second kill |
| `comeIn` 2621, `satOut` 2600, `roomFrom` 2657 | only a player with a team sits a round out | joining mid-round, or leaving and coming back, would give a new life |
| `endRound` 9966 | without teams the most kills win | the mode names the winner (a slot, or nobody) through `ModeHost` |
| `ROUND_MODES` 218 | Elimination, Bomb, Hostage | nothing: it only locks team changes |

**Recommendation: a setting "Rounds to win": 2 up to 16 players, 1 above.** With equal players the first to 2 wins takes about 4 rounds
with 8 players, 6 with 16, but 11 with 64; the first to 3 takes 8, 13 and 29 (20,000 draws). An Elimination round takes 54 s with bots
(`docs/bots/2026-12-24-elim-hunt.md`), so 8 players would play 4 to 8 minutes. With 64, one round is the match and the next match follows.
How long a round lasts without teams is the first thing to measure.

## 2. Time running out, and no stalling

- Round clock 120 s, 150 s from 24 players, as Elimination's; both to be checked against measured rounds.
- **Time up with several alive: the one with the most kills in this round among those still alive wins; level is a draw** and nobody scores.
  Hiding then never wins against someone who fought. No tie-break by health: it would reward staying away.
- The last two dead in the same tick: a draw. In a match of one round it ends as a draw, as Deathmatch can today.
- A match can't stall: every round ends on its clock, and the match's own time (10 minutes) ends it at the end of the round in play; most rounds
  won wins. With fewer than two players the dead come back, as in Elimination.
- The hunt stays, but not all at once: after 30 s for the boldest, 60 s for the most cautious, everybody goes for the nearest one left.
  Until the last three it points at where they were 3 s ago instead of where they are, so the last human has a moment (GPT's point).

## 3. One decision to survive, for both modes

A pure function in a new `bots/survival.ts`: **push, hold or break off**, from what the brain has at that moment:

| Input | From | Today |
|---|---|---|
| how hurt | `hurt()`: selfPreservation × 0.6 (Coward × 0.8) | Brawler falls back under 9 health, a middling bot under 30, Coward under 76 |
| caution | `caution` in brain.ts | used only to fall back on a teammate |
| odds | `readFight`: friends near over enemies seen | alone against two it reads 0.5, **and does nothing: `backOff` needs a teammate** |
| the enemy nearly down or busy | `pressScore` | pushes; stays |

What changes, in these two modes only (the mode says so with one flag; every other mode must play tick for tick as before):

1. **A way out alone.** `backOff` without a teammate goes to the refuge a hurt bot uses. That refuge is today health close by, else the start
   point farthest from the threat, whatever lies between. New: of up to four such places, the one whose way leads out of the enemy's sight.
2. **Hurt counts earlier when it is the only life:** thresholds up by half, so 14, 45 and all of Coward's (100 at most). Berserkers, who
   never fall back today, do so under 25.
3. **An aggressive bot chases a wounded one** further than now, until it is hurt itself.
4. **A cautious bot avoids an exposed crossing:** as it picks a new way, up to four points of it are checked against enemies it knows of; if
   seen, it takes another way or waits for cover. The dearest part, so last and by itself.

**Cost.** Decisions already run ten times a second a bot, staggered (`DECIDE_TICKS`), and in big matches bots think in full on one tick in
three. (2) and (3) are comparisons there. (1) casts at most four rays when a bot starts to break off, not again for 3.5 s; (4) at most
four as a way is chosen. Nothing runs every tick. Measured before it is offered: bots' time a tick with 64 on St. Jasper's, slowest single
thought too, both arms.

**Where:** `brain.ts` at `hurt`, `backOff`, `refuge`, `pick`; `elim.ts` for the flag. Lane A's next batch changes `wayRound` in the same file:
(4) touches how ways are chosen and waits until that has landed.

## 4. Every place that lists modes

| Part | Files | Whose |
|---|---|---|
| Rules, name, where it is offered (wherever Deathmatch is) | `rules.ts`, `matchSetup.ts` (round mode, limits), `setupVariants.ts` | ours |
| Menu and match setup | `frontEnd.ts` 457, 469, 486; `setupControls.ts` 98; `modeIcons.ts` 9, 58; `design/modeBrowser.ts` 52; `design/modeSigns.ts` 10; `design/atlasData.ts` 95 | **lane A: one entry each** |
| HUD: alive count, round, clock, "Out until the next round" | `modeHud.ts` 82, 342, 545 (draws teams only), `matchGoal.ts`, `scoreBoard.ts` 123 (rounds won before kills) | core-feel to agree |
| Announcer, tips | `session.ts` 987, `tips.ts` 31 | perf session has `session.ts`: one line |
| MapMaker | `mapProperties.ts` 614, `newMapSetup.ts` 80 | to agree |
| Watching when out | `spectateRule`: without teams everyone may be followed, with a free camera | nothing to do |
| Results, career | winner by slot is there; careers take any mode's id | nothing to do |
| Change of host | `handoff.ts`: rounds won are kept by team today; a field by player | ours |
| Dedicated host | its lists come from `GAME_MODES` | nothing to do |
| Not in the first version | Quick Match, the "win 5 matches" challenges (`unlocks.ts`) | later |

**Old pages.** They don't know the mode: by code they would come in and see no name, goal or rounds (from reading, not tried). A page already refuses a
game with a newer map format. If this lands together with format 81, old pages stay out by themselves; else it needs a small refusal of its own.

## 5. The server

No file under `packages/server` changes. **But the hub checks each listed game's mode against its own copy of the list** (`parseAdvert`, called at
`lobby.ts` 105 and 130), so until the owner updates the server a public Last Man Standing game is refused a place in the server list.
Local play doesn't use the list; joining by code has to be tried against an old hub before we promise it. The other way, a switch on
Deathmatch as Roulette has for teams, would be listed at once, but as "Deathmatch", with careers mixed. Not recommended.

## Order of work

1. The mode with its rules, failing tests first: one life, joining and coming back, draw, clock, kills not ending it, change of host.
2. Lengths of rounds with today's bots, 8 to 64 players, all maps that offer it; then set clock and rounds.
3. HUD and scoreboard; lane A's lines in the menu. Playable from here.
4. Survival (1) to (3) with whole matches on both arms in both modes: length of rounds, ends on the clock, time without a fight, bots' time a tick.
5. Exposed crossings, by itself.

**To decide (lead, or the owner through the lead):** rounds to win by size as above; the most kills among the living when time runs out.
