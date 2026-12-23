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
