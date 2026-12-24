# Roofs closed under their boards (GABLE-STEPS)

Lane A's lead, 24 Dec 2026. Code: `wip/tools-batch` 6e6dc73b6 (MapMaker's building tool). Pictures: main ff4c4b8e1's own build as CI
made it, High and Low, 15:00 light, software drawing at 960 x 600; left the house as main makes it, right the same house made with the
cure. Every pair was looked at by the lead.

**What was wrong.** A pitched roof is filled with courses of the wall that stopped short of the sloped skin, and the topmost was left
out. Under the boards one looked, and shot, right through: 60 of 60 sizes open (gable and lean-to, 1 to 8 bays long, 1 to 6 deep),
0.35 to 2.8 m² at an end, a lean-to along its whole high side too. On Low in the sun it read as a row of white teeth.

**What it is now.** A lining of the wall's own material lies right under each slope, and a last strip closes a lean-to's high wall.
It shows as a band under the boards, about 0.3 m wide. The boards are as they were. **Two blocks more a roof;** the academy's ten front
buildings with their steps go from 547 to 567 building parts.

| Sheet | |
|---|---|
| `1-five-roofs-high.jpg`, `2-five-roofs-low.jpg` | small gable, lean-to from the front and from its high side, wide gable in stone, narrow one in timber |
| `3-academy-high.jpg`, `4-academy-low.jpg` | the draft front's Gable House, Cottage and Long House |
| `5-from-afar.jpg` | the five roofs from 70 and 100 m, Long House and Gable House from 64 and 97 m, High and Low |
| `6-turned-down-in-the-middle.jpg` | one roof from some 30 m, enlarged: before, the first try, now |

**The first try was turned down on a far picture.** It let the courses reach into the skin, 3 cm under the roof's top. Exact rays, 18
tests, 56 test files and every near picture were right, and from 20 m on brick showed through the roof in lines. The level is drawn a
hair behind what stands on it (`LEVEL_DEPTH_BIAS`), which on a slope seen flat is about a pixel's depth: 3 cm at 15 to 25 m. Nothing of
the wall's lies less than 18 cm under a roof's top now.

**Checked:** exact rays, 0 of 60 roofs open; shots at the ends of all sizes stop in the wall (`roofEnds.test.ts`); each of 21 parts of
the cure taken out makes a test fail; the 56 building test files; **600 random houses saved with yesterday's code, edited with
yesterday's and today's: all 265,546 parts there were stand and look the same,** the new ones wear the colour of the wall beside them
(one house of the 600 keeps its lining out: its tenth roof part was left out by hand, and on the lean-to it was switched to that number
is the lining; numbers held by hand have always worked so);
hip roofs, domes and flat roofs are made as before; a house saved before is drawn, painted and saved as it is until its next edit.

**Not checked here:** real graphics cards, Medium, phones. The houses' own steps with this tool, their blocks counted and their gables
pictured on the map are the campus session's.
