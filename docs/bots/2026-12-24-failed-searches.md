# Failed route searches: bots behind a shut door

Measured 24 Dec 2026 on main's code (3ae98d856), the scorecard's 368 matches of 180 s. Diagnosis only: nothing is changed here.

| Map | Matches | Failed searches, all matches | Most in one |
|---|---|---|---|
| Ironhold Prison | 10 | 37,020 | 4,810 |
| Serene City | 10 | 8,284 | 7,607 (KOTH 2) |
| Obsidian Orb | 8 | 4,327 | 3,522 (CTF 2) |
| Primeval Park | 6 | 3,848 | 3,009 (KOTH 2) |
| Sky Islands | 2 | 1,967 | 1,049 |
| Express Lobby | 4 | 1,828 | 914 |

Every other map has under 750 in all its matches together.

## The cause

The plain search finds a route straight through the shut door, so it counts as found and no back-off starts
(`followPathNow`, `noPath`). `pathBlocked` then empties the route, and both searches that keep out of what is shut
fail: there is no other way out. The bot has no route, so it asks again two ticks later, in turn for its own goal and for
a new place to keep watch from (`keepWatch` picks another each time it gets none).

- **Ironhold Prison**, Bomb 1: 3,520 failures, all in the first 8 s, by 10 bots. The map locks the cells for 8 s.
- **Serene City**, KOTH 2: the weapon cache (`door_cache`) shuts and locks 25 s after the thaw console is pressed. The
  console is outside; nothing inside opens the door. Up to 7 bots at once stood in there, the first for about 65 s.
- **Obsidian Orb**, CTF 2: `door_cell_b` opens for one team only, or for 10 s from a button outside. Up to 5 bots for about 20 s.
- **Primeval Park**, KOTH 2: the same two searches fail, for bots standing still at three places. Which gates was not looked into.
- **Sky Islands** (searches for its own goal) and **Express Lobby** were not taken apart.

The bots don't count as stuck there: they keep watch, as they should while they wait.

## What it costs

Ironhold, Bomb 1, one run on a busy machine (compare the parts, not the total):

| | Tick | Searches that found a route | Failed searches |
|---|---|---|---|
| Cells locked, 0 to 8 s | 10.0 ms | 0.55 ms | 0.19 ms |
| 8 to 16 s | 5.0 ms | 0.02 ms | 0 |
| 16 to 60 s | 5.1 ms | 0.01 ms | 0 |

Asking less often could save at most about 0.7 ms of the 10 ms, during the first 8 s. The rest of that tick was not
taken apart.

## Two proposals

1. **Bots:** a bot that finds itself shut in keeps that answer for up to a second, for goals near the one it asked for,
   and forgets it the moment any door changes (it must still leave as the door opens). Small gain, no change in play meant.
2. **Maps** (for the maps' rework lists; no map is changed here): Serene City's cache can lock a person in too, until
   somebody presses the console outside. A button on the inside would let them out. Obsidian Orb's cell looks the same for
   the team whose door it isn't. Neither was tried by hand in the game.

Scripts: `2026-12-24-failed-searches.mts` (who asks, from where to where), `-shutin.mts` (where they stand every 5 s; its
bot names are wrong once a brain has been replaced, the places are right), `-cost.mts`.

## What fills Ironhold's 10 ms tick (25 December): mostly a cold start
Bomb, seed 1, 20 bots, version E of the jam-spots page (the shut-in search in it), one process, the machine partly busy.

| | Fresh process | Code warmed by 30 s of another match first |
|---|---|---|
| First 8 s | 7.8 ms | 5.5 ms |
| 30 to 60 s | 3.5 ms | 3.5 ms |

The first 2 s of a fresh process take 9.6 ms. So the 10 ms measured before was mostly the engine still compiling the code, not the locked cells. Seconds 6 to 12, warm: 3.4 ms.

**Of those 3.4 ms, about 0.7 is one lookup:** `BombMode.sites()` goes through every entity of the map (1,012 here) and builds a new list, and `botGoal` calls it
for each bot. It stays that way all match: 0.7 of 3.5 ms at 30 to 60 s, about a fifth. The sites never change in a match, so the list could be made once.
Bomb is on maps with 290 to 1,800 entities; `HostageMode.zones()` is written the same way (not measured). **Not changed here.** The rest is spread out: movement 0.9 ms, the bots' thinking 0.9, vehicles 0.3.
