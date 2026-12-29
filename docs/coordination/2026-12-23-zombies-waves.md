# Zombies: the waves before and after they stay on the players' ground

Core-feel session, 23 Dec 2026, 04:07 UTC. `wip/fix-mode-rules` 72ff59c0b, headless, bots only, normal skill, seeds 1, 2, 3.
"Before" is the same code with the new place check answering yes everywhere and nobody taken back who is lost.
A game counts as stuck when for 4 minutes no wave starts and nobody is downed. No game reached the 25-minute limit.

**Before, 32 of 36 games got stuck in a wave that could not end. After, 0 of 36: every game ends by the players falling.**

| Map | Bots | Before: stuck | Before: wave | Before: downed | After: wave | After: downed | After: minutes | After: taken back |
|---|---|---|---|---|---|---|---|---|
| Atomic Court | 1 | 3 of 3 | 1 · 1 · 1 | 4 · 0 · 2 | 4 · 3 · 2 | 54 · 28 · 17 | 2.9 · 1.8 · 1.2 | 0 · 0 · 0 |
| Crossroads | 1 | 3 of 3 | 1 · 1 · 1 | 1 · 6 · 3 | 2 · 2 · 2 | 12 · 20 · 12 | 1.1 · 1.3 · 1.1 | 0 · 0 · 0 |
| Bunker Cross | 1 | 3 of 3 | 1 · 1 · 1 | 4 · 6 · 6 | 2 · 2 · 2 | 18 · 18 · 19 | 1.6 · 1.5 · 1.4 | 0 · 0 · 0 |
| Cinder Foundry | 1 | 1 of 3 | 1 · 1 · 1 | 1 · 2 · 4 | 2 · 1 · 1 | 13 · 3 · 5 | 1.4 · 0.4 · 0.5 | 0 · 0 · 0 |
| Apex Ring | 1 | 1 of 3 | 3 · 2 · 2 | 39 · 11 · 8 | 4 · 2 · 2 | 43 · 11 · 8 | 3.6 · 1.2 · 1.0 | 1 · 0 · 0 |
| Sandgate | 1 | 3 of 3 | 1 · 1 · 1 | 0 · 0 · 3 | 3 · 2 · 3 | 29 · 18 · 32 | 3.8 · 2.3 · 4.8 | 6 · 2 · 8 |
| Atomic Court | 4 | 3 of 3 | 1 · 1 · 1 | 4 · 2 · 5 | 7 · 4 · 3 | 200 · 87 · 53 | 7.4 · 3.5 · 2.4 | 0 · 0 · 0 |
| Crossroads | 4 | 3 of 3 | 1 · 1 · 1 | 2 · 2 · 3 | 9 · 4 · 5 | 311 · 83 · 114 | 11.8 · 3.4 · 4.6 | 3 · 0 · 1 |
| Bunker Cross | 4 | 3 of 3 | 1 · 1 · 1 | 1 · 7 · 6 | 8 · 4 · 5 | 251 · 88 · 130 | 11.6 · 4.4 · 5.6 | 1 · 0 · 0 |
| Cinder Foundry | 4 | 3 of 3 | 1 · 1 · 1 | 5 · 1 · 4 | 7 · 4 · 2 | 172 · 74 · 27 | 8.5 · 4.3 · 1.6 | 3 · 1 · 1 |
| Apex Ring | 4 | 3 of 3 | 1 · 2 · 1 | 13 · 32 · 12 | 8 · 4 · 5 | 252 · 84 · 120 | 11.6 · 4.8 · 5.6 | 7 · 9 · 6 |
| Sandgate | 4 | 3 of 3 | 1 · 1 · 1 | 1 · 2 · 3 | 9 · 5 · 5 | 315 · 108 · 121 | 18.2 · 9.9 · 9.4 | 51 · 22 · 22 |

- **Harder?** Only the four games that ended both ways can answer: with one bot, Apex Ring gives the same result twice
  (11 and 8 downed), Cinder Foundry 3 for 2 and 5 for 4. No sign that a wave got harder; four games are few.
- **Taken back** are zombies that ended up where no player can go and were brought in again. Sandgate stands out with
  51 of a game's 315 (seed 1, 4 bots); its waves take longer too. Not looked into.
- **Not measured:** people. Bots alone last 1 to 5 minutes, four of them 2 to 18; how far people get stays open. Horde neither.
- For the challenges (250 and 1,000 downed): four bots down 27 to 315 in a game together, one bot 3 to 54.

## In the real page

Candidate `wip/lane-b-next-4e` dd3f531bf, production build, software renderer, 04:45 UTC. Flow `zombies`: 8 of 8. By hand
with three bots, you unhurt and downing whatever comes within 4 m: the match was run on faster than real time between pictures.

| Map | Waves cleared after | Rose | In sight | Nearer than 16 m | Taken back | Left in the page |
|---|---|---|---|---|---|---|
| Atomic Court | 44, 103, 164 s | 78 | 1, at 42 to 49 m | 0 | 0 | |
| Sandgate | 107, 232, 392 s | 95 | 0 | 0 | 18 | nothing |

- The count ran down and each next wave came. No page errors.
- "Left in the page": after a zombie is taken back, its body, tag, shadow entry and corpse are asked for; none was there,
  also for one on each map made lost by hand. No code found that gives a zombie a lasting sound of its own; not listened to.
- The one in sight: knee, chest or head seen by my test; the game asks for the head only. Not new.
- Sandgate's 18 were all at 4 to 5 m height, several at the same places: (10, 5, 2), (26, 5, 42), (51, 4, 16).
- Pictures: the last ones of wave 2, `2026-12-23-zombies-waves/`.

## SANDGATE-LOST: why Sandgate takes so many back (04:52 UTC, headless, dd3f531bf, 4 bots, seeds 1 to 3)

**It is the rule for where they rise, not the map and not the players' places.** Of 709 that rose, 115 rose on closed upper
floors (4.1 m) with no way down. None of the 115 came down: 95 were taken back, the rest were still up there when the game
ended. They walk to a window sill above ground they want to reach and stand there.

Cause: `Match.inPlay(…, strict)` lets a cut-off place count when there is a "step or hop" off it (`NavWorld.escapes`). For
a drop it asks only whether anything stands in the way sideways. The ground right under the room, 4 m below at the same spot,
passes: straight down through the floor. Bots use the same list (`brain.ts`), so one up there would stand the same way
(read, not tried).

A cure on trial, `proto/zombies-floor` 7b572d995 (one condition, only for where a wave rises; the out-of-play watch, squad
spawns and bots as they are): a way down counts only when nothing solid lies between.
- Sandgate: 139 places to rise become 116; 0 of 339 rose up there, 0 taken back.
- All 87 maps with the mode: 13 change, by 1 to 42 places each; no spawner or start of a map's own is lost.
- **The waves press harder there:** wave 9, 5, 5 (315, 108, 121 downed; 18, 10, 9 min) becomes 6, 4, 3 (162, 85, 58; 6, 4, 3 min),
  which is what the other maps give. Before, a part of each wave stood upstairs and came late.
- **Built on `wip/fix-mode-rules` 9cf8fc67e** (lead, 05:00 UTC: with the mode batch, not in LANE-B-NEXT-4). Its test, a closed room upstairs beside an
  open ledge as high, fails without it; 27 tests in 4 files pass. Bots with the same list are an item of their own.
- **Sandgate gets harder with it, by the numbers above. That is meant:** it is what the other maps give.

Places to rise, before and after, on the 13 maps that change; the fewest left are Ravenscroft Hall's 113:

| Map | Before | After |
|---|---|---|
| Citadel | 1793 | 1785 |
| Express Lobby | 164 | 162 |
| Iron Coast | 3210 | 3175 |
| Iron Maw | 4235 | 4206 |
| Market Town | 633 | 624 |
| Ravenscroft Hall | 114 | 113 |
| Saltmarsh Harbor | 423 | 417 |
| Sandfall Colosseum | 3582 | 3540 |
| Sandgate | 139 | 116 |
| Serpent Gorge | 345 | 342 |
| St. Jasper's | 3371 | 3364 |
| test_coverage | 2417 | 2406 |
| Underdrain | 536 | 513 |
