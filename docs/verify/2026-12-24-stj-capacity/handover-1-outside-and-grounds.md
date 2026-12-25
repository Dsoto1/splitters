# Checked: the chapel's outside and the grounds, on one copy

Capacity and validation, 24 December 2026, for lane B's lead. The chapel's outside (campus session, 0f3ff860fb, `draft-chapel-outside.json`, SEED 9, with its
four patches) and Architecture's seven lists for the grounds (a604e8e7e, without the porch's walk), joined on the common copy with main's
pieces of 5b25bd824b. The joined copy exists only in a scratch checkout; nothing here is on the map. Times and pictures come from a software renderer.

**Both hold.** Nothing is over a limit, no way is lost, nobody gets stuck, the roofs are closed. What they cost is the grounds' plants: 18 draws a picture
on Low, of which a small change in the game's plant drawing takes back seven (tried, below). **Three rooms of the common copy want a chair moved:** a player
gets in there and the bots don't. They aren't these handovers' doing.

## Counts

| Copy | Content | Blocks | Props | Kinds | Lights | Tiles | Joined boxes | Draw estimate | File |
|---|---|---|---|---|---|---|---|---|---|
| Today's map | 090c69b3b688 | 2,998 | 1,494 | 120 | 191 | 255 | 13,714 | 131 | 631 KB |
| Finished copy | 7775aae0c995 | 2,760 | 1,491 | 116 | 216 | 250 | 14,569 | 127 | 828 KB |
| with the chapel's outside, in its place in the order | 0689cd09553a | 2,764 | 1,491 | 117 | 216 | 258 | 14,758 | 128 | 814 KB |
| and the grounds | d3f905ed1c32 | 2,777 | 1,491 | 117 | 216 | 258 | 14,771 | 130 of 136 | 967 KB |

- The campus session's counts (CAPACITY.md) hold at all four landings, and so do Architecture's: 13 blocks and 584 plants for the seven lists.
- The outside put on last instead of in landing 2 gives the same map: 17,053 boxes, none differs.
- Double walls: 93 of 96, as asked for. One new model file, 206 in all; 45 of them are still drawn piece by piece.

## Ways and bodies

- **Ways:** all 1,888 found. 82 are more than 5 m longer, 7 shorter, the mean is 0.7 m longer. That is the closed side door: from the start in the chapel's
  nave (-8, 56) a way is 15.7 m longer in the mean, at most 40 m (150 to 190), and the rockets in the nave (-16, 56) lie 10.7 m farther. Every other start and goal
  changes by 1.2 m or less in the mean, but for the explosive ammunition on the chapel's gallery (3.6 m). No flag is farther by more than 0.4 m in the mean.
- **Walks:** 1,012 of 1,012 in the chapel and 452 of 452 over the grounds, for each of the three sizes.
- **Headroom:** 2.41 m at the least for the large body, none too low.
- **Bodies let loose,** 20 s at random, the game's rescue off: 1,728 in and round the chapel and over the grounds, two seeds, and 10,800 in every building of the
  whole map. None shut in, none caught. (One was, at first: my script had set it down inside a closed shaft of Harlan Pryce. Mended, tried again.)
- **The barred window** where the side door was: 0 of 1,152 tries get through, walking, jumping, tucked and crouched, from both sides. At its open neighbour 935 of 1,152 do.
- **The roofs** over the rear and both aisles: 948,824 rays from above, straight and slanting, none gets in. The two rounded corners: 18,564 shots from the
  side, none.
- **The bots play it as before.** Twelve matches on each copy (team deathmatch, capture the flag, king of the hill; four seeds; 24 bots, three minutes each), the finished
  copy without and with both handovers: 29.4 and 29.8 kills a minute, stuck 27.4 and 24.2 times a bot and hour (one match: 10 to 40), nobody put back into the
  play area, 1.9 and 2.0 % of their time in and round the chapel. They stop most often at (69, -10), where the cairn's drive meets the road, on both copies and on
  today's map: the bots posted there to guard; the walks pass.
- Map check: OK with four notes, one of them new (a corner of a stair of `local.building_1` at the edge of its footprint). Bots' traps 0.

## Three rooms without the bots

New in the check from now on (`closed.mts`): every floor indoors on a grid of half a metre, whether the bots have a way there and back, and if not, whether
a player has. The bots keep 0.8 m from everything, so they need about 1.9 m between two solid things where a player needs 0.8 m. Of 11,107 m² on the joined
copy 600 m² have no way for the bots. Most of that are closed rooms the smallest body can't walk into either, on today's map just the same. Five places are not:

| Where | Size | On today's map | What opens it, tried on the joined copy |
|---|---|---|---|
| Aldergrove's lounge, the half with the fireplace, ground floor, (56, 0, 40) | 33 m² | the bots get there | the two armchairs farther apart: x 55.45 to 55.2 and 57.95 to 58.2 (0.2 m each is just enough) |
| the same, upper floor, (56, 4, 40) | 33 m² | the bots get there | the same |
| The chapel's office, its south half, (7.5, 0, 38.1) | 14 m² | the bots get there | the visitor's chair drawn up to the desk: x 7.70 to 8.50 (0.65 to 0.95 m all do) |
| Wexcombe's dining hall, behind the long tables in two window bays, (30, -0.5, -89) and (46, -0.5, -89) | 8 m² each | the same | nothing to open (the lead, 23:11 UTC). I had called them DeVarne's front porch, after a wrongly named box in `buildings.mts`; mended |

The armchairs are steps 7 to 14 of `draft-old-pieces-out.json`, the chair is step 115 of `draft-chapel-layout.json`; both lists are the campus session's. Neither
handover adds a place or takes one away.

## Draws on Low

A real picture at each place, a phone's 639 x 294, main's client with BREAK-MERGED (93b5b57737) in it.

| | Today | Finished copy | with the outside | and the grounds |
|---|---|---|---|---|
| 34 places all over the map | 204.6 | 230.9 | 231.0 | **248.6** |
| 11 places at the chapel and the beds | 200.5 | 221.3 | 221.9 | **242.2** |
| 34 places, without BREAK-MERGED | | 267.6 | | 285.4 |

**The chapel's outside costs nothing. The grounds cost 17.6 draws, and nearly all of it is the beds' plants**, not the walks and not the mulch: of 37.2 more at six
places 36.8 are plants. Two thirds are the red and white flowers, a quarter the tufts, the rest the shrubs. Triangles don't matter here (8,000 more a picture).

Why so many: the game draws hand-set plants in squares of 64 m, a batch for each kind and square, and a flower is two batches (stems, heads). Plants with several
levels of detail use wider squares from far away; flowers and tufts have one level, so they stay in 64 m squares however far they are.

**Tried: such plants in squares of 256 m from the start.** One line of the client and a unit test, `wide-squares.patch`; built, and drawn at the same places:

| | with the outside | and the grounds | the grounds cost |
|---|---|---|---|
| 34 places, as it is | 231.0 | 248.6 | 17.6 |
| 34 places, wide squares | 230.6 | **240.9** | **10.3** |
| 11 places, as it is | 221.9 | 242.2 | 20.3 |
| 11 places, wide squares | 221.6 | **232.8** | **11.2** |

At 32 of the 45 places it is fewer draws (up to 29), at six the same, at seven one to five more, where a wide square shows and a small one wouldn't have. The dearest place,
the far start, falls from 460 to 432. 3,000 triangles more a picture. The pictures are the same: at most 0.07 % of the points differ, and those are a small ring on the floor, drawn
in both, that moves. It is the engine's code, so not mine to put in; the patch applies to main's file as it stands. I'd worked out 8.7 beforehand from the lists alone; 10.3 is what counts.

High's draws and the engine's time a picture: [wide-squares.md](wide-squares.md). Not measured: a real phone.

## Pictures, looked at

[Ten places near and far, High on the left, Low on the right](handover-1.jpg), 1280 x 640, the weapon left out. What I saw:

- The chapel's rear, its round corners, the barred window and the tiled roofs look finished on both settings, near and far.
- **The beds' flowers are hard to see from about 8 m on.** On Harlan Pryce's street and in Aldergrove's court a few red and white dots are left of them, from across the
  street nothing. At the cairn they show, beside the older flat patches of colour, which look like blocks next to them.
- The walks end where they should: at the gym's front door and at both church doors.
- Three of my draw places stand badly (one in a tree, two behind a wall): their counts are right, but they show nothing of the beds. The ten above are new ones.

