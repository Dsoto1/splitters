# One material for our own furniture: the front would draw less than today's map (proposal)

Capacity and validation, 25 December 2026. Counts and a plan; **nothing is built.** The files it touches (`content/models.ts`, `content/propSurfaces.ts`, `game/propBatches.ts` in the client) are the performance session's.

**In short.** Our own kit's furniture is merged by squares of 128 m, but one mesh for each of its nine surfaces: wood, painted wood, metal, painted metal, stone, fabric, plastic, glass, glazed. On Low, which every phone
gets, that is the largest single item on the front: 33 of 225 draws, for furniture that stands in 6 squares. As one material it would be 6. **The front would then draw 198 on a phone, today's map draws 205.**

| Mean of the phone test's 34 places | Draws now | of them our kit's merged furniture | squares of it in view | **With one material** | The dearest place |
|---|---|---|---|---|---|
| Main's map now, Low | 205 | 20 | 4 | **189** | 376 → **343** |
| With the front, Low | 225 | 33 | 6 | **198** | 410 → **356** |
| With Harlan Pryce, Low | 224 | 33 | 6 | **196** | 405 → **351** |
| With Harlan Pryce, High | 329 | 36 | 6 | **300** | 550 → **492** |

"Now" is counted in the game, every draw by its name. "With one material" is worked out from it: one draw for each square and pass in which any of the nine drew. It is not a measurement yet.

**It also closes the gap at the night rim.** The five starts over 650 with Harlan Pryce ([night-starts.md](night-starts.md)); the whole map has 12 such squares, so at most 12 draws stay:

| Start | Draws now | Without the pool's hidden mirror | **and with one kit material, at most** |
|---|---|---|---|
| `spawn_2911` | 723 | 679 | **625** |
| `spawn_2918` | 716 | 672 | **618** |
| `spawn_2912` | 715 | 671 | **619** |
| `spawn_2935` | 699 | 655 | **601** |
| `spawn_2934` | 654 | 654 | **601** |

On the front's stage the dearest, 736, would come to 638. So mirror and kit together bring every start I have counted on any stage under the limit, without moving one.

**It helps other maps too.** Of the 86 maps I may open, 69 hold such furniture. Seen all at once: `iron_maw` 29 draws → 13, `runway_nine` 20 → 4, `riot_junction` and `breakyard` 18 → 4. And it grows: where our own pieces replace
those of the packs that leave the game, their draws (14 to 16 a picture here) come into the same mesh.

## Why it can look the same

- The colours are in the vertices already. A surface is a roughness, a metalness and a detail picture (grain, relief).
- **On Low the detail picture is left off** (`propSurfaces.ts`). What is left between the nine is two numbers.
- On Medium and High the seven detail pictures would have to sit in one array of pictures, as the level's walls have theirs.

## How, in two steps

1. **Low.** `atlasKind()` gives all nine one key. Each piece's second coordinates, which Low doesn't use and the merge keeps, point at its surface in a tiny picture of nine roughness and metalness values. No new shader.
2. **Medium and High.** The surface's number goes into the vertices, and a small material plugin reads its detail from an array of pictures. More work, and only worth it once step 1 has held.

## What it costs, to be measured first

- **A piece that changes its level of detail, or breaks, makes its square's index list anew.** Today that is its own surface's list, at most the wood's: 110,000 triangles in the fullest square. With one material it is always the
  whole square, 148,000. The largest rebuild grows by a third, but a small one, a cushion's, would cost as much. This decides it: walking through the dormitories on Low, before and after.
- A square is drawn whole: about 10,000 triangles more a picture, one in a hundred.
- One more look-up a pixel on Low.
- What a draw costs on a real phone isn't known from here.

## Accept when

- At the 34 places the front draws at most 200 on Low (225 now), and no map draws more than now.
- Pictures before and after are the same on Low at ten places, indoors and out, near and far; with two views; after a break, a round's reset and a lost graphics context.
- Walking through the fullest square, the longest frame and the mean don't grow.

## How I counted

```
NAMES=1 node squares.mjs <built client> <low|high> <out.json> st_johns@views-47.json
node kit-draws.mjs --places 34 "<stage>=<out.json>" …
```

Content `fd3b1b76d7c4` (main now), `962feb370edd` (front), `9b5f34d45962` (Harlan Pryce), all in one build with drawing round 3. No player and no weapon in the picture. Software here: counts, not times.
