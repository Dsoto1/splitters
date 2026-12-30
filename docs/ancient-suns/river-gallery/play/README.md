# River Gallery to play (private preview)

**[river-gallery.json](river-gallery.json)** is version 1 of the scene as a map file. In MapMaker: File, "Import file…", choose the file,
then ▶ PLAY TEST (its ▾ sets the number of bots; 11 bots make 6 against 6). It is made for Team Deathmatch and Deathmatch.

![A bot match in it](river-gallery.jpg)

*The match started from MapMaker after the import, on main 59781be18, High, drawn in software. I have looked at it.*

**Checked:** imported and played this way in a built page; no errors in MapMaker's validation. Two warnings remain: the gallery's
way in stands before the stone landing of the steps (it is walkable), and 37 places where two stones share a face.
Two bot matches of 12 over 3 minutes: Team Deathmatch 42 to 40 downs, first hit after 4.7 s; Deathmatch 141 downs.
No bot was without a way.

**How it plays, from the bots' matches:** it is one straight line with the gallery in the middle, where about a third of all fall. The ways
at its sides are open lawns with little cover, and the river is only the edge. There are no health pickups and no flags.
It was built as a view, not as an arena; the arena comes as its own map.

`make-play.ts` with `river-gallery-setup.json` (name, modes, starts) and the scene's `steps.json` makes the file again.

# River Gallery Arena (private preview)

**[river-gallery-arena.json](river-gallery-arena.json)**: a new map, made from a blank one with MapMaker's own steps, for 6 against 6: Team Deathmatch,
Deathmatch and Capture the Flag. Import it the same way.

![From above](arena-above.jpg)
![Twelve places, High](arena-high.jpg)
![The same places, Low](arena-low.jpg)
![Started from MapMaker after the import](arena-match.jpg)

*Drawn in software, High but for the third. I have looked at all of them.*

**The place.** The flags stand 68 m apart. Three ways: along the water (wading depth on sunken flagstones), through the two galleries and past the monument,
and through the jungle. Links: the steps in the middle, a slope in the west, and in the east a gully that runs from the jungle down to the river under a
stone slab and a fallen trunk. The platform of the monument, 2.4 m up with two stairs, is the height to hold. A great tree grows through the east
gallery's roof, another stands at the court's edge. Tall leaves stand only on the banks round the arena; along the ways there are low ferns and a few tree ferns.

**Measured**
| | |
|---|---|
| Steps | 1,360 of 1,360 taken; the same steps give the same map |
| Bots' ways | no issue; no bot without a way |
| From the platform | no start and no flag can be seen (104 eye points, 18 targets) |
| Longest open line on the bank | 44 m (sampled every 2 m) |
| Start to start | 1 of 64 pairs see each other |
| First hit, 6 against 6 | 4.9 to 7.1 s in 16 matches; the aim was 8 to 10 s |
| Kills by side, 16 matches | east 510, west 504, with the teams swapped for half of them |
| Worst place | 221 draws, 1.1 million triangles on High; 157 draws, 0.38 million on Low |

The table's sixteen matches and the draws come from the build just before the last small mends (four props off the roofs, lanterns hung again, the bank cut back at the
shelter). The final file had one match a mode: Team Deathmatch 31 to 30, Deathmatch 74 downs, Capture the Flag 26 to 23 with five flags taken.
Its downs in Team Deathmatch: yard 23 %, jungle 16 %, water 15 %, court 11 %, gully 10 %, slope 10 %, the rest under 5 % each.

**What is weak**
- First contact comes 2 to 3 s too early.
- Bots hardly fight in the galleries outside Capture the Flag (2 to 3 % of the downs each). Whether people do, only playing shows.
- Bots lose their way for a moment 20 to 35 times a match, spread out; none stays stuck.
- The rock faces on three sides read as one straight wall from above, less so from eye level.
- Where trodden earth meets moss the edge is hard, most of all on Low.
- MapMaker shows 6 warnings and no errors: among them one building's ground 15 cm through its floor, the trunk that hangs over the gully on purpose, and the river's line uphill beyond the arena.

To make it again: `PLAY=river-gallery-arena-setup.json node --experimental-transform-types make-play.ts river-gallery-arena-steps.json out.json`, on main 59781be18 or
later (this branch's own older code lacks a function it needs). Only the ids and the time of making differ in the file.
