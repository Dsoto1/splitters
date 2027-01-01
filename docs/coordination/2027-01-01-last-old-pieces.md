# The last old pieces without one of ours (1 January 2027)

Pieces only: placed nowhere, no aliases. An alias for each is a later decision of the owner's. The owner's four kept ones (Horse Statue, Board Barrier, Tall Hanging Banner, Pennant) have none and get none.

Each new piece takes the old one's size, its collision boxes (to the millimetre), its health and its bullet class, and is drawn round those boxes: people walk, stand and see past it exactly as before. What differs is where a shot strikes, since a shot strikes the drawn surface inside the boxes. Measured with `tools/content/compare-pieces.mts` (limits: 10 % of the shots lost in all, 25 % from the worst side).

## 1. Three pieces brought nearer the old cover

| Old → ours | Shots lost, before → now | Worst side | What changed |
|---|---|---|---|
| Plank Stack → `kit.supply.loose_planks` | 21.1 → 5.4 % | 40.8 → 16.3 % | sixteen boards in five layers where eight lay with gaps; three boxes |
| Fire Basket → `kit.hall.fire_bowl` | 24.3 → 7.8 % | 34.6 → 10.9 % | the bowl 7 cm higher over a low round stone, broader lugs with a rib behind, the logs in a crib a metre wide |
| Red Banner → `kit.hall.banner_hung` | 4.7 → 0.5 % | 45 → 7.2 % | a wooden block under an iron cap holds the middle of the bar; the cloth hangs flatter |
| Green Banner → `kit.hall.banner_hung#green` | 5.0 → 0.6 % | 45 → 7.8 % | the same |

They stand on no map, in no set piece and in no Dress room recipe. The planks and the bowl have other boxes than the old pieces (ground for people differs by 0.2 and 0.6 m²).

## 2. The 22 kinds

Placements: official / all.

| Old piece | Placed | Ours | Shots lost | Worst side |
|---|---|---|---:|---:|
| Small Crypt, `crypt` | 6 / 7 | Burial Enclosure, `kit.hall.burial_enclosure` | 1.1 % | 2.9 % |
| Cross Column, `cross_column` | 3 / 3 | Pillar with a Cross, `kit.hall.cross_pillar` | 1.9 % | 3.0 % |
| Satellite Dish, `os_satellite_dish` | 3 / 3 | Large Dish Aerial, `kit.station.dish_large` | 6.9 % | 12.5 % |
| Comms Dish, `os_comms_dish` | 2 / 2 | Dish Aerial on Feet, `kit.station.dish_small` | 7.8 % | 12.4 % |
| Transmitter, `os_transmitter` | 2 / 3 | Transmitter on a Skid, `kit.station.transmitter` | 3.5 % | 7.6 % |
| Slot Vent, `sf_vent_wide` | 1 / 1 | Slot Vent, `kit.station.slot_vent` | – | – |
| Road Barrier (neon city), `nc_road_barrier` | 4 / 4 | Broad Road Barrier, `kit.barrier.road_block` | 0.4 % | 2.1 % |
| Cannon, `cannon` | 2 / 6 | Cannon on Oak Carriage, `kit.monument.cannon` | 3.1 % | 6.8 % |
| Log Stack, `log_stack` | 2 / 3 | Pile of Logs, `kit.camp.log_pile` | 3.1 % | 12.7 % |
| Hay Cart, `cart_high` | 1 / 1 | Hay Cart, `kit.camp.hay_cart` | 9.3 % | 17.4 % |
| Watermill, `watermill` | 1 / 1 | Water Wheel, `kit.camp.water_wheel` | 2.9 % | 11.8 % |
| Chest, `chest` | 1 / 1 | Wooden Chest, `kit.supply.chest` | 4.8 % | 11.2 % |
| Treasure Chest, `dungeon_chest` | 1 / 1 | Iron-bound Chest, `kit.supply.bound_chest` | 4.6 % | 7.2 % |
| Raft, `sv_raft` | 0 / 1 | Rubber Raft, `kit.camp.raft` | 2.1 % | 7.6 % |
| Wide Stairs, `sf_stairs_wide` | 0 / 1 | Wide Steel Stair, `kit.station.wide_stair` | 0.1 % | 1.0 % |
| Floor Spikes, `dg_spikes` | 0 / 1 | Floor Spikes, `kit.hall.floor_spikes` | – | – |
| Spring, `spring` | 0 / 1 | Sprung Pad, `kit.supply.jump_pad` | – | – |
| Bear Trap, `sv_beartrap` | 0 / 1 | Bear Trap, `kit.camp.bear_trap` | – | – |
| Floor signs, `sf_decal_caution`, `_logo`, `_x`, `_dashes` | 0 / 5 | Floor Marks, `kit.sign.mark_warning`, `_emblem`, `_cross`, `_dashes` | – | – |

(–: nothing collides, before or after.)

- The crypt has no roof, as the old one hasn't: four walls, the doorway a metre wide and 2.2 m high where it was.
- The stair's nine steps are the old nine boxes: same risers, same treads.
- The cannon was made on 27 December on `wip/stj-halls-20261226` (54f4f80c19) and never landed; its middle level is lighter here (178 triangles), so that an alias could take it.
- The emblem on the floor mark is our own shape (a peak over two waves); the old one carried a maker's name.
- Openings of 12 cm and more that weren't there: the water wheel 0.65 m² (round its axle and spokes), the large dish 0.31, the crypt 0.17, the hay cart 0.11, the small dish 0.06, the rest 0.02 m² or less.

## 3. The two locomotives

Ours (`kit.train.locomotive`) has its front at the other end, so a swap has to turn it by half a turn.

- **By hand in MapMaker** (proposed): three official placements, Rail Stockyard (21, 0, 40), Undergate Transit (−72, 0, 4) and Dustwater (−48, 0.15, 40), and one on the Coverage Test. In each: choose our locomotive in place of the old one, yaw + 180°. It stands on its middle, so its place stays.
- **Dustwater's train moves**: the engine is carried by the mover `train` and doesn't collide itself; two hidden blocks (`train_boiler`, `train_cab`) do. They stay as they are; the turned engine keeps its id `train_loco`, or the train would leave without it.
- **By alias**: a half turn as a new field of an alias (one line in `packages/shared/src/map/propAliases.ts`, the generator's check, MapMaker's Replace all). That would serve the red one (same size, 3.41 × 4.3 × 6.74 m); the other is 3.62 × 4.2 × 6.58 m and an alias needs the same size, so it would need a second family as well. More work than four edits.
- A turned piece as its own family would be a second model that differs in nothing else: not worth it.

Turned, it covers about as much: shots lost 10.4 % (worst side 14.6 %) for the dark one, 10.0 % (13.5 %) for the red one; unturned 16 and 17 %. New openings 1.8 and 1.6 m² (between the wheels and round the cab), people's ground −2.3 +1.1 and −1.8 +0.2 m², its material becomes metal (concrete before).
