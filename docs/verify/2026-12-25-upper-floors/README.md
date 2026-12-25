# Life on the upper floors and the roofs: a trial, and what it proposes

25 December 2026, campus session, for lane B's lead. **All on copies. Nothing here is on the map, and nothing here is on a branch that lands.** The owner's wish (11 December): bots rarely reach St. Jasper's third floors and
its roofs. The trial map is the finished campus: all seven landings applied, without the hall colours and the tennis court. Every number is from bots, 32 a match, five minutes, the same six seeds a mode each time.

## What came out

1. **A stair alone changes nothing.** With a new stair up to Wexcombe's roof, bots went there no more than before.
2. **Bots go up for a reason.** MapMaker has a tool for that, Bot hints (`Y`): a look-out for a sniper. No map uses it yet.
3. **A look-out upstairs was useless until now.** A sniper sent to a spot placed in MapMaker always lay down there. Behind a window sill or a parapet it looked at the wall: in 43 minutes on such posts, 10 shots.
   Spots the game finds for itself don't have this since the post-view work of 24 December, which left placed spots alone on purpose. **A small cure is tried and tested** (below).
4. **With thirteen look-outs and the cure, bots live up there and fire,** and the match stays as it is:

| Finished campus, 6 matches each | Capture the Flag, today's bots | with look-outs | Team Deathmatch, today's bots | with look-outs |
|---|---:|---:|---:|---:|
| Time on the second floor | 0.2 % | 2.3 % | 8.6 % | 12.6 % |
| **Time on third floors and roofs** | 0.1 % | 0.4 % | 2.5 % | **7.5 %** |
| Snipers' time off the ground | 1 % | 20 % | 8 % | 65 % |
| Shots a minute from a post upstairs | none there | 2.4 | 0 | 3.1 |
| Kills a minute, whole match | 50.1 | 53.0 | 29.5 | 29.1 |
| Hit within 5 s of arriving | 13.6 % | 12.6 % | 7.4 % | 7.4 % |
| Killed from more than 3.4 m above | 0 of 1,504 | 4 of 1,590 | 23 of 884 | 36 of 872 |
| Kills by Embers (even: 50 %) | 48.5 % | 48.3 % | 44.7 % | 47.9 % |

(Upstairs is the time of everybody alive and on foot. A post on the ground fires 1.2 to 2.1 times a minute today.)

In Capture the Flag the numbers stay small on purpose: most bots play the flags, and those are on the ground.

## The look-outs

![The thirteen look-outs on the finished campus, from the south](2-look-outs.jpg)

Orange: Embers' own. Blue: Tide's own. White: anybody's. Nine are on third floors or roofs, four on second floors.

- 1 and 2 watch Embers' flag from 67 m, 3 watches Tide's flag on the gym's court from the gallery. The other ten look over the ground where the fighting is, each over the share its step names.
- **Nobody is shot at as they arrive:** no start of the other side, and none that both sides use, is in sight within 90 m from any look-out or from a step beside it. Where a side's own start is, the look-out belongs to
  that side alone.
- They cost **no block, no prop, no light**, and a player sees nothing of them.
- `draft-lookouts.json` (13 steps, `SEED=154`), last of all lists: number 3 needs Tide's flag on the gym's court. Placed once by hand in MapMaker's own page too: the same map (25 December, 06:18 UTC).

## The two patches

| | Patch | Files | Whose |
|---|---|---|---|
| a | [`placed-posts.patch`](../../map-briefs/st_johns/patches/placed-posts.patch) | `bots/vantage.ts`, `bots/postView.ts`, `botPostView.test.ts` | lane B's bots session |
| b | [`step-hint.patch`](../../map-briefs/st_johns/patches/step-hint.patch) | `editor/mapActions.ts`, `mapActions.test.ts`, `MAPMAKER_BUILD_TOOL.md` | lane A |

- **a. A placed post keeps its place and its facing;** only how low a bot watches from it is worked out: the lowest of lying, crouched and standing that has at least half in view of what the best of them has. On open ground it lies down as
  before. No map has a placed post today, so no map changes. Two new tests, both red without the cure (a wall of four heights before three body sizes; a real upstairs window of the campus). The 13 test files that touch posts, bots' roles and
  the steps are green with both patches.
- **b. Step lists can place, turn and delete a look-out** (`{"op": "hint", …}`), through the same command MapMaker's tool uses. 16 new tests, 14 of them on what it refuses. It applies on the chapel's candidate (`abb2a6d011`); on the main before
  that only its paragraph in the docs doesn't.

## The two stairs

![Wexcombe's east end and Brennock's west end, before and with a stair to the roof](1-stair-heads.jpg)

MapMaker's own "Stair End Bay (3 floors, roof stair)" in the place of today's stair hall, with the same windows and rails.

- **Wexcombe: yes, for people.** The roof over DeVarne and Wexcombe is open today and has one stair, so whoever holds that stair holds the roof. This is a second one, about 60 m away across the roof: its east end comes 26 m nearer for Tide's middle start (191 → 165 m) and
  56 m nearer for the nearest of the others (154 → 98 m). All three body sizes walk it both ways, 96 of 96, and all 41 starts have a way to it. **It takes 4 blocks and 1 prop.** `draft-wexcombe-roof-stair.json` (4 steps, `SEED=151`).
- **The look-outs don't need it.** The same twelve matches without the stair: 7.4 % of the time on third floors and roofs in Team Deathmatch (with it 7.5 %), 0.2 % in Capture the Flag (0.4 %), 26.7 kills a minute (29.1). So it is
  a question for people, and for the blocks and props that are free at the end.
- **Brennock: not yet.** Its roof sees 9 of Embers' 12 starts, from 89 m, so it stays closed until the drill field has its cover (C3, held).
- Harlan Pryce, Aldergrove, the chapel and the pool stay as the plan has them.
- To see in the pictures: from the roof side the stair head shows the pale underside of its slanted roof.

## What isn't proven

- Bots only; nobody has played it. How it feels to be shot at from a third floor is a question for play.
- Six matches a mode. Kills a minute differ from seed to seed by more than between the columns (Team Deathmatch 20 to 36).
- Not measured on a phone; nothing is added that is drawn, apart from Wexcombe's stair head.
