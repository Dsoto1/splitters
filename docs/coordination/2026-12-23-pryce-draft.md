# Harlan Pryce's officers' floor: the draft with pieces of ours (lane A, 2026-12-23)

For the St. Jasper's session, whose draft it is (`docs/map-briefs/st_johns/draft-pryce-officers.json`, not changed here).

**Why:** when Phase 0 lands, MapMaker offers no Kenney or Quaternius piece for a new placement any more, headless steps
included (docs/QUEUE.md, *Kenney and Quaternius out of the game*). 21 of the draft's 74 steps place such a piece, so it
stops at step 4. What already stands on the map isn't touched by this.

**Ready to take:** `2026-12-23-pryce-draft/draft-pryce-officers.with-ours.json`, the same 74 steps with those 21 changed. It was
run on a scratch copy of the map with Phase 0's code: all 74 go through, none of the 21 stands in a wall or in another
piece, and nothing old is placed. Not looked at in a browser. Old above, ours below: `2026-12-23-pryce-draft/pairs.jpg`.

Sizes are width × height × depth in metres.

| Old piece | Steps | Ours | What changes |
| --- | --- | --- | --- |
| `prop.hm_toilet` | 9 | `prop.hh_toilet` | x −115.66 |
| `prop.hm_shower`, 1.18 × 2.20 × 1.17 | 6 | `prop.hh_shower`, 0.70 × 1.81 × 0.70 | x −100.41; a closed cabin; three fit where two stood |
| `prop.hm_armchair`, 1.57 × 1.04 × 1.20 | 2 | `kit.sofa.armchair` in leather, 0.91 × 0.85 × 0.76 | smaller |
| `prop.hm_couch_large`, 2.70 × 1.04 × 0.98 | 1 | `kit.sofa.two_seat` in leather, 1.81 × 0.85 × 0.76 | shorter; `prop.hh_corner_sofa` is 2.57 long if the length matters |
| `prop.hm_fireplace`, 1.78 × 1.40 × 0.63 | 1 | `kit.wall.fireplace`, 3.20 × 3.60 × 0.80 | x −107.10, scale 0.97; a whole chimney breast, much bigger |
| `prop.hm_houseplant_tall`, 0.57 × 1.40 × 0.56 | 1 | `prop.hh_plant`, 0.52 × 1.19 × 0.55 | x −100.80; solid unless you switch that off |
| `prop.hm_rug_round`, 4.75 × 4.83 | 1 | `kit.library.rug`, 2.60 × 3.80 | not round, and smaller; a round rug is on lane A's list of pieces to build |

Every piece faces as before. The old draft had set the fireplace 17 cm and the plant 18 cm into the wall.

Nothing to do before Phase 0 lands, and nothing at all if the draft is taken up only after new home interiors are there.
The look of the room is yours and the owner's.
