# Garden and ruins: statues, broken walls and columns that still come from the old packs

28 December 2026, lane A, St. Jasper's helper session, on `wip/kit-garden-20261228`. For *Kenney and Quaternius out of the game*.

**In short:** 12 kinds looked at. **For 4 of them (119 placements) a piece of ours is there already. 8 kinds (71 placements) get one,** as `kit.garden.*`: pieces only, no alias, no map.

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
| Broken Wall, `rn_wall_broken` | 11 on 4 | Sunstone Crag 6, Shingle Point 3, Jade Sanctum 1, Serpent Gorge 1 | 4.09 × 4 × 0.59 | 0.8, 1, 1.2 | concrete, 6 boxes | – | three courses of large blocks and a stepped heap of single ones on them, two gaps one can shoot through | `kit.garden.wall_broken` | `kit.wall.stone_broken` is a low garden wall, 1.3 m high |
| Signpost, `signpost` | 8 on 6 | Atomic Court 2, Dustwater 2, Crossroads 1, Primeval Park 1 and 2 more | 0.93 × 2 × 0.19 | 1 | concrete, 1 box | 25 health | a post, two blank boards cut to arrows, one each way | `kit.garden.signpost` | none; `kit.sign.*` are road signs |
| Round Column, `rn_column_round` | 7 on 3 | Sunstone Crag 4, Jade Sanctum 2, Serpent Gorge 1 | 0.82 × 5 × 0.82 | 0.8, 1, 1.3 | concrete, 7 boxes | – | a round column on a panelled base, its shaft in drums, a square cap | `kit.garden.column_round` | `kit.hall.column_short` is 1.6 m (on `wip/kit-supply-20261228`) |
| Buttress, `rn_buttress` | 6 on 1 | Sunstone Crag 6 | 0.96 × 5 × 0.79 | 1.1 | concrete, 7 boxes | – | an eight-sided pier with a corbel at its head toward −x; it carries a wall above | `kit.garden.buttress` | none |
| Stone Pillar, `stone_pillar` | 6 on 1 | Sunstone Crag 6 | 3.46 × 3.5 × 2.4 | 1.1 | stone, 1 box | – | **no pillar, whatever its name says: a rock spire with ledges round its foot** | `kit.garden.rock_spire` | the rocks of `env.*` are boulders, none so slim |
| Timber Support, `wood_support` | 6 on 3 | Hollowmere Manor 3, Eagle Spires 2, Primeval Park 1 | 3.48 × 3.2 × 0.76 | 1, 1.4 | wood, 13 boxes | 120 health | two posts, a beam and two braces, as in a mine | `kit.garden.timber_support` | `kit.hull.truss` is steel |

![the eight old ones, each from three sides](2026-12-28-garden-ruins/old.jpg)

**What a swap must keep:**

- **Shots:** each new piece takes the old one's bullet class (the owner's rule for swaps is "Retain current penetration"). The signpost stops rounds like concrete today, by the guess for a piece without a surface of its own; ours does too, but sounds and splinters like wood.
- **Bots' ground:** what stands on the floor keeps its footprint: the plinths, the column's base, the pier's foot, the posts of the timber support with the free way between them (2.4 m), the wall's length. The signpost keeps its narrow box, its boards are walked through.
- **Gaps in the broken wall:** one shoots and looks through the two holes 2.1 m up; ours has them in the same places.
- **The rock spire** collides as one box as large as itself, so nobody steps on its ledges; ours keeps that box.
- **Both statues** are what an organic shape asks: I try them carved in broad planes, and leave them out if they don't read at 8 m.

## 3. The rest of the ruins pack, not claimed

| Old piece | Placed | Where most | Size (w × h × d, m) |
|---|---|---|---|
| Ruined Wall, `rn_wall` | 4 on 1 | Sunstone Crag 4 | 4 × 4 × 0.57 |
| Half Wall, `rn_wall_half` | 3 on 2 | Sunstone Crag 2, Serpent Gorge 1 | 1 × 2 × 0.28 |
| Holed Wall, `rn_wall_hole` | 2 on 1 | Sunstone Crag 2 | 4 × 4 × 0.57 |
| Ivy Arch Wall, `rn_wall_arch_ivy` | 3 on 2 | Sunstone Crag 2, Serpent Gorge 1 | 4.01 × 4 × 0.32 |
| Round Arch, `rn_arch_round` | 3 on 2 | Sunstone Crag 2, Serpent Gorge 1 | 4.38 × 5 × 0.69 |
| Old Bookcase, `rn_bookcase` | 9 on 5 | Capitol Mall 2, Hollowmere Manor 2, Neon Galleria 2, Serpent Gorge 2 and 1 more | 1.72 × 2.2 × 0.55 |
| Horse Statue, `dg_statue_horse` | 2 on 2 | Capitol Mall 1, Hollowmere Manor 1 | 0.71 × 2.4 × 1.39 |

The four wall pieces and the arch belong to the broken wall: the same blocks, the same maps. They can be drawn with it at little cost.
