# Aldergrove Hall: a new entrance and an officer's flat (28 Dec 2026)

The owner's request of 28 December (GPT's list, "aldergrove-hall"). Work on `wip/stj-aldergrove-20261228`, steps 120 to 124, from the campus branch after step 119.
All pictures are at noon. The picture studio draws working doors shut; the two oak leaves of the entrance always stand open.

![From the bend of the walk, the short wing, the lawn, from above and from the north walk: before and now](outside.jpg)

![Every floor, before and now](plans.png)

## What changed

- **The entrance is in the last bay before the inside corner** (z 24 instead of 16), with the oak doors, the crest and the arched window over them. It faces the bend of the walk.
  A paved way of limestone leads to it from the walk; it lies in the lawn, 3 to 5 cm proud, and both its corners meet the brick walk. The lawn is 20 cm higher than the floor, so there are two low steps down to the doors.
- **Two cadets' rooms stand where the doors were**, furnished as the others, with the same paired windows.
- **The square tower is gone**, with its door and its ladder.
- **The shared stair is straight**, one flight over the other along the short wing's west wall, and goes on to the roof. It comes out in the corner behind the battlements. It passes the flat, not through it.
- **The officer's flat** is on the lawn side of the short wing, where the stair was. Sitting room: sofa, desk with a chair in the bay window, armchair, rug, flag, and a kitchenette with fridge, stove and sink.
  Bedroom, behind its own door: double bed, wardrobe, washstand with a mirror, rug. The flat's own door is beside the foot of the stair.
- **The bay window** is stone with red brick round its windows, like the fronts beside it, and has its own battlement. Its sides reach the piers beside it.
- **The round arch of the short wing** moved round its corner to the north walk. From the stair's foot to the arch 3.5 m stay clear. Over it a second bay gives the upper landing room beside the stair.
- **Upstairs** every room, the washroom and the railgun are as they were. The landing's sofas, rug and picture stand over the flat, with an arched window over the court.
- **The court** in the corner of the L: low bushes along the way and under the bay, taller ones and flowers by the stair's blank wall, one maple that frames the doors. 32 plants, from the plants' own allowance.

![Inside: the flat, its bay, the bedroom, a new cadets' room, the stair hall, the upper landing, the stair's head on the roof, the bay over the arch](inside.jpg)

![The same on Low](low.jpg)

## Checked

| | Before (step 120) | Now (step 124) | Limit |
|---|---:|---:|---:|
| Props | 1,500 | 1,496 | 1,500 |
| Kinds of prop | 120 | 120 | 120 |
| Solid blocks | 2,985 | 2,960 | 3,000 |
| Lights | 227 | 230 | 256 |
| Plants | 1,327 | 1,359 | 4,000 |
| Notes of the map check | 2 | 2 | |

- **Starts:** none moved. All 41 are free for all three body sizes. **Traps for bots:** none.
- **Ways:** a bot reaches 34 of 34 places in the hall, asked one by one: every room, the flat's sitting room, bay and bedroom, both washrooms, both lounges, the railgun and the roof.
  From the lawn it is 55 m to the upper landing and 74 m to the roof, up the stair, and back down.
- **All 2,093 ways from the starts to flags, hills and pickups:** none lost; on average 8 cm longer. The railgun: 188.5 m before, 190.1 m now on average (single starts 21 m shorter to 14 m longer).
- **Draws from the 41 starts,** eight ways round each, nobody else on the map, counted once per state (before the last small mends to the paving and the bay's sides, which add no block):

  | | Before, mean | Now, mean | Before, most | Now, most |
  |---|---:|---:|---:|---:|
  | High | 357 | 362 | 662 | 635 |
  | Low | 183 | 181 | 340 | 330 |

  The first count showed 23 to 61 more draws at the lawn start 26 m from the bay window. That was one uneven page load: counted twice more, by pass and mesh, before and after differ by 0 to 10 draws there, and the shadows are the same.
  On Low the same start has up to 24 fewer.

## Good to know

- **Where the props for the flat came from.** In this hall a cadets' room and its open door are one piece now, 20 times; before they were two standing in exactly the same place to each other. The rooms look the same.
  The new kind's place came from six old washbasins in this hall's two washrooms, an old-pack piece: our own washstand with a mirror stands there.
  The other halls still have 84 such pairs. Joining them would free 84 props; not done.
- **One difference of the joined piece:** bots keep 0.5 m from the furniture in these rooms instead of 0.8 m, because the engine cuts a piece that lets bots through its door that way as a whole. They reach every one of these rooms.
  The boxes for players and shots are the same as before (tested in every turn, mirrored too).
- **The stair to the roof** works for bots in the direction it has here and turned by 90°. Turned by 180° or 270° players climb it, but bots stop below the roof. It matters only if the piece is placed again.
- **The set piece** is new in MapMaker: "Officer's End Bay", with the flat furnished or empty.

## Not done, not tried

- The corner was not pulled back: the hall stands on 8 m cells and the short wing is one cell deep already. Without the tower that side is 24 m long instead of 29.3 m.
- The flat has no bathroom of its own. The floor's washroom is across the passage.
- No match was played and no phone was tried, as asked: "Check the fit and access only. The owner will play it."

## 29 December: the attic is 0.3 m higher

`packages/shared/test/headroom.test.ts` failed on this branch: over the last two steps of the attic stair there were 2.35 m, and the tallest body needs 2.62 m to walk them standing. The attic's walls, windows, roof, battlements and turret now stand 0.3 m higher, and so do the bay's side walls. No block came or went, and nothing below the attic changed.

![Before at the left, now at the right, High: from the parade ground, from the west, up the stair, in the attic](attic-height.jpg)
