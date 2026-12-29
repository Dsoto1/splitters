# The academy pool: a marked shallow end, a marked deep end, reliable ways out

27 December 2026, St. Jasper's helper session (lane A), for lane A's lead. The owner's approval "Give the academy pool marked shallow and deep ends with reliable exits" (GPT's MASTER.md, "Five campus approvals").

**In short:**

- **South, by the street door, it stays 1.4 m deep.** The diving board is there, a pair of starting blocks now too, and a ladder.
- **North it is 0.7 m,** with wide steps out over the pool's whole width. A gentle slope joins the two.
- **From anywhere in the water one now walks out,** without a jump, in 5.6 seconds at most. Before, that never worked.
- **It is an option of the pool piece** ("Depth: Shallow and deep ends"). Every other map with this pool stays as it is.

**On the map since step 98** (27 December). The pictures and the draws below come from the copy; the pool on the map is the same, part for part (57 parts), and nothing else on the map moved.

![Before and with the two ends](sheet-pool.jpg)

## What it is

| Part | Measure |
|---|---|
| Deep end | 10 m long, 1.4 m of water, blue tiles |
| Slope | 5 m long, 8 degrees |
| Shallow end | 5.8 m long, 0.7 m of water, white tiles; one stands in it |
| Steps out | two in the water, 0.6 m deep each, every rise 0.26 to 0.27 m, then the deck |
| Marks on the deck | DEEP 1.4 M at the street end and where one comes from the lockers, SHALLOW 0.7 M at the north end, in glazed tiles |
| Marks in the water | a broad band where the floor begins to fall, a narrow one at the slope's foot, an edge on both steps, the lanes' stripes along the new floor |

**Moved:** the starting blocks stood at the end that is shallow now. One pair stands at the deep end instead of two at the north. The ladder moved from the north-west corner to the deep end's east side.

## Ways out

Three body sizes, from every free metre of the pool's floor (220 places each), first before, then with the two ends:

| How | Before | With the ends |
|---|---|---|
| Walking north, no jump at all | from none | from all; middle 2.9 s, longest 5.6 s |
| Swimming north, jump held | from all; middle 2.9 s, longest 5.4 s | from all; longest 5.4 s |
| To the ladder and up | from all; longest 5.7 s | from 658 of 660; longest 5.3 s |
| A jump at the nearest side | from all; longest 1.8 s | from all; longest 1.8 s |

The two missing ones: the standard body, swimming straight at the ladder from the corner under the diving board, slides past it. From there the side and the steps work.

**The two old faults** (STJ-POOL-SEAM: the ladder in the water; STJ-DEEP-JUMP: a jump from the bottom) stay cured: the ladder and the jump rows above are their check.

## Bots

- All 1,888 ways on the map keep their length (counted again on the placed map; the 41 starts are free for all three sizes, no traps).
- **No bot takes a short cut through the water:** 94 places on the deck, to and from every start, flag and hill, the street door and each other, 11,233 ways, none of them wet. The same as before.
- In the piece's own test, a small row of halls, a bot does cut a corner of the shallow end, up to its knees. The test allows that and nothing deeper.

## What it costs

| | The placed map (step 97) | With the two ends | Limit |
|---|---|---|---|
| Solid blocks | 2,976 | 2,980 | 3,000 |
| Props | 1,485 | 1,487 | 1,500 |
| Kinds, lights, paths | 120, 225, 63 | the same | |

Draws, nobody else on the map, one build with either map laid in, from three places on the deck (street door, lockers, north end), eight ways round, 24 views. High was counted three times each, in turn:

| Setting | Mean before | With the two ends | Dearest view before | With them |
|---|---|---|---|---|
| Low | 191.0 | 190.1 | 318 | 308 |
| Medium | 304.2 | 304.6 | 468 | 465 |
| High | 441.2, 440.9, 441.5 | 444.5, 440.6, 442.1 | 634, 630, 635 | 648, 627, 640 |

That is about one draw more on High and nothing on the other two. (The academy details lay on the same copy; none of them is in sight from the pool.)

## What I still see

- **On Low the water is darker,** as it was before, and shows the floor less clearly. There the tiles on the deck and the white floor carry it.

## Not tried

- A match with players in the pool, a phone.
- Breathing: that is the lead's.
- The pool from a south door or beside a locker wing alone, in pictures; the tests walk both.

## Files

- [steps-98-pool-ends.json](../../map-briefs/st_johns/steps-98-pool-ends.json), SEED=257: one step, the option.
- `packages/shared/test/botPoolLadder.test.ts` follows the ladder to its new side: a bot from its foot is up on the deck, and one from each of three places in the water, the shallow end among them.
- The piece: `content/setpieces/campus.json` (`setpiece.pool_hall`), one new look of Pool Lanes and two of Gym and Pool Fittings; no new kind of prop.
