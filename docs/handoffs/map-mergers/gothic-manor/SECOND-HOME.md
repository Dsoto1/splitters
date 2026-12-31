# The manor's pieces in a second map

**Map:** a copy of Ravenscroft Hall, because it has a dark galleried library, where bookcases, ladder, rails and a chandelier each have a job, and closed outside walls for the lit windows.

**Result:** all six pieces work there without a change to scale or collision, and no view needs more than one draw more. A fighter before a bookcase is harder to see than before the bare red wall, but still clearer than at the manor's own spots before books. The windows don't outshine anybody, but they light up only when the map's clock says night.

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
1. **Bookcase: leave it as it is.** Before it a fighter loses 14 to 21 % of their contrast under the gallery and 31 to 39 % on it. I first wanted a look with dark leather only. **Built and measured on 31 December: it doesn't help, so it isn't in the patch** ([below](#dark-books-tried-and-dropped)).
2. **Lit windows: a way to be lit in a dark day map.** Under this map's storm sky they are plain brown glass, though its text speaks of a stormy night. Either the map gets a night hour, or the glow follows how dark the sky is. That is a rule for all glowing panes, so not mine to change.
3. **Balustrade: shorter lengths and an end post.** There was only the 4 m piece. **Built on 31 December** ([below](#shorter-balustrades-and-a-post)).
4. **Balustrade over solid boards** reads as a panelled front, because the boards swallow the balusters. It looks fine, but it isn't a see-through rail; the library's boards belong to its tile.
5. **Pointed window: mind openings beside it.** At 2.5 m it exactly fills the wall between two upper windows, and its frame shows as a pale sliver from inside.
6. **Ladder:** a player walks through it, as intended.

Not tested: a real graphics card, a bot match, the flicker check in this map.

## Dark books, tried and dropped
Two versions of the bookcase with the same shelves: brown leather only, and oxblood leather only. Same fighters, same places, mean of four pictures (software), more is better:

| Fighter | Preset | No case | Pale books, as now | Brown | Oxblood |
|---|---|---|---|---|---|
| Ravenscroft, under the gallery, left | High | 18.5 | **15.8** | 15.9 | 15.6 |
| | Low | 25.0 | **19.6** | 18.9 | 19.0 |
| Ravenscroft, under the gallery, right | High | 17.2 | **14.6** | 12.1 | 13.0 |
| | Low | 19.1 | **15.5** | 13.4 | 14.3 |
| Ravenscroft, on the gallery, 13 m | High | 26.6 | 18.4 | 18.9 | 18.3 |
| | Low | 27.2 | 16.6 | 16.7 | 17.4 |
| Manor, library, first soldier, 14 m | High | | **12.2** | 6.4 | 7.4 |
| | Low | | **14.1** | 9.1 | 9.9 |
| Manor, library, second soldier | High | | 10.4 | 9.8 | 9.7 |
| | Low | | 11.6 | 11.7 | 11.6 |
| Manor, on the gallery, left, 17 m | High | | 6.8 | 6.3 | 6.6 |
| | Low | | 6.8 | 6.4 | 6.6 |
| Manor, on the gallery, right, 17 m | High | | 17.4 | 17.1 | 17.1 |
| | Low | | 20.3 | 20.2 | 20.2 |

- **Why:** the bare wall helps because it is red behind a green uniform, not because it is dark. A case takes that red away whatever the books' colour, and the pale spines are what gives some of it back.
- **The manor's play file keeps its pale books.** Dark ones cost the first soldier 39 to 48 % on High and 30 to 35 % on Low.
- **For a map maker:** on a coloured wall, leave the spots where fighters stand free, or put the case where they pass and don't stop.
- **Seen on the way:** on the manor's gallery the left soldier stands out at only 6.8 across the hall, with any books. That spot wasn't on the manor's list of measured places. A light for it: [GALLERY-STEP.md](GALLERY-STEP.md).
- **Which manor:** the manor's rows here were measured on `gothic-manor.json`, which is step 6, not on step 9. On step 9 the pale books give 12.7 and 14.4 for the first soldier, 10.2 and 12.3 for the second, 6.7 and 7.4 on the gallery's left (High and Low). The dark books weren't measured there.

## Shorter balustrades and a post

![Lengths, joints, corner and ends, High and Low](balustrade-lengths.jpg)

| Piece | Size | Triangles near / middle / far | File |
|---|---|---|---|
| `kit.manor.balustrade_2m` | 2 × 1 × 0.2 m | 732 / 396 / 144 | 75 KB |
| `kit.manor.balustrade_1m` | 1 × 1 × 0.2 m | 364 / 220 / 112 | 44 KB |
| `kit.manor.balustrade_post` | 0.32 × 1.1 × 0.32 m | 44 / 32 / 30 | 11 KB |

- **The lengths** come from the 4 m piece's own generator: same profile, same four woods. Each ends in half a post, so any two share one whole post.
- **The post** goes with its middle on a length's end. It is a little stouter and 10 cm higher, and takes the half post into itself. One piece serves as free end, corner and junction.
- **Shots** (rays, 1 cm apart): 69 % pass between the balusters of the 4 m and 2 m lengths, 64 % through the 1 m; none through the hand rail, the foot rail, a joint or a post.
- **On foot:** rails stop a player; nobody catches on a joint or a post walking along them.
- **Looked at** (sheet above): near, along the rail and from 27 m, High and Low. No gap and no double post. Stills can't show flicker; the test covers that the whole post stands clear of the half post it covers. Walnut and dark wood; oak and white are not pictured.
- **Tests:** the kit-prop tests (40), with a new one that every length ends in the same half post on all three levels and that the whole post is wider than it, and 78 more on props and the coverage map.

**Patch:** [balustrade-lengths.patch](balustrade-lengths.patch), built on lane B's round (1bcf8b19c, since landed) and it applies on `main` 573d82893 as it is. Sources only: run `node tools/content/kitprops.mjs` and `node tools/content/prop-contacts.mjs` after it, as for the windows. All older pieces come out byte for byte the same. The provenance list and the palette's pictures aren't made yet.
