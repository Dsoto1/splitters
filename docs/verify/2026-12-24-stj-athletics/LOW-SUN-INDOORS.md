# The sun indoors on Low (LOW-SUN-INDOORS)

25 December 2026, on main 811eeb23c, shipped maps as they are. Measured without a picture (rays through the level);
that is points 1 and 2. Points 3 and 4 are the [first prototype](#3-and-4-the-prototype). **The version to use is the [second round](#5-second-round-26-december) at the end.** Low draws no sun shadows, so every face turned to the sun is lit by it, roof or no roof.

## 1. How much of it there is

Indoors here means what the game's own room test calls a room (a roof overhead and walls on most sides:
`audio/roomEcho.ts` `probeRoom`). "Wrongly lit": turned to the sun, so lit on Low, while the level stands between the
face and the sun, so shaded on High.

| Map (sky) | Indoor area | Walls wrongly lit | Floors wrongly lit | Really in the sun (all faces) | Light on a wrongly lit wall / floor |
|---|---|---|---|---|---|
| **St. Jasper's** (clear) | 81,860 m² | 49 % | 97 % | 0.8 % | 2.2 × / 2.2 × |
| Cedar Lane (clear) | 5,461 m² | 48 % | 93 % | 2.2 % | 2.2 × / 2.2 × |
| Backwoods Lodge (cloudy) | 16,249 m² | 48 % | 96 % | 1.1 % | 2.0 × / 2.1 × |
| Hollowmere Manor (storm) | 20,052 m² | 50 % | 98 % | 0.7 % | 1.7 × / 1.4 × |
| Maple Court (sunset) | 9,644 m² | 48 % | 95 % | 2.3 % | 3.2 × / 1.35 × |
| Flatpack Depot (dusk) | 27,066 m² | 50 % | 98 % | 0.8 % | 2.0 × / 1.2 × |

On St. Jasper's, by building (walls wrongly lit; share really in the sun): chapel 49 %, 0.8 %; Harlan Pryce 49 %, 0.5 %;
the long house 46 %, 1.5 %; the brick house 56 %, 1.2 %.

- **It is the rule, not a corner case:** half of all indoor walls and nearly every indoor floor. Ceilings get nothing
  (they face away from the sun).
- **It is worst at sunset for walls:** a low sun hits them nearly square, 3.2 times the light they should have.
- **Of everything the sun lights indoors on Low, 1 part in 20 to 1 in 70 is really in the sun** (by map). Taking the
  sun away under a roof is therefore right almost everywhere; the patches in front of windows are the exception.

How the last column is worked out: sun and sky as the game sets them (`backdrop.ts` `LIGHT_BALANCE`, `content/skies.json`),
sky plus sun against sky alone. Lamps and the tone curve are left out, so on the screen the step is smaller where a
lamp hangs.

"Not at noon": no shipped map with rooms sets a time of day (only Practice Range does, at 12:00). Sunset and dusk are
skies with a fixed low sun, 8 and 6 degrees in the file, drawn at about 9; those two maps stand in for it.

Control: of open level tops, 71 to 94 % are in the sun by day and 26 to 58 % at sunset and dusk. My first run had almost
none, because the invisible walls round a map stopped the rays; they are left out now.

Not in these numbers: props (walls and roofs built of kit props too, so the red church, which is mostly props, isn't
listed), trees, terrain floors. Glass lets the sun through.

## 2. Where the light goes in

There is one sun light in the scene and no list on it: every lit material takes it.

| What | Drawn by | Under a roof on St. Jasper's | Knows of a roof today |
|---|---|---|---|
| Walls, floors, ceilings, trim | `mapMeshes.ts` `buildBoxes`, merged by `levelMerge.ts` into a few meshes 128 m across | 58,014 faces on the map, about half turned to the sun | nothing |
| Props | `propBatches.ts`, copies of one mesh | 1,179 of 1,694 | `map/indoors.ts` `indoorProps`: only to leave their shadow out on Medium and High |
| People, your own hands and gun | `view.ts`, one node each | | nothing of their own |
| Rain, room echo, reflections | `view.ts` `roofOver`, `roomShape` | | one ray up from the camera, four times a second |

`indoorFill.ts` runs on phones on Low only, where the lamps are dropped. It doubles the **sky's** light for the whole
picture while the camera is under a roof. It never touches the sun, and it goes by the camera, not by the face.

What helps a cure:
- `cloudShadows.ts` already multiplies the sun's light alone, in every lit material, on Medium and High. The same place in
  the shader can take a value per vertex or per copy.
- The merged level already carries two values per vertex set (`levelA`, `levelB`), so one more is no new draw.
- The client builds its own ray world while a map loads (`EffectsWorld`, `view.ts`), without the invisible walls.

## What this said for point 3 (written before the prototype; where the two differ, the prototype is right)

The first idea, once per face at load, holds with two changes.

1. **Only in a room.** Without that rule open ground would get fixed shadows on Low, a new look nobody asked for. A roof
   alone isn't enough either: an outer wall under its eaves and a porch have one, and they do stand in the sun. So the
   test is the room test of point 1 (one ray up, eight round).
2. **A face needs more than one answer.** On St. Jasper's 3,157 of the 29,383 faces turned to the sun are partly in it, but they are
   18,000 of 68,600 m² (most of it outdoors). 646 of them look the same from all four corners. So a face that is only partly in a room is cut
   into squares of about 1 m, each corner with its own value; the edge is then soft over a metre.

A ray every half metre over all faces turned to the sun took 1.3 s on St. Jasper's (505,561 rays) and 0.1 to 0.4 s on
the other five, on this container's processor and in the game's physics, not in the browser. I expect a phone to be
slower and have no number for one. The room test costs up to nine rays a point instead of one, though the first ray
up ends it for everything in the open; its time is the first thing to measure in the prototype.

| Case | What I would do |
|---|---|
| Doorway, or one long wall half in the sun | cut as above |
| Day cycle | store **in a room**, not **in the shade**: the sun stays off in a room at any hour, and window patches (0.7 to 2.3 % of the area) are given up. No new rays as the sun moves |
| A wall shot away | nothing changes; the roof is still there. A shot-away roof: not looked at yet |
| Props | one value per copy, from the same test (`indoorProps` is close, but goes by the roof alone) |
| People, hands and gun | the same room test at each, a few times a second, eased over about a second as `indoorFill` does, so nobody blinks in a doorway |

**My recommendation: store "in a room".** It is simpler, it survives the day cycle, and it needs no ray to the sun at all. Its price
is that a floor by a window gets no patch of sun on Low, where today the whole floor is lit.

**The question behind it is the owner's.** Rooms on Low would get darker: the faces that are now twice too bright drop
to what High shows without lamps. People must change together with the room, or they would glow in it. Whether they are
then easier or harder to see is point 4, with pictures.

Scripts: `scripts/low-sun-share.mts` (table 1), `scripts/low-sun-faces.mts` (faces, rays, props):
`node --experimental-transform-types --no-warnings <script> <checkout> <map> …`.

## 3 and 4. The prototype

25 December, evening. A patch, [`patches/low-sun-indoors.patch`](patches/low-sun-indoors.patch), on main 811eeb23c. **Nothing of it is in the game.** Two switches, both only on Low:
`?perfoff=roomsun` puts the sun back into rooms, `?perfoff=roomceil` gives ceilings the ground's colour back. All pictures and times are from this container, which draws in software.

**In one line: with both on, a room on Low looks nearly as it does on High.**

![Low today, the trial, High](pictures/44-low-rooms.jpg)

### How it works
- **"In a room" goes by a grid, not by rays.** The room echo's test would have taken 11.4 s on St. Jasper's (in node). Instead the level's boxes fill cells of half a metre. Cells under open sky are outdoors, and
  outdoors reaches 1 to 2 m in through doorways and open sides, fading, but not over a window's sill.
- Each corner of the level and each copy of a prop holds one number. The shader takes the sun away by it. No new draw, no lamp, no ray.
- People, your hands and your gun ask the grid four times a second and ease at the fill's rate of today (0.9 a second), so there is no jump at a door.
- Medium and High never get it: on High the page reports it as absent. I did not compare pictures before and after the patch on them.

### Your five questions

**1. Not too dark.** Mean brightness of the picture, 0 to 255:

| | Low today | Sun out | **Sun out and ceilings** | High | Phone today | **Phone, trial** |
|---|---|---|---|---|---|---|
| Chapel, two views | 75, 77 | 58, 49 | **58, 50** | 61, 55 | 90, 85 | **65, 52** |
| Cottage | 102 | 94 | **97** | 97 | 120 | **94** |
| Long house, garage | 105 | 91 | **97** | 96 | 128 | **107** |
| Harlan Pryce: corridor, room, stairs | 118, 125, 137 | 112, 83, 129 | **115, 85, 133** | 118, 83, 135 | 128, 155, 149 | **100, 114, 110** |
| Maple Court, a room | 129 | | **102** | 108 | | |

- With lamps drawn, no fill is needed: within 6 of High everywhere on St. Jasper's.
- Phones draw no lamps, so there a room gets its own fill, the sky's light one and a half times (today: twice, for the whole picture, by the camera). It goes by the place, so a room looks the same from outside. At twice, white
  walls and ceilings ran into one pale sheet. In Harlan Pryce's corridor and stairs the phone is then 18 to 25 darker than High with its lamps; if you want phones brighter, that is one number (`ROOM_FILL.phone`). [Phone](pictures/47-low-phone.jpg).

**2. People.** Brightness of the person / of what is round them, and how far apart the two colours are (0 to 441):

| | Low today | Trial | High |
|---|---|---|---|
| Entrance, 5 m, sunny side | 78 / 125, 71 | 68 / 111, 65 | 68 / 130, 99 |
| Corridor, 5 m, from behind | 94 / 149, 100 | 82 / 141, 106 | 84 / 152, 123 |
| Corridor, 5 m | 86 / 155, 121 | 84 / 150, 115 | 84 / 163, 137 |
| Corridor, 15 m | 88 / 146, 103 | 86 / 141, 96 | 89 / 154, 114 |
| Cottage from outside, 5 and 15 m | 54, 58 | 58, 62 | 62, 67 |
| Long house, in the doorway, 5, 15, 40 m | 13, 14, 24 | 13, 13, 23 | 25, 11, 12 |
| Long house, inside, seen from outside, 5, 15, 40 m | 13, 20, 29 | 12, 17, 25 | 18, 7, 18 |

**Nobody gets clearly easier or harder to see:** the distance moves by -15 to +8 %. The largest losses are the person inside the long house at 15 and 40 m; there Low still shows them better than High. One figure in yellow and blue; a dark uniform isn't tried.
[Pictures](pictures/46-low-people.jpg). The easing itself I set and read in the code; I have not filmed a walk through a door, nor run the flicker check.

**3. Seams.** None in the doorways, by the stairs and in the arches I looked at. The open porch on Maple Court stays as it was. A house without a roof and a barn with one side open are in the grid's unit test, not in pictures. What I do see:
- **Angular edges of light** where indoors meets outdoors on one large wall or floor: the garage's back wall by its open gate, and the ground under Cedar Lane's canopy, which gets a dark patch where High has a shadow of another shape.
- **No patches of sun by the windows,** as expected: the sun that really comes in is left out too. By area 45 to 67 % of it goes; it is 0.7 to 2.3 % of indoors.

| | False sun gone | Sun outdoors wrongly lost | Corners of the level, before and after |
|---|---|---|---|
| St. Jasper's | 87 % | 1.1 % | 937,086 → 1,052,607 (+12 %, in the browser) |
| Cedar Lane | 86 % | 0.3 % | 15,272 → about 27,500 (+80 %, the dearest by share) |
| Norman Shores | 91 % | 5.1 % (under deep roofs and porches) | 144,284 → about 186,000 (+29 %) |
| Maple Court, Backwoods, Hollowmere, Flatpack | 93, 92, 93, 99 % | 1.5, 0.7, 2.0, 0.6 % | +15, +22, +17, +12 % |

(Except for St. Jasper's the corners were counted in node, just before the last small change to the grid.)

Picture time on Low, St. Jasper's, three runs each in turns, median: chapel 330 ms with and 333 without; corridor 614 and 589 (+4 %); a house from outside 623 and 576 (+8 %). Software pays more for corners than a graphics chip does, so **a phone has to say** what it costs.

**4. Loading,** St. Jasper's in the browser: grid 0.29 s, level 1.03 s, props 0.09 s, **1.4 s of work.** That is over your 300 ms, so the level's part is already cut into steps of 40 ms behind the loading screen. The whole load took 68, 68 and 69 s with
it and 61, 62 and 57 without: **about 7 s more,** nearly all of it waiting, because this container draws a slow picture between two steps. On a real graphics chip I expect far less and have no number. The grid takes 31 MB on St. Jasper's while the map is open; people need it. The other maps: 0.3 to 7 MB, up to 0.4 s of work, in node.
A cheaper way, if wanted: work the numbers out when a map is built and ship them. Not tried.

**5. A wall or roof shot away:** the room stays as it was. The grid is made once, when the map loads. Known from the code, not tried in a match.

### The ceilings (your order of 20:09 UTC)

![Ceilings: Low today, changed, High today](pictures/45-low-ceilings.jpg)

- **You were right about the cause, and High has the same brown.** Whether High changes is a separate decision.
- What looks down in a room now gets 40 % sky and 60 % ground as its fill, where a wall has half and half. At half and half the edge between a white wall and a white ceiling was gone; at 40 % it stays, and the ceiling is a little darker than the wall.
- Harlan Pryce's ceilings turn from brown to grey. The gym's wood and Maple Court's dark ceiling gain little. Outdoors and under the open porch nothing changes.

### For the owner

1. **Rooms on Low without the false sun?** They get darker than today, as on High, and walls show their own colour. I recommend yes, after a time on a real phone.
2. **Ceilings without the ground's brown on Low?** I recommend yes, together with 1: alone it makes Low's bright rooms brighter still. High could follow, so that both agree.

**Before it could land:** a phone's times and loading, the flicker check, a walk through a door on film, split screen (its views share one value for the hands), the e2e pictures on Low, and lane A's and perf's word on `propBatches.ts` and `view.ts`.
Tests: the grid's five pass, and the typecheck. Of the level merge's five one takes longer than its 5 s in this container, without the patch as well; given 60 s all five pass with it. I ran no others.

## 5. Second round (26 December)

**Recommendation: [`patches/low-sun-indoors-3.patch`](patches/low-sun-indoors-3.patch), on fe6e2d209.** Same look, same two switches, Low only. Nothing of it is in the game, and a phone hasn't seen it.
Everything here is from this container, which draws in software.

**What changed.** The first patch kept a number at every corner of the level and cut large faces for it. Now the half-metre grid itself goes to the graphics card as a small picture in space, and each pixel asks it, 0.6 m off its own face. The meshes stay as they are: nothing is cut, no corner added, nothing to do when a mesh is made or moves later. `propBatches.ts`, `mapMeshes.ts`, `levelDrawing.ts` and `levelMerge.ts` are no longer touched. The way by corners, improved, is kept as [`low-sun-indoors-2.patch`](patches/low-sun-indoors-2.patch) (without its last loading change).

![Edges: Low today, first patch, now, High](pictures/48-low-rooms-edges.jpg)

| | By corners (patch 2, with its last loading change) | **Picture in space (patch 3)** |
|---|---|---|
| Edges of light on large faces | much softer, a slanted one can stay (sheet 49, top middle) | **soft; none seen in the views I looked at** |
| Corners added: St. Jasper's, Cedar Lane | +8 %, +35 % | **none** |
| Open joints in cut faces (lane A's count, not repeated) | 29 % of the cut faces on St. Jasper's | **can't happen, nothing is cut** |
| A wall shot away, under a roof | **fails: what is left turns sunlit** (by the code every breakable wall does) | right |
| Loading St. Jasper's, mean of 4 in turns, with / without | 51.1 / 50.2 s; its work ends after the loading screen has gone | **47.5 / 45.8 s; ready before the first frame** |
| Work while loading | 1.2 to 1.5 s | **0.6 to 0.7 s** |
| Graphics memory, St. Jasper's | the added corners | **5.1 MB** |

![A wall shot away in a roofed room](pictures/49-low-rooms-broken-wall.jpg)

### Your points of 21:49

1. **Loading:** the 7 s were a queue: the step waited in line with the level's merge, and each 40 ms waited out one slow frame. Now there are no steps. What is left is 1.7 s here on the mean (the four pairs: 1.5, 2.0, -0.8 and 4.1 s), 0.6 to 0.7 s of it this work.
2. **Edges:** too few corners on large faces, and a grid that measured only in whole cells. Both are gone. Under the canopy High's shadow still has another shape: it follows the sun, ours follows the roof.
3. **In and out of a door, filmed** (new moment `roomdoor`, in `flashing11` and, two players, `flashingSplit5`): 0 flashes a second in all four runs. Biggest change from one frame to the next over a quarter of the screen: 0.005 with one player, 0.021 with two. The hands move by 0.03 a frame at most. In split screen each view has its own value (they were a full 1.0 apart).
4. **Medium and High:** the patch is never made there, and none of the 10 lists of shaders I took with it holds a line of it. **"The same to the pixel" can't be shown this way:** two runs without the patch differ as well (clock and random numbers pinned), by as many pixels as a run with it. On Maple Court on Medium 5 of 7 runs with it had one plant's shaders built another way, 0 of 8 without. The unpatched game does the same once its files arrive a little later (2 of 2 runs, one with exactly the set of a run of mine), so it is a race in loading that was there before.
5. **Dark uniform** (`core.stealthop`), contrast to what is behind it, [pictures](pictures/50-low-dark-uniform.jpg):

| | Low today | Now | High |
|---|---|---|---|
| White corridor, 15 m | 7.2 | 7.0 | 7.8 |
| Chapel stone, 15 m | 2.9 | 2.9 | 3.0 |
| House, seen from outside, 15 m / 40 m | 1.65 / 1.6 | 1.65 / 1.6 | 1.9 / 1.8 |

Not measured at 40 m against the light wall or the stone: at the corridor's far end the figure was hidden, and no clear line that long was found in the chapel.

### Your list of 22:52

- **Time of a picture, Low, St. Jasper's** (960 × 540, median of 15, runs in turns): a full screen of near wall 539 ms with, 508 without (+6 %, 3 runs); lawn 277 and 254 (+9 %); four views 1,558 and 1,477 (+5 %, 2 runs). Three ordinary views (chapel, corridor, house) 375, 670, 766 with and 380, 790, 737 without: lost in the spread. A phone decides.
- **Memory:** 28 MB as one picture. In blocks of 8 cells, where a block that is all indoors or all outdoors takes 4 bytes, **5.1 MB, and the picture loses nothing** (test: 40,000 points against the whole picture, less than 0.02 apart). Most maps take 0.1 to 4 MB; Sandfall Colosseum and Iron Maw 12, Fernwood Moon 9, the coverage map 19. The whole grid (31 MB on St. Jasper's) is dropped after loading; people ask the 5 MB copy.
- **Lost context:** forced on Maple Court; the room came back with its light. **A device that refuses the size:** faked (it says 16 at most): today's look, no black wall. A refusal for want of memory goes the same way in the code; not tried.
- **WebGPU:** keeps today's look, on purpose. It is opt-in (`?renderer=webgpu`), and the shader is written for WebGL2 only. A second version in WGSL is still to be written if you want it there.
- **Shaders:** St. Jasper's 142 behind the loading screen with it and 142 without. None built in play on Low: `warmvariants` (training range, on Low as it stands) and `warmvariants2` (St. Jasper's, set to Low for this run; as it stands it runs on High, where the patch is off).
- **Texture slots:** two more; the most any Low shader on St. Jasper's uses is now 10 of the 16 every WebGL2 device has.
- **KIT-ONE-MATERIAL:** on St. Jasper's all 172 lit materials in use have it, `kit_one` among them. Copies of props ask by their place like everything else.
- **Doors, lifts, moving parts:** they ask by where they stand at that moment. Open doors looked at in Harlan Pryce and the house; a lift not looked at. `scenarioVisuals.ts` isn't touched.
- **MapMaker, on Low:** opened the coverage map, put a roof over a room, Test: the room lost the sun, outdoors kept it. Its Test makes the grid anew each time. MapMaker's own view has none of this (from the code).
- **`view.ts`,** 19 lines added, one changed, places in fe6e2d209: the import (8); `dress()` in the asking for shaders (1532); making it right after the sun (1673); `setLevel` with the map's boxes (2325); the field and `roomMovers()`, who moves (8407); in `render`, `update` and the condition on the phone's fill (8432).

**Tests:** the grid's and the picture's nine pass, and the typecheck. No check branch, no prepush, no other flows. The coverage map's grid takes 1.2 to 2.0 s in the browser; that map runs in many flows, but only a Low one pays for it.

**Still open:** the owner's yes; a real phone's picture time, loading and memory; the e2e pictures on Low; `perf (mapmaker)`; the word of whoever has `view.ts`.

## 6. On `wip/room-sun` (26 December)

Run on `wip/room-sun` 92bffdd4a, in this container: software drawing, no phone. "Off" is the same build with `?perfoff=roomsun,roomceil`.

**In short:** no flow fails and no baseline changes. Moving things go from sun to shade. The three glass blocks need no rule. The grid was over your 2 s on Iron Maw and is under 1 s with `patches/room-sun-words-and-grid.patch`; the whole loading is still about 2 to 2.6 s longer than off on the two largest maps, so most of the cost is no longer the grid.

### 1. Flows
- **17 of 17 pass** with `CI=1`: visual, flashing11, flashingSplit5, warmvariants, warmvariants2, mobile, editortools, splitsun, splitlamps, splitwater, splitscreen3, blastview, editorux, webgpu, iphone, coverage, sceneretention. **No picture baseline changed**, so there is no list of pairs.
- **`perf:mapmaker` passes its limits** on its own setting (Medium, where the patch is off) and once more set to Low: an edit 131 ms (limit 200), a structure's edit 96 ms (600), the ground step 4.6 ms (40), Test's match ready 4.6 s (10). Low was set in a scratch copy of the script; there is no run on Low with the patch off beside it.
- These ran on 92bffdd4a without the words-and-grid patch. With that patch: the typecheck, the nine tests, and the same cells as before on eight maps.

### 2. Moving things (`pictures/51-low-moving-parts.jpg`)
- **Lifts on our maps:** none goes from open sky into a covered shaft. Those of Iron Maw's headframe and of Neon Spire were looked at on Low at the top, halfway and at the bottom: nothing wrong seen.
- **So a made case:** on the coverage map in MapMaker, a tunnel with a roof, and a deck set at three places: before it, half in, inside. The deck was placed by hand, not ridden. Its shade follows the edge across its top.
- **A buggy driven into that tunnel:** the body darkens. From the seat the dashboard goes from 132 to 96 (red, of 255); on Low today it stays between 116 and 140. It eases in, so the picture from the seat is taken partway through.
- Not done: the garage on Cedar Lane (the game wouldn't take the buggy through its door in my test) and High beside the tunnel (the run broke off).
- The two columns of the buggy's pictures aren't at the same metre; the captions say by how much.

### 3. Sheet 48's views again
Garage, Harlan Pryce's corridor, chapel, Cedar Lane's canopy: looked at beside the earlier pictures, no difference seen with the far trees' haze and the middle squares in.

### 4. Words
`patches/room-sun-words-and-grid.patch`, against 92bffdd4a: PROTOTYPE is gone from the files, `docs/LOOK.md` has its section, and the grid is faster (each column remembers its last free run).

### 5. Loading on the largest maps
Seconds until the loading screen goes, on Low, three runs each in turns (means). The two halves ran at different times and the machine was faster in the second, so compare only within a row.

| Map | Build | Grid alone | With | Off | Longer by |
| --- | --- | --- | --- | --- | --- |
| Iron Maw | as on `wip/room-sun` | 2.4 to 2.6 | 44.5 | 42.2 | 2.3 |
| Iron Maw | faster grid | 0.83 to 0.86 | 36.8 | 34.8 | 2.0 |
| Fernwood Moon | as on `wip/room-sun` | 1.1 to 1.2 | 38.2 | 36.6 | 1.6 |
| Fernwood Moon | faster grid | 0.46 to 0.48 | 28.5 | 25.9 | 2.6 |
| Sandfall Colosseum | as on `wip/room-sun` | 0.4 to 0.8 | 48.8 | 48.1 | 0.7 |

- The faster grid saves what it should in its own time. **The whole loading doesn't show it:** runs of one kind differ by up to 4 s, and something besides the grid costs 1 to 2 s. The shaders behind the loading screen were my guess; **that was wrong, see section 7.**
- St. Jasper's grid with the faster build: 0.28 s (one run).
- On a phone with a quarter of this machine Iron Maw's grid would be about 3.5 s, by arithmetic only. If that is too long: make the grid in a worker while the map loads, or save it with the map's build.

### 6. The three glass blocks (`pictures/52-low-glass-blocks.jpg`)
The glass we lay as blocks is an opaque façade picture, not a pane.
- **Neon Galleria, both skylights:** they lie on a closed roof; the floor below is indoors with or without them. The shop walls below get their pink and pale blue back, as on High.
- **Serene City:** a canopy over a raised deck. The deck does lose its sun, and on High the canopy shades it too. The ground below the deck doesn't change with the glass.
- **My recommendation: no rule.** Leaving glass out by its material would take up to 2.4 % of the indoors away elsewhere (Apex Ring; Express Lobby 1.7 %), and on High this glass throws a shadow.

**Still open:** the owner's yes; a real phone's picture time, loading and memory. (The loading and the flows: section 7.)

## 7. The loading taken apart (26 December, on 5f1a81adc)

Iron Maw and Fernwood Moon, Low, off and new in turns in one browser, four pairs each, every call to the graphics card counted. Software drawing, no phone.

**In short:** the plugin builds no extra program. What loading takes longer is the room calculation inside the map's build, and it is now less than half of what it was (`patches/room-sun-faster-loading.patch`, against 5f1a81adc). The picture is the same, byte for byte, on all 90 maps.

### Your questions
- **Does the plugin build extra programs beside the old ones? No.** Fernwood Moon 139 with and without, Iron Maw 129 with and without (one run in four has 130, or 141, on either side). No program is built twice. 61 and 51 of them carry the rooms' lines. The time spent waiting for them jumps between 0.7 and 2.4 s on both sides, with no direction to it.
- **The picture's upload:** 6 to 8 ms.
- **The first frames:** as many frames behind the loading screen (about 210 to 240) and as much time in them, both ways.
- **Does anything wait for the picture that could go on?** Yes: the map's build stands still while it is worked out; nothing reads it before the first frame. It could go into a worker. I haven't done that: with what is left it is worth it only if the phone says so.

### What it was, and is
Milliseconds in the browser: the grid, the picture made of it, its blocks.

| Map | 5f1a81adc | Sum | With the patch | Sum |
| --- | --- | --- | --- | --- |
| Iron Maw | 841 + 493 + 186 | 1,520 | 460 + 59 + 72 | 590 |
| Fernwood Moon | 455 + 198 + 82 | 735 | 234 + 74 + 51 | 360 |

My earlier table gave only the first of the three, so the picture and its blocks were missing from it.

Seconds until the loading screen goes (means of four pairs):

| Map | Build | New | Off | Longer by |
| --- | --- | --- | --- | --- |
| Iron Maw | 5f1a81adc | 36.6 | 34.7 | 1.9 |
| Iron Maw | with the patch | 34.2 | 33.1 | 1.1 |
| Fernwood Moon | 5f1a81adc | 26.1 | 25.5 | 0.7 |
| Fernwood Moon | with the patch | 26.0 | 25.1 | 0.9 |

- **The whole loading is too rough to show the gain on Fernwood Moon:** runs of one kind differ by up to 2 s in the browser. Up to where the map stands, which jitters least, the patch build is longer than off by 0.7 s (Iron Maw) and 0.4 s (Fernwood Moon), which is the calculation and little else. I can't prove that the rest of the difference is only jitter.
- Three more pairs on Fernwood Moon with a fresh browser each, before the patch: 1.1 s longer.

### What the patch does
Most of a map is sky: the two passes that make the picture stop where each column sees the sky, and blocks with nothing in them are passed over. In the grid, a step across a corner asks first what is cheap to ask. No rule changes.

### Checks on the final code
- The same picture on all 90 maps as before the patch, the typecheck, the grid's nine tests.
- **All ten flows you named pass** with `CI=1`: visual, flashing11, flashingSplit5, warmvariants, warmvariants2, mobile, iphone, editortools, splitlamps, sceneretention. No baseline changed.
- **High beside the tunnel** (`pictures/53-low-tunnel-high.jpg`): the dashboard is 116 on Low today, 95 new, 101 on High; the sunlit wall on the left is dark on both the new Low and High.

**Still open:** the owner's yes; a real phone's picture time, loading and memory.
