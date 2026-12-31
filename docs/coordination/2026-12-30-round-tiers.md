# Fountain seating bent round the fountain (30 December 2026)

The owner asked for the three seating tiers at St. Jasper's to curve round the same centre as the fountain, from sections
one can use again, colliding as they are drawn, with the walk left open at both ends. The pieces are in MapMaker's
palette; the map itself is not touched here.

| Piece | What it is |
|---|---|
| **Fountain Corner, round tiers** (`kit.monument.fountain_round`; fieldstone, limestone) | The fountain corner with its low curved wall and fountain exactly as before, and the three tiers bent round the fountain: 90° of the ring, from 6.6 m to 8.85 m from the fountain's middle. It takes the old corner's place, position and turn as they are |
| **Round Stone Tiers (30° section)** (`kit.seat.tiers_round`; grey, limestone) | One section by itself, for any round thing: the circle's centre lies 7.61 m in front of its middle. Turn a copy by 30° round that centre and it meets the last one face to face; every section closes its own ends |
| **Fountain with round seating** (group `setpiece.group_fountain_seating`) | The town fountain with three sections round it, placed as one |

**On St. Jasper's** (for whoever places it): change prop `prop_0xmpdonnd2` from Fountain Corner to Fountain Corner, round
tiers; nothing else moves. One kind of prop for one, so the count of kinds stays as it is (a look of the old corner could not do it: a family has one collision, and the straight tiers have another). The walk round the fountain runs from about
4.2 m to 6.5 m from its middle, so the first tier's front stands along its outer edge.

**Collision.** Boxes in strips that follow the curve and hold all that is drawn, so that shots strike what one sees; they stand
at most 10 cm in front of the drawn edge on a section, 15 cm on the corner (39 and 138 boxes). Tiers are three plain steps of 40 cm, 75 cm deep, as they were: one walks up them.

**Cost.** Corner: 2,874 / 826 / 258 triangles at the three levels of detail; section: 246 / 54 / 40.

Tests: `tools/content/test/roundTiers.test.mjs`. Pictures in [2026-12-30-round-tiers](2026-12-30-round-tiers/): `old-new.jpg`
(St. Jasper's, today's on the left, the new corner on the right; three rows on High, two on Low) and
`sections.jpg` (three sections round the town fountain, a made-up scene).
