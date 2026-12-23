# RAIL-OUT-OF-PLAY: which ground the out-of-play watch counts as in, before and after (23 December 2026)

Branch `wip/rail-out-of-play` from main `d776f57f8`. Only the watch (`Match.standsInPlay`); bots, starts, squad starts and waves keep `inPlay`.

**The rule now.** Ground nothing routes back from is in play for whoever stands on it when one short hop joins it to the main area, there *and*
back, over nothing higher than a standing jump clears, *and* the main area lies all round it (ground in each of eight directions from every
polygon). One answer for a whole piece of ground, whoever stood where first.

**Why "all round" and "there and back".** The first cut (6d19a2c22) had neither, and the list over all 90 maps showed what it let in. By place
(a grid of 1.5 m, wider on the largest maps):

| Map | First cut | Now | What it is |
|---|---|---|---|
| Express Lobby | 23 | 23 | the walkways of 8, 16, 32 and 40 m: the bug |
| Reactor, Jungle Steps, Blackout, Dustwater | 749, 933, 114, 8 | 0 | outside the map's low fence, 1 m from its border |
| Underdrain | 458 | 0 | roofs one can drop off, and side ground |
| Crossroads, Step Temple, St. Jasper's, Iron Maw | 46, 8, 6, 1 | 0 | tops and ledges with no way up by a jump |
| Sunken Kingdom | 133 | 133 | two corners of the floor behind a diagonal railing 1.1 m high, 9 m inside the border: the same bug as Express Lobby. A player jumps in and out again (tried on both) |
| Whiteout Station | 11 | 11 | rooms in the middle building |
| Flatpack Depot, Iron Coast, Citadel | 2, 2, 2 | 2, 2, 2 | a shut room; a building's rooms; a ledge along a wall |
| Coverage map (tests only) | 72 | 64 | its closed trial rooms |

On the other 74 maps nothing changes. Everything that comes in on a map people play was looked at on a plan of its surroundings: each piece lies inside its map with
the play area round it. Canyon, Dead Reel, Rail Stockyard and Iron Coast's ground at (187, 2, 87) stay out, as they must.

**Express Lobby in the real match.** Four spots on each of the five walkways, 8 s each in a match of its own: nobody is told or moved. On main's rule
14 of the 20 spots are told and put back, on the 8, 16, 32 and 40 m walkways.

**Cost.** The first question about a piece of ground is spread over ticks, a fixed share of work each (counted, not timed, so matches repeat):
at most 2.8 ms in one tick over all 90 maps (Sandgate; the first cut took 147 ms at once), most of it code running for the first time. An answer
takes 140 ticks at most, and until it is there nobody is warned. After that it is a look-up.

**Its limit.** A walkway or balcony at the very edge of a map, with the play area on one side of it alone, stays out as before.

The scripts and both lists: `docs/coordination/2026-12-23-rail-out-of-play/`.
