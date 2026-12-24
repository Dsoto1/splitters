# PARAPET-SOLID: the rooftop walls that are only drawn (lane A, 23 December 2026)

The owner approved on 23 December, 19:02 UTC (GPT's list, MASTER cc984199c): "Make the visible rooftop walls stop shots
and prone players while preserving actual openings", with bot scorecards of all 14 maps before and after, on the same
seeds and settings, and route and balance changes reviewed before landing. This page holds the count, a trial, the
baseline and the plan; the results after the change come here too.

## What it is

Six fronts are drawn from models: brick, shop front and plaster (the city's), hull (Orbital Station), glass and neon
(Neon Megacity). Along a roof's edge each draws a parapet: 1.33 m high in the city, hull 0.45, glass 0.60, neon 0.70.
None of them is there for the match: rounds pass through, somebody lying flat slides off the roof, and bots see through
what hides them from a player. The fronts built of boxes (St. Jasper's stone, for one) have been solid over the roof line
since 23 November (`packFacadeBoxes`, map/geometry.ts); the drawn ones were left out of that rule.

## Counted (main 616ffda49)

14 maps wear one of the six fronts. Dead Reel has no roof with a parapet; the other 13 have 145 such roofs, with
1,611 m of brick parapet, 707 m of plaster, 274 m of shop front, 208 m of hull, 64 m of glass and 64 m of neon. **Bots get onto
9 of the 145 roofs, on four maps** (and down again). How players get onto the others, with a jetpack or over a car, isn't
counted.

## Tried (each map in memory, no file changed)

Every drawn parapet also as a solid block of its model's size, with a gap of 1.3 m where a ladder comes up. The arrows
go from today to that trial. Ground is what bots can walk to and back from.

| Map | Parapet, metres | Roofs | Bots' ground on them, m² | Bots' ground, whole map, m² | Bots' jumps kept in the map |
|---|---|---|---|---|---|
| Riot Junction | brick 344, shop front 196, plaster 243 | 49 | 887 → 830 | 35,460 → 35,403 | 50 → 5 |
| Neon Spire | neon 64, glass 64 | 2 | 438 → 0 | 9,638 → 9,180 | 5 → 7 |
| Maple Court | shop front 52, brick 34 | 7 | 342 → 347 | 10,945 → 10,949 | 42 → 29 |
| Diamond Park | brick 176, plaster 96 | 23 | 23 → 23 | 33,223 → 33,223 | 42 → 42 |
| Glasswork Office | brick 229 | 7 | none | 5,853 → 5,853 | 51 → 14 |
| Halcyon Station | hull 152 | 1 | none | 1,037 → 1,037 | 18 → 16 |
| Hollowmere Manor | brick 256 | 5 | none | 14,859 → 14,859 | 55 → 45 |
| Mercy Ward | plaster 156 | 6 | none | 1,854 → 1,854 | 17 → 2 |
| Serene City | plaster 156, hull 56 | 15 | none | 10,380 → 10,380 | 48 → 3 |
| Shingle Point | brick 96, plaster 32 | 3 | none | 53,232 → 53,232 | 85 → 85 |
| St. Jasper's Military Academy | brick 176 | 11 | none | 109,791 → 109,791 | 137 → 137 |
| Coverage Test | brick 250 | 10 | none | 84,690 → 84,690 | 108 → 108 |
| Underdrain | brick 50, shop front 26, plaster 24 | 6 | none | 7,810 → 7,810 | 150 → 146 |

(A map keeps at most 50 ways down and 80 ways up for bots, so 50 means "50 or more".)

Four things follow:

1. **Six ladders need an opening.** Five on Riot Junction (`ladder_059`, `_075`, `_091`, `_107`, `_123`) and one on Maple
   Court (`ladder_056`) end against a parapet. Today one climbs through the drawn wall. With solid walls and no gap a
   player hangs at the top; with a gap they are up in the same 4.4 s and 1.9 s as today.
2. **Neon Spire's two roofs are reached over bridges, and the drawn parapet stands across both bridges' mouths.** Solid
   without an opening it cuts off both roofs, with the hill and two pickups on them: 438 m² of bots' ground, 18 of the
   334 places they go to. The drawing leaves a parapet out only where the room next door stands on the same level; a
   bridge arrives on the level above.
3. **Two more kinds of way run through a drawn parapet** (found 20:00 UTC by walking a player's body inward over every
   20 cm of every parapet of every map, with each mover at each of its stops): Neon Spire's sky tram stops at both roofs
   (`mover_tram`), and two planks on Riot Junction lead from roof to roof (`block_126`, `block_127`, 1.3 m wide). The
   raised road beside Neon Spire's roof is no way: it has its own railing. Nothing on the other maps.
4. **Otherwise bots lose jumps, not places.** They no longer drop off a roof over a wall 1.33 m high. Every roof they can
   reach today they still reach, and leave again.

Looked at in pictures (Medium, 23 December, 19:08 to 19:20 UTC): both of Neon Spire's bridge mouths, Riot Junction's
`ladder_059` from outside, from the ladder and from the roof, and Maple Court's `ladder_056`. In each the wall is drawn
straight across the way people take.

## As built (`wip/parapet-solid`, not landed)

`packages/shared/src/map/parapets.ts`. The picture and the collision take the same list of stretches and the same
openings, so they can't drift apart.

- **What is solid:** each front's parapet by a few boxes along the model's own outline (one to four a stretch), its corner
  columns, and the wall's top out to the front (there was a slit 32 cm wide behind the three city fronts, where things
  fell down). Compared with the models' own triangles, from outside and from the roof, straight and askew: a look and a
  round end at the same place, within 5 cm (the shop front's and the plaster's mouldings, seen askew, within 20 and
  35 cm). The plaster's small brackets are only drawn. The new pieces (the posts at the openings, the wall's top) wear
  the models' own mean colours, so they don't stand out.
- **Rounds:** the three city fronts are skins a few centimetres thick, so a round takes them for the wall they stand for
  (`WorldBox.thick`: brick 0.32 m, shop front 0.36, plaster 0.27; hull, glass and neon are as thick as they look, 0.46 to
  0.48). Pistols, SMGs, rifles and light machine guns stop, as at St. Jasper's merlons; a revolver, a battle rifle, a
  marksman or precision rifle gets through, weakened. Neon's ledge is concrete: nothing gets through it. Under Arcade
  ballistics nothing gets through any of them.
- **Openings:** where a floor, a block or a prop ends at the roof line (within a step up or down, at most 42 cm before the
  front) and goes on outward, at least 0.9 m wide; where a stair or ramp comes up to it; at every stop of a mover; at a
  ladder's top its own width and 45 cm more on either side (1.8 m on the maps). Never where a rail, a wall or a crate
  stands in between. The cut ends are closed (brick and shop front get a post). At a corner the column stops at the roof
  line if it would leave too little room.
- **Whoever climbs close to the wall gets up as well** (found and mended 24 December, 01:05 to 02:00 UTC). On a ladder one
  keeps the distance at which one took hold, so whoever walked along the wall, was pushed in or came out of a window hangs
  behind the front's face, and there the wall's new top was solid across the opening: they bumped their head under it, on
  every one of the six ladders. Inside a ladder's opening the strip (and the plate on a corner column cut off there) is
  only drawn now, and the opening is 1.8 m wide instead of 1.3. A test climbs from every place a body can hang on it, in all
  three sizes, up each of the six fronts, in the middle and beside a corner; it fails on the code before. On the maps,
  places from which a body holding forward does not get up, of all it can hang at (three sizes; every 50 cm of height, 15 cm
  along and 10 cm out):

  | Ladder | Before (main) | First version (b1ba70750) | Now |
  |---|---|---|---|
  | Riot Junction `ladder_059` | 72 of 3,708 | 789 of 3,438 | 72 of 3,676 |
  | `ladder_075` | 9 of 3,627 | 718 of 3,357 | 9 of 3,595 |
  | `ladder_091` | 9 of 3,627 | 720 of 3,357 | 9 of 3,595 |
  | `ladder_107` | 345 of 3,444 | 945 of 3,174 | 345 of 3,412 |
  | `ladder_123` | 279 of 3,363 | 873 of 3,093 | 279 of 3,331 |
  | Maple Court `ladder_056` | 0 of 945 | 243 of 689 | 0 of 919 |

  The places left are the very same ones as on main, one by one (things beside `ladder_107` and `ladder_123`; the small
  body at one height in each storey); the few places less are those where the wall's ends now stand. No other map changes
  (every map's boxes and fronts compared).
- **Every old way still opens** (walked again on the new code on the three maps that have them: Neon Spire, Riot Junction,
  Maple Court); nothing is drawn across any of them.
- **Nothing opens where nobody walks:** a wall's top is no floor, so a neighbour's wall of the same height leaves the
  parapet whole (it opened half a metre on Glasswork Office twice and on Serene City once until 22:15 UTC). The picture
  on all 90 maps differs from today's at the ways above only, and by the wall's top on 12 maps.
- **A bridge's deck stays whole where it meets the roof** (22:50 UTC): the strip that is the wall's top lies on the deck
  there, not under it; it had left a dark slit across Neon Spire's bridges. The solids are the same.
- **A roof no way leads onto keeps its way down** (23:30 UTC; `nav/parkour.ts` `overDrops`; see "Bots on such roofs").
- **Tests:** `packages/shared/test/parapets.test.ts` (144), each rule tried without the line it guards.

## Bots on such roofs

Found with the matches at 22:40 UTC: bots get onto roofs no way leads onto (at Halcyon Station's airlock the low gravity
carries their jumps over the edge). Before, they ran off again. With the walls solid the bots' map had no way off
6,257 m² of such roofs on nine maps, and a bot up there stayed: on Halcyon Station one stood on the roof for 175 of a
match's 180 s, another for 51 s (a player climbs over in 2 s, and is in play up there as before).

So exactly those roofs get their drops back, over the wall. A bot runs at it and jumps as soon as its arms reach it,
as a player does: over the city's fronts by the mantle, over hull, glass and neon by a hop; if it slips back it jumps
again; behind the wall it lets go and comes down there under its canopy. A roof with a ladder, a plank or a bridge gets
none, and no other route changes.

- **On all 13 maps no square metre has lost its way back** compared with before (6,257 m² without this), and none its way
  there. 96 such ways: Riot Junction 34, Hollowmere Manor 21, Serene City 11, Shingle Point 10, Underdrain 6, the
  coverage map 6, Mercy Ward 4, Diamond Park 3, Halcyon Station 1.
- **Every body size:** each way is played through at load with the small, the standard and the large body. In 2,160 tries
  from random starts at the six fronts every one came over at the first jump. In matches: 282 trips by bots of the three
  sizes over every one of those ways, 281 down within 6 s, half of them within 2; one was run over by a car on Serene
  City's street.
- **Landing:** with fall damage switched on (none of these maps has it by itself) at most 2 of 100 health were lost.
- **The same matches again:** the bots on Halcyon Station's roof are down after 3, 6 and 8 s.
- **Load:** the bots' map takes 14 to 85 ms longer to build on the maps with such ways (Riot Junction 553 → 638 ms; the
  coverage map 430 ms). Maps without such fronts are built as before.

## The plan

- **Solid is what is drawn.** The collision comes from the same list of pieces the picture is made from (bays, the pieces
  that close gaps and ends, the corner columns above the roof line), so the two can't drift apart. Each gets its front's
  own material for rounds: brick, metal, stone, concrete.
- **Openings are in the picture and in the collision alike:** at a ladder that ends at the roof's edge, a little wider
  than the ladder; where a floor meets the roof from outside at the same height, as wide as that floor. The cut ends of
  the wall are closed. No map is edited.
- **Tests:** shots from outside and from the roof, somebody lying flat, and an opening, for all six fronts, with St.
  Jasper's stone parapet as the control (`packages/shared/test/facadeCover.test.ts`); every ladder on every map; bots'
  ground on Neon Spire.
- **Two versions in one match:** a page from before the change joining a newer host (or the other way round) sees the
  same walls, but its own guess at a movement runs through them, so the host corrects it at a parapet. Nobody is thrown
  out; the map format stays 79.
- A landing of its own: no map, no format number, no hub file.

## Baseline (before the change)

Revision 616ffda492c3c3ded1d9c122dcb7da27d43217f8 (the game's code is main f97425a37's). `bot-report`, matches of 180 s,
the scorecard's own number of bots, each map in every mode of the scorecard that it lists and in Deathmatch, seeds 1
and 2. Neon Spire, Riot Junction and Maple Court, whose roofs bots use, also on seeds 3 to 8 in King of the Hill, Team
Deathmatch, Deathmatch and, where they have it, Capture the Flag. 166 matches. The comparison after the change uses the
same maps, modes, seeds and settings (`bot-report --compare`), and reports stuck bots, failed routes and the matches'
outcomes by map.

All 166 were played by 19:33 UTC. Lane B's play round (d776f57f8, 20:37 UTC) has changed how bots move since, so both
sides are played anew on the same main before this lands: "before" on main itself, "after" on the candidate with that main
in it. The first ones stay as a cross-check.
