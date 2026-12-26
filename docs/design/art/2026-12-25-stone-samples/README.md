# Stone samples: a wall, a column and an obelisk in four finishes

2026-12-25, branch `wip/kit-stone`. Samples to choose the default finish from, and nothing more: no map uses them, the
old pieces still stand where they stood, and the rest of the stone kit waits for that choice.

## What I would choose

**0 · Pale limestone as the default.** It is the quietest of the four, its three pieces look most like one building, and
its joints and worn edges are clear at noon and in the evening. I expect it to sit well beside grass, plaster and brick
too, but have seen it only on sand before a pale wall. The others are good stones for particular places, and stay to pick
from:

- **Sandstone** for dry, warm places. It has the most character, above all in the evening, but its rust-coloured bands
  catch the eye; as the default they would mark every place in the game.
- **Grey fieldstone** for farms, country walls and castles. Its wall is the best of the four, its column heavier and
  darker than the others. It is also the nearest to today's dark grey.
- **Mossy grey stone** for damp or forgotten corners. On dry sand at noon it looks out of place.

## The pictures

- `1-noon.jpg`, `2-evening.jpg`: today's three pieces first, then the four finishes, from the same three places: 4 m and
  15 m away at eye height, and from above. High graphics.
- `3-big-obelisk-and-low.jpg`: the obelisk at three times its size (9.6 m), whole and at its foot; then the corner and the
  large obelisk on Low graphics.
- `4-close.jpg`: joints, edges and feet from arm's length.
- `5-change-high.jpg`, `6-change-low.jpg`: walking away from the wall and the column, a metre a picture, past the place
  where the game swaps the near model for a lighter one.

All come from the game itself, on a small test corner (none of the game's maps): plain ground and one plain wall the game
already has, the same sky and hour each time. The sheets only crop, scale and label.

## The four finishes

The same three pieces in the same sizes; they differ in the stone and in how it is worked and worn, not only in colour.

- **0 · Pale limestone.** Squared blocks of many lengths in courses of unlike height, fine dark joints, pale worn edges, a
  knocked corner here and there. A fluted column: three drums between a square base and a square slab.
- **1 · Grey fieldstone.** Rough stones of all sizes in pale lime mortar, held between squared corner stones. The column is
  a round pier of curved blocks, five courses with shifted joints; its base and slab are two stones each.
- **2 · Sandstone.** Long warm blocks with rounder edges and nothing broken off; the softer beds are weathered back and
  stained like rust. The column is a plain round shaft whose beds dip a little.
- **3 · Mossy grey stone.** Damp grey-green blocks, deeper joints, more broken edges; moss fills some joints, climbs from
  the ground and lies on whatever faces up. The column is the fluted one, more worn.

They are built stone by stone in our own code (`tools/content/kit/ruin.mjs`, settings in `content/kitprops/ruin.json`).
Nothing was bought, downloaded or made by an AI service, and no shape or picture comes from the packs they are to replace.

## Beside today's pieces

Each has its old piece's size to the millimetre, its collision boxes (the wall's one, the column's 12, the obelisk's 5)
and its bullet class (concrete); people, bots and what they can see are the same.

| | Triangles, near / lighter / far | File | Bullets it no longer stops (worst side) | Area a rifle round can’t pass |
|---|---|---|---|---|
| **Wall, today’s** | 1,296 at every distance | 88 kB | | 10.87 m² |
| 0 pale limestone | 1,282 / 160 / 26 | 57 kB | 0.3 % (8.2 %) | 10.81 m² |
| 1 grey fieldstone | 1,296 / 226 / 26 | 66 kB | 0.2 % (3.2 %) | 10.81 m² |
| 2 sandstone | 1,238 / 154 / 26 | 54 kB | 0.5 % (8.6 %) | 10.78 m² |
| 3 mossy grey stone | 1,184 / 160 / 26 | 54 kB | 0.3 % (8.2 %) | 10.82 m² |
| **Column, today’s** | 104 at every distance | 17 kB | | 4.36 m² |
| 0 pale limestone | 1,090 / 104 / 38 | 55 kB | 5 % (7.7 %) | 4.22 m² |
| 1 grey fieldstone | 1,196 / 96 / 38 | 61 kB | 5.2 % (6.8 %) | 4.23 m² |
| 2 sandstone | 1,184 / 102 / 38 | 52 kB | 5.4 % (7.8 %) | 4.26 m² |
| 3 mossy grey stone | 1,036 / 104 / 38 | 53 kB | 5.1 % (7.6 %) | 4.21 m² |
| **Obelisk, today’s** | 76 at every distance | 17 kB | | 2.3 m² |
| 0 pale limestone | 956 / 76 / 32 | 47 kB | 2.5 % (2.9 %) | 2.24 m² |
| 1 grey fieldstone | 997 / 76 / 32 | 48 kB | 3 % (3.6 %) | 2.22 m² |
| 2 sandstone | 1,022 / 76 / 32 | 48 kB | 3 % (3.6 %) | 2.22 m² |
| 3 mossy grey stone | 1,007 / 76 / 32 | 48 kB | 3.5 % (4.2 %) | 2.22 m² |

- A **wall** never costs more than today's; from 69 m on it costs an eighth to a sixth.
- Near by, a **column** has 10 to 12 times today's triangles and an **obelisk** about 13 times, because today's are plain
  blocks. From 58 m (column) and 86 m (obelisk) on they cost no more than today's.
- Two maps, one with only four columns and one with only two obelisks among the old stones, will draw about 3,900 and 1,800
  triangles more near by (in limestone). On the others the heavy old pieces (up to 2,956 triangles each) can make up for it
  once they are replaced too.
- The few **bullets** that now get past fly by the column's slightly narrower shaft, the obelisk's finer point and, seen
  end-on, the wall's worn edges; none finds a gap in the stone. The tool asks for a reason above 10 % (worst side 25 %).

## Walking away: the change to the lighter model

The game swaps the models 69 m from the wall and 58 m from the column (coming back, at 51 and 43 m), on High and Low
alike, and dissolves one into the other in 0.3 s.

What a walker sees, in these frames: nothing jumps. The stones stay where they are, as large and as bright as before: a
piece's mean colour moves by less than 3 of 255 from one picture to the next and its outline by less than a pixel. Only
the fine drawing changes: from this far the near model's thin joints come and go from one step to the next, and in the
lighter model they settle into soft, steady lines. The grey fieldstone column changes most to the eye (it loses its dark
joints), then the sandstone one (it keeps only two of its bands). The first versions did jump, in tone, joints and
width; the lighter models now take these from the near ones.

| Going away | Wall, High | Column, High | Wall, Low | Column, Low |
|---|---|---|---|---|
| 0 pale limestone | +1.4, 52 % | +1.7, 63 % | −0.9, 27 % | +2.4, 48 % |
| 1 grey fieldstone | +1.7, 42 % | +0.8, 51 % | 0.0, 19 % | +0.8, 37 % |
| 2 sandstone | +1.8, 57 % | 0.0, 57 % | −1.7, 50 % | +2.1, 40 % |
| 3 mossy grey stone | +0.1, 43 % | +1.8, 50 % | −0.9, 27 % | +0.7, 44 % |

First the change of the piece's mean colour (of 255), then the share of its pixels that change by more than 10. An
ordinary step of a metre changes 5 to 19 % of them.

**In motion** (High and Low; every frame somebody sees who runs away at 5.2 m/s, 60 frames a second): the change takes 18
or 19 frames and none of them stands out. Each changes 3 to 5 % of a piece's pixels by more than 10 of 255, at most 10 %;
running alone changes 0.4 to 8 %, at most 12 %, just before, and under 2 % after. Averaged over the frames on either side,
the walls keep their tone (within 2 of 255) and the columns turn a little lighter, by 3 to 6.

## What was checked

- **Size**: every level of all twelve models fills its old piece's size to within 0.6 mm. No two faces lie in one plane
  (none closer than half a millimetre), and none is folded, empty or turned inside out.
- **Bullets, people, bots** (`tools/content/compare-pieces.mts`): all twelve pairs inside every limit, no flag.
- **Joints**: no daylight through any piece along lines of sight from all round, from eye height and from above, except
  pinholes under 2 cm² at an obelisk's steps.
- **Every side**, close by and from above, and three walls in a row with a fourth round the corner: their courses run
  through, with one straight upright joint between two walls.
- **In the game**, on High, Medium and Low: every picture, one by one and enlarged.
- **Tests**: the 556 tests in the 20 files that read the kit or every piece (`kitprops`, `kitProps`, `palette`,
  `coverageMap`, `surfaceTypes`, `zfight` and others) pass; so do `pnpm content:check` and `pnpm typecheck`.

## What was not checked

- **A real graphics card.** The game drew these pictures without one, so its speed was not measured, and edges and thin
  joints may look a little different on a player's screen.
- **The change at full speed on a player's screen**: its frames were taken, looked at and measured one by one; nobody has
  watched them run.
- **A real map** with its own sky and neighbours, other players and bots; and a split screen, where the game swaps the
  models at three quarters or half of those distances.
- **MapMaker's own screen**: the pieces have their pictures in the palette, under "Gothic" beside our other stone walls,
  but nobody opened it there.

## What still doesn't look right

- **The lighter columns are plainer**, as they may cost no more than today's 104 triangles: 11 flutes instead of 16, no
  small round under the slab, soft bands for joints. They are about 40 pixels tall there on a full HD screen, but the game
  goes by distance alone, so a strong scope shows them enlarged. That is so for every piece of our own kit.
- **Fine lines and streaky stains** show on the stone from close by. Both come from the stone picture that all the game's
  stone uses; today's column and obelisk show them too. A better picture would help them all.
- **The flutes are soft** on High and Medium with the sun behind you, half hidden by those stains. In evening light and on
  Low they stand out.
- **The fieldstone column** is more regular than the rubble of its wall.
- **On Low** the rough middle of the column's square base shows as a soft lump.
- **Thin joints flicker a little** in the near models when one runs far off, where a joint is thinner than a pixel. From
  one frame to the next, 56 to 69 m away, 0.4 to 4 % of a piece's pixels change by more than 10 of 255 on High and 2 to
  8 % on Low, most on the fieldstone wall; today's darker and plainer wall and column stay under 1 %. The small obelisk
  does it too, from 40 to 60 m (seen, not counted). The lighter models are calm. Part of it is how a graphics card
  shades faces narrower than a pixel. A setting in the game's own material, which is no part of these samples, may take
  much of it away; so far that was only tried in a test drawing outside the game.
- **The large obelisk's joints** turn into soft bands at 86 m.
