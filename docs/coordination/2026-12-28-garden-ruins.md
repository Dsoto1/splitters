# Garden and ruins: statues, broken walls and columns that still come from the old packs

28 December 2026, lane A, St. Jasper's helper session, on `wip/kit-garden-20261228`. For *Kenney and Quaternius out of the game*.

**In short:** 12 kinds looked at. **For 4 of them (119 placements) a piece of ours is there already. 8 kinds (71 placements) get one,** and with them five more of the same ruins pack (15 placements): **13 pieces, `kit.garden.*`, drawn and ready.** Pieces only: no alias, no swap, no map. Stag and fox read well at 8 m and stay in.

Counted on the maps as the game opens them, set pieces included.

## 1. Ours is there

| Old piece | Placed | Where most | Size (w × h × d, m) | Ours | Word |
|---|---|---|---|---|---|
| Lantern Post, `lantern_post` | 57 on 8 | Capitol Mall 26, Norman Shores 8, Primeval Park 7, Fernwood Moon 6 and 4 more | 0.36 × 2.6 × 0.38 | `kit.lamp.lantern_post` | the same size; built for it |
| Lantern, `lantern` | 19 on 6 | Backwoods 7, Fernwood Moon 6, Eagle Spires 2, Gallows Yard 2 and 2 more | 0.28 × 0.45 × 0.28 | `kit.camp.lantern` | the same size; built for it (camp page). It is the small lantern itself, not one on a post |
| Urn, `rn_urn` | 32 on 9 | Jade Sanctum 13, Hollowmere Manor 9, Serpent Gorge 3, Sunstone Crag 2 and 5 more | 0.64 × 0.8 × 0.64 | `kit.vessel.urn` | the same size; built for it (camp page) |
| Broken Urn, `rn_urn_broken` | 11 on 5 | Jade Sanctum 5, Gallows Yard 2, Sunstone Crag 2, Serpent Gorge 1 and 1 more | 0.7 × 0.6 × 0.7 | `kit.vessel.urn_broken` | the same size; built for it |

## 2. To build

| Old piece | Placed | Where most | Size (w × h × d, m) | Scales on the maps | Collides as | Breaks | What it is | New | What of ours is near it |
|---|---|---|---|---|---|---|---|---|---|
| Stag Statue, `rn_statue_stag` | 16 on 6 | Capitol Mall 6, Hollowmere Manor 4, Jade Sanctum 2, Sunstone Crag 2 and 2 more | 1.29 × 2.6 × 0.71 | 0.8, 0.9, 1, 1.4 | concrete, 13 boxes | – | a stag rearing over a panelled plinth 1 m high, its fore hooves in the air beyond the plinth | `kit.garden.statue_stag` | `kit.monument.bird` is a bird on a post |
| Fox Statue, `rn_statue_fox` | 11 on 6 | Jade Sanctum 4, Hollowmere Manor 2, Sunstone Crag 2, Capitol Mall 1 and 2 more | 0.79 × 2.2 × 0.98 | 0.8, 1 | concrete, 5 boxes | – | a sitting fox looking up, its tail round its feet, on the same plinth | `kit.garden.statue_fox` | none |
| Broken Wall, `rn_wall_broken` | 11 on 4 | Sunstone Crag 6, Shingle Point 3, Jade Sanctum 1, Serpent Gorge 1 | 4.09 × 4 × 0.59 | 0.8, 1, 1.2 | concrete, 6 boxes | – | three courses of large blocks and a stepped heap of single ones on them, a gap one can shoot through | `kit.garden.wall_broken` | `kit.wall.stone_broken` is a low garden wall, 1.3 m high |
| Signpost, `signpost` | 8 on 6 | Atomic Court 2, Dustwater 2, Crossroads 1, Primeval Park 1 and 2 more | 0.93 × 2 × 0.19 | 1 | concrete, 1 box 0.5 m wide | 25 health | a post, two blank boards cut to arrows, one each way | `kit.garden.signpost` | none; `kit.sign.*` are road signs |
| Round Column, `rn_column_round` | 7 on 3 | Sunstone Crag 4, Jade Sanctum 2, Serpent Gorge 1 | 0.82 × 5 × 0.82 | 0.8, 1, 1.3 | concrete, 7 boxes | – | a round column on a panelled base, its shaft in drums, a square cap | `kit.garden.column_round` | `kit.hall.column_short` is 1.6 m (on `wip/kit-supply-20261228`) |
| Buttress, `rn_buttress` | 6 on 1 | Sunstone Crag 6 | 0.96 × 5 × 0.79 | 1.1 | concrete, 7 boxes | – | an eight-sided pier with a corbel at its head toward −x; it carries a wall above | `kit.garden.buttress` | none |
| Stone Pillar, `stone_pillar` | 6 on 1 | Sunstone Crag 6 | 3.46 × 3.5 × 2.4 | 1.1 | stone, 1 box | – | **no pillar, whatever its name says: a rock spire with ledges round its foot** | `kit.garden.rock_spire` | the rocks of `env.*` are boulders, none so slim |
| Timber Support, `wood_support` | 6 on 3 | Hollowmere Manor 3, Eagle Spires 2, Primeval Park 1 | 3.48 × 3.2 × 0.76 | 1, 1.4 | wood, 13 boxes | 120 health | two posts, a beam and two braces, as in a mine | `kit.garden.timber_support` | `kit.hull.truss` is steel |

![the eight old ones, each from three sides](2026-12-28-garden-ruins/old.jpg)

**What a swap must keep:**

- **Shots:** each new piece takes the old one's bullet class (the owner's rule for swaps is "Retain current penetration"). The signpost stops rounds like concrete today, by the guess for a piece without a surface of its own; ours does too, but sounds and splinters like wood.
- **Bots' ground:** what stands on the floor keeps its footprint: the plinths, the column's base, the pier's foot, the posts of the timber support with the free way between them (2.5 m), the wall's length. The signpost's boards stop people and shots now, as they look: the old one's single box was half as wide as its boards.
- **The gap in the broken wall:** one shoots and looks through it 2.1 m up; ours has it in the same place.
- **The rock spire** collides as two boxes, a step 0.7 m high to stand on and a core nobody climbs; ours keeps both and adds the low ledge round the foot.
- **Both statues** are what an organic shape asks: they are carved in broad planes.

## 3. The rest of the ruins pack

| Old piece | Placed | Where most | Size (w × h × d, m) |
|---|---|---|---|
| Ruined Wall, `rn_wall` | 4 on 1 | Sunstone Crag 4 | 4 × 4 × 0.57 |
| Half Wall, `rn_wall_half` | 3 on 2 | Sunstone Crag 2, Serpent Gorge 1 | 1 × 2 × 0.28 |
| Holed Wall, `rn_wall_hole` | 2 on 1 | Sunstone Crag 2 | 4 × 4 × 0.57 |
| Ivy Arch Wall, `rn_wall_arch_ivy` | 3 on 2 | Sunstone Crag 2, Serpent Gorge 1 | 4.01 × 4 × 0.32 |
| Round Arch, `rn_arch_round` | 3 on 2 | Sunstone Crag 2, Serpent Gorge 1 | 4.38 × 5 × 0.69 |
| Old Bookcase, `rn_bookcase` | 9 on 5 | Capitol Mall 2, Hollowmere Manor 2, Neon Galleria 2, Serpent Gorge 2 and 1 more | 1.72 × 2.2 × 0.55 |
| Horse Statue, `dg_statue_horse` | 2 on 2 | Capitol Mall 1, Hollowmere Manor 1 | 0.71 × 2.4 × 1.39 |

The four wall pieces and the arch belong to the broken wall: the same blocks, the same maps. They are drawn with it (the lead's word, 28 December). Bookcase and horse stay open.
The "Ivy Arch Wall" shows no ivy, in the palette or on a map: pale patches where leaves should be. Ours is a plain wall with an arch.

## 4. The 13 pieces

Drawn in code (`tools/content/kit/garden.mjs`); nothing bought, downloaded or generated. Each has the size and the front of the old one, three looks and three levels of detail. No middle level has more triangles than the old piece has at any distance.

| Ours | In place of | Placed | Looks | Shots meet | Breaks | Triangles near / middle / far | The old piece, at any distance |
|---|---|---:|---|---|---|---|---:|
| Statue of a Rearing Stag, `kit.garden.statue_stag` | `rn_statue_stag` | 16 | dark, grey, pale | concrete | – | 1,072 / 558 / 168 | 4,042 |
| Statue of a Sitting Fox, `kit.garden.statue_fox` | `rn_statue_fox` | 11 | dark, grey, pale | concrete | – | 908 / 488 / 196 | 2,152 |
| Broken Wall of Large Blocks, `kit.garden.wall_broken` | `rn_wall_broken` | 11 | dark, grey, sand | concrete | – | 524 / 190 / 68 | 976 |
| Signpost with Two Arrows, `kit.garden.signpost` | `signpost` | 8 | oak, grey, white | concrete, sounds like wood | 25 health | 144 / 44 / 24 | 44 |
| Tall Round Column, `kit.garden.column_round` | `rn_column_round` | 7 | dark, grey, sand | concrete | – | 1,164 / 180 / 106 | 1,010 |
| Wall Pier with a Corbel, `kit.garden.buttress` | `rn_buttress` | 6 | dark, grey, sand | concrete | – | 208 / 76 / 40 | 674 |
| Rock Spire, `kit.garden.rock_spire` | `stone_pillar` | 6 | slate, grey, sand | stone | – | 441 / 126 / 84 | 136 |
| Timber Support with Braces, `kit.garden.timber_support` | `wood_support` | 6 | oak, grey, dark | wood | 120 health | 376 / 80 / 72 | 104 |
| Wall of Large Blocks, `kit.garden.wall_whole` | `rn_wall` | 4 | dark, grey, sand | concrete | – | 640 / 224 / 50 | 1,296 |
| Short Wall of Blocks, `kit.garden.wall_half` | `rn_wall_half` | 3 | dark, grey, sand | concrete | – | 344 / 124 / 50 | 632 |
| Wall with a Hole, `kit.garden.wall_hole` | `rn_wall_hole` | 2 | dark, grey, sand | concrete | – | 568 / 212 / 96 | 912 |
| Block Wall with an Arch, `kit.garden.wall_arched` | `rn_wall_arch_ivy` | 3 | dark, grey, sand | concrete | – | 984 / 384 / 148 | 2,602 |
| Round Arch on Piers, `kit.garden.arch_round` | `rn_arch_round` | 3 | dark, grey, sand | concrete | – | 908 / 360 / 136 | 2,956 |

## 5. The same cover, the same steps

`tools/content/compare-pieces.mts --pairs … --table`, by the game's own rules, first look of each (all looks have the same boxes). Under "people" a plus is ground that is taken now and was free; under "bots' ground" a plus is ground they gain.

| old piece | ours | boxes | ground it takes | people | bots' ground | sight | shots | worst side | gaps | material | submachine gun | rifle | precision rifle | over a limit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| rn statue stag | `kit.garden.statue_stag` | 13 → 10 | 2.71 | −0.16 +0.03 | −0.08 +0.36 | −12.8 +4.2 | −13.2 +14.6 | 19.7 | 0.01 | concrete | 1.07 → 1.11 | 0.87 → 0.87 | 0.43 → 0.52 | ground, bots' ground, shots, gap |
| rn statue fox | `kit.garden.statue_fox` | 5 → 7 | 2.52 | −0.21 +0 | −0 +0.6 | −12.9 +1.9 | −9.2 +11.3 | 14 | 0.01 | concrete | 1.15 → 1.19 | 0.99 → 1.02 | 0.54 → 0.63 | ground, bots' ground, gap |
| rn wall broken | `kit.garden.wall_broken` | 6 → 5 | 6.67 | same | same | −0.7 +0 | −1 +3.9 | 9.3 | 0 | concrete | 8.92 → 9.18 | 8.69 → 8.86 | 7.76 → 8.07 | – |
| signpost | `kit.garden.signpost` | 1 → 2 | 1.13 | −0.02 +0.34 | −0.72 +0 | −29.1 +25.4 | −8.5 +33.7 | 12.8 | 0.01 | concrete | 0.48 → 0.42 | 0.18 → 0.12 | 0.08 → 0.02 | ground, bots' ground, gap, rifle |
| rn column round | `kit.garden.column_round` | 7 → 11 | 2.46 | same | same | −8.8 +0.8 | −5.3 +1.7 | 6 | 0.01 | concrete | 3.21 → 3.11 | 3.04 → 2.96 | 2.2 → 2.1 | gap |
| rn buttress | `kit.garden.buttress` | 7 → 11 | 2.05 | −0.26 +0 | −0.28 +0.64 | −15.6 +0.4 | −2.9 +0.9 | 12.6 | 0.03 | concrete | 3.39 → 3.33 | 3.13 → 3.12 | 2.31 → 2.39 | ground, bots' ground, gap |
| stone pillar | `kit.garden.rock_spire` | 2 → 3 | 10.43 | same | same | −0 +2.5 | −8.3 +27.2 | 16.3 | 0.48 | stone | 4.57 → 5.44 | 4.49 → 5.3 | 4.29 → 5.01 | gap, rifle |
| wood support | `kit.garden.timber_support` | 13 → 11 | 3.93 | −1.28 +0 | −0.04 +1.68 | −11.8 +0.2 | −7.1 +4.3 | 10.1 | 0.02 | wood | 2.49 → 2.63 | 0.13 → 0.14 | 0.1 → 0.11 | ground, bots' ground, gap |
| rn wall | `kit.garden.wall_whole` | 1 → 1 | 6.32 | same | same | same | −0.4 +0.8 | 6 | 0 | concrete | 11.05 → 11.08 | 10.87 → 10.82 | 10.06 → 10.14 | – |
| rn wall half | `kit.garden.wall_half` | 1 → 1 | 1.75 | same | same | same | −5.2 +0.3 | 13.4 | 0 | concrete | 1.48 → 1.44 | 1.36 → 1.31 | 0.22 → 0.2 | – |
| rn wall hole | `kit.garden.wall_hole` | 10 → 10 | 6.32 | same | same | −0.1 +0.2 | −0.9 +2 | 6.5 | 0 | concrete | 8.85 → 8.95 | 8.52 → 8.49 | 7.33 → 7.41 | – |
| rn wall arch ivy | `kit.garden.wall_arched` | 9 → 15 | 2.88 | −0.26 +0.05 | −0 +0.8 | −10.2 +1 | −7 +0.8 | 10.8 | 0.01 | concrete | 4.92 → 4.62 | 4.44 → 4.15 | 0.75 → 0.63 | ground, bots' ground, gap |
| rn arch round | `kit.garden.arch_round` | 30 → 25 | 3.69 | −0.38 +0.01 | same | −12.1 +0.2 | −4.8 +4.2 | 6.7 | 0 | concrete | 6.79 → 6.85 | 6.21 → 6.32 | 4.13 → 4.88 | ground |

**What needs a word before a swap:**

- **Signpost:** the only one that takes more ground: 0.34 m² for people, 0.72 m² for bots, because its boards stop them. A third more shots strike it; behind its slimmer post a rifle's round is stopped on 0.12 m² (was 0.18).
- **Rock spire:** the same ground. It is broader above the ledges, so a rifle's round is stopped on 5.3 m² (was 4.5). It stands on Sunstone Crag only.
- **Timber support:** its braces sit higher, so people get 1.28 m² of ground back and bots 1.68 m².
- **Stag and fox:** another animal in another pose: a tenth of the shots strike or miss at other places. The cover behind the plinth is the same.
- **Wall pier, arches:** their boxes follow what is drawn, 0.26 to 0.38 m² of ground come free at their feet.
- **The five walls** are within a few percent; whole wall, short wall and the wall with a hole stay inside every limit, the broken wall too.

**What the boxes hold.** `node tools/content/outside-boxes.mjs garden`: at most 7.2 % of what is drawn lies outside them (the rock's edges).

## 6. No sun through the pieces, no slits

`docs/coordination/2026-12-27-camp-kit/leaks.mjs`, cm² on average over 24 directions of the sun.

| Piece | Average | Worst direction |
|---|---:|---:|
| `kit.garden.statue_stag` | 81 | 133 |
| `kit.garden.statue_fox` | 82 | 127 |
| `kit.garden.wall_broken` | 64 | 121 |
| `kit.garden.signpost` | 9 | 21 |
| `kit.garden.column_round` | 207 | 272 |
| `kit.garden.buttress` | 63 | 132 |
| `kit.garden.rock_spire` | 47 | 67 |
| `kit.garden.timber_support` | 28 | 126 |
| `kit.garden.wall_whole` | 82 | 185 |
| `kit.garden.wall_half` | 19 | 88 |
| `kit.garden.wall_hole` | 83 | 139 |
| `kit.garden.wall_arched` | 163 | 318 |
| `kit.garden.arch_round` | 113 | 190 |

At first bright arcs lay in the shadows of the column (421 cm²), the plinths and the walls' ends. They have a plain core inside now, on the near level only. What is left lies at a plinth's foot, where the light lands under the piece itself, at the shadow's rim and between legs.
On the way two more faults came out and are mended: slits between the courses beside the holes, and hairlines on the far level.

## 7. The pictures

In every picture from the front the old piece stands at the left, from behind at the right. The levels are taken from one spot, to compare them: they were forced in my picture studio, not in the game. The 25 m pictures are cut out of a screen of 1080 lines, so the pieces are as small there as in play.

![Near, front and back, High](2026-12-28-garden-ruins/near.jpg)

![From 8 m and from 25 m at eye height, High](2026-12-28-garden-ruins/far.jpg)

![Every level of detail, High and Low, first seven](2026-12-28-garden-ruins/levels-1.jpg)

![Every level of detail, High and Low, the other six](2026-12-28-garden-ruins/levels-2.jpg)

## 8. What was checked

- The kit's tests (budgets, sizes, closed shapes), the boxes' test and the shared kit test: 137 pass.
- Not tried: a match, a phone, the pieces on a map. No old id points at them, so no map changes.
