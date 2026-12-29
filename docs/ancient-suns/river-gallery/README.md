# River Gallery: a private preview, second pass (29 December 2026)

One walk in the engine: a riverbank in the jungle, a landing people live on, worn steps, a gallery of red plaster and
pale limestone, and a clearing with a carved monument that repeats the stepped jade motif. **Version 1: today's MapMaker
tools only.** Look D isn't in it yet. A preview: nothing is in `maps/`, no style, format or code is changed.

Built on main 54ccc0b0f from a blank map: 1,066 MapMaker steps, none refused. The pictures come from the running game at eye
height, 09:30 on the map's clock, High, drawn in software. I have looked at each of them, on High and on Low.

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
| Trees, ferns, big leaves, boulders (counted apart from props) | 716, of 11 species | |

Three buildings and two shelters come from the Build tool. No Meshy, Kenney or Quaternius piece. The gallery wears the
Imperial Arena style with its materials changed: weathered plaster in red, dressed limestone for corners and hoods, worn
flagstones.

**The way through** (bots' ways, computed on this map): jetty, bank, both shelters, steps, gallery, clearing and both
houses are joined; least headroom 2.98 m. From the bank to the clearing it is 80 m. Two trodden ways lead round the
gallery, one on each side.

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

Frame time, draw calls, two players, how easily a fighter is seen, and any real match. No tests were run: no code changed.

## For lane A: what today's tools couldn't do

- **A plain block takes a material but no tint.** Red plaster is possible on a building, not on a block.
- **The jade band by hand** doesn't stop at arches and has no corners of its own. The damp foot's fade can't be laid at all.
- **A wide arch in the middle of a front three bays wide** is refused: it needs a bay corner. The gallery has the one-bay arch.
- **No choice of water colour** for a river, **none of its edge** (always gravel), **and none of the plants** in the border
  forest.
- **Step lists** have no step for a new terrain, the backdrop, spawns or "Settle all props". `make.ts` does those four, and
  finds a building by one of its bays.
- **A fault:** a step list's `opening` accepts a style that doesn't exist, and the map can then no longer be drawn. (Mine
  said `window_wide`.)
- **Order matters:** a plateau made after blocks lifts them with the ground, and a prop placed under a roof lands on the
  roof until its height is typed.

`steps.json` is the list, `make.ts` runs it.
