# Elimination on Erosion with SPAWN-UNSEEN: why more die early there (lane B's lead, 19:35 to 19:46 UTC, 23 Dec 2026)

**The question.** The 368 matches showed more early deaths in both of Erosion's Elimination matches (70 → 79 and 67 → 77). Weapons repeated it with 64 fresh pairs (seeds 3 to 66, 180 s, 16 bots; 9d670cb84 against 68d77a35d): killed within 5 s of a start 40.0 → 42.8 % of the starts (+2.8 ± 1.0 points). The seven other maps that offer Elimination (Diamond Park, Runway Nine, Eagle Spires, Glasswork Office, Capitol Mall, Sunstone Crag, St. Jasper's): 36 pairs, all 36 the same start for start.

**Weapons at three sizes (19:49 UTC, 64 pairs each, the same two versions):** 8 players 36.8 → 36.8 % (+0.1 ± 0.5), 12 players 42.3 → 42.1 % (-0.2 ± 0.6), 16 players 40.0 → 42.8 % (+2.8 ± 1.0); the seven other maps by now 42 pairs, all 42 the same.

**The answer: it only happens above the map's own number of players, and the starts there got better, not worse.**

| Erosion, Elimination, 180 s | starts | dead within 3 s | dead within 5 s | an enemy within 3 m once the wave is in | within 12 m |
| --- | --- | --- | --- | --- | --- |
| 12 players, old picking (40 matches) | 8,676 | 31.7 % | 45.6 % | 0 % | 9.7 % |
| 12 players, new picking (40 matches) | 8,688 | 31.4 % | 45.5 % | 0 % | 7.8 % |
| 16 players, old picking (32 matches) | 8,752 | 28.3 % | 41.0 % | **30.1 %** | **75.7 %** |
| 16 players, new picking (32 matches) | 8,624 | 31.4 % | 47.4 % | **0 %** | **5.8 %** |

- **12 players** is what the map recommends (`recommendedPlayers`) and what Match Setup gives: paired by seed -0.1 ± 1.1 points within 5 s, -0.3 ± 1.0 within 3 s. No difference.
- **16 players** is how the bot report plays it: +6.4 ± 1.2 points within 5 s, +3.2 ± 1.2 within 3 s, the same direction as weapons' run.
- **Why.** Erosion is an open square of 66 m with 12 starting points on its rim, none of them for a side; at a round's start everybody can see everybody (every start in the table is seen by the whole other side). With 16 players on 12 points the old picking stopped looking after its best eight and put the last ones 1 to 2 m from an enemy: nearly a third of the starts had an enemy within 3 m. The new one keeps looking, so the two sides start about 28 m apart. More of them then fall in the first seconds; my reading, not measured by itself: before, sixteen close duels, now two sides shooting across open ground at once.
- Rounds are not shorter: 547 rounds in 32 matches before, 539 after.

**Decided (lead, 19:46 UTC):** SPAWN-UNSEEN stays in LANE-B-NEXT-8 as the owner approved it (17:30 UTC). A person who starts beside an enemy has no chance at all; one who starts 28 m away can move. What the numbers don't say: how a person does there; they are bots of normal skill, on a server without a screen.

**What would help Erosion itself** is a map matter, for its own rework (owner, 13 Dec): more starting points, some of them for each side, or something to stand behind on the rim.

**The tools.** `lab.ts.txt` plays whole matches on two copies of the game's code that differ only in `packages/shared/src/sim/spawns.ts` (new: LANE-B-NEXT-8's candidate da660728a; old: main's file in it) and writes a line for each start: who was near when it was picked, who was near 12 ticks later when the wave was in, and how long it lived. `16r` plays with the report's rules (`rulesForMode`, sides of eight), a plain number with Match Setup's. `run.sh.txt` runs both, `sum.py.txt` counts.
