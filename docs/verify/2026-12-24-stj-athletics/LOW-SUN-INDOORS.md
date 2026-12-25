# The sun indoors on Low (LOW-SUN-INDOORS), points 1 and 2

25 December 2026, on main 811eeb23c, shipped maps as they are. Measured without a picture (rays through the level);
nothing is built yet. Low draws no sun shadows, so every face turned to the sun is lit by it, roof or no roof.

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

## What this says for point 3 (not built; to be decided first)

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
