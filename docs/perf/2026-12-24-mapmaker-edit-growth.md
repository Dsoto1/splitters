# MapMaker's edits had grown by a rooftop's width (MM-EDIT-GROWTH, 24 December 2026)

On 24 December the speed gate `perf (mapmaker)` went red on lane B's gameplay round (run 51579833614), twice, by a single
number: an opening cut into a building's wall on St. Jasper's took 225 and 222 ms, limits 215 and 210. Nothing in that
round is read by MapMaker. The gate and its limits are unchanged (owner, 22 December).

## What had grown

The gated edits of 144 tries on GitHub, each divided by its machine's own factor, middle values in ms:

| | tries | opening | breakable walls | structure with ten copies | set piece moved |
|---|---|---|---|---|---|
| 20 Dec 06:35 to 22 Dec 12:00 UTC | 98 | 142 | 184 | 219 | 492 |
| to 23 Dec 12:00 (MM-SAVE is in) | 20 | 126 | 189 | 147 | 316 |
| to 24 Dec 04:00 | 17 | 118 | 188 | 155 | 288 |
| since (rooftop walls, then the chapel's map) | 9 | **152** | **224** | 176 | **437** |

Two things, apart from each other:

1. **The solid rooftop walls (PARAPET-SOLID, on main since 04:55 UTC).** Which stretches of the fronts' low walls stand and
   where a ladder, a bridge or a lift opens them was worked out anew after every edit, wherever it was, from all 14,700
   boxes of the map; and twice, once for the map and once for the picture of the levels shown. That is this repair.
2. **The gate's "move" moves another piece.** It takes the last set piece of the map, and that is the chapel now: about 100 ms
   of its time go into cutting its faces, 21 ms with the piece before it. Not a slower edit; left as it is.

## The repair

`parapetsOf` (`packages/shared/src/map/parapets.ts`) keeps what it worked out by what stands beside the roofs' lines: the
tiles' boxes there, static blocks and props there, ladders and loose blocks near, every mover with what it carries. After an
edit only the things that changed are asked whether they stand beside a line. Nearly always none does: then the walls stay the
very same objects. Whatever opens or shuts a way works them out as before.

It also cures a small fault found on the way: a rule or the map's "destruction" setting that makes a plank come and go
(so that it no longer counts as a floor that stands still) was noticed only with the next edit of a thing.

## The same walls

- All 90 maps: level, trim and fronts the same to the last bit, old code against new.
- 5,208 random edits (place, move, take away, turn, change; blocks, planks, ladders, rails, movers, tiles) on the 14 maps that
  have such fronts: after every one the same, and in 273 of them the walls did change.
- `packages/shared/test/parapetsKept.test.ts`: an edit elsewhere leaves the same objects; ladder, plank, rail, rule, breakable
  setting, a lift's deck resting 60 m off, a force field, a floor tile, a side opened work them out again; 200 random edits
  against a result made from nothing. Of 22 conditions of the rule taken out one by one 20 make a test fail; the two
  others only cost time or can't occur.

## The time

Ten edits of each kind in a browser on St. Jasper's (from source, this container, software drawing). By the browser's own profile,
ms for ten edits together:

| | main | main without the rooftop walls | the repair |
|---|---|---|---|
| ten openings: the rooftop walls' share | 104 | 0 | 4 |
| ten moves of the chapel | 102 | 0 | 7 |
| ten times breakable walls (every tile is made anew) | 144 | 0 | 55 |

Middle values of a whole edit in the quieter of two passes, ms: opening 51, 44, **48**; move 176, 166, **166**; breakable
walls 90, 69, **69**. (The first pass was disturbed: 57, 48, 56; 197, 192, 233; 96, 78, 100.) GitHub's machines take almost three
times as long (152 ms where this container takes 51), so the opening's 118 → 152 there is about what these walls cost.

In Node, only the level's geometry of an opening, middle of 21: 10.4 → 1.7 ms; before the walls existed 1.6.

## Left

`Test was ready in 13372 ms (at most 12211)`: the same gate's other number, on lane A's tools batch the same day (run
51586525277). Another cause, a repair of its own: MM-TEST-START.
