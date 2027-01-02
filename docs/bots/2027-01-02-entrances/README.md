# BOT-ENTRANCES: the baseline on St. Jasper's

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
