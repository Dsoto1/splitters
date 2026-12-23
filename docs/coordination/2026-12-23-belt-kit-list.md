# The rocks and logs past the border: kit list (core-feel, 23 Dec 2026, 07:31 UTC)

Nothing built, nothing rendered. Counted headless with the game's own `buildBelt` on 074c5b079, a stand-in model library, on
the map files without the retired ones (`map/retired.ts`) and the coverage map.

**No new model is needed.** Every old rock and log has one of ours, already in the game (`env.rock.*`, `env.deadwood.log`), and
the belt already draws plants of that family from the same place in the code (`EnvScatter`), so the change is in the lists `BELTS` and
`THEME_BELTS` in `backdrop.ts`, and in how much each kind is scaled.

**24 maps, 3,661 copies.** Most: Sandfall Colosseum 405, Bunker Cross 355, Atomic Court 344, Whiteout Station 287, Sandgate 211,
Step Temple 197, Sunken Kingdom 196, Sunstone Crag 187, Qasr Medina 183, Jungle Steps 180, St. Jasper's 150.

| Old piece (height, triangles) | Maps | Copies | Ours (height) | Fit |
|---|---|---|---|---|
| `rock_large` (1.4 m, 104) | 22 | 1,292 | `env.rock.boulder_round` (1.4 m), every second one `boulder_angular` (1.7 m) | same size; built for it |
| `rocks_tall` (2.4 m, 364) | 8 | 633 | `env.rock.outcrop` (2.4 m) | same size; built for it |
| `debris` (0.3 m, 240) | 7 | 482 | `env.rock.pebbles` (0.32 m), grey or sand | 1.2 m wide, as the old one is 1.0 |
| `rock_flat` (0.4 m, 274) | 8 | 460 | `env.rock.slab` (0.4 m) | same size; built for it |
| `log_big` (1.0 m, 96) | 11 | 422 | `env.deadwood.log` (0.6 m, 2.2 m long) | at 1.1 times the old length matches (2.4 m) but it is slimmer |
| `rock_spire_tall` (4.0 m, 172) | 4 | 188 | desert: `env.rock.sandstone_spires` (8 m) at half size; mountains (4 copies): `boulder_shard` at 1.7 | to be looked at |
| `cliff` (4.0 m, 12) | 2 | 105 | `env.rock.boulder_shard` (2.4 m) at 1.7, `#snow` on snow | loose blocks, not wall panels; to be looked at |
| `cliff_corner` (4.0 m, 12) | 1 | 79 | the same | to be looked at |

**Looks per ground, from variants that are there:** moss in forest and hills, bare elsewhere, sandstone (`env.rock.sandstone`, the shard's
`#sandstone`) in desert, `#snow` for the shard on snow. The boulder, outcrop and slab have no snow look: bare on Whiteout Station.

**What it could cost:** ours have 700, 220 and 60 triangles by distance (the spires 1,397, 503, 160) where most of the old ones have 12 to 364.
Copies grow with distance up to 5.7 times, so the switch distances matter. To be measured before and after on
Sandfall Colosseum (the most copies) and St. Jasper's: frame, draws, triangles, memory.

**Old pieces in the belt that are neither rock nor log, not in this list:** container, container_wide, container_tall, barrier, barrier_high, skip,
tank_car, lightpost, pillar and gravestone_round: 2,773 copies. Some have a relative of ours (`kit.container.shipping`,
`kit.barrier.concrete`, `kit.bin.waste`); they need an owner on lane A's list.

## Built and measured (11:01 UTC): `wip/belt-rocks`

All old rocks, cliffs, debris and logs in the belt are replaced, entry for entry, with the same seeds, places (x, z) and about the same sizes.
Two things beyond the lists and scales, both in `backdrop.ts`: a rock sinks 12 % of its scale (it was 10 cm for all, and large boulders,
which curve in at the foot, perched on slopes), and the rocks draw in 512 m squares like the belt's props (200 m squares gave Sandfall 6 more draws).
Pictures, before left and after right, from spawns and flags: `proto/belt-rocks-looks`, `docs/coordination/2026-12-23-belt-rocks/`.

One reading a view on a software renderer (counts, not frame times), before → after:

| Map | Draws, High | Triangles, High (thousands) | Draws, Low | Triangles, Low (thousands) |
|---|---|---|---|---|
| Sandfall Colosseum | 87 → 97, 103 → 112 | 890 → 854, 700 → 651 | 55 → 59, 45 → 51 | 747 → 710, 569 → 520 |
| St. Jasper's | 206 → 216, 206 → 214 | 267 → 272, 455 → 458 | 70 → 74, 81 → 83 | 143 → 157, 352 → 352 |
| Whiteout Station | 120 → 130, 189 → 198 | 140 → 132, 239 → 230 | 53 → 56, 76 → 73 | 95 → 105, 123 → 122 |
| Step Temple | 359 → 361, 514 → 511 | 785 → 765, 1338 → 1302 | 153 → 164, 283 → 301 | 248 → 282, 695 → 742 |
| Jungle Steps | 263 → 268, 290 → 283 | 864 → 822, 915 → 848 | | |
| Bunker Cross | 673 → 686, 331 → 344 | 914 → 862, 706 → 658 | | |
| Pump Tower | 221 → 250, 190 → 222 | 154 → 128, 182 → 147 | | |

Memory: Sandfall's textures 384.2 → 381.2 MB on High (202.7 → 198.7 on Low), St. Jasper's 681.7 → 683 (467.5 both on Low); geometry within 0.2 MB on both.

Detail levels switch at a fixed distance whatever the copy's size (boulders 30 and 80 m, outcrop 40 and 100 m, spires 50 and 130 m; Low 0.6 of
that), so large far rocks show their 60-triangle level: they read as angular rock, no fault seen in the still pictures. The switch in motion was not watched.

**For the material's owner, on main today for every rock of ours:**
- On Low, rocks are about three times too dark. `envMaterials.ts`: the plugin of Medium and High brightens the rock picture by `ROCK_GAIN` (3.1), and
  Low uses the picture without it. With `albedoColor` at 3.1 on Low they are stone grey again (`low-gain.jpg`, set in the page only).
- The rock picture repeats every 2.6 m, which shows as dark spots on large rocks (`close.jpg`, the red spires).

## Two short checks on the belt (core-feel, 11:36 UTC 12-23; `wip/belt-rocks` 91b60b54b, no code changed)

**1. The change of detail doesn't jump.** St. Jasper's, the largest rocks, each pair drawn from one spot with only the
detail level changed (`2026-12-23-belt-rocks/detail-change.jpg`; top High at 73 m, bottom Low at 16 m; left the coarser
level, right the finer). At 73 m the moss line on top moves a little and the outline stays; at 16 m on Low no difference
to see. 1.5 % and 0.4 % of the cropped picture's points change by more than 12 of 255. Not seen well: High near 30 m and
Low near 45 m, where trees and a wall stood in front of the rock the script had picked. They are still pictures of both states, not
a run past the rock.

**2. Pump Tower's extra draws are rock shadows.** On High, view a: 251 draws, of them 31 rock draws into the shadow maps
(shard 7, outcrop 8, slab 8, round 8) and 11 on the screen. View b: 220, of them 26 shadow and 9 screen draws. With the
rocks out of the shadow lists: **218 and 198** (before the belt change 221 and 190). St. Jasper's view a: 210 against
216 (before 206). The old belt cast no shadows at all (`backdrop.ts`: "the backdrop casts none"); the new rocks cast
because they go through the environment renderer, whose near levels cast by default.
Looks without the rock shadows: view a of both maps has no difference I can see (0.07 % and 0.35 % of points brighter by
more than 12, as many darker: moving grass and noise). View b of Pump Tower can't be compared by number, a fighter stood in the
picture; the rocks in it look alike. **Recommended: the belt's rocks cast no shadows, the old rule**, a few lines (an option
on the environment renderer, set by the belt). Not built; waits for the lead's word. Low sun (evening) not looked at.
