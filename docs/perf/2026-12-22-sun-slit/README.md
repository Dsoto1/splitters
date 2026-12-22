# TRIM-SUN-SLIT: thin lines of sun through solid walls (perf session, 2026-12-22)

`wip/fix-trim-sun-slit`, from main 4269f4c93. High and Medium (Low has no sun shadows). **Software rendering**: pictures
and counts; no hardware times.

Sheets, before and after: `sheet-1.jpg` (Citadel, St. Jasper's), `sheet-2.jpg` (Qasr Medina; Citadel on Medium),
`sheet-3.jpg` (St. Jasper's with two players; a house with lane A's new frieze).

## Cause
The shadow map draws every sunlit face pulled inwards by up to 1.4 cm (`normalBias`), so a face doesn't shade itself. The
level's faces are cut where boxes meet. At an inside corner (a ledge's top against a wall) the two faces end on one line,
each is pulled away from it, and sun shines through the gap into the room behind. It was live on main, not only with the
frieze: Citadel, St. Jasper's, Qasr Medina (worst), Market Town, Iron Compound.

## Fix
`game/sunSkirts.ts`: a 2 cm strip of each such face carried on past the line, inside the other box, in the shadow map only.
What the camera draws, the pull, faces.ts and the trim are unchanged. Strips are made only where the sun can light both
faces at one hour and something lies below. `?perfoff=sunskirts` turns them off.

## Checked
- 29 unit tests, the fault shown first without the strips (ledges, turned building, four suns, a whole day in a shut room), and
  MapMaker's Test, which hands the match its own faces: the same strips.
- Matched pictures: Citadel, St. Jasper's, Market Town (High and Medium), Qasr Medina, Iron Compound, Pantry Raid and the two
  frieze houses (High), St. Jasper's with two players (High). The lines are gone; no new thin shadow or acne seen.
- Pantry Raid alone and merged with lane A's wip/fixes-a-20261222: the same result.

## On the tree it lands on
Merged with main 0a3a04951 (lane A's MM-SAVE and lane B's batch in it); prepush passed on f4a4d820e. Again there:
Citadel's hall and St. Jasper's stair (`merged.jpg`), the lines gone, the sun patches kept. A Test from MapMaker on Citadel, in
the browser with its faces handed over, has the strips a plain match has (8,344 triangles). Shadow triangles stored there:
Citadel 94,663 → 103,007, St. Jasper's 499,326 → 597,120 (the costs below are from before the merge).

**Once more on the tree CI checks** (0502a06b0: lane A's 0.4 mm overlap in, edges matched within 1.9 mm): Citadel, Qasr Medina,
St. Jasper's (`joint-1.jpg`) and the two frieze houses (`joint-2.jpg`), High, strips off and on in one build: lines gone, sun
patches kept, no new thin shadow seen. MapMaker's Test on Citadel: 8,374 strip triangles, as a plain match.

## Known rest
**A few faint dots of sun remain**: on St. Jasper's landing and, with two players, on its stair rail. The landing's are gone
with the sun off and with the pull at 0, so the pull lets them in. The ray trace predicts none there, and the cause is not
found. Lapping the strips 5 mm back over their faces changed nothing and was taken out. The rail's were seen in the
pictures only, not tested apart.

**Breakable walls get no strips.** They are drawn apart (`game/breakWallVisuals.ts`). Every map was built and counted: only
test_coverage has such walls (5 sections; Riot Junction's and Glasswork Office's "breakable" entries are window panes). A
trimmed outer wall marked breakable in MapMaker is expected to let the line through as before; not pictured.

**Market Town, one view's floor tint: not the fix.** The first picture with the strips had a different coloured tint on the
floor. The same view was loaded again: three loads without the strips and a second one with them all agree (371-618 pixels
differ by more than 8 levels, against 23,000-46,000 for the odd one). So one load of five was off, and the strips alone don't
do it. What did (a lamp caught at another moment is the guess) was not found.

**The two houses' scene went from 1,582 strip triangles to 1,452, and nothing is missing.** The strips' total length is the same
with lane A's edges and with the old ones (1,409.4 and 1,409.1 m, headless); neighbouring strips are joined into fewer pieces.
A trace of the whole scene (`leak-trace.test.ts.txt`) finds no open corner with the strips and 145 m without.

**Short open ends.** The same trace finds sunlit inside corners still open for 0.1-0.8 m at a time, mostly where a strip ends:
Citadel 4.9 m in 33 places of 2,032 m (4.4 m in 32 before lane A's overlap; 474 m without strips), Qasr Medina 4.6 m in 40 (the
same before; 1,490 m without), St. Jasper's 80.5 m in 433 of 11,677 m. None lies on the dots described above (the nearest is
2 m off), so they don't explain them. Not pictured.

## Costs (counts)
| Shadow triangles stored | before | after |
|---|---|---|
| St. Jasper's | 502,790 | 604,840 |
| Qasr Medina | 137,997 | 165,731 |
| Iron Compound | 111,310 | 113,942 |
| Citadel | 94,663 | 103,179 |
| Market Town | 84,706 | 100,284 |
| Pantry Raid | 8,254 | 9,364 |

| St. Jasper's, 30 s walk | shadow triangles a second | typical frame | heaviest frame |
|---|---|---|---|
| High, one player | 35.34 → 35.46 M (+0.3%) | 580,986, unchanged | 1,204,565 → 1,332,114 (+11%) |
| Medium, one player | 10.61 → 10.66 M (+0.5%) | 174,202 → 174,178 | 363,928 → 405,157 (+11%) |
| High, two players | 306.5 → 325.1 M (+6.1%) | 5.13 → 5.43 M | 6.11 → 6.56 M |

Two players pay more because the second seat's shadows have no still-shadow cache (SEAT-SHADOW-CACHE).

St. Jasper's High, whole loads here: without the strips 294 and 248 s, with them 249 and 243 s, so the 0.8-0.9 s it takes to
find them is about 0.35 %. Loading is very slow here (software rendering), so on real hardware the share is larger.

Finding the strips, once per load, on this machine: St. Jasper's 0.80 s, Qasr Medina 0.29 s, Market Town 0.22 s, Citadel
0.14 s, Iron Compound 0.06 s, Pantry Raid 0.04 s.

## Still open
- The strips' share of the load on the owner's Mac.
