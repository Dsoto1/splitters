# Home interiors of our own

28 December 2026, lane A, St. Jasper's helper session. Section 4 of [the old packs' page](2026-12-23-old-packs-out-of-building.md): what a furnished room lacked. Built in-house in code; nothing bought, downloaded or generated. Pieces only: no old id points at them, no set piece and no map uses them yet.

**In short:** eleven pieces in MapMaker, each in three looks and with two lighter levels for the distance. Each has the size of the old piece it can stand in for, takes the same ground from people and bots, and stops about as many rounds. One thing is for the lead to decide: the palm hides less than the old one did (section 2).

## 1. The pieces

| Ours | In place of (placed today) | Size (w × h × d, m) | Collides as | Looks | Triangles near / middle / far | The old piece, at any distance |
|---|---|---|---|---|---|---:|
| Coat Stand, `kit.home.coat_rack` | `coat_rack` (42 on 11 maps) | 0.638 × 1.8 × 0.638 | walked through, as before | oak; walnut with a hat and a scarf left on it; black iron | 1,104 to 1,452 / 256 to 396 / 58 to 64 | 190 |
| Burning Candles, `kit.home.candles` | `candles` (22 on 7) | 0.382 × 0.3 × 0.4 | walked through, as before | tallow; beeswax; red | 399 / 141 / 84 | 162 |
| Small Fireplace, `kit.home.fireplace` | `hm_fireplace` (32 on 11, and one in the stock Dorm Corner Bay) | 1.776 × 1.4 × 0.633 | 6 boxes, its two sides alike | white with slate; brick with an oak beam; cut stone | 347 to 627 / 62 to 76 / 48 | 360 |
| Large Palm, `kit.home.palm` | `hm_potted_palm` (26 on 6) | 1.933 × 1.6 × 1.996 | walked through, as before | glazed pot; clay pot; woven basket | 1,560 to 1,912 / 519 to 627 / 102 | 492 |
| Crate of Bottles, `kit.home.bottle_crate` | `crate_bottles` (17 on 8) | 0.816 × 0.8 × 0.991 | its box; breaks, as before | wine; ale in a green crate; cordial | 1,286 to 1,388 / 414 to 447 / 50 | 572 |
| Standing Speaker, `kit.home.speaker` | `speaker` (13 on 6) | 0.256 × 1.1 × 0.256 | its box; breaks, as before | walnut; black with yellow cones; white | 378 / 242 / 18 | 228 |
| Round Rug, Plaited, `kit.home.rug_round` | `rug_round` (9 on 4) | 1.84 × 0.02 × 1.84 | nothing, as before | rust; blue; jute | 840 / 420 / 108 | 188 |
| Large Round Rug, `kit.home.rug_round_large` | `hm_rug_round` (3 on 1) | 4.752 × 0.03 × 4.826 | nothing, as before | red; green; grey | 1,064 / 420 / 126 | 128 |
| Long Table, `kit.home.table_long` | `dg_table_long` (11 on 5, and the stock Refectory Bay) | 1.577 × 0.85 × 3.288 | 6 boxes | oak; dark oak; pine on painted trestles | 284 / 152 / 48 | 916 |
| Open Carton, `kit.home.carton_open` | `cardboard_open` (3 on 3) | 0.662 × 0.5 × 0.378 | its box; breaks, as before | packing paper; books; tins | 138 to 476 / 60 to 152 / 28 | 60 |
| First Aid Case, `kit.home.first_aid` | `sv_medkit_case` (5 on 5) | 0.443 × 0.3 × 0.159 | nothing, as before | green; white; orange | 296 to 312 / 130 to 138 / 44 to 48 | 268 |

- **The larger group of candles** (`rn_candles`, 12 on 5 maps) has one of ours already: `kit.tomb.candles`, with the camp and vessel kit.
- **The candles' flames are painted** and stand still. They give no light and never flicker, so *Reduce flashing* has nothing to calm.
- **No red cross:** that emblem is protected. The cross is white, on a green case or a green field.
- **No names or lettering** on the speaker, the bottles, the books or the tins.

**For the swap, later: 17 of the old ones are stuck in a wall today:** five fireplaces (22 cm: four in Hollowmere Manor, one in Ravenscroft Hall), eight bottle crates (15 and 16 cm: Diamond Park, Hollowmere Manor) and four speakers (13 and 3 cm: Dead Reel, Diamond Park). One carton in Pantry Raid stands at four times its size.

## 2. The same cover, the same steps

`tools/content/compare-pieces.mts --pairs docs/coordination/2026-12-28-home-interiors/pairs.json --table`, by the game's own rules. Nobody collides with the coat stand, the candles, the palm, the rugs and the first aid case, nor with the old ones, so they aren't in the table.

| old piece | ours | boxes | ground it takes | people | bots' ground | sight | shots | worst side | gaps | material | submachine gun | rifle | precision rifle | over a limit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| hm fireplace | `kit.home.fireplace` | 6 → 6 | 3.47 | same | same | −0.7 +1.1 | −0.4 +4.4 | 1.5 | 0 | concrete | 1.85 → 1.91 | 1.47 → 1.61 | 1.05 → 1.28 | – |
| hm fireplace | `kit.home.fireplace` 1 | 6 → 6 | 3.47 | same | same | −0.7 +1.1 | −0.6 +4.1 | 6.2 | 0.03 | concrete | 1.85 → 1.82 | 1.47 → 1.55 | 1.05 → 1.31 | gap |
| hm fireplace | `kit.home.fireplace` 2 | 6 → 6 | 3.47 | same | same | −0.7 +1.1 | −0.4 +4.4 | 1.5 | 0 | concrete | 1.85 → 1.91 | 1.47 → 1.61 | 1.05 → 1.28 | – |
| crate bottles | `kit.home.bottle_crate` | 1 → 1 | 2.7 | same | same | same | −3.5 +11.8 | 8.5 | 0.01 | thin wood | 0.35 → 0.46 | 0 → 0 | 0 → 0 | gap |
| crate bottles | `kit.home.bottle_crate` 1 | 1 → 1 | 2.7 | same | same | same | −4.6 +10.9 | 9.4 | 0.01 | thin wood | 0.35 → 0.45 | 0 → 0 | 0 → 0 | gap |
| crate bottles | `kit.home.bottle_crate` 2 | 1 → 1 | 2.7 | same | same | same | −4.1 +10.7 | 9 | 0.01 | thin wood | 0.35 → 0.45 | 0 → 0 | 0 → 0 | gap |
| speaker | `kit.home.speaker` | 1 → 1 | 0.97 | same | same | same | −3.4 +0.7 | 6.4 | 0 | concrete | 0.3 → 0.3 | 0.23 → 0.23 | 0 → 0 | – |
| speaker | `kit.home.speaker` 1 | 1 → 1 | 0.97 | same | same | same | −3.4 +0.7 | 6.4 | 0 | concrete | 0.3 → 0.3 | 0.23 → 0.23 | 0 → 0 | – |
| speaker | `kit.home.speaker` 2 | 1 → 1 | 0.97 | same | same | same | −3.4 +0.7 | 6.4 | 0 | concrete | 0.3 → 0.3 | 0.23 → 0.23 | 0 → 0 | – |
| dg table long | `kit.home.table_long` | 6 → 6 | 9.59 | same | same | −2.7 +2.4 | −8.2 +17.4 | 23.2 | 0.01 | wood | 0.23 → 0.27 | 0.11 → 0.15 | 0.1 → 0.15 | gap, rifle |
| dg table long | `kit.home.table_long` 1 | 6 → 6 | 9.59 | same | same | −2.7 +2.4 | −8.2 +17.4 | 23.2 | 0.01 | wood | 0.23 → 0.27 | 0.11 → 0.15 | 0.1 → 0.15 | gap, rifle |
| cardboard open | `kit.home.carton_open` | 1 → 1 | 1.55 | same | same | same | −4 +0.2 | 11.4 | 0 | thin wood | 0.04 → 0.02 | 0.04 → 0.02 | 0.04 → 0.02 | rifle |
| cardboard open | `kit.home.carton_open` 1 | 1 → 1 | 1.55 | same | same | same | −4 +0.2 | 11.4 | 0 | thin wood | 0.04 → 0.02 | 0.04 → 0.02 | 0.04 → 0.02 | rifle |
| cardboard open | `kit.home.carton_open` 2 | 1 → 1 | 1.55 | same | same | same | −4 +0.2 | 11.4 | 0 | thin wood | 0.04 → 0.02 | 0.04 → 0.02 | 0.04 → 0.02 | rifle |

**Over a limit, and why I would let it stand:**

- **Long table, rifle rounds stopped: 0.15 m² against 0.11.** That is the average over sixteen sides. Most of it comes from the long sides, where a round strikes the edge of our table and flew past the old one.
- **Open carton: 0.02 m² against 0.04.** Rounding, on a piece that stops nearly nothing.
- **Small openings:** 0.03 m² in the brick fireplace, 0.01 m² between the bottles and at the table's end.

Two things came out of measuring by direction, and are mended: my first fireplace had a back 19 cm thick where the old one has 7.5, and concrete stops a rifle's round from 16.4 cm on; my first table had feet thicker than the old one's. Both stopped rounds the old pieces let through.

**One difference the table can't show, for the lead: the palm hides less.** The old palm's pot is 1.27 m wide and 1.21 m high, and a crouching player is 1.2 m high: one can sit behind it unseen (never safe: shots and bots' eyes go through both palms). Ours is a pot of ordinary size, 0.7 m wide and 0.6 m high, and one sees between the stems. I would keep it so, because a pot of the old size leaves the plant looking like a tuft on a barrel; where one of the 26 palms is somebody's hiding place, the swap can put a planter beside it. The other way is a pot as large as the old one.

**What the boxes hold.** A shot counts only on drawn faces inside a piece's boxes. `node tools/content/outside-boxes.mjs home`: 5 % of the fireplace lies outside its boxes (the open firebox with its logs; it was 14 % while its pilasters stood in front of their boxes) and 1 % of the long table. The bottle crate, the speaker and the carton collide as their whole size.

## 3. No sun through the pieces

`docs/coordination/2026-12-27-camp-kit/leaks.mjs`, every look, cm² on average over 24 directions of the sun. The worst look of each is named; where I closed seams, the number before is in brackets.

| Piece | Average | Worst direction |
|---|---:|---:|
| Coat stand | 44 (76) | 121 |
| Candles | 2 | 18 |
| Fireplace | 2 (39) | 14 |
| Palm | 119 (319, in its basket) | 229 |
| Crate of bottles | 14 (20) | 35 |
| Speaker | 0.1 | 1 |
| Round rugs | 0.1 | 1 |
| Long table | 3 | 10 |
| Open carton | 4 (61) | 20 |
| First aid case | 0.6 | 4 |

What is left on the palm and the coat stand is no hole: leaves, stems, hooks and the scarf stand near each other, and their shadows shrink apart.

## 4. The pictures

**First group,** the old piece at the left:

![First group](2026-12-28-home-interiors/sheet-first-group.jpg)

**Second group:**

![Second group](2026-12-28-home-interiors/sheet-second-group.jpg)

[From 15 metres and from above](2026-12-28-home-interiors/sheet-far-above.jpg).

**In rooms:** [ours on the old pieces' spots](2026-12-28-home-interiors/sheet-rooms.jpg), fifteen views on trial copies of ten maps, High and Low. No map is
changed. What I saw in them:

- Every piece stands on its floor or table where the old one stood, none in a wall, none floating.
- The rugs and the fireplace gain the most: the old rug is a flat pink or brown disc, the old fireplace has no fire place on Low (a grey block).
- Two old pieces were light where ours is dark in the look I tried: the coat stand in the Grand Marquee's dark cloakroom (only its red scarf shows) and the
  speaker on Norman Shores. At the swap the oak coat stand and the walnut or white speaker belong in dark corners.
- The palm's pot is much smaller than the old one, as measured above: the corner on Runway Nine hides less.
- Two more views (Hollowmere's dining table with the larger candles, Maple Court's brick fireplace) missed: the camera stood in or behind a wall. They were not
  taken again. The larger candles and the brick look have only been seen on the sheets above.

## 5. Dress

Dress gets the pieces back in a commit of its own, on top of *Dress room in any room* (agreed with Helper 3): the room types named in section 4 of the old packs' page.

## 6. What was checked

- The table above and the leaks, on the state with the railway and the bedroom merged in (`wip/steam-train-20261227` aee2f5923).
- No two faces of different colour share a plane, on any level of any look (the kit's own check).
- Content rebuilt and checked; the kit tests, the box test, MapMaker's palette and the retired pieces: 158 tests in 5 files.
- Every picture opened and looked at. That changed six things: the white fireplace and the painted speakers took the grain of stone and wood and looked dirty; the coat stand's grain ran round its pole; a palm leaf glinted; the table's joints broke into dots; the basket pot let the sun through; the fireplace's far level had a gap under its shelf.

**Wood that splinters like wood** (KIT-WOOD-HITS, last commit of this branch, on the surfaces of 47d88c15a). Six pieces whose looks are all wood stop a round as before, and now show wood's
hole and splinters, with its sound and steps: the nightstand, the dresser and the chest of drawers, the coffin and the chest (`planks_as_concrete`), the cask (`planks_as_sheet`). The match's own
shots from three weapons and eight sides end exactly as with the old class (test `surfaceTypes`). Models and boxes unchanged. Left as they are:

- the single, king and bunk beds and the crew bunk: some looks are iron or steel (the lead's word);
- the standing speaker: only the walnut one is wood to look at, the black and the white are painted;
- the canvas shelter's bare frame: it stops a round as cloth does, and no wooden surface does that;
- the anvil and the rails: iron, on a wooden block and on sleepers;
- the palisade (`kit.fence.palisade`, not mine): all three looks are wood and it stops a round as concrete does, so `planks_as_concrete` would fit it.

**Not tried:** the whole unit suite and the browser flows (GitHub's check), a match, a phone, a real graphics card.
