# SUN-STRIP-ENDS: what the dots of sun indoors are (19:48 UTC, 23 December)

Lane A saw dots of sun on the floor of its neutral study houses where TRIM-SUN-SLIT's line used to be
(docs/design/art/2026-12-22-art02-g3-rooms). The question was: open ends of the strips, or something else? **Something else, and
the smallest cure is one line.** Software rendering, one player, main a749d4fb7 with lane A's houses; no game code changed.

**Not open ends.** The tracer of docs/perf/2026-12-22-sun-slit on these houses: of 1,144 m of sunlit inside corners 0.0 m lets
sun in. The dots are there all the same.

**A crack without width.** A strip starts exactly on the line where its face ends, but it doesn't share the face's corners: over the
south wall one strip of 12 m lies against three faces of 4 m. The shadow map draws two edges on the same line with different ends, and
now and then one of its points falls between them.

**Shown in the page:** the same frame with the strips as shipped, the same strips made anew (the control), the strips started 5 mm
inside their faces (same plane, so nothing sticks out), and a sure cover inside the wall as the reference. Spots of 25 pixels and
more, brighter than the reference by over 6 grey levels, in houses j3, q3 and qc from four places each:

| | pictures | spots as shipped (and in the control) | with 5 mm |
|---|---:|---:|---:|
| High | 11 (one lost to the time limit) | 10, 29 to 66 pixels | **0** |
| Medium | 12 | 9, 57 to 553 pixels | **0** |

`sheet.jpg`: the floor, looking down. In that view the control is the same to the last pixel, and with 5 mm nothing is left (High
66 → 0 pixels, Medium 551 and 553 → 0). In the other views what moves behind the window and the arch differs from picture to
picture, so only solid spots are counted there.

**The cure proposed:** in `sunSkirts.ts` a strip's quad starts at -5 mm instead of 0. No more triangles, no more draws, nothing the
camera sees. Not built; waits for the lead's word. Not looked at: other hours, real maps, a real graphics card, the open ends the
tracer finds on Citadel, Qasr Medina and St. Jasper's (0.1 to 0.8 m each; this doesn't close them).

To repeat: the houses as in lane A's README, a build, then `node slit-weld.mjs art02_g3 <site dir> <pictures prefix> high|medium`.
