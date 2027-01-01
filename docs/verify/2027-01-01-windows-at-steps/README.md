# St. Jasper's: windows at steps, and a hairline in Lantern Hall's roof

1 January 2027. The windows are looked at only: nothing on the map is changed.

## The two places from GPT's check

![Outside and inside, High and Low, 14:00](windows.jpg)

The share is how much of the glass has something solid within 0.6 m of it, measured straight through (320 rays a window).

| | Window | Steps at it | My pick |
|---|---|---|---|
| A | DeVarne, ground floor, left of the outside stair's arch (36, 2, -54) | 61 %, outside | **Solid wall.** From outside the stair's side wall hides all of it but a strip of its brick head; from the waiting room one looks at the backs of the steps. Shortest way: one plaster block in the opening, as at the refectory (step 187); the strip of brick outside would stay. The Admin Bay's own "Solid (a basement)" is no way: it closes the bay's other windows too and takes its front off |
| B | DeVarne, ground floor, right of the arch (36, 2, -40) | 12 %, outside | **Leave.** From inside it is clear down to the lowest steps. From outside the stair's side wall covers about half |
| C | Marchbank gym, the lower front glass right of the entrance (108, 1.5, 24) | 35 %, inside | **Leave.** The mezzanine's stair climbs behind it and is meant to be seen: it reads as a stair from the lawn, and the other half is clear. The glass above it is free |

## The nine partly covered windows

Pictured from both sides, with a pick for each, in [the page of 31 December](../2026-12-31-aldergrove-dorms/README.md), "The nine partly covered windows". The picks stand: leave all nine; if one is closed, Wexcombe's first-floor window by the
end wall (54 %).

## Lantern Hall's roof (ROOF-MARKS)

Both listed marks were mended on 31 December and are on main. One more was seen today: a pale hairline where the rounded hip end meets the ridge roof, from the hip's side, on High and Low:

![The hairline, High, then Low; below, the spire's joint, clean](seam-before.jpg)

- **Cause:** near the eaves the ridge roof stands up to 2 cm higher than the hip end, and its own edge was not closed there. 274 of 7,920 sight lines passed under it.
- **Mended in the piece** (`tools/content/kit/library.mjs`): a strip 4 cm deep closes each end of the slopes, except at a gable, which has its board. None of the 7,920 passes now. New case in `tools/content/test/roofSeams.test.mjs`; it fails on the old piece.
- **Still to do:** the content rebuild, and pictures of the mended roof.
