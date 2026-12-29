# TICK-32: what a tick of the match costs, by name

St. Jasper's, CTF, the Chaos weapon set, 64 bots, on 31962dcbe. 120 s after 40 s of warming up, two seeds, in Node on the cloud
machine, bundled as the game is (not minified). Only the shares carry over to another machine. No code was changed; the figures for
savings come from throwaway copies of the bundle.

**In short:** a tick is 4.9 to 5.2 ms here (p99 8.1 to 8.6). There is no one big thing. Sight rays, routes and aiming are 0.5 ms
together, about a tenth. Five small changes that leave the match the same tick for tick save 0.33 to 0.37 ms (7 %) together.

## By kind of work

From a CPU profile (which adds about 10 % itself: 5.4 and 5.8 ms); each sample counted once.

| | seed 1, ms | share | seed 2, ms | share |
|---|---|---|---|---|
| physics step (core-feel's, MATCH-CAPSULES) | 1.15 | 21 % | 1.25 | 22 % |
| walking: bodies against the world | 0.64 | 12 % | 0.64 | 11 % |
| projectiles and bullets | 0.58 | 11 % | 0.65 | 11 % |
| bots moving along (steering, following a route) | 0.43 | 8 % | 0.47 | 8 % |
| glass in the way of shots | 0.37 | 7 % | 0.37 | 6 % |
| what each bot is told (`runBots` itself) | 0.36 | 7 % | 0.39 | 7 % |
| the rest of the match | 0.24 | 5 % | 0.25 | 4 % |
| bots deciding (guns, cover, goals) | 0.22 | 4 % | 0.23 | 4 % |
| the rest of the players' inputs | 0.22 | 4 % | 0.23 | 4 % |
| garbage collector | 0.22 | 4 % | 0.22 | 4 % |
| map logic, doors, movers | 0.21 | 4 % | 0.20 | 4 % |
| **bots: routes** | 0.19 | 4 % | 0.24 | 4 % |
| **bots: sight rays** | 0.18 | 3 % | 0.21 | 4 % |
| bots seeing and hearing | 0.14 | 3 % | 0.14 | 3 % |
| **bots: aiming** | 0.11 | 2 % | 0.12 | 2 % |
| vehicles and mounted guns | 0.07 | 1 % | 0.08 | 1 % |
| **snapshots** | 0.06 | 1 % | 0.07 | 1 % |

(Map logic a snapshot asks for counts there; timed on its own, a snapshot is 0.12 ms a tick.)

## The slowest hundredth (72 ticks a seed)

9.8 and 11.2 ms on average under the profiler. What stood furthest over its own mean:

| | seed 1 | seed 2 |
|---|---|---|
| garbage collector (1.6 and 2.3 ms in these ticks) | 34 | 34 |
| physics step (seed 1: mostly a driven vehicle's `solveChassis`, 1.1 ms against 0.14) | 30 | 10 |
| routes (mostly `carryOnFit`: whether a vehicle fits along a route, 1.0 ms against 0.06 on seed 2) | 3 | 18 |
| projectiles, glass, others | 5 | 10 |

A tick throws away about 1.8 MB, some 100 MB a second: `blockers` 13 %, projectiles against bodies (`stepProjectiles`,
`shotBody`, `rayBody`) 22 %, `shootGlass` 6 %.

## What I would change

Each was put into a copy of the bundle. With all five in, both seeds play the same match to the tick (every event, place, view, health).
Time: each tick's best of two runs, against the same tick of today's version. Single lines are rough (about ±0.05 ms: `concealed`
came out as a loss on one seed); the sum is steadier, 0.33 and 0.37 ms.

| change | file | saves, ms (seed 1 / 2) |
|---|---|---|
| A flying projectile skips anyone too far off before their body, shield and hostility are worked out | `sim/match.ts` `stepProjectiles` | 0.26 / 0.15 |
| Who fights whom kept by side, without joining two names into a text at each question | `sim/match.ts` `hostile` | 0.07 / 0.12 |
| A breakable wall's box worked out once, not for each side every tick (it must be dropped if the wall can move) | `sim/scenario.ts` `blockers` | 0.04 / 0.12 |
| A pane of glass far from the shot is left out before the exact test | `sim/scenario.ts` `shootGlass` | 0.05 / 0.09 |
| A bush too far off is left out before its distance | `sim/match.ts` `concealed` | −0.06 / 0.02: not worth it |
| **all five** | | **0.33 / 0.37** |

- `shootGlass` is 0.37 ms in the profile, and the early test wins back only a fifth of it. The way through all the panes seems to be the cost
  (a guess); a grid of the panes would go round it. Not tried.
- The copy leaves out NPCs in the projectile change (there are none here); the real one must go through them too.
- For lane A (`bots/vehicles.ts`), only a proposal: the fit check's share of physics calls a tick (`FIT_BUDGET`, 400) sets the height of those
  peaks. A smaller share spreads them, but bots then set off later: the match would not stay the same.
- Nothing proposed for sight, routes on foot, aiming or snapshots: there is too little to win.

## Again on MATCH-CAPSULES: left as it is

On c6ad13844 (`wip/match-capsules`), 60 s after 40 s of warming up, the first four changes together (without `concealed`), six
runs of each version and seed in turn, each tick's best: 4.22 to 3.95 ms and 4.10 to 3.83 ms, so **0.27 ms on both seeds** (by pairs of
runs 0.28 to 0.35); p99 7.0 to 6.6 and 6.8 to 6.5. The match stays the same to the tick (120 s, both seeds). The lead's
line was 0.3 ms: the four aren't built.

## How

`tick.mts` plays and times, `read.mjs` sorts a CPU profile, `heap.mjs` what is allocated (`HEAP=1`). A first try with whole-run means was
dropped: the machine moves by 0.3 ms from run to run, as much as was to be measured.
