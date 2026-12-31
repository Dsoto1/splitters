# Trial: two 1.5 m doors that open, at St. Jasper's (31 December 2026)

A trial on private copies of the map (the 92-door save 49899d2c5d, with and without the two doors), on a private branch from f95abf9404. Nothing of it is in the
game: no map changed, no format number. One loose open door (prop_ivhrtchhm5) and one that was part of a cadet's room furniture (at 46, 4, 40.3) became doors by hand.

![Sheet](sheet.jpg)

**How it is made.** The map file holds a new prop, "Slim Oak Door by hand". As the map opens for play the game puts a real door there: the same planks, straps and
frame, its leaf 1.35 m wide, into the room, hung as today's. The furniture's room set stands beside it without its door.

| Asked | Found |
|---|---|
| Way through beside the open leaf | 1.40 m (1.32 today) for small, standard and large bodies, both ways; shut, nobody passes |
| Bots, four from each side | 8 of 8 through at both doors on four seeds, also with the door shut on them every 3 s |
| Somebody in the swing or the opening | 24 spots, three body sizes, both doors: nobody moved, everybody walks away; it does not shut on somebody in the opening |
| Shots | meet the leaf where it is drawn: 1,296 at each of 0, 25, 50, 75 and 100 % open, at each door |
| Prompt and Use | from both sides to 2.5 m; 200 uses at each door, right each time |
| Save and reopen in MapMaker | the same file; the doors stay |
| The newer 96-door save | the same results for all of the above |

One difference from today: the still open leaf stops a body. A working leaf doesn't once it moves or stands open, as with all the campus's doors: it stops shots only.

**32 against 32.** Six seeds, 3 minutes each: a tick takes 4.25 ms without the doors and 4.24 with them. No bot went through either opening in those matches,
with or without the doors. So 12 of the 64 were sent to and fro through both, four seeds, 2 minutes each:

| | as today | the doors, left open | the doors, shut again every 4 s |
|---|---:|---:|---:|
| crossings | 2,041 | 2,089 | 1,852 |
| one bot over 8 s about it | 218 | 204 | 247 |
| tick, ms | 4.25 | 4.39 | 4.48 |
| snapshots to one player, kB/s | 82 | 80 | 82 |
| door events, bytes/s | 0 | 0.5 | 29.5 |

The last column's extra 0.2 ms came on every seed: bots look again at what they see each time any door moves. It is so for every door of the campus.

**Drawing.** SOFTWARE drawing at 480 x 270, no graphics card here: the times compare the two, they say nothing of frames a second on a real machine. **The aim of
50 to 60 a second is not tested.** Milliseconds a frame, middle / slowest twentieth / slowest, two runs of 25 s each; the door open:

| | draws today | draws now | today | now |
|---|---:|---:|---|---|
| High, loose, from the hall | 245 | 254 | 480 / 696 / 767 | 461 / 495 / 726 |
| High, loose, from the room | 159 | 162 | 410 / 472 / 632 | 401 / 476 / 611 |
| High, cadet, from the hall | 192 | 173 | 440 / 685 / 761 | 414 / 433 / 516 |
| High, cadet, from the room | 298 | 269 | 690 / 719 / 742 | 554 / 576 / 618 |
| Low, loose, from the hall | 213 | 220 | 231 / 250 / 279 | 223 / 238 / 275 |
| Low, loose, from the room | 112 | 110 | 192 / 207 / 225 | 186 / 202 / 227 |
| Low, cadet, from the hall | 134 | 135 | 199 / 218 / 320 | 198 / 215 / 278 |
| Low, cadet, from the room | 222 | 228 | 300 / 325 / 372 | 296 / 312 / 348 |
| High, two players, four views | 289 to 472 by view | up to 20 more | 628 to 764 (middle) | 621 to 761 |
| Low, two players, four views | 256 to 455 by view | up to 24 more | 357 to 429 (middle) | 347 to 461 |

Where fewer are drawn now, the match had moved on. No view is slower beyond what two runs of the same differ by, but for one: Low, two players, the loose door
from the hall: 461 against 419, with single runs from 401 to 492.

**An older version of the game** (tried with the code of 49899d2c5d)

- The map file: it refuses to play it, naming both props as unknown. Its MapMaker opens it with the two errors and keeps the props on saving.
- Joining a newer host: its map opens. It has a 2 m Dorm door in each 1.5 m opening (the sheet's last row): panelled, its frame round the plaster, the knob in the wall.
  It opens and shuts with the host's. Loaded and drawn, not played over a network.

**For more than two** (30 in furniture, 86 loose): no prop more; 86 fewer. Things that think each tick would be 213 of 300. Not measured with more than two.
Each bot today goes through every shut door by hand of the map; a change that looks only near it (the same matches, move for move) is on the private branch.

**The code:** [camp-slimdoor.patch.txt](camp-slimdoor.patch.txt), the private branch's three commits whole, models too: `git am` on f95abf9404.
