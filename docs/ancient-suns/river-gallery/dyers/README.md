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

The top right picture runs with lane A's river colour (`"tint": "#2a8f86", "bank": "soft"`), which needs a format number. The files here play without it.

- The river fills the left side and bends behind the red dye house. A loaded boat, sunken steps, low rocks, and a stilt hut far off.
- The house's long red wall has a stepped jade band, a panel, pale quoins and a dark damp foot.
- The landing is paved with irregular slabs that run out unevenly at the water. Three cloths and three jars of powder stand at the stall, in the sun.
- A stepped pyramid stands beside the west house, seen through the dye house. From the steps it is free; from the landing only a part shows.

**Moved, compared with the first walk** (the lead agreed): the river's western half turns north-west and swings in to the house; the dye house stands in the
west shelter's place; the jetty is 26 m further east; the gallery has open fronts and a thatched roof; one start moved out of the stall.
Jetty to clearing is 88 m (87 before). River width, depth and current are unchanged.

## The arena

![Before and after](arena.jpg)

- The shelter on the landing is the red dye house now: the same walls, posts and openings, with band, panel, quoins and a hip roof.
- The galleries and houses have the deeper red. The landing is paved, the bank and the shallows are sand, low rocks and tufts break the waterline.
- Three cloths hang on a rail before the great rock, and bundles lie in the two boats.

**Checked against the first arena:** the ground, the river, the boundary, all starts, flags and pickups are the same, and every prop stands where it stood.
From the platform no start and no flag can be seen. The longest open line on the bank is 44 m, as before.

**New things that a body or a shot can touch:** the cloth rail (2.4 m high, 3.2 m long, in front of the great rock), three jars, the bundles in the boats, low rocks
along the water, and slabs whose edges stand up to about 40 cm over uneven ground. Band and panel stand about 20 cm out from the dye house's wall.

## Tested

- In MapMaker, in one browser: both first maps and both new ones imported and saved, the page loaded again, all four in the list, both new ones opened
  again and started with PLAY TEST and bots. The new ones save without a question. The two **first** maps share one id, so MapMaker asks and offers "Save as a copy".
- Bots, 6 against 6, 3 minutes: no bot was without a way.

| | First hit | Downs |
|---|---|---|
| Walk, Team Deathmatch, 1 match | 4.5 s | 100 |
| Walk, Deathmatch, 1 match | 0.6 s | 144 |
| Arena, Team Deathmatch, 2 matches | 5.6 and 5.8 s | 59 and 76 |
| Arena, Deathmatch, 2 matches | 0.4 and 0.6 s | 83 and 104 |
| Arena, Capture the Flag, 2 matches | 4.8 and 6.6 s | 52 and 78 |

The walk's matches ran before one start moved out of the stall. Deathmatch starts players close to each other, because it uses the team starts too.

| Cost, one player, software | First | New |
|---|---|---|
| Walk, High, draws at four places | 180 to 240 | 181 to 240 |
| Arena, High, draws at three places | 217 to 223 | 224 to 228 |
| Arena, High, triangles | 909,000 to 941,000 | 960,000 to 988,000 |
| Arena, High, picture time | 1,117 to 1,150 ms | 1,100 to 1,150 ms |
| Arena, Low, draws at three places | 128 to 156 | 130 to 156 |

The walk's cost is from the build before the pyramid and the stall moved.

## What is weak

- Today's water is white and striped on High. Lane A's colour cures most of it.
- In the arena's bank the edge between sand and water is still one smooth line, and between sand and grass too. The low rocks are few.
- The arena's river view has no far hut and no landmark.
- The panel has only a pattern, there are no great roots, the cloths are boards, the walk's boat is short and round. These four pieces come next.
- The leaves are dark. On Low there are no shadows, so the red is bright and flat.
- MapMaker shows 2 warnings on the walk and 6 on the arena, no errors.

**Not tested:** a real player, a real graphics card, two players on one screen, a moving approach.

To make them again (on main 59781be18): `PLAY=<walk|arena>-setup.json node --experimental-transform-types --no-warnings make.ts <walk|arena>-steps.json out.json`.
Only the time of making differs. Earlier steps of the walk: [1](walk-step1.jpg), [2](walk-step2.jpg), [3](walk-step3.jpg), [the hours tried](walk-hours.jpg).
