# A picture that fails to load is asked for again: PICTURE-REFUSED, 2026-12-23

The campus session, for lane B's lead. The fault was found beside LANE-B-NEXT-5 (docs/verify/2026-12-23-lane-b-next-5, "A picture that
can't be fetched"). The mend: `packages/client/src/pictureRetry.ts`, called where the engine is made (`engine.ts`). Looked at in the real
page, software drawing, on 074c5b0796 with the mend and without it.

![Before and after](sheet.jpg)

## What was wrong

A plain picture (jpg, webp, png) is loaded by the drawing engine through an `<img>`, once. If that one request got no answer, the engine
put its own red and black checkerboard in the picture's place, and it stayed there until the page was loaded again: on Sandgate the whole
land outside the map, in MapMaker the cliffs or the ground. Compressed pictures (KTX2) were never in danger: the engine asks for those
three more times.

## What happens now

| | |
|---|---|
| A picture that loads at the first try | as before: one request, the same order of events, nothing in between (a test holds it) |
| One that fails | asked for again after 0.5, 1 and 2 s, the engine's own three waits. A loading screen waits for it, as for any picture |
| Still nothing | a stand-in of our own shows and one line goes to the console. It is asked for twice more, after 10 and 30 s, and at once when the browser is back online: six requests at most, then only "back online" |
| It comes late | it goes into the same texture: no new material, no new program |
| Its map or its scene is left | its waits go with it |

The stand-in goes by the picture's name, one rule in one place (`standInFor`), a test for each: **a level surface** for a normal map (grey
would lean every point the same way and light it wrong), **nothing** for a glow, an effect or a leaf (grey would be a square), **middle
grey** for everything else.

With WebGPU nothing changes: there the engine fetches pictures itself, with the same three waits.

## In a match: Sandgate, the outside ground's stone picture

| | Without the mend | With it |
|---|---|---|
| Nothing lost: pictures asked for | 21, one request each through `<img>`, 8 more by the level's merging | the very same |
| Nothing lost: the level | drawn in 19 pieces | 19 |
| One request lost | the checkerboard to the end of the match | asked for again; no pixel differs from a match where nothing was lost by more than moving things do (0.00 % and 0.04 % of two views by more than 8 of 255) |
| Never served | the checkerboard | grey, one line in the console, no page error |
| Never served, then back online | the checkerboard | one more request at once, and the picture is there |
| Left while the first wait runs, and the third | - | the waits are gone at once; no request in the 14 s after |

## In MapMaker: a cliff border, its two pictures (colour and normal)

| | Without the mend | With it |
|---|---|---|
| Nothing lost | 1 request each | 1 each |
| Lost once | the checkerboard | 2 requests each, the cliffs as if nothing had been lost |
| Never served | the checkerboard | 4 requests each, then grey |
| Served 8 s after the first request | the checkerboard | the fifth request brings them, the cliffs as if nothing had been lost |
| Callbacks before each picture, before and after leaving | 7, 7 | 7, 7 |
| Pictures drawn behind the menu after leaving | 0 | 0 |

Two things to know:

- For as long as the three quick requests run (3.5 s and their own time) what the picture is on isn't drawn, as with any picture still on its way. In a
  match that is behind the loading screen; in MapMaker a cliff just chosen comes that much later.
- MapMaker is put away on leaving, not thrown away: it keeps its pictures for the next time. So one that hasn't come yet is still asked for
  twice more behind the menu (10 and 30 s), and nothing is drawn there. A match is thrown away, and its waits with it.

## Seen beside it, not mended here

1. **The level's merging asks once too.** In a match the walls' and the ground's pictures are fetched a second time, to put them on shared
   textures (`levelMerge.ts`, `jpegPixels`). One of these requests lost, and the whole level stays unmerged for that match ("level merge
   skipped" in the console; seen on Sandgate). It looks right, it only costs more. `retrying` in `content/retryLoad.ts` would fit there.
2. **A dyed outfit** keeps a failed picture's answer (`content/dye.ts`, `image`): that outfit stays undyed until the page is loaded again.
   Read in the code, not tried in the page.

## Tests and scripts

`packages/client/test/pictureRetry.test.ts`: 22, the engine's own loading code with a made-up network. Without the mend 8 of its first 11
fail (one request only, the engine's board shown).

`scripts/match.mjs` (one of a map's pictures refused in a match: lost once, never served, back online, left while it waits, or only the
merging's request) and `scripts/mapmaker.mjs` (a border's pictures: lost once, never served, served late, left).
