# Bots and Proximity Mines: what they do at one (BOT-MINE-NAV, 2026-12-22)

The owner approved both rules on 22 December 2026, on condition of a clean full scorecard. Built on `wip/bot-mine-nav`, to land from
`wip/bot-mine-nav-land`; nothing has landed yet.

## In short
- **Today every bot stops dead at every mine it knows of, your own team's too.** Bots never lay these mines, so every one in a real
  match is a player's. Lay one in a doorway and your own bot teammates stop at it as well.
- **Two rules, each with its own switch:** (1) a bot walks over its own side's mines, which never go off for it; (2) a
  bot goes round an enemy's mine, or shoots it from outside its blast when there is no way round.
- **The price:** one mine alone no longer holds a corridor against bots. Two or three still do.

## Whole matches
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

## What a mine still does for the player who laid it
One defender holds a one-tile corridor against four attackers for 2 minutes; a mine that goes is laid again 20 s later (16 matches a cell).

| Mines | Attackers through, today → both rules | Seconds to cross with both rules (16.9 with no mine) | Defender's deaths, today → both rules |
|---|---|---|---|
| 0 | 10.3 → 10.3 | 16.9 | 23.2 → 23.2 |
| 1 | 1.1 → 9.1 | 17.0 | 8.9 → 22.6 |
| 2 | 0 → 1.5 | 25.6 | 8.1 → 13.5 |
| 3 | 0 → 0.8 | 23.5 | 8.1 → 13.8 |

- **Kills and damage to bots in that corridor: none, in either column.** Today a mine works there only because bots stop short of it.
- **On whole maps mines still kill bots:** 0.5 a match with both rules, 0.75 to 1.3 today, with eight out.
- **Time:** with nobody defending, passing one mine costs a bot about 3 s where there is no way round and 0.5 s where there is.
- **People are not affected:** a mine works on a player exactly as before. These rules are only about bots.

## Teammates' safety
- A mine doesn't go off for its own side (as today), and never hurts teammates unless the match has team damage on. The matches here had it off.
- A bot won't shoot an enemy's mine with a teammate in its blast: it waits (tested).
- With team damage on, a teammate beside your mine when an enemy sets it off is hurt, as today; bots now walk past there
  instead of stopping short. Not measured in matches.
- A mine whose layer changes team follows the side it was laid for; in free-for-all only the layer passes it (tested).

## At a ladder's foot
Runway Nine's busiest place is one. A bot now takes a mine there for one on its way up (it used to judge it by the
ladder's top and miss it); tested. On that map in King of the Hill, time stopped at mines goes from 27.7 % to 1.4 %.

## Whose doing: team damage on, eight mines laid by the test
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

## What it costs a tick
Commit `58c3cb951`, on a quiet machine (4 cores; one typecheck ran during it, in which cell wasn't noted), two maps, seeds 1 and 2, 13,198 ticks a cell; milliseconds. The old search is `dbe1d885c`.

| | rules off | friendly rule only | both rules | both, old search |
|---|---|---|---|---|
| Sandfall Colosseum: tick mean / 99th / longest | 2.28 / 4.32 / 13.3 | 2.24 / 4.33 / 15.8 | 2.41 / 4.50 / 9.1 | 2.46 / 4.85 / 14.7 |
| Iron Coast: tick mean / 99th / longest | 2.36 / 4.18 / 17.5 | 2.31 / 4.61 / 16.7 | 2.37 / 4.42 / 19.8 | 2.20 / 4.02 / 13.1 |
| the rules alone, mean / 99th / longest | | | 0.04 / 0.21 / 6.1 and 0.03 / 0.20 / 2.1 | 0.04 / 0.35 / 2.1 and 0.02 / 0.08 / 1.6 |
| most path searches in a tick | 0 | 0 | 8 | 30 |

The rules cost 0.03 to 0.04 ms a tick on average. The longest ticks come with the rules off too (17.5 ms), and in the 19.8 ms one the rules took 0.04 ms. Once in 26,396 ticks
the rules themselves took 6.1 ms, with two path searches for one bot in it; not known whether that is the work or the machine being interrupted (to be timed again). A tick has 16.7 ms.

## The full bot scorecard
**All 368 matches come out the same, field for field (timings left out), and every one of the 20 limits held.** Commit `dbe1d885c` (the two rules on
top of NPC-COVER-RANGE and BOT-OWN-EYE) against `42e546290` (the same without them); 75 maps, seeds 1 and 2, 180 s.
- **What it proves:** nothing else moved. Bots never lay Proximity Mines, so no match had one: it says nothing about the rules themselves.
- **It is not the code that lands.** That is `58c3cb951`, with four fixes since; lane B's lead plays the 368 on it.

## Changed since the table above (which is the rules as at `277bc6ca8`)
1. A mine is shot only after a finished look for a way round it, from about here, that found none. Before, a bot could shoot one straight
   after a fight, from a ladder or in the air, without having looked.
2. A bot holds its fire when a teammate walks into the blast after it set out to shoot.
3. A small body judges its clear line from its own eye (it set out to shoot at mines it couldn't see over a ledge).
4. The look for a way round is at most 4 route searches a tick, out of the game's budget (it was up to 30 at once).

**What "no way round" means here:** no circle round the mine, and none of 16 places 7 or 13 m off with a way of at most 2.5 times the rest of the
route plus 12 m. If only a longer way exists, the bot shoots.

## Recommendation (as given; approved): both rules
1. **The friendly rule is a plain fix:** your own mines shouldn't hold up your own team. On its own it removes about 60 % of the stopped time.
2. **The enemy rule is the choice.** Without it one mine can all but shut a doorway to every bot, and bots stand at it for up to a
   minute or more; that looks broken, and long stops stay over the scorecard's limits. With it, mines slow bots down and
   have to be watched or stacked to hold a way.
- **Alternatives:** *friendly rule only* keeps a single mine as a wall against enemy bots (good for a lone defender, but attackers
  still stand in front of it); *today* leaves both.
- Bots laying mines themselves stays held; it is a separate question.

Data: docs/core-feel/2026-12-22-bot-mine-nav/ on `wip/bot-mine-nav` (table-koth.txt, table-ctf.txt, hold.txt, rows/).
