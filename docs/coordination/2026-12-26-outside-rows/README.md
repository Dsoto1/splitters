# DRY-GRASS-GRID: the land outside a map repeats in a plain pattern (core-feel, 26 Dec, a trial; nothing is built)

## Built, 26 Dec: `wip/outside-ground` c58a773ac (main 0a1c9dbe3 taken in)

Snow, dirt, moss and stone outside a map no longer lie in rows: 2048 on High, 1024 on Medium, Low and in MapMaker (the lead, 07:01 UTC). What is below this section is the trial.

![Low: Whiteout Station, Jade Sanctum close, Sandgate from above; before and after](built-low.jpg)

![High at the border, 2048; a touch screen on Low, Flavius Rule; before and after](built-high-touch.jpg)

![Night, High: Glasswork Office, before and after](built-night.jpg)

- **Which grounds:** told by the picture (its 8 by 8 copy swings by 4.5 of 255 or more), only ground that lies as it fell.
- **A frame,** medians of five pairs, software drawing: High 1475 to 1491 ms (1 %); Low 325 to 339 ms (4 %; an earlier run 3 %; other work ran beside part of this one); touch on Low, merged level, 78 to 80 ms (3 %).
- **Loading:** 130 to 250 ms for both pictures at 1024, 455 to 591 ms at 2048, in small steps behind the loading screen.
- **Memory (worked out):** 11 MB on the card at 1024, 45 at 2048; the page keeps no copy. Made three times over, the texture count stays the same.
- **A lost graphics context,** twice in a row on Low and High: the land shows its ordinary picture, then the very same mixed one (same checksum), after 5 s on Low and 26 to 29 s on High here, where every picture of the match loads again. It waits up to two minutes for that; the 15 s of the loading screen were too few on High.
- **WebGPU:** the same bytes as WebGL (Low, 1024).
- **Run on c58a773ac:** 142 neighbouring unit tests, types, and `visual`, `scenery`, `canyon`, `webgpu`, `editorground`, all green. No prepush, no check.

Why 2048 on High:

![High, from the border: today, 1024, 2048](built-high-close.jpg)

**Short:** six ways tried. The engine's own hexagon laying looks best but is far too dear here: a frame takes three to six times as
long on Low where much land is in view. **Mixing the picture once while the map loads, into one that repeats every 16 m
instead of 4 m, takes away nearly all of the rows for 4 to 7 % of a frame.** At half that size it does the same (the second trial, just below): I would build that one, for the land outside only.
It shows on more maps than two, so the owner should see the pictures first.

![As it is, the hexagons, mixed once: Whiteout Station from 12 m, Flavius Rule from 12 m, Whiteout Station from 2 m](pair.jpg)

## Second trial, 05:10 UTC: level the picture itself? (the lead's idea)

**Levelling alone is not enough. Mixed once at 1024 is: this is now what I would build**, in place of the 2048 above.
Levelled: the picture divided by its own blurred copy, so its broad light and dark go; blurred over 1 m and over 0.5 m.

![From 12 m: today, levelled 1 m, levelled 0.5 m, mixed at 1024, levelled then mixed](lead-12m.jpg)
![From 2 m, the same five](lead-2m.jpg)
![Close: today, levelled 0.5 m, mixed at 1024, levelled then mixed](lead-close.jpg)

| Rows (0 none, 1 exact) | today | levelled 1 m | levelled 0.5 m | **mixed 1024** | levelled, mixed |
|---|---|---|---|---|---|
| Whiteout Station 12 m / 2 m | 0.39 / 0.83 | 0.31 / 0.80 | 0.26 / 0.79 | **0.24 / 0.24** | 0.21 / 0.23 |
| Flavius Rule 12 m / 2 m | 0.68 / 0.71 | 0.64 / 0.68 | 0.59 / 0.64 | **0.47 / 0.35** | 0.39 / 0.29 |

On Sandgate and Cinder Foundry the measure says nothing (0.17 to 0.21 for all, today too): their rows run away from the eye. There I go by the pictures.

| A frame, Low, ms (12 m / 2 m) | today | levelled 0.5 m | **mixed 1024** | levelled, mixed |
|---|---|---|---|---|
| Whiteout Station | 352 / 342 | 353 / 347 | **361 / 354** | 363 / 355 |
| Flavius Rule | 199 / 219 | 199 / 225 | **211 / 237** | 211 / 235 |
| Sandgate | 195 / 207 | 195 / 209 | **209 / 219** | 209 / 219 |
| Cinder Foundry | 209 / 232 | 209 / 235 | **215 / 235** | 216 / 236 |

- **Levelled:** the rows get weaker, but on snow, Sandgate and Cinder Foundry the grain itself still lines up every 4 m. On Flavius Rule most of the rows go,
  and so do the reddish patches: the land turns flat and plain, beside the map's own ground, which keeps them.
- **Mixed at 1024:** no rows I can see on Whiteout Station, Sandgate and Cinder Foundry; on Flavius Rule soft streaks stay. Patches, stones and colour
  stay (1 to 3 of 255 darker). A frame takes 1 to 8 % longer.
- **Levelled, then mixed:** calmest, but plain on Flavius Rule in the same way.
- **The seam:** at 2 m on Flavius Rule the nearest strip is the map's own ground, which reaches past the border; it stays as today. Mixed runs on
  from it without a line; levelled, one sees where the patches end.
- **Loading:** 0.14 s for both mixed pictures on this machine (levelling 0.08 to 0.1 s more), without fetching them and handing them to the card.
- **Memory, worked out:** 5.6 MB for each of the two with its smaller copies, 11 MB together; today 2.8 MB together.

Only the land outside changed, in all eight frames. Six turns each, the median, test mode, the real clock. Not looked at: High, night, other sides, the two untried grounds (moss, and the dirt and snow maps not named), a phone.

## What it is

The land outside is one ground picture laid every 4 m. Snow, dirt, moss and rock pictures have light and dark patches in them,
so a wide open field shows rows. Grass, gravel and sand pictures are even all over and show nothing.

How far brightness swings over 4 m in each picture (of 255): snow 18.7, jungle rock 7.7, stone 5.5, dirt 5.2, moss 5.0;
grass and gravel 1.0, sand 0.5.

## The ways tried, the same frame

![Six of the ways on Whiteout Station](ways.jpg)

How much a row of the picture repeats itself across (0 not at all, 1 exactly; the mean over all rows of open land). It sees
only rows from left to right, not those running away from the eye: the turned tiles score well and still show bands.

| | picture reads | Flavius Rule | Whiteout Station | Primeval Park |
|---|---|---|---|---|
| as it is | 1 | 0.68 | 0.39 | 0.35 |
| the engine's noise | 3 | 0.45 | 0.27 | 0.30 |
| **the engine's hexagons** | 3 | **0.22** | **0.23** | **0.24** |
| the engine's turned tiles | 4 | 0.19 | 0.23 | 0.25 |
| own: far land in its mean colour | 2 | 0.69 | 0.40 | 0.35 |
| own: a second, larger scale over it | 2 | 0.66 | 0.44 | 0.35 |
| **own: mixed once at loading, 16 m** | 1 | **0.48** | **0.24** | not tried |

"Reads" is for each picture the ground has; this ground has two, colour and bumps.

Low, seen from 12 m over the ground just inside the map's edge, no clouds. Switched back, the picture is the first one to the pixel. Flavius Rule keeps the most with the mixed one: the 16 m repeat can still be found if one looks for it.

## Would maps without a fault look different?

Only the land outside, and only on the 21 shipped maps whose ground there is uneven (stone 10, moss 4, snow 4, dirt 3). Grass, sand, gravel
and water stay as they are. I took six of the 21 that nobody had named, from 2 m and from 14 m, on Low, with the hexagons:

![Sandgate, Cinder Foundry and Razor Edge close up, before and with the hexagons](close.jpg)

- **They have the fault too:** Sandgate plainly, Cinder Foundry and Razor Edge clearly, Iron Compound faintly from above.
- With the rows gone, colour and grain stay; to my eye it is still the same ground. The stone's joints smear a little close by.
- Erosion, Canyon: nothing of this land in view from there, or next to nothing. The same for Frost Basin (north) and Glacier Line (west).
- Primeval Park: trees hide most of it.

One side of each map, Low only. These pictures are the hexagons'; the mixed one was seen on Whiteout Station and Flavius Rule only.

## What it costs

A frame in this machine's software drawing, 1280 x 720, no graphics card: good for comparing, no more. The page ran in test mode so that nothing moves; the clock was the real one.

| | as it is | hexagons | mixed once |
|---|---|---|---|
| Whiteout Station, Low, 12 m | 370 ms | 1,383 | **386** |
| Whiteout Station, Low, 2 m | 352 ms | 1,220 | **363** |
| Flavius Rule, Low, 12 m | 200 ms | 1,238 | **215** |
| Whiteout Station, High, 12 m | 1,852 ms | 2,829 | not measured |
| Cinder Foundry, Low / High | 212 / 722 ms | 463 / 967 | not measured |

The first three rows: 8 turns each, all ways in turn. The last two: 20 pairs, the hexagons slower in all 20. Their reads each ask for their
own level of detail by hand, which is slow here and may be on phones; a graphics card will be kinder, by how much I can't say.

The mixed one costs elsewhere: 0.9 to 1.0 s once while loading (both pictures, on this machine), and memory: 2048 x 2048 for each of the two pictures,
about 22 MB each with its smaller copies where today's 512 x 512 takes 1.4 MB. At 1024 it would be 5.6 MB each and half as sharp. **Not tried.**

## If you want it

1. In `backdrop.ts`, the land gets its own copy of the ground's material with the mixed pictures, only for the uneven grounds; the map's own
   ground stays as it is. The mixing in small steps while loading, never in a match.
2. First try 1024 on Low and phones against 2048, look and memory.
3. Or mix them once for good in our content tools and ship the files: no loading time, but a bigger download.
4. Then look at: the seam where the map's ground meets the land outside, High, night, two views, a lost graphics context (the mixed
   pictures must come back), the merged level on touch phones.

**Not looked at in this trial:** the seam close up, night, High with the mixed one, a graphics card's time.
