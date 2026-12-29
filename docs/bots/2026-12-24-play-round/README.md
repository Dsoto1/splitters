# The next play round on the rooftop walls: 166 bot matches with it and without it

24 December 2026, 04:44 to 05:16 UTC, lane B's lead. Software, one machine, nothing heavy beside it.

**Nothing speaks against landing it.** 162 of the 166 pairs are the same to the last number. The other four are on the two maps
where bots ride armed craft or man a tank, Shingle Point (three) and Serene City (one): there bots now hear those guns
(MOUNT-EAR), which is what the round is for.

**What was compared.** Without: lane A's rooftop walls with the chapel's map (138d6bcdc). With: the same and the play round
(731a1917f: PARTY-ONE-SIDE, RAIL-OUT-OF-PLAY, MOUNT-EAR, the Group 1 counters and two repairs of tests). The maps, modes, seeds
and lengths are lane A's (docs/coordination/2026-12-23-drawn-parapets.md, "The matches, before and after"): 14 maps, 180 s a match;
`list.txt` holds them (mode, seeds, maps), `table.py` makes the table from `bot-report`'s files.

**The measurement repeats lane A's.** The side without the round gives their "after" column to the digit on the twelve maps that
are alike on both (the Coverage Test: their second play). St. Jasper's has the chapel now, and Dead Reel was played in another mode
here (Deathmatch).

| Map (matches a side) | Kills a minute | Stuck, a match | Idle, % | Failed route searches, % | Ground visited, % | Deaths right after a start, a match |
|---|---|---|---|---|---|---|
| Serene City (12) | 35.5 → 35.6 | 45.7 → 45.2 | 13.4 → 13.3 | 2.69 → 2.69 | 29.9 → 29.8 | 0.9 → 0.9 |
| Shingle Point (6) | 23.6 → 23.8 | 35.5 → 34.2 | 11.1 → 11.3 | 0.06 → 0.05 | 27.9 → 28.1 | 0.7 → 1.3 |
| The other twelve (148) | the same | the same | the same | the same | the same | the same |
| **All** (166) | 35.0 → 35.0 | 52.3 → 52.2 | 10.6 → 10.6 | 0.78 → 0.78 | 32.9 → 32.9 | 1.4 → 1.4 |

**The four that differ:**

| Match | Kills | Stuck | Rounds or points |
|---|---|---|---|
| Serene City, Team Deathmatch, seed 1 | 111 → 114 | 43 → 37 | scraps 40, police 71 → 37, 75 |
| Shingle Point, Bomb, seed 1 | 27 → 31 | 16 → 21 | 1 : 1 both times |
| Shingle Point, Bomb, seed 2 | 30 → 25 | 14 → 15 | 1 : 1 → 0 : 2 |
| Shingle Point, King of the Hill, seed 1 | 113 → 118 | 63 → 49 | 0 : 138 → 0 : 143; five die within 3 s of a start instead of one |

The same side wins, or it is a draw both times, in 121 of 122 matches with sides. The time a tick takes is the same (+0.01 ± 0.02 ms).
Which side wins says nothing here: these matches don't deal the bots per side (AS-B4-DEAL).

**What it can't show.** Friends in one party (PARTY-ONE-SIDE) and people at a rail (RAIL-OUT-OF-PLAY) don't occur in matches of
bots; both have their own tests and pages (docs/verify/2026-12-23-party-sides/, docs/coordination/2026-12-23-rail-out-of-play.md).
The whole local test on the same code passed before it (04:44 UTC: 885 test files, 10,060 tests, none failed).

**Seen beside it, older than all of this:** on St. Jasper's in King of the Hill the first hill's middle is the tall flagpole, and bots
that want to stand there free themselves at its stone base: 72 of 148 times in the two matches of King of the Hill, never in the
other eight (QUEUE, HILL-ON-A-POLE).
