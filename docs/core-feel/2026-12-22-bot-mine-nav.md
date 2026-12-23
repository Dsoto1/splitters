# Bots and Proximity Mines: what they do at one (BOT-MINE-NAV, 2026-12-22)

The owner approved both rules on 22 December 2026 ("Bots may cross friendly mines, detour around enemy mines and safely shoot them when no
alternative route exists and allies are clear"), on condition of a clean full scorecard on the latest code. To land from
`wip/bot-mine-nav-land` 07567bced; nothing has landed yet. **Every number down to "Older code" is from one tree, `c6a839fc0c`** (lane B's next round
9eecb2e30 plus these rules; joined for measuring only). "Today" is the same tree with the rules switched off. All numbers are software runs.

## In short
- **Today every bot stops dead at every mine it knows of, your own team's too.** Bots never lay these mines, so every one in a real match is a player's.
- **Two rules:** (1) a bot walks over its own side's mines, which never go off for it; (2) it goes round an enemy's mine, however long the
  way, and shoots it from outside its blast only when there is no way at all and no teammate is in the blast.
- **The price:** mines alone no longer hold a corridor against bots, **not even two or three** (the page the owner approved said two or three still do; that was
  the first version; **accepted by the owner, 18:28 UTC: mines are a delay against bots, even stacked**), and with team damage on about 0.4 more bots a match die to their own side's mine.

## Whole matches
Riot Junction and Runway Nine (King of the Hill and Capture the Flag), Iron Compound (King of the Hill). Eight mines at the busiest places, four a side,
each laid again 30 s after it goes: far more than a real match has. Seeds 25 to 32, 3 minutes, sides swapped: 80 matches an arm.

| | today | both rules | the owner's table (older code) |
|---|---|---|---|
| Time stopped at mines, King of the Hill / CTF | 27.3 / 21.4 % | **1.0 / 0.3 %** | 1.3 / 0.4 % |
| Stops of 10 s or more a match | 31.8 / 28.8 | 0.7 / 0.1 | 1.2 / 0.1 |
| Longest stop, average match | 90 / 69 s | 12 / 4 s | 14 / 5 s |
| Kills a minute | 48.6 / 41.9 | 59.5 / 50.2 | 58.5 / 50.6 |
| Hill held | 47 % | 66 % | 68 % |
| Flag captures / takes a match | 0.12 / 4.7 | 1.03 / 9.1 | 1.28 / 8.1 |
| Kills by mines a match | 0.62 / 1.19 | 0.46 / 0.66 | 0.52 / 0.53 |
| Scorecard limits held | 2 of 6 in King of the Hill; CTF fails at least 3 of 11 | **6 of 6, 11 of 11** | all |

By cell, seconds stopped a match, all bots together (today / both / owner's table): Riot KotH 947 / 8.5 / 10.8, Runway KotH 1061 / 22.7 / 45.6, Iron KotH
979 / 75.9 / 78.0, Riot CTF 1151 / 17.8 / 21.6, Runway CTF 693 / 9.7 / 8.1.

**Runway CTF's captures** looked lower than in the owner's table (1.25 against 1.81), so it was played on: the same code with the rules as the owner first
saw them (b16a422e58) against the final ones, 48 pairs, the verdict's rule fixed before any result. **No loss shown:** 1.60 against 1.56, difference −0.04
(95 % −0.38 to 0.29); takes +0.46 (−0.38 to 1.35). It doesn't rule out a loss of up to about 0.4.

## Shots at mines
305 in the 80 matches, **none with a safe way left** (checked against the whole-route search and the 16 places, body 0.4 m).
**No way back out of a blast on any side:** 14 times, 45 s in all, longest 15.6 s, each time too close to the mine to shoot it: the bot stands there.

## Ways round
Made-up ground, a bot sent 31 m (28.6 m and 3.9 s without mines), 8 seeds a case; 112 of 112 arrive, none hurt; today none arrives in any case.

| Case | Way found | Walked | Time | Runs with a shot |
|---|---|---|---|---|
| One mine, ground 24 m wide | yes | 31 m | 4.5 s | 0 of 8 |
| Row wall to wall, one gap of 1.2 / 0.6 / 0.3 / 0.1 m for the body's middle | yes | 42 to 44 m | 6.4 to 7.7 s | 0 of 32 |
| The same, no gap | none | 29 m | 6.1 s | 8 of 8 |
| Row 40 m long, free past its end | yes | 100 m | 16.8 s | 0 of 8 |
| The same row wall to wall | none | 29 m | 7.0 s | 8 of 8 |
| Lane mined, second way 24 / 48 / 96 / 160 m off | yes | 74 / 122 / 218 / 346 m | 18 / 24 / 38 / 58 s | 0 of 32 |
| Both ways mined | none | 29 m | 6.1 s | 8 of 8 |
| Lane mined, no other way | none | 29 m | 6.2 s | 8 of 8 |

**In real matches** (the 80 above; the planned length against the rest of the route; one encounter = one bot, looks less than 10 s apart): 3,481
encounters, extra way median 4.5 m, 95 % under 35.8 m, longest 142.9 m; 155 over 40 m, 68 over 100 m. The 68 are at two places: Riot Junction's ladder at
(120, 140) when the hill is the roof (54; about 188 m instead of 58), and Iron Compound's North gate (14; 186 m instead of 45). Whether they arrive, walked by
one bot alone, 12 seeds each (`arrive.ts`, the study's own four mines):

| The way | Without mines | With the mines |
| --- | --- | --- |
| Riot Junction, the ladder to the hill on the roof | 12 of 12, 12–17 s, 69 m | 12 of 12, 32–44 s, 200 m |
| Iron Compound, the North gate | 12 of 12, 25–28 s, 45–61 m | **10 of 12**, 26–63 s, 45–221 m |

None hurt. **On main (f2d779bb1) none of 12 gets past the mines at the North gate**: every one stands before the first to the end of the 2 minutes.

**The two that didn't arrive** (seeds 1 and 7) stood in front of a mine from about 22 s on. The door ahead opens by a button, and the mine was on the way to that button.
The mine rules found a safe place to go by; the walking code put the button first and never went there; and while there was such a place, the mine rules neither
looked again nor shot. **Cured** (`wip/bot-mine-nav-land` 1a1eb877b, failing test b1502d270: a place chosen because of a mine comes before the button): **12 of 12, 26–56 s**,
none hurt; Riot Junction the same to the tenth.

**In the way** means the route would set the mine off (its trigger, the body and 0.15 m). One whose blast alone reaches the route, a bot walks past.

## What a mine still does for the player who laid it
One defender holds a one-tile corridor against four attackers for 2 minutes; a mine that goes is laid again 20 s later (16 matches a cell).

| Mines | Attackers through, today → both rules | Defender's deaths, today → both rules |
|---|---|---|
| 0 | 10.3 → 10.3 | 23.2 → 23.2 |
| 1 | 1.1 → 10.5 | 8.9 → 23.5 |
| 2 | 0 → 8.9 | 8.1 → 22.9 |
| 3 | 0 → 9.4 | 8.1 → 22.6 |

- **Two or three mines no longer hold it either** (in the first version they let 1.5 and 0.8 through). What changed it between the first version and
  the final code was not traced. No mine hurt a bot there in either column.
- **With nobody defending,** 60 m past 0 / 1 / 2 / 3 mines: one tile wide 8.6 / 11.6 / 13.7 / 14.8 s, each mine shot; three tiles wide 8.7 / 9.2 / 17.3 / 24.8 s, none shot.
- **People are not affected:** a mine works on a player exactly as before.

## Team damage on (off by default)
King of the Hill on Riot Junction and Runway Nine, 32 matches an arm.

| Killed | today | friendly rule only | both rules |
|---|---|---|---|
| Enemy's mine, shot with one of the shooter's side in the blast | 0 | 0 | **0** |
| The shooter itself | 0 | 0 | **0** |
| **Own side's mines, all** | 2 | 10 | **14** |
| – shot by an enemy / walked into by an enemy | 2 / 0 | 8 / 2 | 14 / 0 |
| Enemy's mine, walked into | 33 | 39 | 18 |
| Enemy's mine, shot by another enemy | 0 | 2 | 0 |
| **All mine deaths** | 35 | 51 | 32 |
| Time stopped at mines | 24.6 % | 10.9 % | 0.7 % |

- **"Allies are clear" holds:** with both rules no shot at a mine even hurt anyone on the shooter's side.
- **Own-side deaths rise by 12** (95 % 5 to 20), about 0.4 a match: an enemy's bullet sets off a mine its owners stand beside, 4 aimed, 10 ordinary bullets
  from 11 to 31 m. Bots now walk past their own mines, so they are nearer when one goes. (58c3cb951 gave 10; the difference is within chance, −3 to 11.)
- **Fewer mine deaths than today is not shown** (−3, −20 to 13). What bots gain is that they don't stand still.
- **The layer pays for such a shot** (their team kill): the game's rule today, for people too; put to GPT on its own (QUEUE, the streak question).

## What it costs a tick
24 bots, 8 mines, seeds 1 and 2, three maps, two runs, alone on 4 cores; "again" is the same matches once more in the same process. A tick has 16.7 ms.

| 79,188 ticks a column | today, first | both, first | today, again | both, again |
|---|---|---|---|---|
| Mean | 2.11 ms | 2.20 ms | 1.92 ms | 2.12 ms |
| Over 16.7 ms | 2 | 5 | 1 | 0 |
| Over 8.3 ms | 30 | 42 | 4 | 13 |

- **Longest time inside the rules,** first / again: Sandfall 7.5 / 8.8, Iron Coast 20.2 / 10.7, Riot Junction 15.6 / 8.0 ms. About half of Iron Coast's is code
  running for the first time; the rest is work. 17 of 420 searches between the blasts took over 6 ms (longest 10.9), which misses the goal of none.
- **Left as it is** (lane B's lead and GPT): no warm-up while a match loads. The first version of that search took up to 31 ms; the cheaper one gives the
  same answers (7,491 of 7,491 old against new; 19,800 cases quick look against full search; 80 of 80 matches the same to the field).

## The full bot scorecard
**368 matches on `c6a839fc0c`, 75 maps: every one of the 20 limits held, and all 368 come out the same, field for field (timings left out), as the lead's on
7cf3922f26 (before the cheaper search).** Marks and judgement: `proto/mine-scorecard` 2cad2fdae. Bots never lay Proximity Mines, so no match in it has one: it
proves that nothing else moved, and says nothing about the rules themselves.

**Once more with the button cure in** (`64e62b662`, 19:59 to 20:44 UTC): all 20 limits held, 368 of 368 the same as above; the 80 matches with mines the same too.
`proto/mine-scorecard` 71404cb34 has the limits, the marks and the times.

**The deciding set** (`ce9937f82`: lane A's check commit fbb05d131 with these rules, 21:27 to 22:11 UTC) against main d9a44c17c without them (20:43 to 21:27 UTC): 368 of 368 the same, all 20
limits held with equal values, no map to replay. Median bot thinking 0.76 ms a tick with, 0.77 without. In `proto/mine-scorecard` c86830875.

## Teammates' safety
- A mine doesn't go off for its own side (as today), and never hurts teammates unless the match has team damage on. The matches here had it off.
- A bot won't shoot an enemy's mine with a teammate in its blast: it waits (tested).
- With team damage on, a teammate beside your mine when an enemy sets it off is hurt, as today; bots now walk past there
  instead of stopping short (counted above).
- A mine whose layer changes team follows the side it was laid for; in free-for-all only the layer passes it (tested).

## At a ladder's foot
Runway Nine's busiest place is one. A bot now takes a mine there for one on its way up (it used to judge it by the
ladder's top and miss it); tested. On that map in King of the Hill, time stopped at mines went from 27.7 % to 1.4 % (older code).

## Recommendation (as given; approved): both rules
The text as the owner read it. One sentence no longer holds: stacked mines don't hold a way either (table above).

1. **The friendly rule is a plain fix:** your own mines shouldn't hold up your own team. On its own it removes about 60 % of the stopped time.
2. **The enemy rule is the choice.** Without it one mine can all but shut a doorway to every bot, and bots stand at it for up to a
   minute or more; that looks broken, and long stops stay over the scorecard's limits. With it, mines slow bots down and
   have to be watched or stacked to hold a way.
- **Alternatives:** *friendly rule only* keeps a single mine as a wall against enemy bots (good for a lone defender, but attackers
  still stand in front of it); *today* leaves both.
- Bots laying mines themselves stays held; it is a separate question.

# Older code
Kept as the record; not to be mixed with the tables above.

### Whole matches (277bc6ca8 and before: the owner's table)
Riot Junction and Runway Nine (King of the Hill and Capture the Flag), Iron Compound (King of the Hill). Eight mines lie at the busiest places,
four a side, each laid again 30 s after it goes: far more than a real match has, so this is the worst case. Seeds 25 to 32, 3 minutes, sides swapped:
440 matches (no mines: 24 and 16; every other row: 48 King of the Hill, 32 CTF). A star: a limit of the bot scorecard is broken in that row.

| What bots do | Time stopped at mines, KotH / CTF | Stops of 10 s or more a match, KotH / CTF | Longest stop, average match, KotH / CTF | Kills a minute, KotH / CTF | Hill held | Flags captured a match | Kills by mines a match, KotH / CTF |
|---|---|---|---|---|---|---|---|
| No mines on the map | 0 / 0 % | 0 / 0 | 0 / 0 s | 57.8 / 51.4 | 73 % | 1.06 | 0 / 0 |
| **Today:** stop at every mine | 24 / 20 % * | 27.8 / 29.1 * | 82 / 70 s | 49.9 / 42.3 | 47 % | 0.16 * | 0.75 / 1.28 |
| **Friendly rule only:** pass own side's, stop at the enemy's | 11 / 8 % * | 11.3 / 10.4 * | 61 / 37 s | 54.3 / 47.4 | 64 % | 0.69 | 1.12 / 1.44 |
| Friendly rule, and shoot the enemy's | 2.4 / 0.4 % | 2.7 / 0.3 | 19 / 6 s | 58.8 / 50.5 | 67 % | 1.25 | 0.52 / 0.59 |
| Friendly rule, and go round the enemy's | 3.2 / 1.0 % | 2.7 / 0.8 | 30 / 13 s | 59.0 / 50.5 | 65 % | 1.16 | 0.83 / 1.12 |
| **Both rules** (as built) | 1.3 / 0.4 % | 1.2 / 0.1 | 15 / 5 s | 58.5 / 50.6 | 68 % | 1.28 | 0.52 / 0.53 |

Against no mines, paired by seed (95 %): time stopped, today +26.5 points (+22 to +31) in King of the Hill and +20.1 (+18 to +23) in CTF; both rules
+1.6 (+0.9 to +2.4) and +0.2 (+0.1 to +0.3). Kills and captures with both rules can't be told apart from no mines.
**Limits:** today breaks 2 of 6 in King of the Hill and 4 of 11 in CTF; the friendly rule alone still breaks 2 and 3 (idle time, frozen bots,
long stops in CTF); the other three rows hold them all.

### Team damage (58c3cb951)
Commit `58c3cb951`, all three arms (the rules switched off for the first two). King of the Hill on Riot Junction and Runway Nine, seeds 25 to 32,
sides swapped, 32 matches an arm, 180 s. Bots don't lay Proximity Mines themselves, and team damage is off by default.

| Killed, by cause | today | friendly rule only | both rules |
|---|---|---|---|
| (a) own side's mine, an enemy walked in | 0 | 2 | 1 |
| (b) own side's mine, shot by a teammate | 1 | 0 | 0 |
| (c) own side's mine, shot by an enemy | 2 | 6 | 9 |
| (d) an enemy's mine, shot with one of the shooter's side in the blast | 0 | 0 | **0** |
| (e) the shooter itself | 0 | 0 | **0** |
| **own side's mines, total** | **3** | **8** | **10** |
| an enemy's mine, walked into | 33 | 44 | 16 |
| an enemy's mine, shot by another enemy | 0 | 2 | 0 |
| **all mine deaths** | **36** | **54** | **26** |
| hurt by (d) or (e) | 0 | 0 | 0 |
| time stopped at mines | 25.4 % | 9.3 % | 0.6 % |
| teammates killed by other weapons | 146 | 217 | 220 |

- **The owner's "allies are clear" holds:** no shot at a mine hurt anyone on the shooter's side, not even lightly.
- **Own-side deaths rise from 3 to 10** (0.31 a match). 9 of the 10 are an enemy's bullet setting off a mine its owners stand beside: 2 aimed at the mine, 7
  ordinary bullets from 6 to 31 m. Bots now walk past their own mines, so they are nearer when one goes: hurt at 1 to 4 m, today at 2.9 m and more.
- **The layer pays for such a shot:** it counts as their team kill, so their streak, award streak and Roulette streak end, and the enemy who shot gets
  nothing (`match.ts` `kill`). The game's rule today, for people too; put to GPT on its own (QUEUE, BOT-MINE-NAV streak question).
- **Counts are small:** a few deaths either way in 32 matches is chance.
- A first count on an older commit without NPC-COVER-RANGE and BOT-OWN-EYE gave 1, 7 and 8 (the last with the rules' first version); it recorded no causes and isn't comparable.
- To run it: `ff.sh` and `run.ts` in docs/core-feel/2026-12-22-bot-mine-nav/.

### What it costs a tick (58c3cb951)
Commit `58c3cb951`, on a quiet machine (4 cores; one typecheck ran during it, in which cell wasn't noted), two maps, seeds 1 and 2, 13,198 ticks a cell; milliseconds. The old search is `dbe1d885c`.

| | rules off | friendly rule only | both rules | both, old search |
|---|---|---|---|---|
| Sandfall Colosseum: tick mean / 99th / longest | 2.28 / 4.32 / 13.3 | 2.24 / 4.33 / 15.8 | 2.41 / 4.50 / 9.1 | 2.46 / 4.85 / 14.7 |
| Iron Coast: tick mean / 99th / longest | 2.36 / 4.18 / 17.5 | 2.31 / 4.61 / 16.7 | 2.37 / 4.42 / 19.8 | 2.20 / 4.02 / 13.1 |
| the rules alone, mean / 99th / longest | | | 0.04 / 0.21 / 6.1 and 0.03 / 0.20 / 2.1 | 0.04 / 0.35 / 2.1 and 0.02 / 0.08 / 1.6 |
| most path searches in a tick | 0 | 0 | 8 | 30 |

The rules cost 0.03 to 0.04 ms a tick on average. The longest ticks come with the rules off too (17.5 ms), and in the 19.8 ms one the rules took 0.04 ms. Once in 26,396 ticks
the rules themselves took 6.1 ms, with two path searches for one bot in it; not known whether that is the work or the machine being interrupted (to be timed again). A tick has 16.7 ms.

### The full bot scorecard (dbe1d885c)
**All 368 matches come out the same, field for field (timings left out), and every one of the 20 limits held.** Commit `dbe1d885c` (the two rules on
top of NPC-COVER-RANGE and BOT-OWN-EYE) against `42e546290` (the same without them); 75 maps, seeds 1 and 2, 180 s.
- **What it proves:** nothing else moved. Bots never lay Proximity Mines, so no match had one: it says nothing about the rules themselves.

### Changed since the table above (which is the rules as at `277bc6ca8`)
1. A mine is shot only after a finished look for a way round it, from about here, that found none. Before, a bot could shoot one straight
   after a fight, from a ladder or in the air, without having looked.
2. A bot holds its fire when a teammate walks into the blast after it set out to shoot.
3. A small body judges its clear line from its own eye (it set out to shoot at mines it couldn't see over a ledge).
4. The look for a way round is at most 4 route searches a tick, out of the game's budget (it was up to 30 at once).

**What "no way round" meant then (it is any length now):** no circle round the mine, and none of 16 places 7 or 13 m off with a way of at most 2.5 times the rest of the
route plus 12 m. If only a longer way exists, the bot shoots.

### In between (11293d556 and 3e20c085b)
A first count of shots gave "7 of 378 with a way left" and "no way back 33 times, 45 s": counted with a body of 0.35 m instead of 0.4, not exact. On
11293d556 Runway CTF's stops rose to 14.1 s a match; the cause (a place checked with other route settings than it was walked with) is fixed since 3e20c085b.

Data and tools: docs/core-feel/2026-12-22-bot-mine-nav/ on `wip/bot-mine-nav` (results-c6a839fc0c/; the older table-koth.txt, table-ctf.txt, hold.txt, rows/).
