# The joint bot round: three repairs together (25 December 2026)

Lane A. What is joined, on main 7d4212bc6, and measured as one piece of code (bc6e11357):

| Repair | From | In a sentence |
|---|---|---|
| NAV-ESCAPE-BELOW (fcf897775) | lane A | A bot on a wall's top, a ledge, a ladder's landing or beside a deck gets off it, never through a floor or a wall; over battlements as a player does. MapMaker's check names a start point where a large body gets stuck. |
| NOOK-WRONG-FLOOR (d8eae2c08) | lane A, found by lane B | A bot that hopped onto a stair from beside it goes on from where it is, and no longer falls off the stair's side again. |
| JAM-SPOTS (778d9d748) | lane B | A way round a parked vehicle that fills a passage; a large body on top of a thing steps down first. |
| SHUT-IN-SEARCH (f531854a1) | lane B | Bots behind a shut door ask for a way once a second, not every other tick. |

The same three, joined on lane B's round 5 (784c4bee4), change the same lines; nothing of either had to be fitted to the other.

## The whole row: 368 matches, 75 maps, three minutes each

**Every limit held (20 measures, `packages/server/src/tools/bot-limits.json`).** The scorecard's own table:
[2026-12-25-joint-round-scorecard.md](2026-12-25-joint-round-scorecard.md). Beside it our two rows of 24 December, the same matches and
the same chance numbers:

| | Main of 24 Dec | With NAV-ESCAPE-BELOW alone | All of them, on main of 25 Dec |
|---|---:|---:|---:|
| Stuck, times a bot-minute | 1.06 | 1.03 | **0.98** |
| The worst bot of a match, stuck times | 12.3 | 11.7 | **9.8** |
| Bots stuck 20 times or more | 68 | 53 | **38** |
| Bots stuck 40 times or more | 15 | 12 | **4** |
| Failed route searches | 83,163 | 57,351 | **29,685** |
| Kills a minute | 30.3 | 30.4 | 30.3 |
| Flags brought home | 98 | 109 | 92 |

The first and the last column are of different mains: two landings lie between them (lane B's guns and shoulder switching among them), so
not every difference is these repairs'. Flags go up and down by that much between two rows of the same code. The scorecard counts "stuck a
bot-minute" by another rule (1.10 here, 1.14 in lane B's row of the same repairs without the nook's).

The four worst left stand where a map or a vehicle holds them: Serene City (48, -4, 20), behind the shut door `door_cache` (hostage,
seed 2: 115); Iron Tide's niche at (-2, 43) while the tank stands before it (99); Reactor's start `spawn_065`, which MapMaker's check
now names (83); Primeval Park (12, 4, -84), a flag carrier (60; 21 in both rows before). The next has 34.

## Serpent Gorge and Fort Wars, beside main's own code of the same day (7d4212bc6)

Serpent Gorge, eight seeds in each mode, and the ten rebuilt fort maps, two seeds each:

| | | Stuck a bot-minute | Worst bot of a match | Bots stuck 20 times or more | Kills | Failed searches a match |
|---|---|---:|---:|---:|---:|---:|
| Serpent Gorge, Capture the Flag | main | 2.93 | 30.4 | 12 | 803 | 36 |
| | joined | **2.21** | **15.0** | **2** | 815 | 96 |
| Serpent Gorge, King of the Hill | main | 3.38 | 36.4 | 11 | 1,163 | 10 |
| | joined | **2.51** | **20.5** | **5** | 1,163 | 20 |
| Fort Wars, ten maps | main | 3.78 | 44.4 | 41 | 217 | 8 |
| | joined | **2.97** | **26.5** | **31** | 220 | 10 |

**One number is worse:** failed searches on Serpent Gorge, 23 a match before in the mean of both modes, 58 now. A bot that was hopping on
the spot didn't ask; one that gets out asks for ways its goal hasn't got. Over the whole row they fall to a third. Kept as a note for that
map. Of the fort maps Maple Court (1.17 to 1.70 a bot-minute) and Underdrain (5.43 to 5.69) are a little worse on two seeds, Grand
Marquee, Saltmarsh Harbor, Serene City and Pharaoh's Reach clearly better.

## The nook's rule by itself

- **The place:** closed pockets beside Serpent Gorge's temple stairs. Forty bots sent out of one, 60 seconds each: 31 get out on main, 17 with
  the three other repairs and without this rule, **40 with it, in 11 to 16 seconds.**
- **Elsewhere:** from places beside the bots' map on all 90 map files, 991 pairs of a start and a goal: 665 arrive with and without the rule,
  3 only without, 3 only with it; the time is the same (0.01 s less in the mean).
- The test (`packages/shared/test/botPerches.test.ts`) builds such a nook and sends twenty bots: 12 get out on main, all 20 now.

## Not proven

- The 368 matches ran on main 7d4212bc6, not on the main this lands on. The code of the repairs is the same; what else landed meanwhile has
  its own checks.
- Two seeds a fort map say little about one map.
- All of it is bots among bots, without players, in Node; no browser, no phone.
