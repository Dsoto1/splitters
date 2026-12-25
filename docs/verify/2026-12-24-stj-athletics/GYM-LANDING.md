# The gym and the pool, ready to land in one go

25 December 2026, Athletics session, for lane B's lead and the campus session. **Nothing is placed. The owner hasn't said yes to placing it;** this
makes it ready for that moment. What it brings and how it looks stands on [the main page](README.md).

## In short

- **One command, under a minute**, in the campus session's own `landing.sh`, once `patches/landing-gym.patch` is in it. It refuses without the owner's yes.
- **It goes on after Harlan Pryce,** before or after DeVarne's rooms: both orders give the same map, thing by thing.
- **It fits:** 2,820 of 3,000 blocks, 1,444 of 1,500 props, 120 of 120 kinds, 223 of 256 lights, estimated draws unchanged at 131 of 136.
- **Two choices to name; without a word for one of them it stops and asks.** `FLAG=yes` puts Tide's flag on the court with its six starts, `FLAG=no` leaves them as they
  are today. `MAPLES=yes` moves the two trees that hide the new door from the street; **I'd take it** ([before and after](pictures/32-landing-maples.jpg)).
- **One thing to say openly:** with the flag on the court it is 265.3 m from Embers' flag to Tide's and 258.4 m back. Today it is 257.7 both ways, and
  the plan asks for 258 ± 5.

## How

For the campus session, on `claude/cool-allen-ckicpb` (tried on bba23e31):

```
git show origin/wip/stj-athletics:docs/verify/2026-12-24-stj-athletics/patches/landing-gym.patch | git apply
```

It adds a `gym` case to `docs/map-briefs/st_johns/scripts/landing.sh` and four lists beside your others, step for step the ones on the main page and
the two steps for the trees. Then, in a checkout with Harlan Pryce's landing on it:

```
OWNER_YES="<where and when the owner said it>" FLAG=yes MAPLES=yes bash …/scripts/landing.sh <checkout> gym
```

| | List | Seed | Steps | What it does | Map after it | After DeVarne's |
|---|---|---|---|---|---|---|
| | *Harlan Pryce's landing* | | | | `9b5f34d45962` | `d935fa27592e` |
| 1 | `draft-old-showers-pool-off.json` (yours) | 123 | 1 | takes the ten steps for the pool's old showers out again; the locker wing brings its own | `5c3baa294a39` | `1020e73788e1` |
| 2 | `draft-gym-ways.json` | 131 | 13 | the ways: street door, ramp, locker doors, showers, ladder, the walk to the street | `b9f00a825d3c` | `e5a3c74b69b2` |
| 3 | `draft-gym-stone.json` | 132 | 23 | the gym's own front in the portal's rough stone, all paint | `6d63e22c0823` | `a1a9d6b10ac2` |
| 4 | `draft-gym-flag.json` | 133 | 7 | Tide's flag in the middle of the court's painted circle, six Tide starts nearer to it | `fbbab1829dcd` | `07a259bf44a5` |
| 5 | `draft-gym-maples.json`, only with `MAPLES=yes` | 134 | 2 | the two trees aside: the first two steps of Architecture's `steps-gym-portal.json` (148), which then moves them no more | `109cb06a6b35` | `8aa41c6e9f1e` |
| | *lists 1, 2, 3 and 5 (`FLAG=no MAPLES=yes`)* | | | | `71cccebc7599` | `ce3f6134d4d8` |

The script checks the first and the last number and writes nothing if one is wrong. "After DeVarne's" means after your list 71 and Architecture's 72 to 74.
If DeVarne's rooms land after the gym instead, those four lists end at `722970416f50` (from `109cb06a6b35`): the same things as `8aa41c6e9f1e`, only listed in another order.

| | Blocks | Props | Kinds | Lights | Draws, estimate |
|---|---|---|---|---|---|
| before | 2,782 | 1,444 | 120 | 221 | 131 |
| after list 1 | 2,776 | 1,442 | 120 | 221 | 131 |
| after every later one | 2,820 | 1,444 | 120 | 223 | 131 |
| with DeVarne's rooms on the map already: before | 2,743 | 1,491 | 117 | 223 | 128 |
| the same, after | 2,781 | 1,491 | 117 | 225 | 128 |

**What it writes, and what goes into the landing's commit:** the map; the lists as `steps-N` with their seeds and the owner's yes in the comment; the two records
every map step rewrites (`paintLooks.json`, `setPiecePartIndex.json`); two lines for the changelog; and in `botPoolLadder.test.ts` the ladder test's two points,
your `patches/pool-ladder-test.patch`, because the ladder hangs on the pool's west side now. The pieces themselves are in `wip/chapel-map-4` already. It needs no
`content:rebuild`.

**One start is turned** since you saw the six: (163, −1) looks 20° further left, towards the road. Straight ahead the small maple would stand 4 m before its eyes
once it is moved, by this landing or by the grounds.

## Checked, on the map as it would land

I ran the whole chain in a throwaway checkout of `wip/chapel-map-4` (abb2a6d0) with the script itself: first buildings, Harlan Pryce, gym, 137 seconds together,
every number as announced. "Before" is the map after Harlan Pryce's landing, "after" exactly the map that lands with `MAPLES=yes`, `109cb06a6b35`.

| | Before | After |
|---|---|---|
| Every test file that reads the map, 54 of them, the stricter flicker audit with them | | all pass, 931 tests (7 files hold only other maps' shares of the all-maps test and skip ours) |
| Bots' 1,888 ways | all there, 356.3 km | all there, 342.8 km; the building alone 356.1, the six moved starts save the rest |
| Places a bot or player can't leave | none | none |
| Three bodies, both ways, walking and running, between 12 places in and around the building | | 264 of 264 arrive, for each body |
| the same between 28 places | | 1,404 of 1,404 |
| Room overhead on 132 of those ways | | 2.24 m at the least; the largest body needs 2.12 |
| Bodies let loose for 20 s, 144 of each size, three times: the lockers and the pool's south, the gym, the pool | | none caught, none shut in |
| Gaps in the gym and the pool that could hold a body fast | | none |
| Floors out of the bots' reach in all 25 buildings | | the same as before |
| The flag and the six starts | | level ground, nothing higher than a knee within 3 m of the flag and 1 m of the starts |
| Map check | OK | OK, the same four old remarks |
| Without the trees moved, `fbbab1829dcd` | | ways, traps, map check, headroom and the walks of all three bodies between 12 places: all as good |
| After DeVarne's rooms, trees moved, `8aa41c6e9f1e` | | the same: all as good |
| In MapMaker's own page, clicked step by step in a browser: the ways, the flag, the trees | | the same map, thing by thing, but for the new portal's own id and 2 cm in the walk's five new points: a mouse click lands on a whole pixel |
| There too, the front's 23 painted surfaces | | three of them clicked, each took; the other 20 I left out, one takes two to three minutes here |
| The script itself | | without the owner's yes, without a word or with a wrong one for either choice, or on a map without Harlan Pryce it stops and writes nothing; the four combinations and DeVarne's order give their numbers |

| Shortest way, metres, bots | Before | After |
|---|---|---|
| Embers' flag to Tide's / back | 257.7 / 257.7 | 265.3 / 258.4 |
| the street to the pool's deck | 40.8 | 22.5 |
| the street to the south lockers (their old door to the lawn is walled up, as the owner asked) | 25.4 | 28.9 |
| the six moved starts to Tide's flag | | 32.2 to 50.2 |

## Pictures

Fourteen places before and after, at 15:00, on High and on Low, on this chain's own map. Software pictures from this container; I looked at every one. They are older than
two last changes: a farmhouse roof slab, 4 cm narrower, and the start turned by 20°.
[Outside](pictures/30-landing-outside.jpg), [inside](pictures/31-landing-inside.jpg), [the trees](pictures/32-landing-maples.jpg) and
[eight of them on Low](pictures/33-landing-low.jpg). I looked at the views from the six starts too, and at the moved trees on Low: the portal
stands free there as well.

What I don't like in them:

- **As it lands without `MAPLES=yes`, the two trees hide half of the new portal from the street,** and from across the road nearly all of it.
- In the south lockers a thin dark line runs under the ceiling: the underside of the course of brick that covers the old lintel, 9 cm deep.
- From the far end of the deck a thin dark line stands beside the street door: the wall round that door is 8 cm thicker than the hall's, and that is its side. I went
  close to look: nothing is open there.
- The portal's cap stone lies over the sills of the two windows above it; about 30 cm of each sill stick out beside it.
- The pool's ladder is the game's wooden one, as today. On the west side one sees it more.
- Along the foot of the gym's south wall a strip of paler brick shows over the grass, as today.

## Not in it; I'd add

**Three starts and a pickup hang about a metre over the ground on today's map,** none of them from this work. `steps-down-to-the-ground.json`, four steps, moves them straight
down onto it, with any landing: `spawn_2913` at (109.7, 52.5) by 0.89 m, `spawn_2914` at (171.6, 1.4) by 1.0 m, right beside the new street door, `spawn_2925` at (−37.7, −33.2)
by 1.19 m, and the small health pack `pickup_2893` at (189.8, 0.8) by 0.81 m. All 1,888 ways are there with it as well.

## Not proven

- A real graphics card, a phone, and a match played by people on this map.
- How even Capture the Flag is with the flag on this court; the twelve matches on the main page show that it works.
- Who can see the start at (163, −1). Core-feel looks at that later.
