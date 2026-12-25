# Lying low: three things about bodies in tight places

25 December 2026, lane B's lead. Two are mended on `wip/fix-lying-low`, the third is written down for core-feel.
Everything here is measured with the game's own movement code, on no graphics card and with no person playing.

## 1. OUT-OF-PLAY-LOW: who lies under a truck counted as outside the play area

The watch that puts back whoever has left the map looked for a way back at one height for everybody, 0.95 m. It now asks with the body's own
height lying down and 6 cm over it. Bots, which don't crawl out, keep the 0.95 m, and so does whoever can't lie down.

**Why 6 cm:** four body sizes crawled at walls that hang lower and lower, to the centimetre (`fine.ts`). The least gap they get under is 47 cm for
the tiny size, 69 for small, 87 for standard and 101 for large, with walls half a metre and two metres thick alike.

**Three places stood open and are explained**
- *Pump Tower*, three places "in play" that a small body can't leave: a closed room behind bars which nobody can enter either. The watch's
  thin rays pass between the bars. It errs towards "in play", so it stays.
- *Riot Junction*, the vehicle at (22, 106): 1,920 crawls from both its long sides, 90 end under something, every one gets out again.
- *Market Town*, 312 places at the stream where a small body was called out and yet got out: it went through solid block. That is 2.

## 2. SLIP-UNDER: a body pressed into a tight place creeps through the block

**Cause.** After each step a body's place is kept to the millimetre. One that just fitted under a slope or a low edge was rounded up to 0.87 mm
into it. The guard against steps that end inside the level holds only for a body that started outside, so from then on it was off, and the body crept
through solid block, about a centimetre a tick.

**Cure.** The guard asks about the place as it will be kept, rounded. What it answers at the end of a step then still holds at the start of the next,
because it is the same question.

| Bodies that get into a block | old code | first form: 1 mm forgiven at the start | 3 mm | 5 mm | asked of the rounded place |
|---|---|---|---|---|---|
| 2,400 under sloped blocks of any size, anywhere on a map | 148 | 24 | 1 | 0 | **0** |
| 1,200 at walls that hang too low | 169 | 80 | 27 | 4 | **0** |

(`exact.ts`: how deep a body gets is worked out from the block's own shape, not asked of the physics engine: that engine's answer wavers by a
millimetre and more on long blocks far from the map's middle, which is also why the first form fails there. Four more seeds, 12,000 bodies: none.)

**That alone was wrong on plain floors,** and an older test said so (`diagonalStop.test.ts`). Exactly along a floor's corner-to-corner line the engine
lets a body sink up to 3 cm for a tick. 2.96 cm still passes for standing on the floor; rounded, 3.0 cm doesn't. The step was refused, the same keys gave
the same step, and the body stood still. So the way out the guard already had for a body that sinks is wider now: the step stays, at the height the
body had, or a centimetre higher, where its move began.

| Runs from corner to corner that stand still for more than 2 ticks | old code | asked of the rounded place, old way out | **as built** |
|---|---|---|---|
| 5,760 over floors of 2 to 32 m, crawling to sprinting, three sizes (`floors.ts`, seed 7) | 0 | 2, up to 36 ticks | **0** |
| the same with seeds 8, 9 and 10 (17,280) | 10, up to 54 ticks | not run | **0** |
| the same with seeds 11 and 12 (11,520) | not run | not run | **0** |

So a rare standstill the game has today goes with it: ten of 23,040 such runs, all on floors of 32 m.

- `slipUnder.test.ts` (six tests) fails six times on the old code. `diagonalStop.test.ts` has eleven new ones: the ten standstills of the table, all red on the
  old code, and one that keeps every place to the millimetre as the game does (its older runs never did, so they measured moves the game doesn't make).
- Steep pushes come out as before (`steep.ts`: 2,231 of 4,032 get higher than 30 cm, today and now), and so does sliding along slopes (3, below).
- Ten bot matches of 40 seconds on five maps, old code beside new (`same.ts`): nine are the same to the last tick. In the tenth (Phase 0 Arena, seed 1) one step
  after 23 s had ended a hair inside; from there it goes its own way.

## 3. WEDGE-STICKS: a body pressed under a sloped ceiling sticks to it (open, core-feel)

A body under a slope of 25°, 35° or 45° that meets the floor, three sizes in three stances, pushes along it (`slide.ts`):

| | today, and with the cure of 2 | trial form D |
|---|---|---|
| Pushing at 30° or 60° into the slope: keeps at least 90 % of its pace | 0 of 54 | 17 of 54 |
| Sideways after pressing straight in: keeps at least 90 % | 18 of 27 | 24 of 27 |
| Backing out | always works | always works |

**Cause** (`stick.ts` prints one body tick by tick): the controller slides the body along, but a little deeper under the slope, or 3 mm higher than
it stood. That end lies a hair inside, and the guard throws the whole step away.

**Form D** (`form-d.patch`) keeps the part of such a step along what the body ran into, no higher than it was. It isn't enough, for three reasons:
the guard's own overlap test wavers along a long block; sometimes the controller reports only the floor and not the slope; sometimes it gives up
between the two and moves nothing. A sounder way may be to take the slope's direction from the block the guard finds, or to ask at a turned step no
longer than half the body's width. No player has reported this.

## The scripts

`node --experimental-transform-types --no-warnings scripts/<name> <checkout> …`, run from outside `node_modules`; the first line of each says what follows.
`flood.ts` is the long one: every half metre of a map's lowest floor where a body fits only lying down, what the watch says there, beside where a real body
gets to. Its table for all maps comes here when it has run on the code with both commits.
