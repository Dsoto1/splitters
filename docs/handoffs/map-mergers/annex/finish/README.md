# The Annex: way out closed, corners and supports finished

Point 1 is in the game as revision 5 (main 3960de3c44). The rest is revision 6 on top of it, as MapMaker steps on `maps/pump_tower.json` ([mend.mts](mend.mts)); it is not landed or published.

**To take: [annex-finish.patch](annex-finish.patch)**, against main 3960de3c44: the map as revision 6 under the same id, `paintLooks.json`, one more test in `annexRoof.test.ts`. All 36 starts, 31 pickups, three hills, lamps and props are as they were; 16 blocks are new and 78 changed, none removed.

![Before and after, High](before-after.jpg)

Four of the places on Low: [before-after-low.jpg](before-after-low.jpg).

## 1. The way out: closed

**Landed as revision 5** ([1-way-out.patch](1-way-out.patch), kept for the record).

On both climbs there was a gap over the red doors by the pump room, 3.6 m wide, from the doors' tops (9.4 m) to the upper deck (15.6 m). From the galleries at 8 and 12 m a sprint and a jump, or a climb over the parapet, led through it onto the pump room's roof, which is open at the back.

One solid concrete wall on each side now fills the gap: as thick as the red wall below it, up to the deck, from the lobby's wall to the shaft's corner. The doors below are as they were.

![Before and after, both sides](1-way-out.jpg)

**How it was looked for** ([out.mts](out.mts)). A body with the game's own movement starts at every starting point and, from every place where it comes to rest, tries eight directions sprinting, jumping and sliding, and goes on from there until nothing new turns up. Three runs: standard, a stronger jump, a small body; about 11,000 places and 180,000 tries each.

| | On the pump room's roof, revision 4 | now |
|---|---|---|
| Standard body | 48 places, both sides | 0 |
| Jump 15 % higher | 44 | 0 |
| Small body (0.78) | 47 | 0 |

No run found any other way out of the building. It can't prove there is none: it tries eight directions and three ways of moving.

**The test** (`annexRoof.test.ts`): 64 players sprint and jump at the two gaps. None gets through; with the two walls taken out of the same map, some do on each side.

## 2. The blue corners in the control gallery

West and east alike: a square steel post, 0.4 m like the panels, stands in the notch. One panel ends on its front face, the other on its side. A slim steel cap and foot run round the turn, and the free end has a steel edge. They stand 2 cm proud of the panels; the panels themselves have not moved.

The steel is the map's own and looks brown and worn, like its other posts.

## 3. The hangars' supports

All four piers with their eight slopes: one flat concrete footing, 25 cm high, as long as the slopes' feet were before. On the hall side it lines up with the stripes, which stand 6 cm in front of the pier and now start on it.

- The slopes reach down into the footing. Their outer faces are where they were; their sides sit 2 cm inside the pier's, so no two faces share a plane.
- There was a second gap, a slit between slope and pier at the foot, open right through. The slopes are now 20 cm thicker on the inside and close it.
- The upper joint was sound: the slopes end in the gallery's slab.
- Cover is plain solid blocks, so what is drawn is what stops a shot.
- Pushed along them standing, sprinting, crouched and prone, in three sizes: nobody is carried up or held except prone and square against a footing's corner, where any block's corner holds them too. 5 cm further out they slide past.

## 4. The rest of the map, by the same standard

A search of all blocks for the same kinds of flaw ([flaws.py](flaws.py)), then 48 views walked on High on both sides and 24 more. Mended:

| Where | What it was |
|---|---|
| Stair posts at 12 and 16 m, both climbs | the rails stopped 25 and 10 cm short of them |
| Both hangar stairs | a 10 cm slit along the wall; the green board stopped 2 m short of the end |
| The two low walls by the red doors | 10 cm off the red wall |
| Painted boards beside the hangar doorways | 1 cm off the concrete, a slit in the jamb |
| The lit panel in the control room | 5 cm off the wall |

Left as it is: a 20 cm view past the end of the blue panel to the control window. Closing it would take away a line of sight.

## 5. Sent back from the top of the blue panels

A player can climb onto the blue panels in the control room (23 m) from the desks. After six seconds the game took them for somebody outside the map and put them back on the floor. This was so in every earlier revision.

The reason was out of sight: the closed space above the room's ceiling was high enough to stand in, so bots' ground was laid there, cut off from everything, and the watch took a player on the panels for standing on it. The ceiling slab is now 80 cm thicker upwards and leaves no standing height. Nothing in the room looks different (three views on High and Low compared). In a match, a person put on the panels is taken down on revision 5 and stays on revision 6; the new test checks it.

The other place, by the lobby's outer wall at 7.7 m: no ledge a player can stay on. Of 62,000 tries from the floor and the low wall, 45 touched it, and none was still up there three seconds later. Left as it is.

## Checked, 1 January

Ways out (the three runs), frame times, two players, the walk along the supports and the 48 views were done on the same map before point 5's thicker ceiling. Bot matches, routes, tests and the lane's own finder were run on revision 6 as it is in the patch.


- **Ways out:** the three runs again on the whole: 0 on the roof, 0 outside. The lane's finder (`tools/maps/ways-out.ts` on `wip/playable-area`, 313 s, 11,644 places, all set off from): outside 0, sent back 8 (19 before point 5), 5 of them the hangar crane beams; cut off 5, small ledges at 18 m.
- **Routes:** bots find a way to all 70 starts, pickups and hills from three places, as before.
- **Bot matches:** 12 bots, four minutes, two per mode and revision.

| | Revision 4 | Revision 6 |
|---|---|---|
| Team Deathmatch, kills (Embers : Tide) | 31 : 27, 34 : 23 | 28 : 26, 35 : 23 |
| Deathmatch | 70, 82 | 82, 82 |
| King of the Hill | 73 : 52, 63 : 73 | 62 : 57, 69 : 62 |

  Bots stood still a little more often (249 times against 218 over the six matches), spread over the map; two matches a mode can't tell that from chance.
- **Drawing,** in software, so only the columns compare. Draw calls are the same everywhere (one more or less on High between two loads of the same file).

| Frame time against revision 4 | West hangar | Blue corner | West climb | Shaft | East hangar | Revision 4 against itself |
|---|---|---|---|---|---|---|
| Low (seven rounds in turn) | +3 % | +1 % | +3 % | +1 % | +2 % | up to 2 % |
| Medium (two loads each) | +3 % | -2 % | +4 % | 0 % | +3 % | up to 4 % |
| High (two loads each) | +5 % | -1 % | +4 % | +2 % | +6 % | up to 3 % |

  So the hangars and the west climb probably cost a little more, 2 to 6 %. Two players on Low: 1,068 and 1,049 ms against 1,057 and 1,057 ms.
- **Flicker:** no new pair of straight faces shares a plane. No lamp or effect was added or changed, so the flashing flows were not run.
- **Tests:** on revision 6, the 25 files that read this map or every map, 338 tests, none failed.
- **Card picture:** taken again, the same to the eye, so the picture and its lock stay out of the patch.
- **Not tried:** a real graphics card, a phone, a hosted match, the browser's MapMaker page (the steps ran through the same functions in a script).

**Line for the changelog** (not in the patch): *The Annex: you can no longer climb out over the red doors, and its corners, stairs and hangar supports are finished properly.*
