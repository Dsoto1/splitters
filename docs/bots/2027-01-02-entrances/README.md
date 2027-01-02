# BOT-ENTRANCES: remembering doorways, tried and left out

2 January 2027, branch `wip/bot-entrances` (from main 0b56a5bf7c, code at d8a5a8f840). **Not for landing.** Three changes were built, each with its own switch (`ENTRANCE_SWITCHES`, all on in this branch); none goes into the game. The baseline they were measured against follows below.

## What was tried

- **A, memory:** a side remembers the doorways where it was lately hit or lost someone, and its planned corridors through them cost more.
- **B, fighting:** a bot looking for cover, or backing off to a teammate, counts a remembered doorway on the way as a cost (never a ban).
- **The flanker:** one bot of the next push goes by another corridor.

Until something is remembered the bots choose exactly as today, random numbers included (test).

## Result

Capture the Flag, 5 minutes, the same seed with and without; the difference with its 95 % bracket.

| A + B against today | St. Jasper's, seeds 1-20 | St. Jasper's, **fresh seeds 21-40** | Ironhold Prison, 30 seeds |
|---|---|---|---|
| Same side again at the same door within 60 s | 2.90 to 1.95: -0.95 [-1.77, -0.13] | 2.30 to 2.10: **-0.20 [-0.85, +0.45]** | 41.4 to 41.4: -0.03 [-4.7, +4.7] |
| Losses at doorways | 10.0 to 8.55 [-3.09, +0.19] | 7.80 to 7.80 [-1.17, +1.17] | 64.9 to 66.4 [-3.4, +6.4] |
| Tries that get in, points | -0.9 [-2.8, +0.9] | +0.4 [-1.2, +2.1] | 0.0 [-1.5, +1.4] |
| Flag takes | 8.45 to 9.05 | 7.95 to 8.00 [-0.9, +1.0] | 15.6 to 16.3 [-0.9, +2.3] |
| Captures | 0.80 to 1.05 | 1.35 to 1.30 [-0.4, +0.3] | 2.83 to 2.83 [-0.7, +0.7] |

The bar was fixed before the fresh seeds ran: repeats on St. Jasper's fall beyond the noise again by themselves, and Ironhold shows no rise. The first half failed. The gain on the first twenty seeds did not repeat, so **remembering doors isn't the cure.**

- **A alone** changed nothing measurable on St. Jasper's, and nothing at all on Ironhold (15 matches identical): the planner prices corridors only on trips of 180 m and more.
- **The flanker** went 30 times in 20 matches on St. Jasper's, never on Ironhold; nothing beyond the noise on top of A + B.
- **Team Deathmatch**, 10 pairs, before the last mend of A: kills and repeats within the noise, lost tries 2.9 to 4.6 % [+0.6, +2.7], worse.
- **Time a tick:** no clear cost on St. Jasper's (3.88 to 3.89 ms). On Ironhold +0.04 ms [-0.05, +0.13] over 30 pairs, +0.16 [+0.05, +0.26] in the last 15; the runs of a pair weren't alternated, so this isn't settled.

## What the losses at the three worst doors have in common

Today's bots, seeds 21-40 played again with the killer, first sight, distance, company and movement noted (every loss identical to the first run): 135 losses at doorways 40, 36 and 25.

**They are hurt bots already on the retreat, mostly alone and mostly outside; they aren't caught standing in the opening.** 86 of 135 (64 %) were retreating. 107 (79 %) were outside, 23 (17 %) within 1 m of the opening, 12 (9 %) near standing still. 100 (74 %) had no teammate within 6 m, and 94 (70 %) had been noticed by two or more enemies. In 100 (74 %) the killer stood on the same side of the door, a median 10 m off. The killer had noticed the victim first in 50, both within a tenth of a second in 40, the victim first in 25; 18 never noticed their killer, 2 kills had no sighting either way. **Nor is it special to doors:** in three of these matches, with every loss noted, 53 % of the 30 at these doors and 48 % of the 666 elsewhere were retreating, 70 and 79 % alone.

Of 4,386 half-second looks at a bot within 5 m of these doors with an enemy noticing it, this share was lost within 2 s:

| | Lost within 2 s |
|---|---|
| Outside / in the opening / inside | 9.4 / 8.6 / 7.8 %, no difference beyond the noise |
| 40 health and armour or more / less | 4.7 / 21.9 % |
| No teammate within 6 m / one / two / three or more | 12.1 / 9.0 / 5.5 / 1.3 % |
| One enemy noticing it / five or more | 6.2 / 23.1 % |

These go together (a bot alone is also more often hurt), so they describe and don't prove a cause. One exception to "the opening is no worse": doorway 25, 15.3 % in the opening [8.2, 22.8] against 8.5 and 9.1 % beside it, still within the noise.

**No change to how a fighting bot goes through a doorway is proposed:** nothing here points at the passage itself.

`compare.test.ts.txt` plays and notes, `pairs.py` compares, `why.py` adds up the losses; they are records, and read their data from a scratch folder that isn't kept.

---

# The baseline on St. Jasper's

2 January 2027, main 0b56a5bf7c, nothing changed in the bots. 32 bots, 5 minutes, seeds 1 to 10, Capture the Flag and Team Deathmatch, every match played twice with equal code (the second with one bot moved 1 mm after a second): 40 matches. Headless, no people, no split screen; no frame times.

## In short

1. **Few are lost at entrances:** 193 of 4,799 losses in CTF (4.0 %) and 138 of 2,577 in TDM (5.4 %) fell within 5 m of an outer doorway. Three doorways hold 256 of those 331.
2. **Those three have no usable window near them** (nearest 36 m, 69 m and 75 m). Windows could have mattered at 5 door losses in CTF and 34 in TDM.
3. **Bots can't use windows today.** All three body sizes pass 112 of 116 low outer windows both ways, with a jump; the navmesh links one.
4. **Most tries at doors aren't the planner's.** In three matches a mode, 75 of 319 tries in CTF and 13 of 297 in TDM were by a bot on a planned corridor. Of the 30 tries that ended in a loss in CTF, 30 were by bots fighting, in cover, retreating or chasing.
5. **The 60 s / 12 m rule does hit the wrong way, but not a window's:** in CTF the worst door raised the price of a corridor that passes 5 m from it and doesn't go through it.

## The entrances

A try: a bot outside, within 8 m, whose route leads through the doorway. All 40 matches together. "Round" is the way from 4 m outside to 4 m inside without that doorway.

| Doorway | Losses CTF / TDM | Tries | Lost trying | Round | Open window within 12 m |
|---|---|---|---|---|---|
| 40, round doorway (49, 0, -3), **contested** | 91 / 54 | 1,231 | 140 (11.4 %) | 86 m | none |
| 36, wide opening (-44, 1, -30), **contested** | 50 / 5 | 435 | 49 (11.3 %) | 84 m | none |
| 25, wide opening (-36, 0, -48), **contested** | 30 / 26 | 622 | 43 (6.9 %) | 49 m | none |
| 82, round doorway (12, 0, 56), **quiet, windows** | 3 / 10 | 381 | 8 (2.1 %) | 174 m | three; 18 m round by the nearest (81) |
| 95, pointed doorway (100, 2, -60), **TDM only, windows** | 0 / 9 | 108 | 1 (0.9 %) | 38 m | four; 15 m by 93 |
| 108, room doorway (-150, 0, 124), **never tried, blocked window** | 0 / 0 | 0 | | | 112, 2.5 m off: no body gets through |

A heavily contested door with an open window beside it did not occur in these matches. 82 and 95 are the nearest thing to it.

**Windows 81, 83, 80 (at door 82) and 93, 96, 85, 89 (at 95):** sill 0.9 to 1.1 m, head 3 m or more as listed, small and standard jump through, large jumps and tucks, both ways, and a route leads on from the landing.

**What the planner scores:** CTF's second corridor (356 m) goes through 82, none through 40, 36 or 25. TDM's second (401 m) goes through 95, its third (386 m) through 40. No corridor goes through a window.

## Again at the same door

| A match | CTF | TDM |
|---|---|---|
| Losses at outer doorways | 9.7 | 6.9 |
| Same side again at the same door within 60 s | 3.1 | 1.6 |
| Same squad again | squads aren't formed in CTF | 5 in 20 matches |
| Tries that get in | 65 % | 82 % |
| Tries that stall (20 s) | 0 | 1 in 20 matches |
| Flag takes / captures | 7.4 / 0.8 | |
| Simulation, a tick: mean / 95th percentile | 3.9 / 5.6 ms | 3.9 / 5.6 ms |

A try within 60 s of a loss of one's own side at that door was lost 18 % of the time in CTF (50 of 279), other tries 7 % (140 of 1,897); TDM 5 % (10 of 182) and 3 % (68 of 2,036). That a fight is going on there explains at least part of it; it doesn't prove that waiting would help.

## What equal code swings

The spread of the difference within a pair, and what 10 pairs can tell from noise (95 %):

| A match | CTF | TDM |
|---|---|---|
| Kills | 27; ±19 of 240 | 16; ±11 of 129 |
| Losses at doorways | 4.4; ±3.2 of 9.7 | 4.1; ±2.9 of 6.9 |
| Same side again within 60 s | 2.0; ±1.4 of 3.1 | 3.2; ±2.3 of 1.6 |
| Tries that get in | 5.9; ±4.2 points | 3.0; ±2.1 points |
| Flag takes | 3.9; ±2.8 of 7.4 | |

So ten pairs can't show a gain in TDM's repeats at all. Forty pairs halve these limits, about two hours a mode.

## Windows: what a link would cost

- **No navmesh flag is free:** bit 0 is walking, 14 are the openings', bit 15 the lifts'; ground that goes borrows a free opening's bit.
- **Proving all 114 ground windows** (three bodies, both ways) took 3.2 s here against 6 s for making the whole match; half of them under 7 ms each, the slowest 445 ms. 108 passed in this quicker version, 112 of 116 in the thorough one.

## How it was counted

`openings.test.ts.txt` lists the openings and plays the bodies through; `matches.test.ts.txt` plays and counts; `sum.py` adds up. They are records, not tests of the suite. Doorways are those cut in walls by a wall style; a gap between two pieces isn't in the list. A loss belongs to the nearest opening within 5 m. Points 4 (planned corridors) come from seeds 1 to 3 only; a bot counts as on a corridor if it used it in the last 3 s.
