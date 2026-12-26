# A bot that creeps on purpose isn't stuck (BOT-CRAWL-STUCK)

Code of main 0a1c9dbe3e. The mend and its test are one commit in mail form, `creep-stuck.patch` (`git am` on that main): this branch's base is older than the code it changes, so it can't be a plain commit here.

## What happened

A bot was "stuck" when it made under 0.6 m in a second, whatever it was doing. A sniper crawls back to its post at 0.57 m/s. So every second of it counted: route and cover thrown away, a hop, and after three the post given up for two minutes.

## The count: 12 public maps, Team Deathmatch, 2 seeds each, 32 bots, five minutes (24 matches)

Maps: Shingle Point, Sandfall Colosseum, Hollowmere Manor, Iron Maw, Ironhold Prison, Neon Galleria, Jungle Steps, Market Town, Sky Islands, Fernwood Moon, Eagle Spires, Crossroads.

| | main | with the mend |
|---|---|---|
| seconds called stuck, all bots | 3,324 | 3,116 |
| of them lying down or crouched | 144 | 29 |
| of those, on a post it holds | 109 | 6 |
| posts given up for being stuck | 36 | 12 |
| of them by a bot lying down or crouched | 24 | 0 |
| kills | 6,355 | 6,398 |

Per match, same seeds (difference, 95 % interval): called stuck -8.7 [-17.1, -0.3], posts given up -1.0 [-1.8, -0.2], kills +1.8 [-4.2, +7.8]: no change in kills seen.

How far they got against the pace they meant to go (main, lying down, 102 seconds): 62 made eight tenths of it or more, 12 under a fifth.

## Did they push at something? Yes

32 of the 109 had no clear line to the post. About nine bots were pushing along a wall, 2 to 16 m off (Crossroads seed 2 bot 4 for three seconds at 0.06 m/s; Market Town seed 1 bot 28; Jungle Steps seed 1 bots 2 and 25). One crawled from 42 m off (Fernwood Moon seed 1 bot 17). They had been drawn off the post by a fight and went straight at it again. So the way back takes the route too. Without that, the first half of the mend would have made it worse: such a bot would no longer have been noticed.

## The mend (`packages/shared/src/bots/brain.ts`)

- `checkStuck` takes the pace the bot means to go (its stance's speed times its keys). On its feet: 0.6 m, exactly as before. Lying down or crouched: a quarter of that pace, never more than 0.6 m, never less than the 5 cm that counts as held. `held` and the frozen windows are untouched.
- `actPost`: more than 4 m off the post it holds, or with no straight walk to it, it gets up and takes its route; no route found, straight back as before. Nearer, with nothing between, it creeps as before.

## Tests (`packages/shared/test/botCreepStuck.test.ts`)

Six; four fail on main. A sniper crawls 3 m back and keeps its post; it walks round a wall; it walks back from 12 m; the limits by stance. Two pass before and after, as they should: somebody on their feet keeps 0.6 m at any pace, and a bot really held where it lies is still found.

Taken by lane B's lead into `wip/side-mix` (045aeac8d4), with two wrappers of `checkStuck` in a test and a tool that had dropped its new third argument.

With the mend: 104 test files (every one with bots, ladders, NPCs, squads, posts or matches in it, and the all-maps tests), 834 tests, none failed; type check of `packages/shared` clean.
