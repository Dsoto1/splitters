# The Canyon: play files (private previews)

**Newest: [the-canyon-6.json](the-canyon-6.json)**, Canyon 5 with a drawn playable area that shuts the way up onto the cliffs; [its page](step-7/README.md). It needs map format 84 (main from f2d90d2b93 on).

[the-canyon-5.json](the-canyon-5.json) is Canyon 4 with its finish mended; [its page](step-5/README.md). [the-canyon-4.json](the-canyon-4.json) has three times play 3's ground; [its page](step-4b/README.md). It replaces no map, and play 3 stays as it is below.

Not a play file: [the trial copy](step-6-outline/README.md) that play 6 grew from.

# Play file 3

**The file: [the-canyon-3.json](the-canyon-3.json).** It replaces play 2 for playing. It needs the rock pieces (`kit.crag.*`) in the game, so it opens only on a build that has them. Its own name and id; it replaces no map. Plays 2 and 1 are further down.

![The board, play 2 on High, play 3 on High, play 3 on Low, from the same places](play-3-beside-the-board.jpg)

**What is new, looks only:**

- **Higher rock:** a second and third tier of the same cliff pieces, set back on grass ledges with 37 more firs. Five high faces, one behind each garage and three along the north side, with lower grassy gaps between them.
- **Steep grass** above 6 m has a darker, mossy ground, and six outcrops stand in it.
- **Ruins:** a paler stone, and single stones left standing on the broken tops. The sides turned from the sun are still darker than the board's.
- **Track:** the same line, wider, with a pale worn middle and dark edges.
- **Gravel** lies on whole 2 m squares: straight edges on Low, no small steps. Where the bed bends, two or three square corners stay.

![The stream, the track, the tower's stair. High left, Low right](play-3-details.jpg)

**One thing in play was mended, a fault of play 2:** a ruined wall ran up the middle of the watch tower's stair, over its five lowest steps. Bots only just squeezed past, and with the higher rock they no longer found the way at all. The wall now stands further west, is 2 m shorter and ends 1.3 m before the stair.

To play: the steps of play 1 below, with `the-canyon-3.json` and the name "The Canyon — Valley Road 3". Clicked through with this exact file on 30 December, on a build with the rock pieces: import, save, 11 bots, play, pause, back, and the saved map opened again after a reload, the same. No errors. Not tried on the public site.

## Checked on this exact file

The valley's floor, starts, flags, vehicles, pickups and hills are the same as in play 2, compared one by one. Bots: 12 per match, 4 minutes, 3 matches each way round, 12 matches in all, the same as for play 2.

| | Team Deathmatch, play 3 (play 2) | Capture the Flag, play 3 (play 2) |
|---|---|---|
| Downs, west : east | 219 : 230 (220 : 227) | 239 : 224 (255 : 242) |
| First shot | 8.0 to 10.8 s (7.8 to 10.8) | 8.2 to 15.4 s (the same) |
| First down | 12.7 to 17.3 s (11.2 to 17.7) | 12.8 to 18.7 s (11.9 to 18.2) |
| Flags taken, brought home | | 24, 9 (29, 11) |
| Bots' time in cutting + stream + ruins | 42 % (42 %) | 23 % (25 %) |
| Bots' time in the tower | 1.9 % (1.9 %) | 0.4 % (0.5 %) |

- **Flag carriers** spent 18 % of their way in the cutting (play 2: 41 %). The shortest way from flag to flag is the same, and 24 carries are few, so this may be chance; I have not shown that it is.
- **Nobody up on the cliff:** 1,525 tries with jump held, 0 got up. The highest anyone stood was 5.7 m, as in play 2.
- **Longest open line:** 156 m (the same). Lines over 100 m: 1,255 (1,307). No line into a start.
- **Vehicles:** all go once round both ways without damage.
- **Bots getting stuck:** 436 times in 48 minutes (428).
- **MapMaker's warnings: 2**, the same two about starts near their own flag.
- **Heaviest view, of nine:** High 169 draws and 761,000 triangles (play 2: 163 and 658,000). Low 126 draws, seen from above; from the ground 114 draws and 442,000 triangles.
- **Props:** 811 of 1,500. None floats.

![From above, north at the top](play-3-from-above.jpg)

## Still weak

- The board's cliffs are still higher and warmer, and its tiers have wider ledges.
- From the high ground at the west end the track is a thin line; the board's is broader and paler. The palest path style looked like painted road lines, so it is not used.
- The steep grass beside the stream keeps its light colour: darker ground there had hard edges on Low.

Made again through MapMaker's own commands, on a tree with the rock pieces:

```bash
packages/server/node_modules/.bin/tsx docs/handoffs/map-mergers/canyon/canyon-3.mts the-canyon-3.json
```

# The Canyon: play file 2 (private preview)

**The file: [the-canyon-2.json](the-canyon-2.json).** It needs the rock pieces (`kit.crag.*`) in the game, so it opens only on a build that has them. It has its own name and id and replaces nothing. Play 1 is further down.

![The board, play 1, play 2 on High, play 2 on Low, from the same places](play-2-beside-the-board.jpg)

**What is new:** the cliffs are the rock pieces. The valley bends once each way. The hill in the middle has a cutting through it, one metre below the ground: the shortest way from flag to flag. The stream bed is 2 m deep. Large armour, a shotgun, a burst rifle, health and grenades lie in the cutting; rockets, a shotgun and small armour in the stream. One jeep, one buggy and one tank per base, no aircraft.

![The cutting and the stream, High left, Low right](play-2-ways.jpg)

To play: the steps of play 1 below, with `the-canyon-2.json` and the name "The Canyon — Valley Road 2". Clicked through with this exact file on 30 December, on a build with the rock pieces: import, save, 11 bots, play, pause and back, no errors. Not tried on the public site.

## Checked on this exact file

Bots: 12 per match, 4 minutes, 3 matches each way round (starts, flags and vehicles swapped), 12 matches in all.

| | Team Deathmatch | Capture the Flag |
|---|---|---|
| Downs, west : east | 220 : 227 | 255 : 242 |
| First shot | 7.8 to 10.8 s | 8.2 to 15.4 s |
| First down | 11.2 to 17.7 s | 11.9 to 18.2 s |
| Flags taken, brought home | | 29, 11 (west 6, east 5) |
| Bots' time in cutting + stream + ruins | 42 % | 25 % |
| Downs there | 51 % | 24 % (play 1: 5 %, stream and ruins) |

- **Flag carriers** spend 41 % of their way in the cutting, none in the stream or the ruins.
- **Nobody up on the cliff:** 1,536 tries, running and jumping with jump held from every place near the rock: 0 got up. No bot was above it in any match either.
- **Longest open line:** 156 m (play 1: 174 m). Lines over 100 m: 1,307 (4,513). No line into a start.
- **Vehicles:** all go once round both ways without damage. Jeep 10 to 11 s, tank 18 to 19 s, buggy 15 to 21 s (the west one backs out once each way).
- **Bots getting stuck:** 428 times in 48 minutes, about 9 a minute (play 1: 19). No one place stands out.
- **Pickups:** each can be reached, the tower's only by squeezing past a wall on its stair (mended in play 3). **Props:** none floats.
- **MapMaker's warnings: 2**, the same as in play 1, one per team: all 8 starts are 8 to 11 m from their own flag, under the 20 m Capture the Flag wants, so it uses the farther half. Left as it is: the garage is both the start and the flag's home.
- **Heaviest view:** High 163 draws, 658,000 triangles (play 1: 777,000). Low 110 draws, 394,000 triangles (play 1: 100 and 350,000). Seven views.

![From above, north at the top](play-2-from-above.jpg)

## Still weak

- The cliffs are 4 to 12 m high and the board's far higher. Above them stands much plain, steep grass; from the garages that is what still looks least like the board.
- Steep grass alone does not hold a player who keeps jumping ([slope-jump.mts](slope-jump.mts)), so every grass slope has a 4 m band of rock at its foot.
- The ruins are greyer than play 1's, still darker than the board's.
- The broken ruts north of the hill look like planks from near by.
- On Low the gravel has straight, stepped edges.
- The stream is used in Team Deathmatch, hardly by flag carriers.

Made again through MapMaker's own commands, on a tree with the rock pieces:

```bash
packages/server/node_modules/.bin/tsx docs/handoffs/map-mergers/canyon/canyon-2.mts the-canyon-2.json
```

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
