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

## 4. The whole of it on every map (`flood.ts`, code of a76ffd000 with both commits)

29 maps have a lowest floor the watch looks at. On each, every half metre where a body fits lying down and not standing, off the bots' map: what the watch says
there, beside what a body put down there does (it crawls 0.4 s in 16 directions, walks and jumps wherever it can stand, and so on from each place it gets to).

**Called out although it gets out: none, on any map, in any size.** That was the fault. The columns give small / standard / large bodies.

| Map | Low places | In, and it gets out | Out, and it finds no way out | In, but it finds no way out | In a hollow of more than 4,000 squares, not walked to its end |
|---|---|---|---|---|---|
| Cedar Lane | 8,928 / 8,920 / 8,912 | 8,928 / 8,920 / 8,912 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| Express Lobby | 8 / 1 / 1 | 8 / 1 / 1 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| Flatpack Depot | 44 / 31 / 33 | 44 / 30 / 32 | 0 / 0 / 0 | 0 / 1 / 1 | 0 / 0 / 0 |
| Glasswork Office | 28 / 26 / 8 | 28 / 24 / 8 | 0 / 0 / 0 | 0 / 2 / 0 | 0 / 0 / 0 |
| Grand Marquee | 18 / 29 / 31 | 18 / 29 / 17 | 0 / 0 / 0 | 0 / 0 / 14 | 0 / 0 / 0 |
| Iron Compound | 52 / 43 / 31 | 52 / 42 / 29 | 0 / 0 / 0 | 0 / 1 / 2 | 0 / 0 / 0 |
| Jade Sanctum | 10,160 / 10,160 / 10,072 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 10,160 in / 10,160 in / 10,072 in |
| Maple Court | 143 / 132 / 136 | 143 / 123 / 136 | 0 / 0 / 0 | 0 / 9 / 0 | 0 / 0 / 0 |
| Market Town | 312 / 53,205 / 53,211 | 0 / 57 / 63 | 312 / 156 / 156 | 0 / 0 / 0 | 0 / 52,992 out / 52,992 out |
| Mercy Ward | 25 / 3 / 5 | 25 / 3 / 2 | 0 / 0 / 0 | 0 / 0 / 3 | 0 / 0 / 0 |
| Neon Galleria | 146 / 142 / 96 | 146 / 142 / 96 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| Neon Spire | 16 / 7 / 17 | 16 / 7 / 17 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| Pharaoh's Reach (every 2 m) | 1,105 / 1,105 / 902 | 1,105 / 1,105 / 902 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| Pump Tower | 23 / 32 / 27 | 11 / 19 / 8 | 0 / 0 / 0 | 12 / 10 / 16 | 0 / 3 out / 3 out |
| Qasr Medina | 264 / 847 / 856 | 264 / 847 / 853 | 0 / 0 / 0 | 0 / 0 / 3 | 0 / 0 / 0 |
| Riot Junction | 104 / 6 / 0 | 74 / 6 / 0 | 0 / 0 / 0 | 30 / 0 / 0 | 0 / 0 / 0 |
| Serene City | 22 / 14 / 11 | 17 / 6 / 5 | 0 / 0 / 0 | 5 / 5 / 5 | 0 / 3 out / 1 out |
| Silo Complex | 15 / 12 / 20 | 15 / 12 / 7 | 0 / 0 / 0 | 0 / 0 / 13 | 0 / 0 / 0 |
| Underdrain | 0 / 1 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 1 out / 0 |
| Verdant Ziggurat (every 2 m) | 722 / 722 / 698 | 722 / 722 / 698 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |

No such place at all: Concrete Annex, Erosion, Outpost Siege, Phase 0 Arena, Ravenscroft Hall, Razor Edge, Training Range, The Vault, Vinefall Sanctum. Pharaoh's Reach and Verdant Ziggurat are so large
that they are looked at every 2 m.

**The places called in where a body finds no way out** are small hollows between blocks. What matters is whether anybody gets into one:

- **Nobody gets in** on Flatpack Depot, Glasswork Office, Grand Marquee, Mercy Ward, Pump Tower, Qasr Medina and Serene City. The smallest were asked by bodies
  set down beside them, wherever one fits; those of Grand Marquee, Pump Tower and Serene City (small body) from the bots' ground around, by every crawl, walk and jump
  (`reach.ts`: 1.2 to 2.4 million steps each).
- **A body gets in and out again** on Maple Court (standard, at (72, 58.5); by a jump over what stands before it), Silo Complex (large, a strip at (5.5, 23.9))
  and Riot Junction (small, the strips at x 14.4 and 44.4). None of 3,698 places tried in those three rooms holds a body fast (`stuck.ts`). The rest of Maple Court's,
  Silo Complex's and Riot Junction's hollows nobody gets into.
- **One holds a body: Iron Compound, (72.2 to 74.3, 64.7 to 65.9), standard size:** a jump to 1.5 m at (70.9, 64.4), a crawl over (71.9, 65.2), a drop into it,
  and no way out. The watch believes in a ledge at 1.18 m with too little room above it, so it doesn't fetch them; respawning by hand does. The same on
  main without these changes. It is a note for that map's rework (QUEUE, Maps). A large body doesn't get in.

## The scripts

`node --experimental-transform-types --no-warnings scripts/<name> <checkout> …`, run from outside `node_modules`; the first line of each says what follows.
`flood.ts` is the long one: section 4 (`GRID=2` in the environment looks every 2 m). `reach.ts`, `leave.ts` and `stuck.ts` ask about one hollow.
