# The churchyard by the old parish church, as full as today

25 December 2026, campus session, for lane B's lead. **All on copies. Not on the map; it needs the owner's yes.** The refresh of the map's first buildings takes the old
gravestones out for good (they came from a pack we no longer use) and leaves the churchyard half empty. Two ways to fill it again, both with headstones of our own.

## In short

- **I recommend the rows of three.** A new piece, the Row of Old Headstones, holds three weathered stones as one prop. Fourteen rows take the places of the fourteen single
  stones: 42 stones for the same number of props, and no kind of prop more.
- **The simpler way** is seven more of the single stones, near the start first. It needs no new piece, but it costs seven props, and on the finished campus those are the last seven.
- Fourteen rows make it fuller than today. **Ten rows, 30 stones, would be as many as today** and give four props back: leave out any four rows of the list.

![The four states side by side](1-churchyard.jpg)

![The rows close, and on Low](2-rows-close.jpg)

## The numbers

| | On the map today | After the first buildings' landing | Seven single stones more | Rows of three |
|---|---:|---:|---:|---:|
| Headstones | 29 | 14 | 21 | 42 |
| Large figures (obelisks; angels) | 2 | 2 | 2 | 2 |
| Both, within 25 m of the start in the churchyard | 16 | 8 | 15 | 22 |
| Props on the map, of 1,500 | 1,494 | 1,415 | 1,422 | 1,415 |
| Kinds of prop, of 120 | 120 | 120 | 120 | 120 |
| Props on the finished campus | | | 1,500 | 1,493 |
| Draws, MapMaker's estimate, of 136 | 131 | 131 | 131 | 131 |
| The map's size | 605 KB | 802 KB | 804 KB | 802 KB |

Solid blocks (2,765) and lights (210) are the same in the last three columns. The new piece's three models are 305 KB together: 772 to 1,204 triangles close by, 108 to 148 far off.

**The start there** (`spawn_2934`). I looked from 48 directions, 30 and 45 m off, at somebody standing on it:

| | Today | After the first buildings | Seven more | Rows of three |
|---|---:|---:|---:|---:|
| Directions that see the start, 30 m / 45 m | 19 / 12 | 25 / 17 | 24 / 16 | 22 / 13 |
| Way to the nearest cover for a crouching player | 1.6 / 1.6 m | 1.6 / 1.2 m | 1.3 / 0.9 m | 1.9 / 1.3 m |

Cover lies within 9 m against every one of those directions in all four.

## Checked

| | Result |
|---|---|
| Walks between twelve places in and round the churchyard, there and back, bodies of three sizes | rows: 264 of 264 for each size; single stones: the same |
| Fifty bodies of each size let loose between the stones for 30 s, 977 times asked whether they can get away (rows) | all of them could |
| Bots' ways on the whole map, with the rows | 1,888 of 1,888, on average as long as before |
| Places nobody can leave; the map check | none; OK, the same four old remarks |
| Tests | five for the piece (every body runs between the stones and past the ends, on the flat and sunk into a slope; nobody is caught; a stone hides who crouches behind it), one more for its drawing; with them the kit's own test files, 128 of 128 |
| Landing | `scripts/landing.sh <checkout> yard`, tried on main after the first buildings, Harlan Pryce and the gym: 40 seconds. It refuses without the owner's yes |

The single stones of the first list break after a few hits; the rows don't, as most of today's stones don't.

## The piece

`kit.monument.headstones`, in `content/kitprops/monument.json`; its shapes come from `tools/content/kit/graves.mjs`. Three looks (limestone, slate, mossy), five outlines (round, pointed, shouldered,
gabled, a cross), plain cut lines and no words. On a slope a row is let into the lawn by its lower end or turned along the hill. The same generator can make single stones: that would be a way
to replace the old gravestones on the other maps, which are on lane A's list.

**Files:** `draft-churchyard.json` (15 steps, SEED=34) with `patches/headstones.patch`; the simpler way is `draft-churchyard-singles.json` (7 steps, SEED=34). After the first buildings' landing, each
a list of its own. The piece needs its picture in MapMaker's palette (`pnpm content:rebuild`), so it would go well with the two small changes in the halls' pieces, which need the same.

## What I don't like, and what isn't proven

- There are only three looks, so the same row comes back four or five times. From the start one sees all three; from above the repetition shows.
- On the steepest part some bases sink into the lawn altogether. For old stones that looks right to me.
- The two angels are the first list's, not touched here. From the side their wings are plain white slabs.
- The pictures are software renders at 12:30. A real graphics card and a phone have not drawn it.
