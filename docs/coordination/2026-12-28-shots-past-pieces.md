# Shots past our own pieces (SHOTS-PAST-PIECES)

28 December 2026. Branch `wip/shots-past-pieces-20261228`, off main d9d3b17a5. Boxes only: no drawn face, no map and no format changed.

**What was wrong.** A shot counts only on drawn faces inside a piece's collision boxes. Where a box was smaller than what one sees, the shot went through: at a
closed dome three in four, at the arched cairn as well, at an open door one in six.

**What is mended.** 27 pieces. In the table: of the shots aimed at what one sees of the piece, how many flew past it. The shots are real rays through the match's own physics,
from 16 sides, level and 12 degrees down, about 4 cm apart (wider on the largest pieces). The number in brackets is the worst side.

| Piece | Places (maps) | Shots past before (worst side) | after | Boxes | People's ground taken / freed, m² |
|---|---|---|---|---|---|
| `kit.door.oak_slim_open` | 116 (1) | 18.3 % (83 %) | 8.0 % (48 %) | 1 → 3 | 0.18 / 0.00 |
| `kit.door.oak_open` | 60 (1) | 14.7 % (84 %) | 6.2 % (37 %) | 1 → 3 | 0.21 / 0.00 |
| `kit.cabinet.sink_mirror` | 23 (1) | 28.1 % (36 %) | 1.2 % (2 %) | 1 → 2 | 0.00 / 0.00 |
| `kit.stall.market` | 23 (5) | 7.6 % (17 %) | 3.4 % (11 %) | 10 → 12 | 0.00 / 0.00 |
| `kit.pipe.riser` | 19 (12) | 17.2 % (39 %) | 0.4 % (1 %) | 6 → 16 | 0.01 / 0.36 |
| `kit.monument.headstones` | 14 (1) | 7.6 % (20 %) | 0.2 % (1 %) | 9 → 9 | 0.40 / 0.00 |
| `kit.hopper.tall` | 13 (7) | 10.1 % (16 %) | 0.2 % (1 %) | 6 → 8 | 0.00 / 0.53 |
| `kit.hopper.round` | 11 (6) | 7.3 % (20 %) | 0.5 % (1 %) | 7 → 25 | 0.02 / 1.03 |
| `kit.lamp.post_banner` | 10 (1) | 50.8 % (64 %) | 43.2 % (57 %) | 1 → 2 | 0.00 / 0.00 |
| `kit.window.great` | 10 (1) | 17.8 % (67 %) | 0.1 % (1 %) | 1 → 21 | 0.49 / 0.00 |
| `kit.dome.closed_8` | 7 (1) | 73.0 % (80 %) | 0.0 % (0 %) | 28 → 86 | 2.54 / 0.24 |
| `kit.door.painted_open` | 7 (1) | 14.6 % (83 %) | 6.1 % (38 %) | 1 → 3 | 0.21 / 0.00 |
| `kit.lamp.post` | 6 (1) | 28.2 % (32 %) | 1.3 % (2 %) | 1 → 2 | 0.00 / 0.00 |
| `kit.machine.piston` | 6 (4) | 10.5 % (29 %) | 0.3 % (1 %) | 5 → 24 | 0.03 / 0.36 |
| `kit.door.oak_slim_open_pair` | 5 (1) | 11.4 % (79 %) | 11.0 % (66 %) | 1 → 1 | 0.09 / 0.00 |
| `kit.door.oak_slim_open_pair_left` | 5 (1) | 11.4 % (77 %) | 11.0 % (66 %) | 1 → 1 | 0.09 / 0.00 |
| `kit.machine.cog` | 5 (3) | 6.7 % (14 %) | 0.5 % (3 %) | 12 → 28 | 0.42 / 0.85 |
| `kit.bookcase.press_tall` | 3 (1) | 5.5 % (17 %) | 1.6 % (14 %) | 2 → 3 | 0.00 / 0.00 |
| `kit.monument.obelisk` | 2 (1) | 15.9 % (22 %) | 0.0 % (0 %) | 6 → 7 | 0.00 / 0.00 |
| `kit.monument.cairn_arch` | 1 (1) | 78.2 % (84 %) | 0.2 % (1 %) | 6 → 21 | 0.00 / 0.00 |
| `kit.wall.stone_broken` | 1 (1) | 14.1 % (17 %) | 7.4 % (9 %) | 4 → 6 | 0.00 / 0.00 |
| `kit.window.great_front` | 1 (1) | 46.0 % (93 %) | 35.9 % (65 %) | 1 → 22 | 0.47 / 0.00 |
| `kit.barrier.jersey_hazard` | 0 (0) | 36.7 % (64 %) | 0.0 % (0 %) | 5 → 5 | 0.00 / 0.02 |
| `kit.bookcase.press` | 0 (0) | 5.7 % (18 %) | 1.6 % (14 %) | 2 → 3 | 0.00 / 0.00 |
| `kit.dome.closed_12` | 0 (0) | 74.5 % (81 %) | 0.0 % (0 %) | 28 → 86 | 1.81 / 0.56 |
| `kit.lamp.post_double` | 0 (0) | 41.8 % (47 %) | 1.7 % (3 %) | 1 → 3 | 0.00 / 0.00 |
| `kit.monument.cairn` | 0 (0) | 81.9 % (87 %) | 2.3 % (3 %) | 4 → 7 | 0.00 / 0.00 |

**Where people walk.** Doorways keep their width: the box of the leaf grows only on the wall's side, by its 3 cm ledges. The post at the latch has no box, nor has a
double door's frame; each would take 7 cm from the way. Lanterns, door heads and cornices hang over everybody's head. Taken ground lies
where the piece is drawn, less than 40 cm from it, which is how near a body comes. The closed dome's box is twelve-sided: at its corners up to 13 cm of air.

- St. Jasper's: all 1,888 bot ways found, 4 of them more than a metre shorter, none more than 0.3 m longer. A body of each size stands at all 41 starts and walks off
  (small, standard, large). Nobody gets through a great window (3,168 tries each for a small and a standard body).
- The same ways on nine more maps with these pieces: Backwoods, Bunker Cross, Diamond Park, Pump Tower and Sandgate as before; Iron Maw and Razor Edge within 0.4 m;
  Iron Tide 5 ways shorter.
- **Cinder Foundry changes for bots.** The pipe riser's corners stood out of its round, and that closed the gap between it and the wall for bots, not for people. It is open now.
  283 of 2,338 ways change by more than a metre, up to 21 m shorter and up to 5.7 m longer, all found. A standing body fitted
  through it with the old boxes too; with the new ones bodies of all three sizes walk it both ways. The lead keeps it: bots may use what people can walk.

**On the domes.** A box can't lean, so the steps stand a little outside the round: whoever gets onto a closed dome stands 0.3 m over the shell on average, more beside its cap.
Before, the steps lay inside the shell and nobody hung in the air, but the shots went through. The seven on Sandgate stand on roofs, and a
player can pull themselves up onto one from the parapet. Lower steps would lessen it, for more boxes a dome (not tried).

**More boxes.** St. Jasper's has 18,169 instead of 17,411, Sandgate 1,303 instead of 897, Cinder Foundry 835 instead of 779. Building the physics took 188 instead of 177 ms on St. Jasper's, a
rough reading with other work on the machine.

**Left as they are, with a word behind each in the test's list `OPEN`:** wire mesh, flags and banners (cloth), hoops and thin poles, chairs at the mess tables and school desks (one walks
through them; the tables themselves hold), flowers, goods and papers, the post at the latch. The island bed: boxes to its rim sent bots another way round the drive, up to 15 m longer, for a
wall 0.4 m high. The school pictures and the pews were tried: next to nothing changed for the shots, so they stay as on main.

**Still to mend (`OLDER`):** the hollow dome kit and its broken panels, which no map uses, and six roofs out of reach.

**The tool.** `tools/content/outside-boxes.mjs` (from the railway branch) reads turned boxes now. Two doors that stood in its list with 62 and 53 % were never wrong: their leaf has a turned
box (9 % now). It counts surface, not shots; a face behind another counts too, so its numbers are higher than the table's. `tools/content/kit/boxes.mjs` makes the boxes of round bodies.

**Checked.** The set pieces of the campus and the academy, the flicker of faces in one plane (`zfight`), `facesUpdate`, the bots' map (`navMemory`, `nav`, `navAudit`), all maps, the kit's tests
and the story maps: 763 tests. 761 passed at once; two of the academy's failed, since they knew the open doors with one box and a dorm bay with at most 138. They say three and 150 now, and
pass (run again by themselves). The content check is OK without
a rebuild, since no model changed.

**The whole `pnpm prepush`** on f14434088: 13,345 tests passed, 26 failed in three files, all three about how many boxes a piece has:
- `paintLooks` (23 maps) counts every box of every piece. Beside main's: no style of any face is new or gone on any of the 94 maps; only the number of boxes differs, and only on the pieces of
  the table. Its record is written anew.
- `doorLeafBots` counted one box an open door. It now asks more: a bot's way keeps a body off the leaf **and** the post it hangs on, wide and slim, every turn.
- `headstones`: the obelisk's boxes were up to 5 cm wider than its leaning stone. They fit within 1 to 4 cm now, seven in place of six, and one still sees past it at 0.3 m from its middle.

**Not run:** the browser flows, a match, a phone.
