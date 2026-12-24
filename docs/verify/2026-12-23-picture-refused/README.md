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

## Two more places that asked once (the follow-ups, same day)

Both had a loading of their own beside the engine's. Now each asks again, and keeps nothing of a try that failed.

| | Before | Now |
|---|---|---|
| **The level's merging** (`levelMerge.ts`): it fetches the walls' and the ground's pictures a second time, to put them on shared textures. One of these requests lost | the level was drawn unmerged for that match ("level merge skipped"), a piece for every surface. It looks right; on a map with many surfaces it costs more | asked again after 0.5 s; the level merged into the same 19 pieces as when nothing is lost |
| The same, never served | skipped, with one piece and two textures of the half-made merging left behind | asked four times, then skipped, and what was half made is taken away |
| The same, the match left while it waits | - | no request in the 14 s after |
| **Dyed sleeves** (`content/dye.ts`, `content/characters.ts`): where you see your own arms and not your whole body, every character wears the same sleeves, dyed to its clothes. Their one picture lost once | the sleeves red and black for the rest of the visit | asked again, the sleeves in the character's colour |
| The same, never served | the same red and black | plain grey, no page error; the next character with these colours asks again |

The own arms are seen in split screen, from a vehicle's seat, and everywhere with Options, First person, *Arms only* (tried here with that
setting; the other two are read in the code, `view.ts`, `buildFpArms`). On foot with *Full body*, the setting everybody starts with, you see
your character itself, and nothing on it is dyed; nor is anybody seen from outside: none of the 231 characters is made from dyed parts.

![Your own sleeves with one request lost: before, now, and never served](sleeves.jpg)

All of it again in one build with today's main (04b5b43ac), these mends (329b7f8a7) and the walks' repair (7299fd16b), Sandgate, Medium:

| The outside ground's picture | Requests | |
|---|---|---|
| Nothing lost | 21 pictures by `<img>`, 8 by the merging | 19 pieces |
| Lost once | one more | 19 pieces; 0.10 % of the picture differs from "nothing lost" by more than 8 of 255 (things that move) |
| Never served | 5 in the first 28 s | grey hills, one line in the console |
| Then back online | one, at once | the hills as they were (0.18 %) |
| The merging's request lost once | one more | 19 pieces |
| Left after 0.3 s, and after 2.3 s | none after leaving | |

## Tests and scripts

`packages/client/test/pictureRetry.test.ts`: 22, the engine's own loading code with a made-up network. Without the mend 8 of its first 11
fail (one request only, the engine's board shown). `levelMergeRetry.test.ts` (3) and `dyeRetry.test.ts` (4) hold the two follow-ups; each
failed on the code before.

`scripts/match.mjs` (one of a map's pictures refused in a match: lost once, never served, back online, left while it waits, or only the
merging's request), `scripts/sleeves.mjs` (your own arms,
the sleeves' picture lost) and `scripts/mapmaker.mjs` (a border's pictures: lost once, never served, served late, left).
