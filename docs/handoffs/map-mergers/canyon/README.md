# The Canyon: first version to play (private preview)

**The file: [the-canyon-1.json](the-canyon-1.json).** From [Rockfall Canyon](../../../../maps/canyon.json) and [Coldwater Gulch](../../../../maps/coldwater_gulch.json); both stay as they are. It plays in the game as it is today (map format 82), has its own name and id, and replaces nothing.

Two garages face each other across a grassy valley. A farm track joins them. A dry stream bed (north) and old ruins (south) let you cross with less of the valley watching; the strong weapons lie there. Each base has a jeep, a buggy and a tank.

![The board on the left, High in the middle, Low on the right](beside-the-board.jpg)

1. Download the file.
2. On the main menu, click **MAPMAKER**.
3. Click **FILE**, then **Import file…**, and pick `the-canyon-1.json`. The bar at the top then says "The Canyon — Valley Road".
4. Click **FILE**, then **Save**. In the window "Save your map", click **SAVE**.
5. Click the small **▾** beside PLAY TEST and set Bots to **11 bots**.
6. Click **▶ PLAY TEST** (or press F5). When "Click to fight" shows, click. It starts as Capture the Flag.
7. To stop: **Esc**, then **BACK TO MAPMAKER**.
8. Another day: **MAPMAKER**, **FILE**, **Open…**, and click "The Canyon — Valley Road".

These steps were clicked through with this exact file on 30 December, on a build of the current game, without errors, up to "Click to fight" and back. Not tried on the public site.

## Checked on this exact file

- The map check finds nothing. MapMaker shows **2 warnings**, one per team: its starts are less than 20 m from its own flag, so in Capture the Flag it uses the farther half of them. That comes with the base's layout.
- **Team Deathmatch**, 12 bots, 4 matches of 2 minutes, teams swapped for half: first shot at 10.4 to 13.6 s. 138 downs, Embers 74, Tide 64, none in the first 10 s. Stream bed and ruins see 34 % of them.
- **Capture the Flag**, 12 bots, 2 matches of 3 minutes: first shot at 8.7 and 10.0 s, Embers 49 downs, Tide 57, none in the first 10 s. 44 % fall on the rise in the middle, 5 % in the stream bed and ruins: the flag run goes straight across. Captures were not counted.
- **Vehicles:** all three once round both ways, no damage, never backed out. Jeep 10 s, buggy 14 to 17 s (once 10 m wide of the line), tank 19 s.
- **No line into a start** from the ground or the ledge.
- **Longest line** between two places one can walk to: 174 m, on the grass along the edges (185 before). Lines over 100 m are fewer by a quarter.
- **High:** heaviest of five views 777,000 triangles (778,000 before), 135 to 164 draws. **Low:** at most 100 draws and 350,000 triangles.

![From above, north at the top](from-above.jpg)

## What the land is made of

- **Cliffs:** 382 flat blocks in courses, each too high to climb, in three pale tones of the concrete finish, before sand-coloured ground. Behind them and at the far backs the ground stays plain. The first 40 m were tried alone with 56 blocks, before above and after below, High left and Low right:

![The trial](cliff-trial.jpg)

- `core.pbr_rock` is a mossy brick wall when one looks at it, so it is not used; neither is limestone, which shows square tiles.
- **Road:** two wheel ruts from base to base, faint broken ones back past the ledge. The 8 m round stays as an invisible route for the drivers.
- **Ruins and tower:** single big stones instead of slates. Walls lower, in four broken steps.
- **New in the bases, not asked for:** one lamp in each start room. It was nearly dark.

## Still weak

- **Boulders are brown, not pale.** The props come only near black or brown, and a tint does not change them. **Missing:** a pale limestone variant of the round boulder. Rockfall Canyon would use it too.
- From near by the cliffs look like cut stone more than grown rock; from the bases and the track they read as banks.
- The sky has faint upright streaks low down, which come with the "Partly cloudy" picture.
- The far mountains are lower and greyer than the board's.
- Low shows the few green grass patches with straight edges.

Made again through MapMaker's own commands:

```bash
packages/server/node_modules/.bin/tsx docs/handoffs/map-mergers/canyon/canyon.mts the-canyon-1.json
```

## Rock pieces (`kit.crag.*`), second round: a trial, nothing on the map

`crag-trial.jpg` shows the same 40 m of cliff with the pieces, with the blocks, and the board. Both copies are the same map apart from the cladding.
`crag-rockfall.jpg` shows the sandstone on a copy of Rockfall Canyon; the map itself is untouched.

| Piece | Size |
|---|---|
| Cliff Face A, B | 8 m long, 4 m high |
| Tall Cliff Face A, B | 8 m long, 8 m high |
| Cliff Corner with Rubble, Cliff Corner | 4 m high |
| Tall Cliff Corner | 8 m high |
| Pale Boulder | 2.3 x 1.5 x 1.9 m |

Each in limestone (pale grey-tan with warm patches) and sandstone (darker, duller). A face stands every 8 m, the next piece on its top; forms and heights join in any order.

**How the wall is made now:** upright cracks run the whole height. Each column between two of them breaks across at heights of its own, half a metre or more from its neighbour's.
**Low** draws no grain on any furniture, so each facet carries its own slight tilt and tone.

| View | Blocks (56) | Pieces |
|---|---|---|
| Valley, High | 164 draws, 790,955 triangles | 165, 796,784 |
| Close, High | 91, 343,035 | 92, 357,610 (+4 %) |
| Valley, Low | 104, 338,491 | 106, 344,511 |
| Close, Low | 42, 87,645 | 44, 102,411 (+17 %; the first round had +21 %) |

**Does a boulder help anyone up?** A player ran and jumped at it from 24 sides, two ways each, in the match engine, with jump held for the pull-up:

| Boulder's scale | Highest standing place | On top of a 4 m wall |
|---|---|---|
| 1 | 1.57 m | 0 of 48 |
| 1.35 | 4.92 m | 48 of 48 |
| 1.8 | 4.92 m | 48 of 48 |

So beside a 4 m wall keep the boulder at **1 or smaller**, or make it a way up on purpose. At 1.8 nobody got up an 8 m wall. The bare 4 m wall and the rubble corner gave no way up either.
(The first try let go of jump in the air, so it missed the pull-up and called 1.35 safe. That was wrong.)

**Checks:** the kit's own 38 tests pass on main 8ac7b1ab5e with these pieces. The full check has not run.

Sources: `tools/content/kit/crag.mjs`, `content/kitprops/crag.json`, and `crag-shared-files.patch` for the five shared files (made on 8ac7b1ab5e).
The generated tables and models are not in here: `node tools/content/kitprops.mjs` makes them.
