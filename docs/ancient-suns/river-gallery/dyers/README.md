# The Dyers' Landing: two maps to play (private preview, 30 December 2026)

The River Gallery walk and the 6 against 6 arena, both reworked towards the owner's target painting. The two first maps stay as they are.
These are new files with their own ids and names. Nothing in `maps/` is touched, no code, no new format number.

- **[dyers-landing-walk.json](dyers-landing-walk.json)**: the walk, for Team Deathmatch and Deathmatch.
- **[dyers-landing-arena.json](dyers-landing-arena.json)**: the arena, for Team Deathmatch, Deathmatch and Capture the Flag.

**To play:** in MapMaker choose File, "Import file…", then ▶ PLAY TEST (its ▾ sets the number of bots; 11 make 6 against 6).
Both files have map format 82.

All pictures come from a software renderer, at 08:00 on the map's clock (the first maps at their own 09:30).

## The walk

![The painting beside the walk](walk.jpg)

The first walk on the left, the new one on the right, same camera, 08:00 and High. The house and the river moved, so the bank picture shows two different places:

![The walk, before and after](walk-compare.jpg)

[The way in, 12 seconds](walk-approach.mp4)

The top right picture runs with lane A's river colour (`"tint": "#2a8f86", "bank": "soft"`), which needs a format number. The files here play without it.

- The river fills the left side and bends behind the red dye house. A loaded boat, sunken steps, low rocks, and a stilt hut far off.
- The house's long red wall has a stepped jade band, a panel, pale quoins and a dark damp foot.
- The landing is paved with irregular slabs that run out unevenly at the water. Three cloths and three jars of powder stand at the stall, in the sun.
- A stepped pyramid stands beside the west house, seen through the dye house. From the steps it is free; from the landing only a part shows.

**Moved, compared with the first walk** (the lead agreed): the river's western half turns north-west and swings in to the house; the dye house stands in the
west shelter's place; the jetty is 26 m further east; the gallery has open fronts and a thatched roof; one start moved out of the stall.
Jetty to clearing is 88 m (87 before). River width, depth and current are unchanged.

## The arena

The first arena on the left, the new one on the right: same camera, 08:00 and High for both. The first map was set to 08:00 in a copy, for the picture only.

![The arena, before and after](arena.jpg)

- The shelter on the landing is the red dye house now: the same walls, posts and openings, with a panel, quoins and a hip roof. Its jade band makes one step and runs round the corner posts.
- **The river side:** sand in uneven bays, low rocks, half-sunk slabs, driftwood and tufts of grass break the water line. One paved way runs from the house to worn steps in the shallows.
- **The view:** a stilt hut far off on the river, more mist, and a stepped pyramid over the far trees, seen from the steps. All of it stands outside the boundary.
- Three cloths hang on a rail before the great rock, bundles lie in the two boats, the landing is paved, the red is deeper.

**Checked by script against the first arena:** the ground, the river, the boundary, all starts, flags and pickups are the same. No prop moved.
24 plants are gone: 20 on the far bank, in the gap for the pyramid, and four small ones where the paved way runs. None of them was cover.
From the platform no start and no flag can be seen. The longest open line on the bank is 44 m, as before.

**New things that a body or a shot can touch:** the cloth rail (2.4 m high, 3.2 m long, in front of the great rock), three jars, the bundles in the boats,
sand and grass mounds up to about 15 cm, slabs whose edges stand up to about 40 cm over uneven ground, and the low rocks. The rocks rise 40 cm over the water at most.
The shallows' floor lies deeper, so for someone wading a rock is up to 87 cm of cover.

[The way in, 12 seconds](arena-approach.mp4)

## Tested

- In MapMaker, in one browser: both first maps and both new ones imported and saved, the page loaded again, all four in the list, both new ones opened
  again and started with PLAY TEST and bots. The new ones save without a question. The two **first** maps share one id, so MapMaker asks and offers "Save as a copy".
- Bots, 6 against 6, 3 minutes: no bot was without a way.

| | First hit | Downs |
|---|---|---|
| Walk, Team Deathmatch, 1 match | 4.5 s | 100 |
| Walk, Deathmatch, 1 match | 0.6 s | 144 |
| Arena, Team Deathmatch, 2 matches | 5.6 and 5.8 s | 63 and 71 |
| Arena, Deathmatch, 2 matches | 0.4 and 0.6 s | 72 and 104 |
| Arena, Capture the Flag, 2 matches | 4.8 and 7.2 s | 65 and 73 |

The walk's matches ran before one start moved out of the stall. Deathmatch's first hit is the same on the first arena (0.4 and 0.6 s, the same two matches), so it belongs to the mode's starts and not to these changes.

| Cost, one player, software | First | New |
|---|---|---|
| Walk, High, draws at four places | 180 to 240 | 185 to 236 |
| Arena, High, draws at four places | 217 to 224 | 221 to 242 |
| Arena, High, triangles | 869,000 to 941,000 | 994,000 to 1,035,000 |
| Arena, High, picture time | 1,117 to 1,167 ms | 1,083 to 1,250 ms |
| Arena, Low, draws at three places | 128 to 156 | 130 to 157 |

The 242 is the look from the steps over the river, with the pyramid; the lead's limit is 240. The other three stay at 230 or less.

## What is weak

- Today's water is white and striped on High. Lane A's colour cures most of it.
- In the arena a short stretch of the water line beside the boat is still smooth. The sand mounds show straight edges from close by.
- The arena's pyramid is plain, and from the landing the trees and the house hide part of it.
- The panel has only a pattern, there are no great roots, the cloths are boards, the walk's boat is short and round. These four pieces come next.
- The leaves are dark. On Low there are no shadows, so the red is bright and flat.
- MapMaker shows 2 warnings on the walk and 6 on the arena, no errors.

**Not tested:** a real player, a real graphics card, two players on one screen. The two films run at 10 pictures a second along a set line; they say nothing about the frame rate.

To make them again (on main 59781be18): `PLAY=<walk|arena>-setup.json node --experimental-transform-types --no-warnings make.ts <walk|arena>-steps.json out.json`.
Only the time of making differs. Earlier steps of the walk: [1](walk-step1.jpg), [2](walk-step2.jpg), [3](walk-step3.jpg), [the hours tried](walk-hours.jpg).
