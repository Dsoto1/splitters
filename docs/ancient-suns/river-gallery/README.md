# River Gallery: a private preview, two versions of one scene (29 December 2026)

One walk in the engine: a riverbank in the jungle, a landing people live on, worn steps, a gallery of red plaster and
pale limestone, and a clearing with a carved monument that repeats the stepped jade motif. A preview:
nothing is in `maps/`, and no style, format or code of the game is changed.

- **Version 1** uses today's MapMaker tools only. Its jade band is laid by hand as blocks.
- **Version 2** is the same scene with look D (jade frieze, damp foot, cornice), switched on locally. The hand-laid band is out.
  The style's window sills, lintels and stone wall piers stay.

Built on main 54ccc0b0f from a blank map: 1,063 MapMaker steps for version 1 and 1,007 for version 2, none refused. The
pictures come from the running game at eye height, 09:30 on the map's clock, drawn in software. I have looked at each of
them, on High and on Low. [REBUILD.md](REBUILD.md) says how a player builds it again from a blank map.

## Version 1

| | |
|---|---|
| ![Riverbank](1-bank.jpg) **1. Riverbank.** Great crowns on both banks, big leaves, ferns and papyrus at the water | ![Landing](2-landing.jpg) **2. Landing.** Planks from the jetty to the steps, baskets, washing, boats, nets, a fire place |
| ![Steps](3-steps.jpg) **3. Steps.** 7 m wide, 25 cm each, stepped cheeks | ![Gallery](4-gallery.jpg) **4. Gallery.** Pale plaster ceiling, two roof bays open, hoods in limestone, the band ended at each arch by a small stone |
| ![Clearing](5-clearing.jpg) **5. Clearing.** Paving level with the ground, the jungle close around it | ![Settlement](6-settlement.jpg) **6. From the jetty.** The whole settlement |

![Low](low.jpg)

*The same six on Low.*

**What it is made of**, beside MapMaker's budgets:

| | Used | Budget |
|---|---|---|
| Solid blocks (steps, paving, jetty, beams, bands, monument) | 167 | 3,000 |
| Props | 94 | 1,500 |
| Different prop models | 28 | 120 |
| Lights | 4 | 256 |
| Trees, ferns, big leaves, boulders (counted apart from props) | 713, of 11 species | |

Three buildings and two shelters come from the Build tool. No Meshy, Kenney or Quaternius piece. The gallery wears the
Imperial Arena style with its materials changed: weathered plaster in red, dressed limestone for corners and hoods, worn
flagstones.

**The way through** (bots' ways, computed on this map): jetty, bank, both shelters, steps, gallery, clearing and both
houses are joined; least headroom 2.98 m. From the bank to the clearing it is 80 m. Two trodden ways lead round the
gallery, one on each side.

## Version 2 beside it: look D

Left is version 1, right is look D. Same cameras, same light.

**The gallery's front at 6 m.** ![](pair-8-front-6m.jpg)

**The same at 18 m.** ![](pair-7-front-18m.jpg)

**Indoors.** ![](pair-9-indoors.jpg)

**The east house at 6 m.** ![](pair-10-house.jpg)

**The six places.** ![](pair-3-steps.jpg) ![](pair-4-gallery.jpg) ![](pair-2-landing.jpg) ![](pair-6-settlement.jpg) ![](pair-1-bank.jpg) ![](pair-5-clearing.jpg)

**All ten on Low.** ![](pairs-low.jpg)

**What D does.** The band runs round all three buildings, outside and inside, unbroken over the arches. It lies in one line
with the cornice, and both houses now belong to the gallery. At 18 m it reads as one drawn line. In version 1 the houses have
no band at all, because laying it by hand costs 56 blocks for the gallery alone.

**What to know about it**

1. D's damp foot takes the place of Imperial's stone foot. Imperial's dark skirting boards indoors are gone as well.
2. The arch hood stands in front of the band, and the band covers the top corner stone. Both may stay (the lead's word).
3. Beside the house's door the piers leave only one step of the band on each side, and it stops at the door without an end piece.
4. The damp foot is hard to see on dark red in shade; it shows best in the sun.
5. A fine dotted line runs along the foot on dark red in shade. It is known from the earlier study of look D (its Defect 1:
   the thin top edge of the damp slab) and needs our code.

## The same to play on

`same.ts` compares everything solid in the two maps as played:

| | Version 1 | Version 2 |
|---|---|---|
| Solid boxes | 1,014 | 958 |
| Only in this version | 56, all of the hand-laid band | none |
| Terrain, spawns | same | same |
| Bots' ways (12 pairs of places) | same lengths and headroom | same |
| Trim boxes, drawn only | 244 | 444 |

So routes, cover and sight lines are the same, with one small exception: the hand-laid band is solid. It stands out from the
wall by 4 to 7 cm, 3 m above the floor. A shot or a grenade can touch it in version 1; look D's band is only drawn.

## The walk, both versions side by side

[walk.mp4](walk.mp4): 25 seconds from the jetty to the clearing, 15 pictures a second, 4.6 MB. The same path in both, at eye height, on High; left
version 1, right look D. It was made picture by picture with the water, leaves and clouds moving at their own pace, so it says
nothing about speed.

## What look D costs

Separate page loads, four places on the walk (jetty, steps, gallery, clearing). Each cell is the lowest and highest of the four.

| | Draws, version 1 | Draws, D | Triangles, version 1 | Triangles, D |
|---|---|---|---|---|
| Low, one player | 108–133 | the same | 210,000–222,000 | 2,700–4,200 more |
| High, one player | 162–232 | the same | 745,000–855,000 | 2,700–4,800 more |
| Low, two players | 179–242 | the same | 289,000–381,000 | 5,400–8,500 more |
| High, two players | 258–341 | the same | 952,000–1,110,000 | 5,400–8,500 more |

Materials, shaders and texture memory are the same; the models take about 0.5 MiB more.

**Picture time, software drawing, only D against version 1:** one player on High 4% faster to 5% slower, one player on Low 3 to 13% slower,
two players on Low 0 to 9% slower. Two players on High were 7 to 31% slower in the first pair of loads and 4 to 12% in a second.
Every other row comes from one pair of loads. The times jump in steps of about 17 ms and vary from load to load, so a small extra
cost is likely but its size isn't known. A real graphics card must say.

## How well a fighter is seen

A light, a dark and a green body, at 6 and 18 m, on High. The 18 m pictures are enlarged twice.

![](fighters.jpg)

- **Before the gallery's front** all three stand out from the red wall at both distances, in both versions.
- **From the foot of the steps, 6 m,** the heads of the light and the green body reach the band. The green one's runs into the green
  triangles, in both versions at this spot. D's band also runs on over the arch, so there it can happen in more places.
- **Before the big leaves** the light body stays clear. The dark and the green one sink into the leaves at 18 m; the green one is
  given away mostly by its blue shorts.
- **Inside the big leaves** a fighter was wholly hidden at 6 and at 18 m (tried once, on High, with look D). Those leaves stop nobody
  and no shot. The planting is the same in both versions. For a real map I would keep them off the edges of the ways.

## What I don't like yet

1. The bank is thick with plants but not dark: from where you stand the crowns don't close overhead, and much sky shows.
2. A strip of pale gravel runs along the water. The river tool lays it and offers no other edge.
3. The steps lie half in a tree's shadow on High. On Low they are in the light.
4. The river is pale blue on High and turquoise on Low.
5. On Low the ground at the bank changes from green to brown with a hard edge.
6. The monument's face is still made of blocks. Eyes and mouth are dark and set back now, but it is a plain face.
7. One orange shrub still shows behind the clearing, on the right.
8. The big leaves are all one bright green, brighter than the trees.
9. Bots find no way up to the monument's top. I haven't tried it as a player.

## Not proven

Speed on a real graphics card; how a fighter is seen on Low, in motion, in the gallery's shade or before other walls; and any real
match. No tests were run: no code changed.

## Effects that need our code

What a player can't get from today's MapMaker, in the order I would build it:

1. **Look D's three parts as switches on a building**: frieze, damp foot, cornice, each on or off, with the band's material.
   Main can already draw all three from a style's file; only the way in for a player is missing. Turning D on keeps the style's
   sills, lintels and wall piers.
2. **The dotted line on the damp foot** (Defect 1 of the earlier study), and an end piece for the band at tall doors.
3. **A tint for a plain block.** Red plaster is possible on a building, not on a block.
4. **A river's colour and edge.** The strip along the water is always gravel.
5. **The plants of the border forest.** Its orange shrubs don't suit a jungle.
6. **A carved face.** Blocks give a plain one. This needs a piece of our own.
7. **A denser jungle crown** that closes overhead. With today's trees much sky shows.

## For lane A: other things today's tools couldn't do

- **A wide arch in the middle of a front three bays wide** is refused: it needs a bay corner. The gallery has the one-bay arch.
- **Step lists** have no step for a new terrain, the backdrop, spawns or "Settle all props". `make.ts` does those four, and
  finds a building by one of its bays.
- **A fault:** a step list's `opening` accepts a style that doesn't exist, and the map can then no longer be drawn. (Mine
  said `window_wide`.)
- **Order matters:** a plateau made after blocks lifts them with the ground, and a prop placed under a roof lands on the
  roof until its height is typed.

**Files:** `steps.json` and `steps-d.json` are the two lists, `make.ts` runs one, `look-d-style.json` is the local style (put it
in `content/styles/` as `proto_rg_d.json` and run `node tools/content/setpieces.mjs`), `same.ts` compares two maps.
