# The border and the ground in MapMaker, looked at in the real page: LANE-B-NEXT-5, 2026-12-23

The campus session, for lane B's lead. Code: `wip/lane-b-next-5b` at 074c5b0796, built as it is and opened in a browser (software drawing);
the build before this round, 96d87d358, beside it where the question was whether something is new. Nothing in the game was changed.

## In short

- **Files refused:** every kind of border stands or falls back, no page error, and a forest's or shore's trees stay when a stroke's files
  are refused. With the files served again the border is exactly the one that was never refused.
- **MapMaker left while a border's files are on their way:** nothing is drawn behind the menu once they come, no callback stays, nothing of
  the border is left on the blank map.
- **One pond dug in five strokes, each deeper than the last:** the sky is in all 104 pictures after the strokes, and the border right after
  a stroke is as light as a second later.
- **Two things seen beside it, both older than this round:** a picture that can't be fetched is drawn as a red and black checkerboard, and
  the first deep dig of a session shows the sky through the ground for a moment (both below).

## Files refused

Every model and picture file of the page refused at the network, on a fresh map, each kind in a page of its own: chosen while refused; then
a stroke on its edge; then served again and the stroke undone; then the same stroke while refused once more.

| Border | Files refused | Chosen while refused | A stroke while refused | Served again, against a page never refused |
|---|---|---|---|---|
| Cliffs | 3 | the rock stands whole, its picture missing (below) | stands and follows the ground | the same shape, 6,204 points |
| Forest | 9 | the dark band behind the trees only | **all 2,207 old trees stay** | the very same, 2,207 trees |
| City | 3 | the blocks without house fronts, dark at the street | the fronts stay and follow the ground | the very same |
| Electric fence | 1 | stands whole; none of it is a file | stands and follows the ground | the very same |
| Shore (west and north, sea south) | 9 | beach, sea and dunes without trees | **all 423 old trees stay** | the very same, 423 trees |
| Brick wall | 4 | not drawn (it still stops you) | stands and follows the ground | the very same, 648 pieces |

## Left while loading

The border chosen, its files held on their way, MapMaker left without saving; then the files let through, and MapMaker opened again.

| Border | Files on their way | Pictures drawn behind the menu | Callbacks before each picture: before, after | Left on the blank map |
|---|---|---|---|---|
| Cliffs | 3 | 0 | 7, 7 | nothing |
| Forest | 9 | 0 | 7, 7 | nothing |
| City | 2 | 0 | 7, 7 | nothing |
| Electric fence | 1 | 0 | 7, 7 | nothing |
| Shore | 17 | 0 | 7, 7 | nothing |
| Brick wall | 3 | 0 | 7, 7 | nothing |

The build before this round, taken through a forest and then a shore the same way, keeps one callback and then two more (7, 8, 10); this
one stays at 7 throughout.

Beside it, older and not the border's: a blank map holds more every time MapMaker is left and opened again (216, 234, 255, 283 pieces;
215, 234, 255, 283 on the build before). It is the last blank map's spawn building: switched off, not thrown away, about 50 pieces and
nodes each time.

## The pond

A forest border, five strokes of Lower in the middle; the lowest ground goes from 0 to -8, -16, -24, -32 and -40 m, so the land outside is
built anew every time.

| Stroke | Pictures after it | Without the sky | The sky's colour, off by | First picture against a second later: lighter by |
|---|---|---|---|---|
| 1 | 21 | 0 | 0 of 255 | compared by eye: the trees the same (the number is spoilt by the hole below) |
| 2 | 21 | 0 | 0 | -0.01 of 255 |
| 3 | 20 | 0 | 0 | -0.01 |
| 4 | 21 | 0 | 0 | 0.07 |
| 5 | 21 | 0 | 0 | -0.03 |

## The first dig shows the sky through the ground

![The first picture after a session's first deep dig, and a second later](first-dig.jpg)

The dug ground is steep, so it takes the rock's look, which nothing on the map had yet. MapMaker takes the old ground away at once
(`mapMeshes.ts`, `buildTerrain`), and the new part can't be drawn until its look has been built: two pictures, up to 0.9 s here. A second
dig elsewhere is right from the first picture, and so is a hill. The same on 96d87d358 (two pictures, 0.9 s). A way out: the old ground
stays until the new one can be drawn, as the border's house fronts do now.

## A picture that can't be fetched

![The cliffs with their picture refused, and as they should be](checkerboard.jpg)

Models are tried again when a fetch fails (`content/retryLoad.ts`); pictures are not. The engine then draws its own replacement, a red and
black checkerboard, and keeps it for as long as the page is open, also after the files are served again and the border is built anew. On
the cliffs that is the whole horizon; the ground's and walls' pictures are loaded the same way (`mapMeshes.ts`, `image`), so a map with a
picture missing would look like this in a match too. The same on 96d87d358, so it isn't new. Two small steps would do: a plain grey replacement of our own
(`EngineStore.FallbackTexture`), and trying the picture once more.

How: [`scripts/`](scripts/) (`refused.mjs`, `left.mjs`, `pond.mjs`, `first-dig.mjs`, on the shared `lib.mjs`).
