# The Cul-de-sac's finish: today's faults (step a)

Revision 16, walked with the camera at standing, crouched and prone height, both halves, Medium by day, the worst few again on Low. **Nothing is changed;** building waits for the lead's word. Homes: A green and B red (the team homes, mirrored), C yellow and D grey (opposite each other), E green and F brick (one storey, mirrored).

![Eleven faults, marked](2027-01-02-cul-de-sac-finish/faults.jpg)

**Order I would take them in:** the stairs (1, 2), the tree house (5), the gables with their band (3, 4), the corner boards (6) and the back band (7), the window (8), then the small ones indoors and at the garages (9, 10, 11).

**Collision and sight:** 1, 2 and 5 touch pieces a player can meet, so their solid shape stays as it is today. The others are thin boards or paint. Draws and routes before and after come with step b.

**Looked at and right:** porches and their piers, picket fences, board fence and its corners, island walls and planters, kerbs, the truck, the pool. The upper rooms of C and D show outside boards within, but they have no stairs and no door, so nobody sees them from inside.

**Not known yet:** why home F's window differs from home E's; whether MapMaker has a gable piece that fits.

## Step b: built on a copy (15:45 UTC 2 Jan)

Ten of the eleven are built as MapMaker steps on a copy of revision 16; the window (8) is explained and left alone. The lead accepted the sheet; the map itself is revision 17 on `wip/cul-de-sac-finish`. The steps: [steps-finish.json](../map-briefs/maple_court/steps-finish.json) (128 pieces placed and tinted, 20 blocks resized, 1 repainted; `SEED=4711` gives the same ids; today's tool saves the copy as map format 84, revision 16 is 83).

![Before and after, same cameras](2027-01-02-cul-de-sac-finish/before-after.jpg)

| | What was done |
|---|---|
| 1, 2 stairs | The trim comes down to the ground behind the bottom post, on a thin pad that lies wholly under the first tread. At the landing it ends in a cap and a beam. The open side's trim covers the tread ends; the wall side's keeps its old top (see routes), so its teeth still show from below. |
| 3 gables | No piece of ours fits: the swept gable roof and the pediment are whole models, the gable wing and annex whole buildings. So: a sloped board along each eave. **Missing in MapMaker: a loose triangular wall piece** in any wall finish. |
| 4 bands | A white board over the ceiling slab's edge on all four sides of E, F and the five garages, and at A to D's eaves. |
| 5 tree house | The block keeps its size and wears a cracked brown finish (jungle rock, tinted). Of eight finishes tried it is the only one that looks like bark. |
| 6, 7 | Corner boards of A to D reach the ground; the white band runs round the back of A and B. |
| 9, 11 | An oak edge along the tiles in A and D. The opening's head in A to D wears one board all round. (First tried: a board on each side, which left a dark slot between them, as on the sheet above; painting the head itself put a white patch in the wall.) |
| 10 garages | Two blocks can't be joined, the line would only move to the other face. So: slim corner boards, 1 cm proud, on all five garages. |

**8, the window: a fault in the piece, not the map.** The sash window's bars lie 0.20 to 0.30 m from one face of the wall, made for thicker walls; these walls are 0.18 m. So the bars stand outside one face and never in the middle. Where that face is the outer one the window looks right, where it is the inner one they are buried in the filler. E and F each have one right and one wrong window, mirrored. The cure is in the window's measures (lane A's `edgeShapes.ts`, `blockDoorways.ts`).

### Checks

- **Walking the stairs:** 1,386 tries on old and new (three body sizes; up, down, along, from under, from the lawn; walking, sprinting, jumping). Going up without jumping ends within 0.1 m of before in every one. Without jumps 37 of 924 end more than 0.1 m apart, nearly all under 1 m, where a body brushes the trim. In one a large body sprinting straight at the trim's edge from behind stops, where before it slid past. Jumping against the trim, 42 of 462 differ.
- **Bots' routes:** 1,722 between all starts, flags and pickups; none lost, 14 differ by more than 1 m, the longest detour 6 m (start 3 to pickup 8), from one corner board at the north garage. Even a board 5 mm proud does it. **The first version broke home B's back stairs for bots** (up to 39 m longer): the raised trim on the wall side alone did, and so did the band at 5 cm. Both are changed for that; the all-maps test and the ways-out tool had not shown it.
- **Flicker:** the overlap audit (`zfight.test.ts`) found two hairlines at the north garage, where the eave boards' ends lay in the ceiling slab's plane. All ten eave boards are 2 cm shorter and end inside the gable boards; it passes now, as do all 3,363 tests the change touches.
- **Ways out**, on the final file, three body sizes, 60 s each (time up every time): 0 places outside, before and after; the places a player is fetched back from or a bot can't leave are the same few round the same spots.
- **Tests on the copy:** octagonKit, parapets, routes, play area, plan ground and all maps: pass. `paintLooks` needs its stored picture of this map made again when it lands, as with every map change.
- **Draws**, six usual views and the first again at the end:

| | 1 | 2 | 3 | 4 | 5 | 6 | 1 again |
|---|---|---|---|---|---|---|---|
| High before | 385* | 220 | 237 | 140 | 144 | 163 | 155 |
| High after | 634* | 220 | 237 | 140 | 144 | 163 | 155 |
| Medium before | 226* | 200 | 216 | 171 | 155 | 174 | 162 |
| Medium after | 203* | 200 | 216 | 171 | 155 | 174 | 162 |

\* Right after loading, this view is drawn piece by piece for about 17 seconds on both versions, then settles at 152 in both. Three fresh loads each on High, in turn, the peak: before 695, 856, 858; after 758, 865, 695. So the peak is not this change's. It does pass 650 on both, while loading only. Triangles rise by at most 2.6 %.

The opening, top the first try, below as it is now:

![The opening's head](2027-01-02-cul-de-sac-finish/opening.jpg)
