# River Gallery: a private preview, first draft (29 December 2026)

One walk in the engine: a riverbank in the jungle, a landing people live on, worn steps, a gallery of red plaster and
pale limestone, and a clearing with a carved monument that repeats the stepped jade motif. **Version 1: today's MapMaker
tools only.** Look D isn't in it yet. A preview: nothing is in `maps/`, no style, format or code is changed.

Built on main 54ccc0b0f from a blank map: 529 MapMaker steps, none refused. The pictures come from the running game at eye
height, 09:30 on the map's clock, High, drawn in software. I have looked at each of them, on High and on Low.

| | |
|---|---|
| ![Riverbank](1-bank.jpg) **1. Riverbank.** The river runs from edge to edge of a 240 m terrain, with wooded hills behind | ![Landing](2-landing.jpg) **2. Landing.** Thatched shelter, water jars, the way up to the gallery |
| ![Steps](3-steps.jpg) **3. Steps.** 7 m wide, 25 cm each, stepped cheeks | ![Gallery](4-gallery.jpg) **4. Gallery.** 12 x 28 m, 4 m storey, one roof bay left open; the monument shows at its end |
| ![Clearing](5-clearing.jpg) **5. Clearing.** The monument stands on three stepped tiers | ![Low](low.jpg) The same five on Low |

**What it is made of.** Three buildings and two shelters from the Build tool, 113 plain blocks (steps, paving, jetty,
beams, jade bands, monument) and 333 props and plants of our own. No Meshy, Kenney or Quaternius piece. The gallery wears
the Imperial Arena style with its materials changed: weathered plaster in red, dressed limestone, worn flagstones. The
jade band is laid by hand as half-metre blocks.

**The way through** (bots' ways, computed on the map): jetty, bank, both shelters, steps, gallery, clearing and both
houses are joined. From the bank to the clearing it is 82 m. Two trodden ways lead round the gallery, one on each side.

## What I don't like yet

1. The bank is half in the sun. "Deep jungle" wants more leaves overhead and more undergrowth at the water.
2. The middle of the landing is bare earth.
3. The river is pale blue on High and turquoise on Low; a jungle river would be browner and greener.
4. The arch hoods cut through the jade band, on both the outside and the inside.
5. Orange autumn shrubs stand in the forest beyond the arena.
6. The monument's face is simple, and its eyes read pale instead of dark.
7. The roof planks over the gallery are nearly black on both settings.
8. Bots find no way up to the monument's top. I haven't tried it as a player.

## Not proven

Frame time, draw calls, two players, how easily a fighter is seen, and any real match. No tests were run: no code changed.

## For lane A: what today's tools couldn't do

- **A plain block takes a material but no tint.** Red plaster is possible on a building, not on a block.
- **The jade band by hand** doesn't stop at arches and has no corners of its own. The damp foot's fade can't be laid at all.
- **A wide arch in the middle of a front three bays wide** is refused: it needs a bay corner. The gallery has the one-bay arch.
- **No choice of water colour** for a river, **and none of the plants** in the border forest.
- **Step lists** have no step for a new terrain, the backdrop, spawns or "Settle all props". `make.ts` does those four, and
  finds a building by one of its bays.
- **A fault:** a step list's `opening` accepts a style that doesn't exist, and the map can then no longer be drawn. (Mine
  said `window_wide`.)
- **Order matters:** a plateau made after blocks lifts them with the ground, and a prop placed under a roof lands on the
  roof until its height is typed.

`steps.json` is the list, `make.ts` runs it.
