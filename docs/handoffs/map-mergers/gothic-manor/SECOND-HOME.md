# The manor's pieces in a second map

**Map:** a copy of Ravenscroft Hall, because it has a dark galleried library, where bookcases, ladder, rails and a chandelier each have a job, and closed outside walls for the lit windows.

**Result:** all six pieces work there without a change to scale or collision, and no view needs more than one draw more. One needs mending: **a fighter before the bookcase's pale books is harder to see.** The windows don't outshine anybody, but they light up only when the map's clock says night.

![Before beside after, High and Low](second-home.jpg)

30 December 2026, on `wip/lane-b-round-20261230` fdfc6191a. Placed with MapMaker's own actions (21 steps); nothing in `maps/`, no map file kept. The copy was imported in MapMaker, saved, reopened (141 things) and played. Pictures and counts are **software** drawing. The map ships in a grey storm light; the two night rows are the same copies with the clock at 21:30.

## What stands where
- **Chandelier** under the library's ceiling, in place of the map's own; a second old lamp that hung in mid-air lost its fixture. Both lamps' light stays.
- **Four bookcases,** two under the gallery and two on it; **two ladders.**
- **Balustrade:** five lengths over the gallery's solid boards, two free-standing before the library's north door.
- **Lit windows:** pointed on the north and south walls, square on both.

## Checked
- **Scale:** the rail reaches a fighter's waist, the bookcase nearly twice their height. Both look right.
- **Floating or cutting in:** none seen from close up. A first try with a rail through the yard's side wall and two windows inside a thicker wall was put right.
- **On foot** (the game's own movement, ten walks): nobody catches on a post, a bookcase or a ladder; rails stop a player. The routes tried between seven places all exist, at most 2 m longer.
- **Shots:** through the free rail 65 % of the rays pass between the balusters, none through the hand rail or foot rail. Beside the pointed arch a shot hits the wall, not an invisible corner.
- **Draws and triangles of the same view, before → after:**

| View | High draws | High triangles | Low draws | Low triangles |
|---|---|---|---|---|
| Library | 194 → 170 | 269k → 285k | 135 → 111 | 143k → 159k |
| Under the gallery | 181 → 182 | 294k → 308k | 113 → 114 | 146k → 160k |
| Gallery | 150 → 126 | 271k → 287k | 93 → 69 | 124k → 140k |
| North yard | 204 → 180 | 304k → 320k | 133 → 108 | 152k → 168k |
| South front | 200 → 176 | 248k → 264k | 153 → 129 | 166k → 182k |

Most of the saving comes from the two old lamp fixtures that went, not from the pieces.

- **How a fighter stands out** (colour distance to what is behind them, mean of four pictures, before → after; more is better):

| Fighter | High | Low |
|---|---|---|
| Before a bookcase under the gallery, two fighters | 18.3 → 15.8, 17.2 → 14.7 | 24.9 → 19.9, 19.0 → 15.6 |
| Before a bookcase on the gallery, seen from 13 m | 27.7 → 17.8 | 27.3 → 16.6 |
| Before the pointed window, north and south | 13.7 → 13.4, 17.4 → 16.4 | 13.5 → 14.0, 17.5 → 16.5 |
| Beside a square window | 18.3 → 16.8 | 17.9 → 16.9 |
| The same at night: pointed, pointed, square | 7.5 → 11.0, 9.8 → 12.3, 9.9 → 11.1 | 8.9 → 12.6, 11.2 → 13.2, 11.4 → 12.8 |

At night the lit glass makes a fighter easier to see: a dark shape before amber. By day the unlit windows cost up to about 8 %.

## What the pieces need, worst first
1. **Bookcase: a look without pale books.** Before it a fighter loses 14 to 21 % of their contrast under the gallery and 36 to 39 % on it. Tinting the whole piece darker (`#8c7464`) made it worse on Low, 19.9 → 18.2 and 15.6 → 13.6, because the pale spines then come closer to the uniform's own brightness. (High fell too, but this map's lamps flicker there, so I don't lean on it.) What I would build: a third look with dark leather only. Not tried.
2. **Lit windows: a way to be lit in a dark day map.** Under this map's storm sky they are plain brown glass, though its text speaks of a stormy night. Either the map gets a night hour, or the glow follows how dark the sky is. That is a rule for all glowing panes, so not mine to change.
3. **Balustrade: shorter lengths and an end post.** There is only the 4 m piece. The gallery's last 1.2 m stay without it, and a free end shows a newel post cut in half. Wanted: 1 m and 2 m lengths, and one whole post.
4. **Balustrade over solid boards** reads as a panelled front, because the boards swallow the balusters. It looks fine, but it isn't a see-through rail; the library's boards belong to its tile.
5. **Pointed window: mind openings beside it.** At 2.5 m it exactly fills the wall between two upper windows, and its frame shows as a pale sliver from inside.
6. **Ladder:** a player walks through it, as intended.

Not tested: a real graphics card, a bot match, the flicker check in this map.
