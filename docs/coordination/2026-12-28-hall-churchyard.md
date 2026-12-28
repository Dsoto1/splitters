# Hall and churchyard: what dungeons, manors, markets and graveyards still take from the old packs

28 December 2026, lane A, St. Jasper's helper session, on `wip/kit-supply-20261228` (after the supplies). For *Kenney and Quaternius out of the game*: torches, stones, coffins, casks and benches from the Kenney kits and the Quaternius dungeon, ruins and medieval packs.

**In short:** 21 kinds looked at. **For 3 of them (141 placements) a piece of ours is there already. 18 kinds (352 placements) get one now,** as `kit.hall.*`: pieces only, no alias, no map.

Counted on the maps as the game opens them, set pieces included.

## 1. Ours is there

| Old piece | Placed | Where most | Size (w × h × d, m) | Ours | Word |
|---|---|---|---|---|---|
| Double Lamp Post, `lightpost_double` | 42 on 5 | Riot Junction 24, Diamond Park 8, Flatpack Depot 4, Ironhold Prison 4 and 1 more | 0.49 × 3 × 1.72 | `kit.lamp.post_double` | the same size; built for it (lamp page, step 92 of the campus) |
| Lamp Post, `lightpost` | 90 on 17 | Norman Shores 14, Underdrain 10, Maple Court 8, Dockside Depot 6 and 13 more | 0.49 × 3 × 1.1 | `kit.lamp.post` | the same size; built for it |
| Coffin, `coffin` | 9 on 5 | Hollowmere Manor 4, Sunstone Crag 2, Citadel 1, Dustwater 1 and 1 more | 1.06 × 0.6 × 1.55 | `kit.tomb.coffin` | the same size; built for it (camp page) |

## 2. To build

| Old piece | Placed | Where most | Size (w × h × d, m) | Collides as | Breaks | What it is | New | What of ours is near it |
|---|---|---|---|---|---|---|---|---|
| Wall Torch, `dg_wall_torch` | 64 on 3 | Jade Sanctum 27, Underdrain 25, Hollowmere Manor 12 | 0.19 × 0.8 × 0.3 | walked through | – | a burning torch in a bracket on the wall | `kit.hall.wall_torch` | `kit.supply.torch` stands on the ground |
| Stone Bench, `graveyard_bench` | 31 on 4 | Capitol Mall 18, Serpent Gorge 5, Hollowmere Manor 4, Serene City 4 | 1.56 × 1.02 × 0.88 | concrete, 9 boxes | 80 health | **planks on two stone legs, with a back; no stone bench, whatever its name says** | `kit.hall.bench_backed` | `kit.seat.bench_stone` has no back |
| Broken Column, `rn_column_broken` | 30 on 5 | Hollowmere Manor 10, Sunstone Crag 10, Jade Sanctum 6, Pharaohs Reach 2 and 1 more | 0.43 × 1.6 × 0.43 | concrete, 1 box | – | **a whole small column, nothing broken** | `kit.hall.column_short` | none |
| Hay Bale, `hay_bale` | 23 on 5 | Backwoods 15, Dustwater 4, Market Town 2, Citadel 1 and 1 more | 1.37 × 0.8 × 0.91 | concrete, 1 box | 30 health | a bale of hay | `kit.hall.hay_bale` | none |
| Cross Gravestone, `gravestone_cross` | 23 on 5 | Hollowmere Manor 13, Dustwater 6, Gallows Yard 2, Citadel 1 and 1 more | 0.59 × 1.2 × 0.43 | stone, 2 boxes | – | a small cross on a shaft with a sunk panel | `kit.hall.cross_stone` | `kit.monument.headstones` is a row of three, 4.2 m wide |
| Dungeon Barrel, `dg_barrel` | 18 on 9 | Cinder Foundry 4, Concrete Annex 4, Hollowmere Manor 2, Jade Sanctum 2 and 5 more | 0.85 × 1.1 × 0.84 | thin metal, 2 boxes | 40 health | a tall slim barrel | `kit.hall.cask_tall` | `kit.vessel.barrel` is lower and wider |
| Gnarled Tree, `rn_dead_tree` | 17 on 4 | Hollowmere Manor 6, Dead Reel 5, Gallows Yard 5, Ravenscroft Hall 1 | 2.36 × 5 × 1.47 | heavy wood, 3 boxes | – | a bare forked tree | `kit.hall.bare_tree` | none |
| Fire Basket, `fire_basket` | 16 on 4 | Riot Junction 7, Cinder Foundry 6, Primeval Park 2, Serene City 1 | 2.98 × 1.2 × 2.98 | concrete, 23 boxes | 30 health, blast 3 m | a wide bowl with a fire | `kit.hall.fire_bowl` | none; it keeps the game's brazier flame |
| Pedestal, `dg_pedestal` | 14 on 6 | Capitol Mall 7, Jade Sanctum 3, Hollowmere Manor 1, Serene City 1 and 2 more | 0.98 × 1.1 × 0.98 | concrete, 5 boxes | – | a pedestal of four bundled shafts | `kit.hall.pedestal_cluster` | none of its height |
| Red Banner, `banner_red` | 14 on 3 | Apex Ring 11, Serene City 2, Market Town 1 | 0.18 × 3 × 1.79 | concrete, 1 box | – | a long cloth hung from a bar, along z | `kit.hall.banner_hung` | `kit.wall.banner` hangs on a wall, `kit.camp.banner` is square |
| Stone Pillar, `stone_pillar_town` | 14 on 1 | Backwoods 14 | 0.51 × 3.2 × 0.51 | stone, 1 box | – | an eight-sided pillar | `kit.hall.pillar_stone` | none |
| Small Table, `dg_table_small` | 13 on 7 | Flatpack Depot 4, Hollowmere Manor 2, Maple Court 2, Norman Shores 2 and 3 more | 1.22 × 0.8 × 1.85 | wood, 9 boxes | – | a table on two trestles | `kit.hall.table_trestle` | `kit.table.dining` is longer |
| Stool, `dungeon_chair` | 12 on 3 | Flatpack Depot 4, Grand Marquee 4, Serene City 4 | 0.81 × 1.12 × 0.88 | wood, 2 boxes | 20 health | **a chair with a back (its name in the menu says Stool)** | `kit.hall.chair_carved` | none so low and wide |
| Broken Gravestone, `gravestone_broken` | 12 on 2 | Hollowmere Manor 11, Ravenscroft Hall 1 | 0.9 × 0.6 × 0.69 | stone, 2 boxes | 40 health | a broken headstone, two lumps before it | `kit.hall.headstone_broken` | none |
| Round Gravestone, `gravestone_round` | 22 on 3 | Hollowmere Manor 17, Dustwater 3, Gallows Yard 2 | 0.7 × 0.9 × 0.39 | stone, 1 box | – | a headstone with a round head and small shoulders | `kit.hall.headstone_round` | `kit.monument.headstones` is a row of three |
| Wall Swords, `dg_sword_mount` | 11 on 6 | Hollowmere Manor 3, Serene City 3, Undergate Transit 2, Jade Sanctum 1 and 2 more | 1.26 × 1 × 0.25 | walked through | – | three swords in a rack on the wall | `kit.hall.sword_rack` | none |
| Old Coffin, `coffin_old` | 9 on 4 | Hollowmere Manor 5, Gallows Yard 2, Ravenscroft Hall 1, Serpent Gorge 1 | 1.72 × 0.6 × 2.51 | concrete, 11 boxes | 30 health | a coffin without its lid | `kit.hall.coffin_open` | `kit.tomb.coffin` is shut and a third smaller |
| Console, `computer` | 16 on 10 | Glasswork Office 4, Ironhold Prison 2, Test Coverage 2, Whiteout Station 2 and 6 more | 0.73 × 1.2 × 0.8 | concrete, 4 boxes | 35 health | a console with a screen; nine of them stand on desks, four scaled to 0.45 | `kit.hall.desk_computer` | `kit.station.desk_terminal` looks too modern there |

**What I found in the old ones:**

- **Hay, the banner's cloth, the bench and the open coffin stop rounds like concrete,** by the guess for a piece without a surface of its own. The owner's rule for swaps is "Retain current penetration", so ours do too; they sound and splinter like wood instead of stone. A bale of hay that stops a rifle is odd: if hay and cloth should let rounds through, that is a change of play for the owner, not for a swap.
- **The banner collides only in its middle half metre.** Ours has the same box, so no way changes at a swap.
- **The fire bowl breaks with a small blast** (3 m, 50 damage). Ours keeps that. The maps place 14 of the 16 at 0.5 to 0.6 of its size.

## 3. The 18 pieces

`kit.hall.*`, drawn in code (`tools/content/kit/hall.mjs`); nothing bought, downloaded or generated. Pieces only: no old id points at them and no map uses them yet. Each has the size and the front of the old one (the desk computer its own size), three looks and three levels of detail. **No middle level has more triangles than the old piece has at any distance.** The near level, up to 25 m, has more in eleven of them: the old ones in question were blocks of 98 to 444 triangles.

| Ours | In place of | Looks | Shots meet | Breaks | Triangles near / middle / far | The old piece, at any distance |
|---|---|---|---|---|---|---:|
| Torch in a Wall Bracket, `kit.hall.wall_torch` | `dg_wall_torch` | black, rust, brass | walked through, as before | – | 505 / 112 / 50 | 386 |
| Bench with a Leaning Back, `kit.hall.bench_backed` | `graveyard_bench` | oak, grey, green | concrete, sounds like wood | 80 health | 180 / 80 / 36 | 160 |
| Short Round Column, `kit.hall.column_short` | `rn_column_broken` | grey, sand, dark | concrete | – | 562 / 94 / 34 | 634 |
| Bound Bale of Hay, `kit.hall.hay_bale` | `hay_bale` | fresh, old, green | concrete, sounds like wood | 30 health | 575 / 112 / 16 | 180 |
| Cross on a Stepped Base, `kit.hall.cross_stone` | `gravestone_cross` | grey, sand, dark | stone | – | 147 / 92 / 50 | 222 |
| Tall Cask, `kit.hall.cask_tall` | `dg_barrel` | brown, oak, grey | thin metal, sounds like wood | 40 health | 488 / 132 / 40 | 1,384 |
| Bare Forked Tree, `kit.hall.bare_tree` | `rn_dead_tree` | grey, pale, dark | heavy wood | – | 628 / 98 / 44 | 444 |
| Iron Fire Bowl, `kit.hall.fire_bowl` | `fire_basket` | black, rust, bronze | cast iron | 30 health, blast | 1,046 / 182 / 100 | 196 |
| Pedestal of Bundled Shafts, `kit.hall.pedestal_cluster` | `dg_pedestal` | grey, sand, white | concrete | – | 1,008 / 220 / 84 | 1,844 |
| Long Hanging Banner, `kit.hall.banner_hung` | `banner_red` | red, blue, green | concrete, sounds like wood | – | 460 / 70 / 34 | 98 |
| Eight-sided Stone Pillar, `kit.hall.pillar_stone` | `stone_pillar_town` | grey, sand, dark | stone | – | 294 / 118 / 38 | 124 |
| Trestle Table, `kit.hall.table_trestle` | `dg_table_small` | brown, oak, grey | wood | – | 376 / 106 / 66 | 804 |
| Low Carved Chair, `kit.hall.chair_carved` | `dungeon_chair` | oak, brown, red | wood | 20 health | 252 / 104 / 72 | 208 |
| Stump of a Headstone, `kit.hall.headstone_broken` | `gravestone_broken` | grey, sand, dark | stone | 40 health | 98 / 58 / 52 | 134 |
| Swords in a Wall Rack, `kit.hall.sword_rack` | `dg_sword_mount` | brown, oak, black | walked through, as before | – | 552 / 258 / 118 | 2,382 |
| Open Coffin, `kit.hall.coffin_open` | `coffin_old` | brown, grey, pale | concrete, sounds like wood | 30 health | 410 / 88 / 42 | 216 |
| Desk Computer, `kit.hall.desk_computer` | `computer` | beige, black, grey | concrete | 35 health | 400 / 90 / 58 | 140 |
| Round-headed Headstone, `kit.hall.headstone_round` | `gravestone_round` | grey, sand, dark | stone | – | 193 / 48 / 32 | 178 |

- **Wall torch and fire bowl** have small flames of their own that stand still and glow at night by the `panes` way, like the supplies' torch and camp fire. On High and Medium the game's flame burns round them, as with the old ones; on Low their own are all one sees. No new effect. The bowl's flame starts on the coals now: at the old piece's height it showed under our open bowl.
- **The torch's game flame is a little larger than the old one's** (0.44, was 0.34), so that it covers our own solid flame.
- **The desk computer** is as large as a real one (0.51 × 0.46 × 0.52 m) and stands on a desk at scale 1. It is no swap for the standing consoles: seven of the sixteen stand on the floor and have `kit.station.*`.
- **No lettering, no numbers, no emblems.** The stones are blank, the banners plain, the computer's screen shows plain bars.

## 4. The same cover, the same steps

`tools/content/compare-pieces.mts --pairs … --table`, by the game's own rules, first look of each (all looks have the same boxes). Wall torch and sword rack collide with nobody, like the old ones, so they aren't in the table. The desk computer isn't either: it has another size.

| old piece | ours | boxes | ground it takes | people | bots' ground | sight | shots | worst side | gaps | material | submachine gun | rifle | precision rifle | over a limit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| graveyard bench | `kit.hall.bench_backed` | 9 → 4 | 3.73 | −0.12 +0 | same | −11.7 +2.3 | −17 +17.1 | 32.2 | 0.08 | concrete | 0.86 → 0.82 | 0.42 → 0.49 | 0.16 → 0.2 | ground, shots, worst side, gap, rifle |
| rn column broken | `kit.hall.column_short` | 1 → 1 | 1.34 | same | same | same | −13.2 +3.2 | 16.4 | 0.01 | concrete | 0.58 → 0.54 | 0.49 → 0.42 | 0.05 → 0.08 | shots, gap, rifle |
| hay bale | `kit.hall.hay_bale` | 1 → 1 | 3.53 | same | same | same | −6.3 +1.4 | 9.3 | 0 | concrete | 1.08 → 1.04 | 0.99 → 0.99 | 0.82 → 0.85 | – |
| gravestone cross | `kit.hall.cross_stone` | 2 → 5 | 1.01 | −0 +0.02 | same | −17.9 +0.5 | −4.5 +8.2 | 9 | 0 | stone | 0.34 → 0.33 | 0.2 → 0.22 | 0.04 → 0.05 | – |
| dg barrel | `kit.hall.cask_tall` | 2 → 2 | 2.42 | same | same | −0 +0.1 | −0.1 +6 | 0.8 | 0 | thin metal | 0.84 → 0.86 | 0.78 → 0.83 | 0.41 → 0.5 | – |
| rn dead tree | `kit.hall.bare_tree` | 3 → 3 | 1.64 | −0.01 +0.01 | same | −29.3 +2.1 | −15.4 +10 | 18.9 | 0.06 | heavy wood | 1.48 → 1.41 | 1.34 → 1.24 | 0.55 → 0.09 | shots, gap |
| fire basket | `kit.hall.fire_bowl` | 23 → 12 | 10.95 | −0.04 +0.58 | −0.72 +0 | −10.9 +6.7 | −24.2 +3.4 | 35.2 | 0.3 | concrete → **energy** | 2.57 → 2.08 | 2.43 → 2.08 | 2.09 → 2.08 | ground, bots' ground, shots, worst side, gap, material |
| dg pedestal | `kit.hall.pedestal_cluster` | 5 → 3 | 2.89 | −0.22 +0 | −0 +0.48 | −3 +3 | −8.2 +1 | 9.6 | 0 | concrete | 0.94 → 0.86 | 0.89 → 0.84 | 0.75 → 0.68 | ground, bots' ground |
| banner red | `kit.hall.banner_hung` | 1 → 1 | 1.12 | same | same | same | −4.7 +6.6 | 45 | 0 | concrete | 0.91 → 0.81 | 0.9 → 0.77 | 0.87 → 0.77 | worst side |
| stone pillar town | `kit.hall.pillar_stone` | 1 → 1 | 1.57 | same | same | same | −9 +4.8 | 21.5 | 0.01 | stone | 1.43 → 1.34 | 1.23 → 1.22 | 0.32 → 0.24 | gap |
| dg table small | `kit.hall.table_trestle` | 9 → 8 | 5.18 | same | same | −22.2 +0.4 | −7.3 +22 | 24.4 | 0 | wood | 0.12 → 0.12 | 0.05 → 0.07 | 0.05 → 0.07 | rifle |
| dungeon chair | `kit.hall.chair_carved` | 2 → 3 | 2.56 | −0.04 +0.01 | −0.32 +0 | −11.7 +0.6 | −21.9 +7.7 | 55.5 | 0.14 | wood | 0.45 → 0.22 | 0.01 → 0.02 | 0.01 → 0.02 | bots' ground, shots, worst side, gap, rifle |
| gravestone broken | `kit.hall.headstone_broken` | 2 → 4 | 1.89 | −0.43 +0 | −0 +0.44 | −21.6 +0.3 | −5.1 +8.5 | 8.9 | 0 | stone | 0.31 → 0.32 | 0.25 → 0.25 | 0.08 → 0.12 | ground, bots' ground |
| coffin old | `kit.hall.coffin_open` | 11 → 19 | 7.44 | −0.35 +0.04 | −0.52 +0.32 | −2.3 +0.3 | −2.4 +2.4 | 8.1 | 0.01 | concrete | 1.29 → 1.29 | 1.22 → 0.87 | 0.98 → 0.77 | ground, bots' ground, gap, rifle |
| gravestone round | `kit.hall.headstone_round` | 1 → 3 | 1.62 | −0.28 +0 | same | −24.5 +0 | −8.2 +2.8 | 25.6 | 0.01 | stone | 0.43 → 0.4 | 0.27 → 0.3 | 0.06 → 0.07 | ground, worst side, gap |

**What needs a word before a swap:**

- **Hay, bench, banner and open coffin stop rounds like concrete, as the old ones do** (section 2). The banner's cloth has no thickness to a round, so it finds no way out, as in the old one: a rifle's cover is 0.77 m², was 0.9.
- **Fire bowl:** cast iron, was concrete by the guess from its name: no round gets through either. Ours has a real bowl and slimmer lugs, so 24 % fewer shots strike it from the sides that hit the old one's thick ring.
- **Chair:** the old one was cut from blocks, ours from boards: 22 % fewer shots strike it, and a submachine gun's cover halves (0.45 to 0.22 m²). Against a rifle neither is any.
- **Bench:** 17 % of the old shots miss (between boards and legs), as many others hit; about the same cover.
- **Bare tree:** the trunk stands on the old trunk's ground, people and bots walk as before; its boughs are free, as the old one's.
- **Open coffin:** thinner walls than the old block; a rifle's cover 0.87 m², was 1.22.
- **Round headstone:** three boxes that follow its shape, was one block to its full height; a quarter less hides behind its corners.
- **Pedestal, headstones, coffin:** their boxes follow what is drawn, so people get 0.2 to 0.4 m² of ground back.
- **Short column and pillar:** a little slimmer in the shaft (13 % and 9 % fewer shots).

**What the boxes hold.** `node tools/content/outside-boxes.mjs hall`: within the test's limit, but for the banner (65 %: cloth beside the middle half metre) and the bare tree (39 %: its boughs). Both are free of boxes as the old ones were, and stand in the test's list with that word.

## 5. No sun through the pieces

`docs/coordination/2026-12-27-camp-kit/leaks.mjs`, cm² on average over 24 directions of the sun.

| Piece | Average | Worst direction |
|---|---:|---:|
| `kit.hall.wall_torch` | 11 | 22 |
| `kit.hall.bench_backed` | 126 | 398 |
| `kit.hall.column_short` | 6 | 13 |
| `kit.hall.hay_bale` | 1 | 3 |
| `kit.hall.cross_stone` | 4 | 9 |
| `kit.hall.cask_tall` | 8 | 14 |
| `kit.hall.bare_tree` | 80 | 130 |
| `kit.hall.fire_bowl` | 10 | 34 |
| `kit.hall.pedestal_cluster` | 29 | 36 |
| `kit.hall.banner_hung` | 27 | 64 |
| `kit.hall.pillar_stone` | 23 | 31 |
| `kit.hall.table_trestle` | 31 | 209 |
| `kit.hall.chair_carved` | 0 | 5 |
| `kit.hall.headstone_broken` | 7 | 22 |
| `kit.hall.sword_rack` | 22 | 76 |
| `kit.hall.coffin_open` | 84 | 201 |
| `kit.hall.desk_computer` | 26 | 58 |
| `kit.hall.headstone_round` | 10 | 35 |

The bench's 126 cm² are the gaps between its planks. Pillar and pedestal have a core inside: before it, light arcs lay in their shadows (88 and 90 cm²).

## 6. The pictures

In every picture from the front the old piece stands at the left, from behind at the right. All levels are taken from the same spot, to compare them: they were forced in my picture studio, not in the game. In a match the middle level comes at 20 to 60 m and the far one at 45 to 150 m, by the piece's size on the screen (`propLod.ts`).

- First group (wall torch, bench, short column, hay, cross, tall cask, bare tree, fire bowl, pedestal): [front](2026-12-28-hall-churchyard/sheet-one-front.jpg), [back](2026-12-28-hall-churchyard/sheet-one-back.jpg)
- Second group (banner, pillar, trestle table, chair, round and broken headstone, swords, open coffin, desk computer): [front](2026-12-28-hall-churchyard/sheet-two-front.jpg), [back](2026-12-28-hall-churchyard/sheet-two-back.jpg)

At the far level the banner's cloth ends 10 cm under its bar; it shows past 55 m only, a pixel or two.

![First group](2026-12-28-hall-churchyard/sheet-one-front.jpg)

![Second group](2026-12-28-hall-churchyard/sheet-two-front.jpg)

![Torch and bowl with the game's flame](2026-12-28-hall-churchyard/fires.jpg)

## 7. What was checked

- The kit's tests (sizes, budgets, three levels each lighter than the last, own seeds, flames lit at every level, no two faces of different colour in one plane, no two layers closer than the depth buffer tells apart), the box test, the surface tests, MapMaker's palette, the retired pieces and all content tests: 560 tests in 63 files, all pass; one more, a character test this branch does not touch, skips itself. Typecheck passes too.
- `pnpm content:rebuild` and the content check after it: OK, on 27a973408 (with `wip/next14-20261228` at 3f765ef36).
- Section 4's table and section 5's leaks on the final shapes.
- The palette pictures in MapMaker, all 18 looked at.

**Not tried:** the whole unit suite and the browser flows (GitHub's check, when the lead sends it), a match (the supplies' torch and camp fire stood in one, with the same kind of flame), a phone, a real graphics card, the pieces on a map.
