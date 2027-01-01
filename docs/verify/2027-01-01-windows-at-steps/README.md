# St. Jasper's: windows at steps, and a hairline in Lantern Hall's roof

1 January 2027. Window A is closed since (step 189, below); the others stay as they are.

## The two places from GPT's check

![Outside and inside, High and Low, 14:00](windows.jpg)

The share is how much of the glass has something solid within 0.6 m of it, measured straight through (320 rays a window).

| | Window | Steps at it | My pick |
|---|---|---|---|
| A | DeVarne, ground floor, left of the outside stair's arch (36, 2, -54) | 61 %, outside | **Solid wall.** From outside the stair's side wall hides all of it but a strip of its brick head; from the waiting room one looks at the backs of the steps. Closed as step 189 |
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
- **Rebuilt and looked at**, High and Low: the pale line is gone from both sides. On Low a faint dark line stays where the two roofs meet, as at any joint. The small swept gable roof is left as it was: nothing lies beside its foot.

![The same seam now: from the south, close, and from the west; High left, Low right](seam-now.jpg)

## Step 189: window A closed

The bay has no choice that closes this one window ("Solid (a basement)" closes the others too and takes the front off). So two plain blocks fill the opening: the hall's own rubble outside, wide enough to cover the brick head and
sides, 6 cm proud of the wall; plaster inside, flush with the waiting room's wall. Solid blocks 2,928 of 3,000.

![From the stair, from beside it, from the court; inside close, straight on, and with the next window](devarne-closed.jpg)

Nothing of the glass, the bars or the brick shows through from either side. Inside, the old frame stays as a blind panel. The next windows, on the same wall and above, are clear.

## Where the map could give blocks back (a list, nothing done)

1. **Half walls back to back: up to 94.** Every dorm, classroom and office bay brings "End partition" blocks 6 cm thick at both ends. Where two bays meet, two equal halves stand face to face: 94 pairs, 32 of them between an open and a closed dorm bay, 14 between classrooms.
   A choice on the bays, "End partition: both halves / one whole wall / left to the neighbour", would need one block 12 cm thick in place of two. It changes the pieces and some 60 placements; the rooms stay as wide as they are.
2. **Blocks that one longer block could replace, inside one piece or building: 27.** Same look, same size across, end to end: 9 in Building 1, 4 stall fronts in a dorm end, 2 each in the dorm corner, the entrance porch, the Brick House, the Student Hall and the Post Office, 4 more singly.
3. **Inside another block whole: 5** (two end partitions in an office bay, two stall fronts, one in Building 1). Nobody sees them. Partly the same blocks as in 2.
4. **This round's own: 14** bars in the pool landing's rail (step 188). Without them it is two rails on posts again.

Counted from the map as the game opens it, by size, look and place. Not tried in the game.
