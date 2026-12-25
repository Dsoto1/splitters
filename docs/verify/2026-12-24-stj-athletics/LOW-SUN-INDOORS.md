# The sun indoors on Low (LOW-SUN-INDOORS)

25 December 2026, on main 811eeb23c, shipped maps as they are. Measured without a picture (rays through the level);
that is points 1 and 2. **Points 3 and 4, the prototype with its pictures, are at the [end](#3-and-4-the-prototype).** Low draws no sun shadows, so every face turned to the sun is lit by it, roof or no roof.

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
