# The Skyfighter: two designs of our own (first sheet)

A proposal, asked for by lane B's lead, 25 Dec 2026. Nothing is switched on: no content table, no map and no vehicle number is changed.
The owner chooses the look.

- [01-first-sheet-day.jpg](01-first-sheet-day.jpg): today's, A and B from the front, side, rear, below, 3 m and 41 m, in both team colours.
- [02-seat-night-low.jpg](02-seat-night-low.jpg): the pilot's view in first and third person, by night, and on Low.
- [skyfighter.patch](skyfighter.patch): the generator, `tools/content/prepare-skyfighter.mjs <a|b> <out.glb>`, against main 75f2e3057. The models are not in it.

**A** has two engines beside the hull, hanging wingtips and a fin on each engine: off-white, dark grey and yellow, with a pale blue light in the engines.
**B** has two lift rings, a tail boom and runners: grey-green, slate and orange-red, with an amber light under the rings and in the tail.
Both are modelled and painted in code.

## Numbers

| | Today | A | B |
| --- | --- | --- | --- |
| Triangles | 3,512 | 928 | 1,140 |
| From 40 m | the same | 484 | 624 |
| Meshes and materials | 1 and 1 | 1 and 1 | 1 and 1 |
| File, bytes | 207,452 | 125,556 | 123,060 |
| Width, metres | 6.4 | 4.1 | 4.0 |
| Hit box covered: front, side, top | 23, 38, 48 % | 45, 59, 67 % | 44, 56, 54 % |
| Drawn outside it: front, side, top (m²) | 3.50, 1.32, 3.93 | 0.38, 0.49, 1.00 | 0.65, 0.33, 0.81 |

The hit box is 3.2 m wide, 1.6 m high and 4.4 m long and stays as it is. Today's engines stand almost wholly beside it, where shots pass through them.
Ours reach 0.45 m past it on each side. They fill it more than today's does, so what one sees is nearer to what one hits.

## What else changes

- **The pilot's legs:** they hang out under today's hull. In both of ours they are inside it.
- **The view ahead:** the nose ends lower in the picture than today's in both, and is about as wide at the picture's lower edge.
- **Lights:** steady, in a second small picture in the file (1/16 of the sheet's area). A wreck puts them out by the rule all vehicles have. Not photographed.

## Flaws I see

- The largest pilot's claw tips come a few centimetres through the nose deck, in both.
- The team colour is a cast, as on today's. On the red team A's yellow turns orange, and B's own orange-red looks like a team colour on the blue side as well.
- B is thin behind the pilot: from above it leaves the rear corners of the hit box empty.
- The vanes in B's rings stand still.
- The drawn guns are only a shape: shots start where they do today, because the vehicle's data names no muzzle.

## Pages of an older version

The vehicle keeps its id, its data and its file name, so a host sends nothing an older page doesn't know (OLD-PAGE-PIECE). An older page shows the old model or, if it fetches the file after the
update, the new one; both fit the same data. This is read from the code, not played.

## Not proven

- How the pictures and frame times look on a real graphics card; all of this is software drawing.
- The wreck, the smoke and flying: only standing fighters were photographed.
- Other pilots than the largest one and two of ordinary size.
- Unit tests, provenance and lock entries: they come with the chosen design.

## Recommended

**A.** It reads as a fighter at once, also from 41 m, fills the hit box best and has the fewest triangles. Its accent would become a colour that stays apart from both teams.
