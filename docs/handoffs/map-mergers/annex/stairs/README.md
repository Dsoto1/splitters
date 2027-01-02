# The Annex, revision 7: the hangar stairs' side, and two ammo boxes

2 January 2027. On top of revision 6 (main f2d90d2b93), made as MapMaker steps ([stairs.mts](stairs.mts)). Not landed, not published.

**To take: [annex-stairs.patch](annex-stairs.patch)**: `maps/pump_tower.json` as revision 7 under the same id, and its line in `paintLooks.json`. The map card stays: its picture is a stored shot, and its check passes; the lock has no change. Line for the changelog:

> - The Annex: the side of both hangar stairs is closed and finished, where a green board stood loose in front of the steps, and two ammo boxes no longer stand in the galleries' walking line.

## What the green strip was
The stair's painted board, in both hangars. It stood free, 30 cm in front of the steps, and ended 90 cm up. Where the sloped panel rises above it, one looked down on the board's top and into an open channel. Seen on revision 6 standing, crouched and prone, from the crates and from the foot. Which side and build the owner's screenshot shows is still not known; both sides showed it.

![Before and after, both hangars, High](before-after-high.jpg)

The same on Low: [before-after-low.jpg](before-after-low.jpg).

## The mend, the same on both sides
- **The channel is closed:** all 16 steps run on under the sloped panel, to 6 cm behind its face.
- **The green band** lies on the stair's side, as high as on the walls (1.4 m), and the slope cuts it off. It turns the corner and runs along the back to the wall's own band. One new block a side; nothing removed.
- **At the striped post** the slope and its steel cap now end inside the post. Before, the slope's end stood off it at the floor and the cap stopped 25 cm short.
- The band no longer reaches the post: near the foot the slope covers it. That is the one change to the look worth a glance.

## Checked
| | Revision 6 | Revision 7 |
| --- | --- | --- |
| Walk, sprint, crouch and crawl up, down, along and behind both stairs, pressed in at four angles, three body sizes ([along.mts](along.mts)): passed of 768 | 743 | 742 |
| Draws over 34 views of the stairs and boxes, High | 3,788 | 3,776 |
| the same, Low | 1,623 | 1,623 |
| Walker, every start to every hill and back ([walk.mts](walk.mts)), standard body, of 216 | 194 | 204 |

- No view draws more than before. Triangles on High: +0.1 %.
- All 51 runs that did not pass, in both revisions, are bodies crawling up the steps; walking, sprinting and crouching always passed. So that is how crawling works on steps, not this side.
- No two faces share a plane: the steps, band and slope lie 3 cm apart each. The search for such faces finds nothing new, and the game's own flicker test passes.
- 52 test files that read the maps, 1,334 tests, and this map's match check: all pass. Not run: `pnpm prepush` and the browser flows.
- Starts, hills, lamps, doors and props are as they were.

## The five stalling places
With a walker that looks at its height, **none is on a stair**, in any size. A walker that ignores height takes a corner on another storey for reached and then pushes against the stair's side from below; that gives stalls at the stairs by (±19.3, 8 to 10), and at (±16.8, -0.4), (25.6, -0.6) and (-11, 14). Those are the walker itself.

Two real places stay:

1. **A solid ammo box in the walking line**, (10, 8, 13.7) on the east gallery; 10 of 22 stalls. The routes don't know pickups. This is the map. Its twin is at (-10, 16, 13.7). **In revision 7** both stand 75 cm further in, against the parapet, and the gallery is free beside them.

![The boxes before and after](ammo-boxes.jpg)

   Bots, 24 matches each (12 King of the Hill, 12 Team Deathmatch), tried on revision 6 with only the boxes moved: counted stuck within 3 m of the first box 76 before, 46 after; by the second 59 and 15; on the whole map 835 and 725. Bots also wait there for other reasons.
   To leave this out, give `stairs.mts` the word `stairs-only` as third argument.

2. **The open drop at (-19, 15.7, -8.3)**, from the 16 m floor to 12 m; 12 of 22 stalls. The route's corner lies straight below the edge, and a walker that keeps turning towards it is held on the edge. With a steady heading 1 of 48 is held, when turning 30 of 48. Taking trims or slabs away did not cure it. So it is the walker and the game's step movement, not the map, and nothing is changed there.
