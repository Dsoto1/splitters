# PARAPET-SOLID: the rooftop walls that are only drawn (lane A, 23 December 2026)

The owner approved on 23 December, 19:02 UTC (GPT's list, MASTER cc984199c): "Make the visible rooftop walls stop shots
and prone players while preserving actual openings", with bot scorecards of all 14 maps before and after, on the same
seeds and settings, and route and balance changes reviewed before landing. This page holds the count, a trial, how it is
built, the matches before and after, and the plan and baseline from before.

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

## The matches, before and after

**Review: nothing in them speaks against landing it.** 166 matches of 180 s a side on one main (3d618377f), 14 maps, the
same maps, modes, seeds, bots and settings: before is that main (c2641a290), after is the branch (b1ba70750; Riot Junction
and Maple Court, the only maps the later change at the ladders touches, played again on 086c03df0, 01:57 UTC, 24
December). What main has gained since changes no rule these matches compare: new building pieces and the coverage map
(9f8429ea4; that map's two matches, played again on both sides of it, kills a minute 74.8 → 77.2, stuck 19.5 → 19.0, idle
7.2 → 6.6 %), the four-player HUD (84dd39336) and the Barrier Foam Cannon (a gun no map carries
yet; its foam is cover as sandbags are).

| Map (matches a side) | Kills a minute | Stuck, a match | Idle, % of the time | Failed route searches, % | Ground visited, % | Won by, before → after |
|---|---|---|---|---|---|---|
| Coverage Test (2) | 80.3 → 82.5 | 21.5 → 19.5 | 8.2 → 7.1 | 0.02 → 0.01 | 5.2 → 5.0 | – |
| Dead Reel (control) (2) | 26.7 → 26.7 | 65.5 → 65.5 | 10.9 → 10.9 | 30.47 → 30.47 | 4.2 → 4.2 | – |
| Diamond Park (12) | 30.4 → 30.9 | 66.7 → 64.0 | 8.9 → 8.9 | 0 → 0 | 15.2 → 15.0 | away 7 → 7, home 3 → 2, draw 0 → 1 |
| Glasswork Office (8) | 24.2 → 24.7 | 21.5 → 21.9 | 13.1 → 13.4 | 0 → 0 | 46.0 → 46.2 | tide 5 → 5, draw 1 → 1 |
| Halcyon Station (6) | 34.9 → 36.1 | 53.5 → 49.5 | 15.7 → 16.8 | 0 → 0 | 61.4 → 60.8 | embers 2 → 2, tide 2 → 2 |
| Hollowmere Manor (6) | 34.7 → 35.1 | 33.3 → 29.5 | 11.0 → 11.0 | 4.95 → 5.78 | 14.0 → 13.6 | tide 3 → 3, embers 1 → 1 |
| Maple Court (32) | 29.5 → 29.9 | 62.3 → 57.8 | 7.8 → 7.7 | 0 → 0 | 45.7 → 43.5 | tide 19 → 17, embers 3 → 4, draw 2 → 3 |
| Mercy Ward (4) | 38.7 → 38.6 | 26.8 → 32.8 | 8.2 → 8.2 | 0 → 0.04 | 52.2 → 50.4 | embers 1 → 2, tide 1 → 0 |
| Neon Spire (24) | 29.3 → 29.1 | 70.8 → 77.7 | 18.3 → 19.4 | 3.06 → 3.09 | 35.8 → 36.1 | tide 16 → 16 |
| Riot Junction (34) | 48.1 → 48.4 | 55.6 → 53.0 | 7.8 → 7.9 | 0 → 0 | 29.8 → 29.7 | tide 21 → 20, embers 1 → 3, draw 4 → 3 |
| Serene City (12) | 36.1 → 35.5 | 46.9 → 45.7 | 13.4 → 13.4 | 1.77 → 2.69 | 30.0 → 29.9 | police 5 → 6, scraps 4 → 4, draw 1 → 0 |
| Shingle Point (6) | 22.3 → 23.6 | 35.2 → 35.5 | 11.3 → 11.1 | 0.07 → 0.06 | 26.9 → 27.9 | garrison 6 → 4, draw 0 → 2 |
| St. Jasper's (10) | 23.6 → 23.2 | 29.9 → 33.6 | 11.2 → 10.7 | 0 → 0 | 20.3 → 20.8 | tide 5 → 7, embers 2 → 0, draw 1 → 1 |
| Underdrain (8) | 22.1 → 22.2 | 52.0 → 47.9 | 11.6 → 10.7 | 0.21 → 0.63 | 31.0 → 30.1 | tide 4 → 4, draw 2 → 2 |
| **All** (166) | 33.8 → 34.0 | 53.3 → 52.5 | 10.5 → 10.6 | 0.95 → 1.03 | 33.4 → 32.9 |  |

(Stuck: times a bot had to free itself. Ground visited: the share of a map's areas of 21 m bots pass through in a minute.
Matches of one side against all have no winner here.)

**Taken map by map, as 14 pairs** (mean change ± standard error): kills a minute +0.39 ± 0.20; stuck a match −0.5 ± 1.0;
idle −0.01 ± 0.17 points; ground visited −0.3 ± 0.2 points; deaths right after a start +0.3 ± 0.4 a match; captures +0.03 ±
0.02; the hill held −0.3 ± 0.3 s. The same side wins, or it is a draw both times, in 99 of 122 matches. All over: deaths
right after a start 153 → 165 (183 on the older main), captures 29 → 35 (27), jumps over gaps and up on things 1,161 →
1,193.

**Two controls.** Dead Reel, the one map without such a wall, plays the same to the last number. And with only the walls'
solids left out, the branch plays like main tick for tick (Neon Spire seeds 1 and 3, Riot Junction seed 1, 10,800 ticks
each): nothing else in it changes a match. The change at the ladders alters no other map: a match each on Halcyon Station,
Hollowmere Manor and Neon Spire is the same to the last number with it and without, and so are Riot Junction, Maple Court
and Neon Spire with main 9f8429ea4 joined in.

**What changes, map by map:**

- **Maple Court: a shortcut over one roof is closed.** Before, bots went up the ladder of the shop at the corner and down
  through its drawn wall on the other sides, at thirteen places, 64 times in 32 matches; now the wall stands and they go
  round. That is the whole difference in the ground they visit: they are on that roof in 0.1 of a match's three minutes
  instead of 1.3, and less where they used to land. Nothing to pick up, no goal and no start is up there; kills and stuck
  moments are no worse; and a player can still climb over the wall and drop.
- **Riot Junction** is where the fault at the ladders showed: with it 60.0 stuck moments a match instead of 55.6, now 53.0.
- **Neon Spire, King of the Hill: no lasting change.** In the table's eight seeds bots idle more, 31.1 → 35.3 %, mostly at
  the two lifts. On 24 seeds it was 28.9 → 31.9 % (+3.0 ± 0.8), so 24 fresh ones were played: 30.3 → 30.5 % (+0.2 ± 1.3),
  waits at lifts 382 → 385 s a match (+2 ± 24), the hill held 58.2 → 59.5 s. Over all 48: +1.6 ± 0.8 points, waits at lifts
  +23 ± 14 s, kills 87.3 → 86.7, the hill held 58.2 → 58.2 s. Not sight (207 of 444,079 looks touched a wall), no way
  blocked, no start point moved. **The wait at a mine is a matter of its own:** in seed 7 a whole team stands before its own
  side's Gravity Inverter for 545 s in all (an old fault, OWN-MINE-WAIT, lane B's); without that match such waits are 113 s
  a match before and after.
- **Underdrain's failed route searches** (0.21 → 0.63 %) are one bot in one match in the tunnel hall, an old dead spot.
- **Mercy Ward and St. Jasper's** (stuck 26.8 → 32.8 and 29.9 → 33.6) stood at 30.8 and 32.8 on the older main: scatter
  of four and ten matches.

**At the walls themselves.** Of 8,712 stuck moments two are at one of them (before the change at the ladders ten of 9,033,
nine of them at `ladder_075`). Bots on places above the ground that no way leads back from: 130 → 103 stays and 283 → 252
seconds in all 166 matches, longer than five seconds 14 → 9. Two are long, 21.6 s on top of a yard's wall beside Riot
Junction's `ladder_059` and 20.5 s in a nook of Mercy Ward: dead spots main has as well (NAV-ESCAPE-BELOW and a map note in
QUEUE).

**For a player.** The rooftop wall is cover, also lying down, and one no longer walks through it: off a roof one goes by the
ladder or the bridge, or climbs over the wall (a second or two) and falls from up to a metre and a half higher; fall damage
is off on these maps unless the host switches it on.

**What counts as in play** (every 1.5 m of all 14 maps, for players and for waves): the same at every place on 13 maps. On
Underdrain 28 places on a tunnel's bare top (x 25.5 to 30, z −4.5 to 4.5, half a metre under the street) counted as in play
and no longer do; nobody gets there. The bots' map is the same byte for byte on the 77 maps without such fronts.

**Pictures** (Low, Medium and High; before beside after): every opening on Riot Junction, Maple Court and Neon Spire from
outside, from the roof and from above, corners and long walls on Serene City: right at every level. The ladders' openings
as they are now (086c03df0), eleven views, on Low, Medium and High: right.

## The plan (as written before building)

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
sides were played anew on one main (above). The first ones stay as a cross-check ("older main").
