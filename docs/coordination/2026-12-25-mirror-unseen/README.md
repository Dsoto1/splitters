# The water's mirror is drawn only where its water can be seen (MIRROR-UNSEEN)

Core-feel session, 25 Dec 2026. `wip/fix-mirror-unseen` fa8edbfd2, from main 7d4212bc6. Not on main.

**What it was.** On High, still water of 64 m² or more shows what stands round it: the level is drawn a second time, upside down, each frame. That was asked by direction and distance only, so St. Jasper's pool, inside its hall, was drawn mirrored for everybody within 132 m who looked its way, through every wall.

**What it is now.** The page's own collision world is asked as well: a few rays a frame, from the eye and from where the eye may be in a moment, to points all over the water. One gets through: the mirror is drawn. Thirty frames without one: it isn't. The answer is kept ready while the water is behind you, so that turning round or coming round a corner finds the mirror already there; met without warning (a slit no ray had found), it comes in over 12 frames. Until then the water reflects the dark, never an old mirror. (First it was the sky; then hidden water showed as bright single dots through hairline gaps between two floor pieces, at three of ten hidden places on Market Town. On main those dots are dark.)

**What stops a ray.** Only what is drawn whole and stays: the level's walls, floors and blocks, and its ground. Everything else lets it through, open or shut, whole or broken: doors, glass, breakable walls, bars, fences, railings, props, trees, rocks, and the map's unseen edge.

**A sea** is one sheet under the whole map (Norman Shores: 330 × 330 m, 63 % of it under dry land), so rays spread evenly over it mostly went to points no eye can see, and the mirror came on late. Two things were added. Points with the ground standing over them are passed over but for one in seven. And the points lie closer together towards the water's far and near rim, where it shows first: walking up to a ship's side, the sea's far end rises over it a few pixels high, a hundredth of its span.

Walked by a computer along the bots' ways, 40 walks a water at 60 frames a second, looking about: frames in which water was in view with its mirror still off, with the rays spread evenly and now. (Until its mirror is on, the water reflects the dark; the mirror then comes in over 12 frames.)

| water | frames walked | late, rays spread evenly | late now | the most of the picture it filled in a late stretch, now |
|---|---|---|---|---|
| Iron Tide's sea | 55,342 | 879 | 239 | 0.41 % |
| Primeval Park | 63,698 | 536 | 76 | 0.16 % |
| Norman Shores | 71,443 | 461 | 8 | 0.15 % |
| The Spillway's sea | 46,486 | 177 | 28 | 0.13 % |
| Sunken Kingdom's great pool | 34,993 | 64 | 4 | 0.07 % |
| Verdant Ziggurat | 20,593 | 41 | 25 | under 0.01 % |
| Saltmarsh Harbor | 36,865 | 16 | 7 | 1.00 % |
| Sunken Kingdom's fourth pool | 26,403 | 12 | 0 | – |
| Market Town | 26,841 | 5 | 0 | – |

The others: St. Jasper's 1 of 33,447 (under 0.01 %); Obsidian Orb 54 of 38,265 (under 0.01 %); Underdrain's second water 3 of 32,791 (under 0.01 %); Underdrain's fifth water 5 of 31,181 (0.02 %). None on Iron Coast, Iron Tide's inner basin, Shingle Point, The Spillway's basin, Sky Islands, Serpent Gorge, Razor Edge, Ironhold Prison, Capitol Mall, Pantry Raid, Backwoods and Pharaoh's Reach.

My first version asked what a bot's sight asks, and a bot sees neither past the unseen edge nor through an electric fence or the box round a lamp post. On 18 of the 23 shipped maps with such water it would have taken the mirror from 5,387 of the 25,546 places counted where the water is in plain view (of 94,597 places people walk within its reach). Found by counting, before the first picture. That a shut door hides nothing costs next to nothing: 355 of those places keep a mirror nobody sees.

## Through a door, glass, a broken wall, a skylight

A neutral pool house, not a map of the game: a pool of 10 × 14 m in a hall with a door, a window, a wall that breaks and a pane in the roof. Every step drawn twice from the same eye at the same moment, as on main and with the rule.

In 136 filmed frames the water is in view: at the opening door (53), round the corner from either side (22), in a half turn done in nine frames (9), through the window (11), through the skylight (11), through the broken wall (30). None of them is without the mirror. Walking up it was there four frames or more before the water, in the turn one frame before; at the door and the breakable wall it is drawn all along, since neither counts as hiding anything. Behind the closed wall it isn't drawn, and the picture is the same as main's to the last pixel.

**All seven scenes were filmed again with the final code** (hidden water reflects the dark); the pictures below are from the build before it. Of the 114 frames with water in view at the door (52), the corner from both sides (22), the turn (9) and the broken wall (31), none is without its whole mirror; the closed wall, the window and the skylight came out as before. At the door every frame is main's to the last pixel. At the corners nothing inside the doorway differs in the two frames marked out pixel by pixel; what differs is the trees, the figure and the window glass with trees behind it. In the turn the strip described below is on the water again, of the same size and darkness in both runs.

**How often it comes late.** Which frame the mirror comes on in depends on where the rays happen to go: filmed a second time, it came two frames after the first sliver of water at the corner (one of 1,598 points on the pool in view; not a pixel in the doorway differs from main's in those two frames). So I counted it, without pictures: four openings, walked past at 5, 7.5, 8 and 10 m a second, 400 sequences of rays each.

| | Frames before the first water, in the middle | Late | By at most (frames) | Pixels of water showing by then, at most (of 2,073,600) |
|---|---|---|---|---|
| Round the corner | 7 to 8 | 34 of 1,600 | 4 | 57 |
| Round it from the other side | 8 to 10 | none of 1,600 | – | – |
| Past the window | 5 | 178 of 1,600 | 8 | 92 |
| Under the skylight | 6 to 7 | 1 of 1,600 | 1 | 2,911 |

Until the mirror is there, that sliver reflects the dark. In 33 of the 6,400 the eye's own ray met the water first; then the mirror comes in over twelve frames instead of being whole at once.

To show up an old picture, should there be one, the mirror's texture was painted bright magenta before every new frame. No frame has a trace of it.

At the closed wall and at the door the two pictures are the same to the last pixel. In the other scenes leaves in the wind and a figure running on the lawn differ, because they move on between the two drawings. In the frames of the fast turn a thin strip at the pool's far rim differs too (some 200 pixels at the last one, 9 of 255 darker). That is the drawing twice, not the rule: filmed again with main's picture drawn first, main's is the darker one, by as much, at the same place. Whichever is drawn first after a turn has it, so a game on main has it in every fast turn, for that one frame.

![The door slides open](house-door.jpg)

![A half turn in nine frames](house-turn.jpg)

![Round the corner](house-corner.jpg)

![A wall breaks](house-wall.jpg)

More: [round the corner from the other side](house-cornerBack.jpg), [the window](house-glass.jpg), [the skylight](house-skylight.jpg), [the closed wall](house-closed.jpg).

## Two and four views

The pool house again, each view at another place (the pool's rim, before the shut door, on the roof over the skylight, at the window), four turns, so that every seat stands at every place. 40 frames each, the last one drawn both ways.

| views | rays asked in 40 frames | mirror drawn in that frame, on main and now | pixels that differ from main's picture |
|---|---|---|---|
| 1 | 40 to 49 | 1, 1 | 0 |
| 2 | 0 | 0, 0 | 0 |
| 4 | 0 | 0, 0 | 0 |

With more than one view main draws no mirror, and the rule asks nothing then. (Filmed on the build before hidden water was made dark. That line of the shader runs with one view only, so it can't change these: read in the code, not filmed again.) When the others leave and one view is left, the mirror is drawn in the first frame, and the walls are asked anew (a test holds both).

![One, two and four views in all four turns](house-views.jpg)

## On the maps

Places on the bots' ways round the water with the water inside the picture's frame, walls or no walls. Then sixteen of them drawn one by one, up to ten that walls hide and six with the water in view: main's picture beside the rule's, pixel by pixel, the picture with the water taken out (does water show there at all?), and the draws (the least of three frames).

| map | places people walk with the water in the frame | of these the mirror is drawn at | **walls hide it:** looked at | water shows there after all | the water as on main to the last pixel | draws, main → now | **in view:** looked at | the water as on main to the last pixel | draws, main → now |
|---|---|---|---|---|---|---|---|---|---|
| Norman Shores | 1,944 of 1,944 | 1,857 (96 %) | 9 | 0 | 9 of 9 | 416 → 387 | 4 | 4 of 4 | 540 → 540 |
| Sunken Kingdom | 1,084 of 1,293 | 993 (92 %) | 9 | 1 | 9 of 9 | 306 → 285 | 3 | 3 of 3 | 321 → 321 |
| Market Town | 883 of 1,228 | 393 (45 %) | 11 | 1 | 11 of 11 | 331 → 314 | 3 | 3 of 3 | 369 → 369 |
| St. Jasper's | 591 of 1,579 | 84 (14 %) | 10 | 0 | 10 of 10 | 373 → 333 | 6 | 6 of 6 | 406 → 406 |

**All 39 places that walls hide and all 25 others: main's picture to the last pixel.** (Nine of those 25 have the mirror drawn although no water shows: a ray got through somewhere. That is the safe side.) Now and then the rule drops the mirror between two questions at such a place, or finds it again; so one hidden place on Market Town and one on Norman Shores were counted with the mirror drawn, and one "seen" place on Sunken Kingdom and one on Norman Shores without it. The picture was the same there too.

**The moments the water comes into view,** two walks and two fast turns a map, 13 frames each, drawn as on main, as on main once more (the control), and with the rule. In all 208 frames the mirror was fully there. 197 are main's to the last pixel. The other eleven (a turn on Market Town, a turn in St. Jasper's pool hall) differ from main's by exactly as much as main's own second drawing does.

Water can be made out in 11 of the 16: all on Sunken Kingdom and Market Town, one on St. Jasper's, two on Norman Shores. In the other five a line of sight met the water, but nothing of it is recognisable in the pictures; they prove little.

![A fast turn at St. Jasper's pool](map-st_johns-turn2.jpg)

![A fast turn at Norman Shores](map-norman_shores-turn3.jpg)

![A fast turn at Sunken Kingdom](map-sunken_kingdom-turn2.jpg)

![Walking to the stream at Market Town](map-market_town-walk1.jpg)

**Bright dots, found here and mended.** In the first run at Market Town 1 to 8 pixels at three of ten hidden places were bright where main's are dark: the hidden water, seen through hairline gaps between floor pieces, showed the sky. Hidden water now reflects the dark. The same three spots again with the final code: 7, 1 and 1 pixels still differ from main's, now by at most 31, 1 and 21 of 255 (about 100 before), and none is brighter than main's brightest there. So at these three the picture is not main's to the last pixel, but the dots are gone. (They are not among the 39 above, which were chosen anew.)

![Two of the spots, enlarged: main, the first form, the final form](dots.jpg)

Sunken Kingdom was filmed on the build before that change, the other three after it. One count there needs a word: at one hidden place 90 pixels changed when the water was taken out of the picture. Asked again at the same place it was none; that time 17,136 pixels changed by themselves between two frames. So I take the 90 for such a moment and not for water. The picture was main's to the last pixel both times.

## Draws at St. Jasper's east rim, High, night, 64 players

The map is St. Jasper's with the nine front buildings and Harlan Pryce (`wip/st-jaspers-lamp` 623eda7dc), put into this branch's built page (without lane A's joined paths, which are code). The six starts of Capacity's table that lie nearest the pool's side of the rim; "main" is the same page with nobody asking the walls.

| start | all draws, main → now | of these the mirror's own | players in view |
|---|---|---|---|
| 2911 | 715 → 669 | 44 → 0 | 64, 61 |
| 2912 | 709 → 662 | 44 → 0 | 62, 58 |
| 2918 | 698 → 660 | 44 → 0 | 63, 64 |
| 2935 | 731 → 681 | 44 → 0 | 56, 55 |
| 2934 | 685 → 691 | 0 → 0 | 56, 60 |
| 2916 | 551 → 519 | 44 → 0 | 35, 36 |

- **The mirror's own draws are gone** wherever main makes them: the pool lies in a closed building, and its walls hide it from all of these starts. All else is the same but for what moves from one run to the next (2 to 12 draws here; Capacity gives up to 35 for two runs of one map).
- **Start 2934** has no mirror on main either: it stands beyond the mirror's reach.
- **By itself this brings none of the five eastern starts under the gate's 650.** That still takes the kit's furniture as one material on High too (Capacity's estimate: 625 at most at these five), or the gym's list, as your order has it.

## What it costs

A frame's rays take 85 µs on St. Jasper's (17.1 rays), 101 µs on Market Town (23.4 rays), 44 µs on Norman Shores (5.0 rays), 95 µs on Primeval Park (13.4 rays), 51 µs on Sunken Kingdom (9.5 rays), the mean over the walks, alone on a slow machine; none in split screen, on Low and Medium, or on a map without such water.

## Tests

`waterSight.test.ts` (20 cases), `waterInView.test.ts` and `splitWater.test.ts`: 34 pass. With main's drawing code six of the first 33 fail; the newest (hidden water reflects the dark) fails without its line. All 596 tests in the 51 files the change can touch pass on fa8edbfd2, types clean. No budget and no limit changed.
