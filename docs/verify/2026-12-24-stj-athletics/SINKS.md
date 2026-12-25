# The cadet rooms' washstands: two rooms' as one prop, 50 props back

25 December 2026, Athletics session, for lane B's lead. **Nothing is on the map or in the kit.** You chose way B (25 December, 04:44 UTC); it is
finished here as a patch and a list, tried on a throwaway copy.

## In short

- **50 props back for one new kind.** Nothing changes to look at, to walk into or to shoot at.
- **It doesn't make the game faster.** It makes room among the 1,500 props, 1,498 of which are used on the finished copy.
- **It can't go on the map before DeVarne's rooms.** On the chain that lands, today's map and every landing up to and with the gym stand at 120 of 120 kinds.
  DeVarne's rooms bring it to 117.

![High: today, way A, way B](pictures/27-sinks-high.jpg)

![Low: today, way A, way B](pictures/28-sinks-low.jpg)

I looked at both sheets: today's and way B's can't be told apart, from 1 m, from 2 m or along the wall, and the corridor lamp's reflection wanders over the
top as before. In the twelve pairs of pictures at most 0.23 % of the points differ by more than 8 of 255 levels, all along edges.

## What to take, in this order

1. **`patches/washstand-pair.patch`** (applies on `wip/chapel-map-4` and on the common copy's branch):
   - the kit piece `kit.room.sink_pair` in `room.json`, made of today's two washstands by the generator that makes the cadets' sets;
   - a choice **Washstands** on the four dorm bays, "Each room its own" (as today, the default) or "Paired (lighter)". No map changes by itself, and no
     part changes its number;
   - the tests, in `setPieceLighter.test.ts` beside those of the bays' other lighter choices.
2. The kit's own list of names, which differs from branch to branch, so it isn't in the patch:
   ```
   sed -i "s/'kit.room.office', 'kit.school.cabinet'/'kit.room.office', 'kit.room.sink_pair', 'kit.school.cabinet'/; s/'kit.room.cadet_mirrored', 'kit.room.office'\]/'kit.room.cadet_mirrored', 'kit.room.office', 'kit.room.sink_pair']/" tools/content/test/kitprops.test.mjs
   ```
3. `pnpm content:rebuild`.
4. If you want the new kind on `maps/test_coverage.json` too: `steps-washstand-coverage.json`, one step. Its test passes without it.
5. `steps-washstand-pairs.json`, 35 steps on the map, one for each bay that has both washstands of a pair. It makes no new thing, so it needs no seed.

**Files that aren't mine:** `academy.json` is lane A's, `room.json` role 4's. That is why it is a patch.

## What I checked

On the common copy with all my lists and Architecture's 201 to 205:

| | Today | With the pairs |
|---|---|---|
| Props (limit 1,500) | 1,498 | 1,448 |
| Kinds (120) | 116 | 117 |
| Blocks, lights, tiles | 2,892, 231, 258 | the same |
| Washstands | 129 | 129, each in its place and turned as it was: 50 pairs and 29 single ones |
| Solid bodies of the four bays, every turn and mirrored | | the same to 1 mm, of the same stuff |
| 12,800 rounds through the bays, from all sides | | the same ones meet the same |
| Bots' 1,888 ways | | not one changes |
| Triangles near / middle / far, of two washstands | 288 / 84 / 72 | 288 / 84 / 72, every corner, colour and normal the same |
| Draws on Low, mean of eight places | 248.0 | 247.8; at most 2 fewer, nowhere more |
| Triangles, mean of the eight | 0.934 M | 0.944 M, at most 13,000 more: a pair counts as a larger thing and keeps its full detail to 60 m instead of 28 |
| File | 18,580 bytes | 34,092 |

**Tests on that copy, all passed:** the kit's own (17, with a real build of the kit: the file came out byte for byte the one in the pictures), the bays' lighter
choices (28), the coverage map (11), and the six files round the kit and the set pieces (231). I ran the kit's build and the set pieces' build, not the whole
`content:rebuild`: that is yours.

## Way A, for the record

The washstand as part of the room's furniture, in the wood's surface: **108 props back, no new kind, 1.1 draws fewer.** Not taken, because the enamel
(roughness 0.24) becomes as dull as the wood (0.74), and **the lamps' soft reflection on its top is gone,** on High and on Low. A brighter spot in the wood's
picture can't bring it back: on High the engine lets it go down to 0.58 at the least, on Low there is no picture at all. The patch stays here
(`patches/washstand-in-the-set.patch`). One thing in it helps role 4's version too: the farthest level, from 94 m on, needs neither the plinth nor the top and
bottom of the mirror cabinet, which brings 252 triangles under the limit of 240.

Role 4 had built way A the day before with the enamel in a second material (47a6d969 on `wip/stj-capacity`): 108 props fewer, one draw more on average, and you
closed it at zero. In [the walk](WALK-INSIDE.md) I had called it untried; that was wrong.

## Nothing else comes close

I counted every arrangement of two props that repeats inside a building piece and could be one, by the kit's own rules. After the washstands' 50 come the
shut doors of the closed bays, 14 for one kind, and the blackboard with the desks before it, 10. The rest gives eight or fewer. Not tried.

## Not proven

- A real graphics card. The pictures and the draws come from this container's software renderer.
- A finished client doesn't know the new kind yet. For pictures and draws the pair's own file stood in for the oak washstand, which this map has none of.
- No match was run with it.
