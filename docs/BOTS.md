# Player Bots in big matches: spawning, routes, squads and roles

How Player Bots spawn, spread over the map, move in squads and play their
roles, as built (October 2026). The design intent is CHARACTERS_BOTS_V2.md
(§11 personality, §13 update budget, §15 squads); the frame budget is
PERF_96.md and MAP_BUDGETS.md ("Clumped 48 v 48"). Everything here is in
`packages/shared`: `sim/spawns.ts`, `bots/director.ts`, `bots/regions.ts`,
`bots/vantage.ts`, and the hooks in `sim/match.ts` and `bots/brain.ts`.

The rule for all of it: **nothing new runs per bot per tick that isn't a
couple of comparisons**. Squad and side decisions run once a second per side,
vantage spots and made-up spawn points are worked out once at match start,
and bots read the results from objects the match updates in place.

## Spawning

**Choosing a spawn point** (`pickSpawn`, the same rule for people and bots; weights are data in
`content/match-play.json` `spawnChoice`, docs/GAME_MODES.md "Spawns, protection and awards"). Every candidate gets
a cheap score:

- distance to the nearest living enemy, up to 30 m (height counts double); past 50 m a little less again (0.3 a
  metre, at most −15: a spawn should be safe, not out of the game);
- someone standing on it (within 1.5 m): −60; a few people within 4 m: −6 each;
- used in the last 3 s: up to −20, fading (enough to break ties, not to send anyone nearer an enemy);
- fresh deaths: each player an enemy downed within 12 m in the last 10 s costs up to 18 (less with distance and
  age; at most twice that however many fell there): whoever killed them may still be watching;
- an armed mine that would go off under whoever starts there (anybody's Rewind Mine; a Gravity Inverter or a Proximity Mine of a side
  they fight): −35, once however many cover it, as much as one enemy who sees the place. Never a ban: with every point
  covered the choice is what it would be without mines (`spawnMines.test.ts`);
- team modes on shared spawns: +6 for each living teammate out of a fight (not hurt for 4 s) within 25 m, up to
  three; and each side keeps its end of the map (`SpawnSides`: a running average of where each
  side spawned): up to ±8 for being nearer your own side's end than an enemy side's, so the sides don't swap ends
  (no spawn flips) while safety still decides;
- made-up points: a small pull toward the side's own base.

A little randomness (0-3) separates near-equal points (a round's first spawns spread over all of them). Then the
best eight are checked for enemies within 50 m with a clear sight line to the spawn (the four nearest
each): −35 for every one that can see it (32 rays). Where that puts a point in front that hasn't been checked, it is
checked too, and so on down the list: no start is ever at a point nobody looked at (SPAWN-UNSEEN; before, an open map
gave a worse point, beside an enemy, because the best eight were all in view). One is then picked **at random among the
best three within 8 of the best**, so nobody can learn where the next spawn will be and a few points share the load.
**Squad spawn** (team modes, 70 % of spawns, beside a teammate out of the fight with no enemy within 20 m): of up to
four such teammates at random, the one nearest the fight that no enemy can see (the three nearest within 50 m
checked), else the spawn point.

**More players than points** (SPAWN-DOUBLE): with every point taken, a player starts beside the chosen one, 1.5 m from
everyone. With no room there (a shelf's corner), beside the next best point that has some (`otherSpawns`: no enemy much
nearer, and out of every enemy's sight where the chosen one is); failing that, a body's width from the others anywhere round
those points; only then on the point itself. A squad spawn with somebody on every place round the teammate takes a
spawn point instead. None of it draws a random number, so every other start stays where it was.

**Spawn protection** (`Match.shielded`; seconds by mode in `content/match-play.json` `spawnProtection`: Deathmatch
and Team Deathmatch 3 s, Roulette 2 s, other modes none; a match's `spawnProtection` rule overrides it): every
respawn, and a first life that begins mid-round, is shielded: nobody else's damage gets through, and firing,
throwing or striking drops it at once. The lives a round opens with have none (everyone is spread over the spawns;
a start gate holds them in the countdown). Players see a faint shimmer (a steady blue glow with Reduce flashing on)
and a line under the crosshair. Bots treat a shielded enemy as 6 times further off (a target only when nobody else
is), and a shielded bot holds its fire until a second before its shield runs out (unless an unshielded enemy is
within 2 m), so it gets its bearings rather than throwing the shield away on its first sight of someone.

**Spawn waves.** Matches of 12 players or more spawn bots a few a tick
(`spawnsPerTick`: an eighth of the players, 12 a tick at 96), longest-waiting
first, so a whole roster is in within 8 ticks (0.13 s). That is quicker than
any bot reacts (220 ms at Hard): slower waves (a third of a second and more)
let the first ones shoot the last ones as they appeared, measurably more
deaths in the first seconds of a free-for-all. A bot joining a big
match, or starting a round in one, waits for its wave with its loadout
already on (`Match.queueSpawn`). People always spawn at once. Waves also run
during the start gate's wait and countdown. Smaller matches spawn everyone at
once, as before.

**Made-up spawn points** (`generateSpawns`, `Match.ensureSpawnCapacity`). A
match of 12+ players on a map whose spawns are too few or too bunched for it
(a spawn point per 3 players a side, counting the pool the side actually
spawns from: its own points, or the shared ones in free-for-all; points
within 5 m of each other count as one) gets extra points for that match
only; the map file is never touched.
From the navmesh's sample places (`NavWorld.places()`), a point must:

- have standing room (`headroom`) and solid floor under it, be above the kill
  height, out of water, and not within 4.5 m of a trap, zone, pad or portal;
- have walkable ground 2.5 m out on three sides of four (not at a drop);
- be on the side's own part of the map in team modes (the own 40 % of the line
  between the two bases, 50 % if that's short of places);
- be reachable on foot from the nearest spawn point already accepted (so all
  connect to the side's own);
- be at least 6 m from every other spawn point of the side.

Points are picked by farthest-point sampling (spread enough past 24 m; past
that, nearer the side's base and level with it wins, which keeps them off
roofs and cliffs), with a seeded jitter: the same map and seed give the same
points. Worked out at the first spawn of the match, again only if the match
grows past the players they were made for (in steps of 8), while the match
is being set up (a bot that will wait for its wave triggers it as it joins),
not in a tick. Measured: Frost Basin 48 v 48 gets 10 a side, Canyon 11,
Norman Shores 3–4; Riot Junction (16 a side) none. To see it for a map:
`pnpm --filter @tiletrigger/server spawn-points 96 core.tdm maps/<map>.json`.

MapMaker's validator says so too: `spawn.few` now also fires per team (a team
with fewer spawn points than a third of its half of the recommended players),
and both messages say that big matches add spawn points of their own. The
Arcade setup note says the same.

## Route variety and map coverage

**Region knowledge** (`RegionMap`, one per side). The navmesh's places are
grouped into 24 m regions (per floor). Once a second the side records where
its members stand: when someone on the side was last in each region, and how
many are in it now. Bots pick where to go next from it (`pick`, 24 random
regions sampled, bounded):

- regions nobody on the side has seen for a while score higher, and so do
  regions the bot itself hasn't been to this life (its `MapMemory`): interest
  decays when visited and comes back over 90 s;
- about the distance the bot likes (25–75 m by its exploration, lone wolves
  further);
- toward the enemy's side in team modes (so fights still happen);
- where the side has met the enemy in the last 20 s (from its fighting
  members, once a second), unless four or more of the side are already there;
- fewer teammates already there (lone wolves care a lot, grunts hardly);
- not a region another squad of the side is heading for.

In team modes a bot on its own still often goes straight for the enemy's
side as before (a random enemy spawn point: 30 % of picks, plus up to 40 %
more by aggression; never lone wolves), by its own route: fights keep
happening and the rest of the picks spread the side over the map.

**Routes.** Each bot then takes its own way there: a waypoint off to the left
or right of the straight line (35 % each, 30 % straight), from a seeded
stream of its own (`routeRng`), so the bots of one side spread over the
map's corridors instead of filing down one. Lone wolves flank wide (1.6× the
offset). Path cost noise isn't possible without area costs on the navmesh
(every polygon costs the same), so variety comes from the goals and
waypoints. Since Phase B a bot heading straight for the enemy's side takes the
cheapest corridor of its side's trip there instead, and objectives' attackers
go by their group's (see "Team brain and route variety").

**Ladders (December 2026; docs/bots/2026-12-11-ladders.md).** A ladder is two of those links, foot to top and top
to foot, each costing about its height. On the rungs, with the route's leg up or down the ladder still ahead, a bot
doesn't plan again until it is off it (`onLadderLeg`): a route planned there starts at the nearer end, so a regrouping
bot (its route refreshed every half second) climbed back to that end and dithered there, and the bots behind piled in
(Iron Maw's pit ladder: one bot for 111 s). A squad's single file doesn't hold at a ladder (spacing never did: bodies
don't block each other). A bot going for a pickup whose next leg is a ladder with two or more teammates at its end or
on it leaves that pickup for 20 s (`ladderBusy`). `tools/bots/ladders.ts` measures waits and crowds per ladder.
**Ladders behind a rail (2026-12-23, LADDER-HOP).** A ladder's foot or top can be a ledge too small for the navmesh, with
a rail between it and the floor (Express Lobby's lift shafts). Its link still starts and ends on that floor, but where
something solid stands between (0.6 or 0.9 m up), the ledge is kept with the link (`NavWorld.ledges`, in the export too)
and a route over it goes by the ledge: hop the rail (`overRail`), stand on it to within 0.2 m (`LEDGE_RADIUS`), climb. A
route asked for from the ledge itself starts there (`fromLedge`). Before, bots walked at the rail under the ceiling and
hopped on the spot. A bot held on any ladder's rungs by the edge of the floor above for a third of a second pushes itself
off the wall with a press of jump (`underSlab`).
**A ladder from behind (2026-12-26, LADDER-FROM-BEHIND; docs/bots/2026-12-26-ladder-from-behind.md).** A route's corner
counts as reached within 0.45 m from any side, and a ladder's foot in the route is the nearest place on the navmesh, up to a
metre off the rungs. So a ladder's foot counts only from in front of the rungs and within their width (`beforeRungs`; the
map's ladders come with the view, `BotWorldView.ladders`). Until then a bot within 1 m of it heads for the middle of the
rungs, 0.55 m out, and turns to them as it goes. Before, one that came from behind was sent for the top at once, walked back
in under the ledge and hung there.
On a ladder's rungs, or at its end with the ladder as the leg ahead (`onSteepLeg`), a bot looks straight the way the
ladder goes: no glances, pre-aims, corner checks or room clearing (2026-12-11). A ladder takes a body from the ground
only when it walks in facing it (`LADDER_FACING`, within 60°: docs/GUNPLAY_SPEC.md, "Ladders"), and on the rungs a look
away climbs back down: a bot checking corners at the foot of Iron Maw's pit ladder turned a full circle on its first
rungs, and with the facing rule got on and off three times. Now it is climbing 1.4 s sooner than before the rule.
A ladder in reach wins over swimming (movement.ts `stepMovement`, 2026-12-12): before, chest-deep water took the ladder away, so a pool's ladder (St. Jasper's: water 1.4 m deep, its deck 1.5 m up, one ladder out) could not be climbed from the water and bots routed to it stayed there for good; `botPoolLadder.test.ts` drops a bot in that pool and has it on the deck within 30 s (about 16 s). The facing rule above holds in deep water as at the ladder's foot (2026-12-21): a swimmer by a ladder, past it or away from it swims as if it weren't there. Measured on the maps with ladders in deep water: Saltmarsh Harbor's bots, which never got up its dock ladders from the bay, are out in 2 s.

**On the rungs (2026-12-26, LADDER-HANG).** A bot on a ladder goes on along its route wherever it looks: up when its next corner is nearer the ladder's top than
its foot, down otherwise, or when it looks well away from the rungs (nobody climbs up like that). Its keys were turned by its look before: in a fight, or with the
foot straight under it, they came out sideways or not at all, and it hung there (52 seconds of a three-minute match on Saltmarsh Harbor's ladder, 42 in Express
Lobby; none now). The forward or back key is pressed just enough to climb with (the pace is the same), and the other key holds the body in the middle of the rungs
(`rungKeys`): a key pressed fully while it looks aside slid it out of their width, and it fell the rest. With no route planned yet it goes by its goal's height.
`botLadderHang.test.ts`.

**On a lift (2026-12-26).** A ride's ends lie beside the shaft, as far off the platform's middle as the lift's link reaches (`LIFT_ENDS`). Neon Spire's three
landings lie 2.60 m off, a hair past what `liftWait` looked for, so its bots stepped on, walked off the other side and stood under the landing: 3 rides up in two
three-minute King of the Hill matches, 61 since. Between its two ends a bot keeps the route it has (`midRide`) when its goal moves on: planned from there, a new
one began at the landing over or under it, and it stepped off in mid-air. `botPerches.test.ts`, "a lift whose landing lies off its platform".

**A lift that is somewhere else (2026-12-27).** A bot at a landing whose platform is away stands back until it is there, 6 s at most (`LIFT_PATIENCE`), then it
looks for another way for 20 s. Nothing held it any more once it had passed the landing's own corner, though: its next corner was the ride's far end, and it walked on
into the open shaft. And one whose way only led *past* a lift waited for it as well. `liftWait` now asks for the route's next corner off the landing and acts only
where that is the ride's far end. King of the Hill on Express Lobby (six lifts, the hills up on the mezzanines, the one map with fall damage), four three-minute
matches: falls of over 3 m into a shaft 95 → 14, kills 398 → 413, the hills' seconds 361 → 370; waiting takes as long as before (24 and
26 % of the time alive). Twice the patience was tried and left out: 7 falls, but the hills' seconds down to 336. `botPerches.test.ts`, "a lift that is somewhere else".
(Corrected 2026-12-29: this said "health lost in them 844 → 426". Counted again on both revisions, four seeds with 16 bots: falls of over 3 m anywhere 153 → 56, about
nine in ten under a canopy, and the health the match books as lost in a fall is 0 on both. All health lost between leaving the floor and landing comes to 2,125 → 660, so the
old figure was most likely bots shot on their way down; its own script wasn't kept. `docs/bots/2026-12-29-lift-falls/lift.mts`.)
Both lift rules together, five maps in nine rows (two seeds, three minutes each): falls into a shaft 118 → 30, kills 1,841 → 1,812; and a fast lift, which used to run
over whoever jumped in it or stood beside it, killed nobody any more (20 of 778 deaths before, 0 of 717 after).

**A lift's platform is all of its floor (2026-12-29).** The lift rules took a mover's first block for the platform. Express Lobby's six cabs name their door sill
first (0.6 m wide, at the cab's edge), so a bot on the landing up to 1.1 m before the cab counted as standing in it, and held still while cab after cab left: 26.6 stands
of 10 s and more a match at its lifts, up to 201 s. The platform is now the first block with every other one level with it to within 0.3 m (`platformOf`,
sim/scenario.ts); 1.9 such stands since. The lift's links are as they were. `botPerches.test.ts`; numbers in docs/bots/2026-12-29-jam-lobby/.

**A rail before a ladder's head (2026-12-26).** Ten of Express Lobby's twelve ladders and all six of Norman Shores' have something hop-high between their head and
the floor, so nobody walks onto them from above. A bot that goes down by one hops over it as soon as it holds it up (`railAtHead`: something in the way at 0.5 m,
nothing at 1.3 m) and steers in the air for 0.55 m before the rungs, where they take hold of a body by themselves. The first three ticks it holds the forward key
just under what makes a jump a mantle: a mantle's push over the rail carried it 3 m out, past them. Before, it ran against the rail until it counted as stuck, and
the hop that followed ended on the rungs 50 times in 135 (one three-minute match on Express Lobby); now 37 in 38. `botPerches.test.ts`, "a ladder behind a
balustrade".

**High ground (December 2026; docs/bots/2026-12-11-review.md, "Fix 6").** Region picks value reachable upper floors
and roofs (a region's height over the ground round about, `height.ts`: 3 m and up) by the bot's taste for it
(`highTaste`): lone wolves, snipers and campers between posts most, tactical bots and natural marksmen and campers
next, everyone else a little, berserkers and reckless bots not at all. Squads' goals are as before (they push; a
squad taste for high ground and goals reached only on their level made squads fight less on Capitol Mall, kills a
minute 26 to 18). The value grows with height and is best 15 to 90 m from the side's
latest contacts (else the enemy's side): a view over the fight, not a climb in the middle of it or a dead end far
behind it, and half as much with enemies seen or heard lately. Now and then (0.4 times its taste, never with enemies
close by) a roaming bot goes straight for the best free high ground within 130 m of trip (`RegionMap.pickPerch`). A climb costs each metre up as two of walking
(`climbDistance`; vantage spots 1.2, so a 12 m roof no longer counts as 24 m further). A bot that picks high ground
claims it for its side for 40 s (`RegionMap.perch`; teammates' picks of it lose 1.5) and keeps watch from it for 6 to
14 s on arrival (less the more aggressive; a fight takes over at once); on the way up only a pickup within 20 m turns
it aside. A side's sniper and camp spots spread: one within 30 m of a teammate's held spot of the same kind loses up to
0.6. A perch is reached only on its level (within 2.5 m of its height), not from the street under it. A drive turned down (no route from the vehicle to the goal, or a long detour) isn't searched again for the same
vehicle and goal for 20 s (`driveMiss`): a far goal up a building had its vehicle route searched every half second.

**Not everyone at one fight.** In big matches a bot doesn't go after gunfire
four or more of its side are already within 12 m of, unless it's within
18 m (`perceive`, one grid query).

**Stuck loops.** Three stuck recoveries within 10 s in the same 4 m: the bot
gives up the goal (avoided for 20 s, the squad's too), the noise or chase it
was after, or the vantage spot (avoided for 2 minutes) (`checkStuck`,
`stuckLoops`). A bot only being nudged aside by a teammate (no move of its
own) doesn't count as stuck.

**Shortcut links.** Besides walkable ground the navmesh has one-way links
(`navLinks`): jump pad flights, ladders up and down, portal pairs, lifts and
ziplines. A zipline is a link from the ground where its cable is grabbed to
where it drops riders (and back on a two-way line); Recast costs a link by its
length, so a bot rides when that's the shorter way. Coming to that leg it walks
to the grab spot and presses E once (`zipGrab`); riding, it doesn't plan or
steer (the line carries it), and the match drops any E or jump from a riding
bot, so a stray press can't let go. A team line is shut to other teams' bots
(`pathBlocked`, as a switched-off portal).

## Squads (clusters)

In team matches of 16+ players (Team Deathmatch and other modes without an
objective of their own; objective modes send bots to the objective), the
director groups each side's free bots into squads once a second
(`BotDirector.update`):

- free: alive Player Bot on foot playing the squad role, under nobody's
  orders (a player's "Follow me!"/"Hold here!" wins);
- a bot joins a squad with room whose leader is within 30 m, or gathers the
  free bots within 25 m into a new one; 4–6 a squad by the side's size; a
  squad of one breaks up;
- the leader is the member with the most team loyalty and tactical sense
  (TACTICAL +20; a COWARD leads only a squad of cowards); the team's leader (rules.leaders) always leads
  its squad; a member more than 60 m from its leader leaves;
- the squad picks a goal, half the time an enemy spawn point no other squad
  of the side is heading for, otherwise a region the side hasn't seen lately
  (toward the enemy, where the side met the enemy, not another squad's;
  claimed for its duration), and a route (left, straight or right, different
  between squads); it picks again when the leader is within 12 m of it or
  after 20–35 s.

Members take the squad's goal and route as their own (`BotBrain`, advance).
A member more than 28 m from its leader goes to the leader first (regroups,
until back within 15 m); one that has got ahead of the leader eases off; the
leader slows when someone lags. Squads go single file: a member with a
teammate within 2.6 m ahead of it waits a moment (doorways and bridges
jammed otherwise), and members within 8 m of the squad's goal wait there
for the next one instead of crowding onto the spot. Fights break the squad up naturally (engaging, cover, chase
are per bot); when the leader is fighting, members within 45 m who aren't
are told where its enemy is (`alert`) and close in. Squads keep 3.5 m apart
(grunts 2 m).

## Riding, and pushing with a leader (November 2026)

Two owner reports from 2 Nov, both fixed at the cause (`bots/brain.ts`,
`bots/director.ts`):

**Riders got out as soon as the driver set off.** A teammate bot riding in
someone's vehicle (passenger or gunner seat) gets out when the vehicle is
"parked": stood still 8 s (`RIDE_PARKED_SECONDS`) with nothing to shoot. The
idle clock is `-Infinity` while the vehicle moves, and the check only looked
at the gap from it, so every moving vehicle read as parked for good: riders
pressed E about a second after the driver pulled away (and hopped back in
when it stopped). Now only a vehicle that has really stood still counts.
Riders stay while a teammate drives; they get out when it burns or is about
to blow, when it has been parked 8 s, or when a bot at the wheel has got it
stuck. A bot driver that is getting nowhere while moving (circling a spot it
can't drive out of, a boat at a shore it can't climb) gives up too: the
route left must shrink by 10 m every 12 s (`DRIVE_MIN_PROGRESS`,
`DRIVE_PROGRESS_SECONDS`), or it gets out and leaves that vehicle alone a
while, as when stuck. (The route left is measured from the vehicle along its
route, from the next point on: measuring the whole stored route from its first
point made a tank on a route it kept, each refresh not fitting, read as getting
nowhere while it closed on its goal at 11 m/s; Iron Maw CTF seed 6 on 7a6df0c22,
`test/tankGiveUps.test.ts`, docs/perf/2026-12-19-s04-vehicle-compare.md.) `test/botRiders.test.ts`: a player drives two bots
over Iron Maw for 60 s (stops included): they stay; on fire, or wrecked to a
quarter, both are out within 1.5 s; parked, they leave after 8 s.

**A wedged Dropship drew bots back again and again** (owner, Shingle Point, 2026-11-07: "a bot seemed to try and get
in, would turn around and seem to leave but turn back around"). A bot had flown it into a landing craft wreck's hull
and left it there turned across it; its nose and tail (4.8 m from its centre) poked out past its enter radius (4.5 m)
and its sides were inside the hull, so nobody could get in, and bots kept planning it, walking up, giving up when the
plan ran out (30 s away) and coming back. Now (`bots/vehicles.ts`, `sim/mounts.ts enterReach`, `sim/match.ts`):
bots walk to a spot just off the hull on their side (`boardingSpot`, not its centre) and press E when the match's own
rule says they can get in (`inBoardingReach`: within the enter radius of the centre or 1.6 m of the hull); use pressed
and still not in 0.25 s later is a failed boarding, and two at one mount (`MAX_BOARD_FAILS`) give up on it; no route
to the spot gives up at once; each give-up on the same mount leaves it alone twice as long (`avoidSeconds`: 30, 60,
120, 240 s); and a vehicle the match sees driven and going nowhere for 3 s is `wedged` for every bot (`vehicleFor`,
`rideFor` skip it) until it has moved 3 m. Flyers driven into something they can't pass climb over it on their own
(`climbAssist`) and settle back to their height after, so a bot pilot no longer wedges one. `bot-report` prints
"boarding: tries, failed, given up on, back to one given up on" per match; `test/vehicleWedge.test.ts`.

**Round a place too narrow for the vehicle** (2026-12-26). The way a driver gets is the navmesh's shortest, a person's; where
its vehicle doesn't fit (`FitCheck`), it stayed out of it, or got out short of the place, with a road round it open: at St.
Jasper's, across the school, before a gap 3 m wide between an oak and the obstacle course. Now the check says where there was no
room (`FitCheck.shut`), and the driver, boarding or just in, asks for the way that keeps off that place (`roundNarrow`:
`NavWorld.findPathClear`), up to five times (`NARROW_TRIES`) and never for one longer than one and a half times the straight line
(`DRIVE_DETOUR`). At the wheel its route is looked for anew without the slow search between closed places; none found, it keeps
to the one it has. The ways of that slow search are pulled tight from both ends now (`wayBetween`): over wide open ground their
corners were the middles of far edges, 140 m where 104 do. On that drive the Troop Buggy arrives after 9.4 s and the Speeder after
7 s (both got out after 1 s). `test/vehicleRound.test.ts`.

**What still stopped a driver** (2026-12-27; `test/driverWays.test.ts`, each case red before). Every kind of vehicle on every map, sent
from its stand to places 55 m away and more: 179 of 454 drives arrived. In the others the bot got out before a post, a flower
bed or a house and walked, or went in circles. The causes, and what holds now:
- **The thing in the way, not the place it was noticed from.** The check named the middle of the footprint that had no room, up
  to a hull's length short of the post, and the way round kept off that. Now the box is halved till the thing itself is found
  (`blockedAt`); ways keep off it by the vehicle's half width and a metre, and by more each time it is the same thing again
  (`keepOff`). A driver remembers the last twelve (`NARROW_KEPT`), and at a look on its way tries two ways round (`NARROW_TRIES_ON`).
- **Its own hull** isn't in its way (`withoutOwn`): the check runs over some ticks, while the vehicle drives on into the first
  metres it looks at.
- **The shorter of two searches** (`findPathClear`, `'shorter'`). Closing whole polygons of the navmesh shuts half a lawn for one
  post: 79 m where 32 do. And a closed place counts at the height its polygon has there (`onPoly`): one at the bottom of a ditch
  lay on "another level" than the polygon that spans it.
- **The line its hull was checked on** (`drivenLine`). The check lets a hull pass up to 1.2 m beside the route, a person's, 0.8 m
  from each corner; the driver kept to the route and hung on the post.
- **What stopped it** (`bumpedInto`, `markBump`). A kerb or a flower bed is under the check's boxes (they begin 0.45 m over the
  ground). A driver that has to back out marks the thing before its nose, looks for a way from where it is then, and holds still
  till that one is checked; it went for its route's end as the crow flies, into the next thing.
- **One way, till there is one 4 m shorter** (`KEEP_WAY`). With two ways round a post, as long as each other, it changed over at
  every look, at 17 m/s, and hit the post between them. Its own way is checked again at each look, and can fail there (its line was
  moved once already to give the hull room): then the one just found is checked next. It was dropped, and a driver beside
  St. Jasper's road went on along its old way, into a notice board.
- **A corner it missed is behind it** (`nextPoint`): on along the leg it is beside by now, on its own level, with nothing in
  between. It turned back at 24 m/s for the corner and circled it.
- **What is parked in its way** (`FitCheck`'s `others`, `circlesRound`). Two checks leaned on each other: one lets a way pass that
  has room up to 2.5 m beside it, and tells nobody; the other looks for the ground from 2.5 m up, and found a parked car's roof.
  So ways led straight through whatever stood parked, and a hover bike blew up on a rover at 24 m/s. The ground under a parked
  vehicle is now what it stands on, and ways go round the whole of it.
- **It keeps to its way** (`aimAlong`, `roomTo`). It steered for the next corner from wherever it was, and went on from each 6 m
  before it: across what the way goes round. Now it steers for a place on its way 0.7 s ahead (6 to 18 m), nearer where its hull
  has no room straight to there, and a corner is cut only where there is room for that.
- **It brakes for a bend it can't see round** (`keep`): as fast as it has room to look ahead, never under 8.6 m/s. At 31 m/s a
  hover bike turns in 13 m.
- **A road that led it into something is left** for 10 s (`offRoad`). A driver follows a road that runs its way, and a road's line
  knows nothing of what stands on it: one of Iron Maw's goes into a hall, beside its door.
- **A goal it can't drive to** (in a building) is driven up to, as far as it fits, if at most 30 m are left on foot
  (`driveShort`, `WALK_ON`); it got out where it had got in.
- **On water the water is its ground** (`MountView.afloat`). A craft was checked along the lake's bed, metres under its hull,
  where every bank and wreck was a narrow place. And a hovercraft ashore takes the straight line to its goal only where nothing
  stands in it (`openWay`); it took it wherever the way round was half as long again, into the houses.

The same 454 drives now: 239 arrive (179 before), the whole trips with the rest on foot take 8,661 s (9,825; all on foot: 12,632),
and a driver backs out 59 times (79). On the two maps with craft on water 18 of 36 arrive (7). At
St. Jasper's, from where its five vehicles stand: 39 of 70 (22); round its gate and its junction 53 of 54 (49). Whole matches come out
alike (played before the rules about roads and about its own way were last changed): 24 on twelve maps with vehicles (tdm, 180 s) with 0.68 → 0.65 stuck times a bot and minute and 21.0 → 20.7 kills a minute,
12 more on Iron Tide and Iron Maw with 14.6 → 15.0.

Tried and left out: a person's way with its corners pushed out by a metre, and the coarse search's way wherever it is less than a
tenth longer (fewer arrivals both); looking for room along a road before following it, and finer steps in looking ahead (no gain).
Left: 124 of the 454 still end where a hull wouldn't fit, most of them within a second of the start, as before (a navmesh of their
own for wide vehicles would be the answer); a Hauler between two posts side by side; at Coldwater Gulch's start by the parked gun
jeep, and up Iron Maw's ramps, single drives go worse than before.

**Tactical squads with a leader stood about or went back and forth.** Found
by measuring (both teams: first contact, progress from the side's base to
the enemy's, share of time standing still out of a fight, share of time
walking in circles: over 30 m walked in 20 s, under 8 m from the start; kills
and deaths a minute):

- *Unreachable pickups.* The pickup check every 2 s sent a bot straight back
  to an item it had just given up on (stuck three times by it), and nothing
  remembered it across a respawn. On Shingle Point the assault side's
  squads stood at their spawn walking into the wall of the sunken bunker
  round the rocket launcher (43 stuck recoveries for one bot in 60 s; the
  squad waited on its leader). A pickup a bot gets stuck going for, or has
  no route to, is now left alone for 90 s (`PICKUP_GIVE_UP_SECONDS`, up to
  8 remembered, kept across respawns).
- *The squad's goal after a detour.* A member or the leader that went for a
  pickup (or reached or lost its goal) then picked a goal of its own until
  the squad picked its next one: the leader one way, the members another,
  regrouping back and forth. It now goes back to the squad's goal; a squad
  goal it has no route to is left for 20 s (its own goals meanwhile).
- *Goals swapped on the timer.* A squad re-picked its goal every 20–35 s
  even while closing on it; on a big map half its goals are an enemy spawn
  hundreds of metres off, so squads zig-zagged between far goals. A squad
  still 15 m (`GOAL_PROGRESS`) nearer its goal when the time is up keeps it
  for another 15–25 s; a squad also counts as there when half its members
  are within 12 m (they no longer wait out the timer for a leader held up in
  a fight).

Measured, 24 tactical bots with team leaders, 120 s, before (main 8bc4001)
→ after, per side (first / second team):

| Map, seeds | first contact s | idle out of a fight % | looping % | progress (0 own base, 1 enemy's) | kills/min | deaths/min |
|---|---|---|---|---|---|---|
| Shingle Point TDM, 1–3 | 15.5 / 15.2 → 15.5 / 15.2 | 28.3 / 8.8 → 11.6 / 10.5 | 2.9 / 4.7 → 4.0 / 3.5 | 0.18 / 0.32 → 0.23 / 0.30 | 2.8 / 4.5 → 2.7 / 4.2 | 5.3 / 3.0 → 5.7 / 3.0 |
| Iron Maw TDM, 1–3 | 28.3 / 28.0 → 28.9 / 29.8 | 4.4 / 5.0 → 6.8 / 7.0 | 2.6 / 5.4 → 2.9 / 2.7 | 0.33 / 0.23 → 0.36 / 0.28 | 5.5 / 6.7 → 6.3 / 5.3 | 6.7 / 5.7 → 5.5 / 6.5 |
| Iron Maw TDM, 4–6 | 26.4 / 25.7 → 26.6 / 25.9 | 5.6 / 4.5 → 4.3 / 7.9 | 3.9 / 2.3 → 2.9 / 4.5 | 0.28 / 0.21 → 0.37 / 0.24 | 5.0 / 5.3 → 3.7 / 4.2 | 5.7 / 5.0 → 4.5 / 3.7 |
| Iron Maw CTF, 1–3 | 16.6 / 16.5 → 16.6 / 16.5 | 22.1 / 27.6 → 19.6 / 27.9 | 3.8 / 2.2 → 3.9 / 2.9 | 0.18 / 0.27 → 0.19 / 0.28 | 6.7 / 7.7 → 6.7 / 7.7 | 7.7 / 6.7 → 8.0 / 6.7 |

Kills a minute are few events (±20 % between runs of the same code); CTF has
no squads (objective modes send bots to the objective) and barely moves.
Not suicidal: the assault side's extra deaths on Shingle Point are the
garrison's sentries on the bluff it now reaches (7 in three matches, 3
before). Stuck recoveries on Shingle Point 266 → 121–166 a match. A player
leading ("Follow me!" / "Hold here!") was checked too: bots hold or follow as
ordered, no circling round the leader. `test/botPush.test.ts` (Shingle Point,
10 v 10, 60 s, seed 1, both sides: contact within 30 s, idle under 20 %,
looping under 10 %, worst bot under 16 stuck recoveries, progress, kills; it
fails on main: idle 31 %, 26 stuck recoveries); `botRoles.test.ts` "squad
goals". Cost: a few comparisons per think; 96 bots on Frost Basin, CPU a tick
9.75 / 9.16 ms after vs 9.28 / 9.28 before (two runs each, alternating, load
13–15 on 4 cores: noise).

## Hopping

ARENA bots hop to be harder to hit (`arenaHop`, `bots/brain.ts`):

- **Arena style** (match setup or a bot set entry): constant bunny-hopping
  while they strafe or run, every 0.5–1.1 s.
- **Mixed style**: ARENA characters (Pathfinder and others) hop only in a
  fight (a target, or shot at in the last 1.5 s), only while strafing, and
  less often (every 1.3–2.4 s).

## Roles

Roles are handed out per match (`assignRoles`), deterministic by slot and
seed, as a capped share of the Player Bots for the match's bot style, tags
first, then the personalities that suit the role:

| Role | Mixed | Arena | Tactical | Who |
|---|---|---|---|---|
| Camper | 8 % | 3 % | 14 % | CAMPER, then careful, unaggressive, unadventurous bots (never BERSERKER or RECKLESS) |
| Sniper | 10 % | 5 % | 14 % | SNIPER, then range preference 80+ (never BERSERKER) |
| Lone wolf | 10 % | 12 % | 6 % | LONE_WOLF, then EXPLORER, then exploration 75+ with low team loyalty |
| Squad | the rest | | | |

Matches with fewer than 6 Player Bots have no roles (duels play as before).
New tags on the roster: the Wealthy Otter is a CAMPER, the
Drifter and the Tracker LONE_WOLFs.

**Vantage spots** (`vantage.ts`) are worked out once per map (cached by the
navmesh's fingerprint, so the next match on the map reuses them): 640 of the
navmesh's places, 8 sight lines each (about 5,000 rays). Sniper spots see 40
m+ down their best sector (higher ground and a wall behind score more);
camp spots have walls close on 2–5 sides and a 10–55 m view. The best 36 of
each, 14 m apart. A bot claims a spot while it uses it.

**What a bot sees from its spot** (POST-SEES-NOTHING, `bots/postView.ts`): spots are found from 1.5 m up, but a sniper lies there
(eyes at 0.42 m) and a camper crouches (1.02 m), less for a small body. When a bot of a size first wants a kind of spot, those
spots are asked from the height it would really have there, 150 sight lines a tick (`VantageBoard.ready`, `step`). One that sees walkable ground its way stays exactly as found. For the others:
turned to the best of 16 ways, or (snipers) crouched and facing as before, whichever has more in view, the match's routes counting first and
ground second; then crouched or standing any way that sees something. Only a spot that sees nothing from any height is left out. Spots
placed in MapMaker stay as placed. `BOT_OFF=postView` plays without it. Counts: docs/bots/2026-12-24-post-view.md.

- **Camper**: out of a fight, with nowhere it was sent, takes the best free
  camp spot within 75 m (team modes: between the bases, never by the enemy's
  spawn), holds it crouched, sweeping its sightline, for 18–35 s (tactical
  25–45, arena 10–18), fights from it, doesn't chase anyone who slips away
  unless they're within 10 m, and leaves when the time is up or when
  flushed (hurt there, or shot at by someone it can't see). On the way there
  it doesn't chase noises or enemies that slipped away (beyond 10 m), and it
  takes a vehicle only to a spot 55 m away or more, never from the spot it
  holds or to the goal it had before (it drove off to that, got out and
  walked back; a sniper 25 m from its roof took 26 s instead of 9). Then
  it roams
  for 45–75 s (tactical 35–65, arena 60–90) before camping again: campers
  are a minority and never camp all match.
- **Sniper**: the same with sniper spots (within 110 m), only while carrying
  a scoped gun with rounds (it goes for one first: "Snipers" below); prone
  with the scope, holds 25–50 s, takes calculated shots and moves on after
  two or three (another spot 1–3 s later), and leaves its spot within a
  second or so of a kill (mid-fight too), taking another one (never the
  same) 4–10 s later.
- **Lone wolf**: never in a squad; picks far, uncrowded regions, flanks wide.
- **Squad**: the rest; in squads in big team matches.

Existing tags now each play differently: BERSERKER rushes and never takes
cover (as before); COWARD gives up a fight at 80 % of its self-preservation
threshold (others 60 %), once hurt backs off shooting when it sees three or
more enemies, and is never a squad leader; SUPPRESSOR keeps firing where an enemy
went into cover (as before); GRUNT keeps tight squad spacing and doesn't mind
crowded regions; EXPLORER weighs unseen regions double; SNIPER and CAMPER
above.

## Jobs by weapon (December 2026)

Outside the Team Fortress-style Classes setting there are no classes, so a bot's job follows what it carries (owner,
2026-12-11; `bots/weaponRole.ts`; measured in docs/bots/2026-12-11-roles.md). Jobs are in play wherever roles are
handed out (6 Player Bots or more, not Fireteams: `BotPlan.arms`).

| Job | Guns (by category and family, never by id) | What it does |
| --- | --- | --- |
| Recon | sniper category; marksman and precision families | plays the sniper's part ("Roles"): high ground first (`highTaste` 1), the sniper's posts, picked for their view over the latest contacts and never within 35 m of a teammate's held spot; waits 15–30 s with nothing seen (a sniper by personality 25–50 s), more while it sees enemies ("Pickups, snipers, holding and reading the fight"); on its spot it calls out every enemy it sees, not only its target; moves on after shots and kills as snipers do; pushes straight for the enemy's side half as often |
| Support | the lmg family; explosive category | in a fight, keeps firing on where an enemy went out of sight for 2.5 s (not with a launcher in hand); out of a squad, with nowhere to go or a goal to hold, now and then (half the times it could) a covered camp spot over the side's latest contacts for 8–16 s, then 30–50 s before the next; pushes a little less |
| Assault | rifle category | the main push: a little more often (1.15×) straight for the enemy's side |
| Assault, close quarters | shotgun category; smg family and category; machine pistols | flanks: the left or right lane rather than the middle, and on a push not the cheapest corridor where another is within twice its price |

- **What it carries:** its newest main gun (slot 3 and up) that names a job and still has rounds; a pickup is added
  after what it had, so a picked-up gun is the one that counts. Only a sidearm: assault.
- **The pickup delay:** a fresh life takes its loadout's job at once; after that a different job takes over once the
  bot has carried it for its own delay, 2.5–5 s (a share fixed per bot: `JobClock`). Walking over guns one after
  another doesn't flip it.
- **Personality on top** (`flavoured`): berserkers and the reckless never hold back (recon and support play close
  quarters); a lone wolf with a rifle flanks; only a patient sort plays recon (`fitsRecon`: a sniper, camper or
  tactical tag, or a taste for range, and not aggressive), the rest play a scoped gun as assault. Recon for every
  carrier cut fighting by about a sixth at 32 bots, so it was narrowed (docs/bots/2026-12-11-roles.md). Personality roles stay: a camper camps and a lone wolf roams whatever it
  carries; a sniper by personality without a recon gun plays its gun's job in the squads (and still goes for a scoped
  gun nearby first). Recon bots aren't squad members (`roleForJob`).
- **The team brain** (objective modes' groups) deals its recon pair from recon guns first and its flankers from close
  quarters first; support stays with the main push, and a member whose gun plainly no longer fits its group (support
  in the recon pair, recon or support on the flank) is dealt again.
- **Classes on:** a class bot plays its class (`classJob`), at spawn, without the delay or personality: the Marksman
  snipes (recon), Defence holds (Breacher, Bulwark, Mechanic: support), Runner and Shade flank (close quarters), the
  Medic stays with the push (its patient goal, `classes.ts`) and the other Offence classes push (assault).

## Pickups, snipers, holding and reading the fight (December 2026)

The bot review's fixes 4, 5, 9 and 10 (docs/bots/2026-12-11-review.md section 2; built and measured in
docs/bots/2026-12-11-fixes3.md). Each can be switched off for measuring (`BOT_SWITCHES`, `BOT_OFF=` in bot-report and
`tools/bots/trace.ts`): `pickupClaims`, `sniperStay`, `engageKeep`, `fightRead`, `quietHunt`. Hysteresis and reading the fight are
for Player Bots only: a map's NPCs (slots from `NPC_ID_BASE`) fight as their encounter tells them.

- **Pickups claimed per side, with a reach** (fix 4; `bots/pickupClaims.ts`): a bot going for a pickup claims it on
  its side's board (one per side on the plan, `BotPlan.claims`, set when roles are handed out). At most two of a side
  go for one pickup (`CLAIMS_PER_PICKUP`); each teammate already going makes it worth 0.55 times as much to the next. A
  claim is renewed at each decision and lapses 3 s after the last, and is dropped at once when the bot dies or turns to
  something else. The roam check every 2 s has a reach: 55 m (height counted double), a squad leader 30 m, a member
  18 m; Arena-style bots none (they time the items). What a bot really needs (`pickupUrgent`: health at half or
  less, a real gun with only a sidearm, rounds for an empty gun, a power-up) has no reach, and is taken even if
  claimed full when within 12 m. A bot with no enemy in its sights for 30 s of its life has no reach either
  (`PICKUP_REACH_QUIET`; claims still apply).
- **A quiet squad on the enemy's side looks elsewhere** (fix 4's follow-up, `quietHunt`; director.ts
  `ENEMY_SIDE_NEAR`): a squad whose leader is within 60 m of an enemy spawn, with no contact of its side within 60 m
  of it in the last 20 s, picks its next goal among regions the side hasn't seen lately, with no push toward the
  enemy's spawns and none of them as the goal. Without it, once pickups no longer pulled bots across the map, two sides
  could pass each other and each sit in the other's spawn half (St. Jasper's, 15 minutes: 2 kills a minute from
  minute 6 on).
- **Snipers** (fix 5): route coverage (`VantageBoard.lanes`, × 0.8) and height (up to 0.8) were already in the spot
  score (see "Snipers"). New: ground-level spots at the map's edge are dropped (`offTheEdge`: under 3.5 m over the
  ground round about, within 8 % of the walkable area's shorter side of its bounds, 6–20 m; a map keeps 8 at least);
  a side's snipers keep 35 m apart (was 30); and a sniper stays while it pays: on arrival its hold becomes its wait
  with nothing seen, × 0.6 to 1 by the spot's lanes share; an enemy in sight, or a fresh (3 s) sighting or callout
  within 0.7 rad of the way the spot faces and within its reach, starts the wait again, up to 90 s on the spot (recon
  by its gun 50 s). Shots and kills move it on as before.
- **Hold/engage hysteresis** (fix 9): a bot with an order goal (a CTF defender, an attacker on its way; not a carrier)
  that loses sight of its target stays in the fight 1.1 s plus up to 0.6 s by how tactical it is (`keepEngaged`): a
  defender holds the angle where they were; an attacker, half as long and only out of cover, carries on toward its
  goal at its full pace looking that way. Before, a target
  slipping in and out of view flipped bots hold → engage → hold within a second about 800 times in a 5-minute CTF.
- **Reading the fight** (fix 10; design in docs/bots/2026-12-11-fixes3.md section 1): in a fight (a target, or one in
  the last 3 s) a bot counts at its decisions the enemies in sight, teammates within 20 m, teammates lost near it in
  the last 8 s and whether its gun is nearly dry; odds = (teammates + 1) / (enemies + half the lost + a half when dry).
  Outnumbered (2+ enemies, odds 0.5 or worse) a cautious bot (selfPreservation × 0.6 + tacticalAwareness × 0.4 −
  aggression × 0.3 ≥ 0.3; not berserkers, the reckless, a bot on its way to an objective or a sniper on its spot) that
  has been hurt or lost someone backs off toward a teammate 8–40 m away on its side of the fight, for 2 s at least. A
  hurt bot at odds of 2 or better fights on instead of retreating (not a coward, not under 30 % health). A squad member
  with flanker traits (tacticalAwareness 55+ and teamLoyalty 55 or less, or LONE_WOLF) told where its leader's enemy
  is goes by a side lane (`laneWaypoint`) half the time.

## Shooting along a clear line

Every shot starts at the shooter's eye (`Match.fireNow`: hitscan, bullets and
projectiles alike), so a bot asks of that line, not just of its aim, before a
round goes (`BotBrain.clearShot`, asked by `AimModel.trigger` only when the
trigger discipline would fire):

- one ray from the eye along the bot's aim to 1.5 m short of the aim point
  (3 m for suppression; 0.7 of the splash radius for rockets). Clear: fire.
  A clear verdict is kept 3 ticks while the aim moves < 0.02 rad and the bot
  < 0.25 m, so sustained fire costs a ray every few ticks;
- blocked: hold fire 3 ticks (no rays meanwhile) and find out why, one or two
  more rays: the chest in the open → the wandering aim was on the rock, it
  halves its aim error (a person sees their crosshair on the rock); only the
  upper body clear → it aims at head and shoulders for 1.5 s; nothing of them
  clear → for about a second it stands up (from a crouch or prone), or,
  already standing, steps aside (and gives up a cover spot it can't shoot
  from);
- not checked: lobbed projectiles (they arc), melee, and targets in vehicles,
  on guns or that are gun emplacements (their bodies are what it shoots).

Eyes, sight lines, cover search and the aim point scale with body size (small
0.78, large 1.18; `CombatantView.size`), the same as the sim's. SUPPRESSOR
bots fire at the spot an enemy went out of sight for 1.5 s, only while the
rounds would reach it.

Found from the owner's Shingle Point screenshot (a gully boulder covered in
bullet holes): bots' aim error at range (normal: 0.05–0.15 rad at 40–55 m)
put a quarter of their trigger pulls into the world short of the target, and
a target behind waist-high cover drew fire at its hidden chest. Measured with
24 bots, eight seeds × 120 s of Team Deathmatch: pulls aimed into the world
short of the target 28.4 % → 8.2 %, rounds hitting a player 8.8 % → 10.5 %,
kills 206 → 201 (rounds fired 11,786 → 8,582); pulls aimed into the gully
boulders (`prop_490`–`prop_493`) 190 → 7. `test/botClearShot.test.ts`: a player behind a 1.3 m wall
(head and shoulders show) drew 93 rounds, 92 into the wall, before; now most
rounds hit.

## Capture the Flag (November 2026)

Owner's reports: "CTF: no bots are actually going for the flag, most just hang out and do little. We should only
have like 2–3 bots protect a flag and the rest are just going out there and trying to get the other team's";
Diamond Park, "most of the team hung out in the tunnel/dugout area". Measured with `pnpm bot-report` (below) over
every map that offers CTF, two seeds of five minutes each (numbers at the end of this section).

**What was wrong:**
- *Roles.* Every fourth bot of a team defended and every fourth escorted; teams of 12 and 16 had 3 and 4 defenders
  standing at their flag, spinning slowly in place ("station": 5–24 % of all bot time on the big maps).
- *The goal didn't stay in charge.* An attacker heading for the flag dropped it for any noise within 45 m (60 m for
  explosions) for up to 10 s, chased enemies that slipped out of sight for up to 8 s, took cover from anyone at 11 m
  and more, and stopped to trade shots at range. On Diamond Park attackers spent 22 % of their time going after
  noises and 9 % going to the flag. They never sprinted to it.
- *No captures once there.* A carrier ignored everything beyond 4 m and ran the shortest way home at 85 % speed,
  never sprinting; fresh respawns at the enemy's base, most of them within 15 m of its flag on the smaller maps,
  killed it within seconds.
- *Stuck where the navmesh is cut off* (see "Standing still").
- *Waiting carriers, lost flags, the plane.* A carrier home with its own flag away (no capture until it's back)
  stood on its base like a statue (Serene City: 143 s). A flag dropped into lava stayed there: nobody can touch it and
  live, so on Cinder Foundry one carrier after another took it and died in the pit (28 takes and drops in a match, no
  capture). Out of the transport plane the whole planeload, defenders too, jumped over the enemy flag and waited for
  the automatic opener (28 m over whatever is below): on Eagle Spires that left the attackers below the enemy mesa's
  top, on its cliffs, sliding down them for half a minute.
- Measured before: 17 of 88 matches had a capture (21 captures); Diamond Park 0.5 captures and 2.5 flag takes a
  match.

**Now** (`sim/modes/ctfBots.ts`, `CtfBotPlan`, worked out by the mode a few times a second, not per bot):
- **Roles** (owner): a team's Player Bots defend 3 strong on a team of 12 or more, 2 on a smaller one (1 on a team
  of two or three; a team of bots alone keeps an attacker), picked by who suits it (campers and snipers first, then
  the careful and unaggressive; rushers and roamers last). Everyone else attacks.
- **Situations first:** the carrier runs home; our flag dropped: the defenders and anyone within 22 m go and touch
  it; our flag carried off: the defenders and anyone within 22 m chase the carrier, and once our own carrier is home
  waiting on it, every attacker but its escorts too; enemies within 16 m of our flag at home: the defenders close
  in. A teammate carrying the enemy flag: the three attackers nearest it escort it (within 4 m), the rest come along
  further back (10 m). (Since December 2026 larger sides share this out: "Escort and recovery" below.)
- **Goals kept to** (`OrderGoal.push`, bots/brain.ts): an attacker, escort or responder turns aside only for a noise
  or an enemy that slipped away within 12 m (`PUSH_NOTICE`), takes cover only when hurt, low on ammo or reloading
  (not just for being shot at), leaves cover a second after losing sight of its enemy (2.5–5.5 s otherwise), and
  fights on the move: an enemy further than 9 m is shot at on the way, not stopped for. (It asks for that one way only:
  asked for the way to the enemy as well, the two took turns, a route planned up to 30 times a second, and a hill's
  keeper zigzagged between them at half its pace: `botOneWay.test.ts`.) A far flag (50 m and more)
  is gone to by a lane of the bot's own (left, right or straight, once per goal and life, on the goal's own part of
  the navmesh), so a team's attackers don't all meet the enemy's head-on in one corridor. It sprints when the goal
  is more than 15 m off. A bot with only a sidearm (CTF starts with knife and pistol) grabs a gun within its detour
  (8–20 m by its objective priority) on the way.
- **Carriers run** (`OrderGoal.run`): they sprint home, never take cover or retreat, notice enemies within 15 m
  (`CARRIER_AWARENESS`, was 4) and shoot those within 12 m on the move. Home with their own flag away, they keep watch
  round the base (within 6 m, facing where their flag is) until it's back, then step onto the base and capture.
- **A flag dropped into lava goes home at once**, as one lost over the void does (`CtfMode.drop`; acid, which you can
  wade through, doesn't count). This is a rule change for players too.
- **Out of the plane** (`Match.planeBot`): a bot comes down where the mode sends it (a defender by its own flag), once
  play has begun and roles are handed out; it opens its canopy straight away when well above where it is going, and
  steers for it under the canopy (`BotBrain`, `CombatantView.chute`).
- **Defenders keep watch** round their flag (radius 9 m) toward the enemy's side (see "Standing still").
- **Run groups** (mode review fix 3, 2026-12-12; docs/bots/2026-12-12-mode-fixes2-ctf.md): per side, 3 attackers (4 on
  a team of 12 or more), the ones nearest the enemy flag, run for it as a carrier runs home, noticing only enemies within
  20 m, by a lane of the group's own (`OrderGoal.lane`), keeping together (one 12 m ahead of the rest drops back to
  them, unless within 25 m of the flag); with the flags 180 m or more apart they fight their way there instead (`push`,
  35 m). A fresh group goes when the side hasn't had the enemy flag for 60 s (`CtfRoles.run`). A side with no more
  attackers than a group has none.

**Measured** (`pnpm bot-report --suite=ctf --seeds=1,2 --seconds=300`: every map that offers CTF, 44 maps, two
five-minute matches each, the map's own team sizes, all bots; before: main 39056920 with the measuring only; after:
`wip/bots-idle` e9bf9611, with main 5b167034's prop openings merged in):

| Suite, 88 matches | Before | After |
|---|---|---|
| Captures | 21 (0.24 a match) | 145 (1.65 a match) |
| Matches with a capture | 17 | 55 |
| Maps with a capture | 13 of 44 | 31 of 44 |
| Flag takes | 77 | 906 |
| Idle out of a fight (of alive time) | 17.9 % | 5.6 % |
| Frozen (out of a fight, not even turning) | 2.9 % | 0.9 % |
| Going to the goal (of goal time) | 15.9 % | 27.8 % |
| Idle spells of 10 s and more, a match | 19.0 | 2.7 |
| Longest idle spell | 300 s | 218 s (Primeval Park, a bot at a button) |
| Stuck recoveries, a match | 283 | 229 |
| No-route searches, a match | 545 | 614 |
| Kills a minute | 22.9 | 35.1 |

Per map (two matches each; seed noise is large at two matches):

| Map | captures a match | flag takes a match | idle out of a fight % | stuck recoveries a match | kills a minute |
|---|---|---|---|---|---|
| apex_ring | 1.5 → **4.0** | 2.0 → 9.0 | 10.0 → 2.9 | 146 → 124 | 17.2 → 25.0 |
| bunker_cross | 0.5 → **5.0** | 0.5 → 9.5 | 9.4 → 3.8 | 100 → 329 | 16.1 → 23.4 |
| capitol_mall | 0.0 → **0.0** | 0.0 → 0.0 | 27.4 → 9.0 | 469 → 367 | 33.7 → 46.8 |
| cinder_foundry | 0.0 → **0.0** | 0.0 → 7.0 | 15.9 → 4.7 | 84 → 108 | 21.7 → 26.5 |
| coldwater_gulch | 0.0 → **0.0** | 0.0 → 1.0 | 31.2 → 8.7 | 242 → 154 | 13.1 → 22.0 |
| diamond_park | 0.5 → **1.5** | 2.5 → 19.5 | 32.9 → 3.1 | 219 → 278 | 15.1 → 52.4 |
| dustwater | 0.0 → **3.5** | 0.0 → 14.5 | 11.1 → 3.0 | 127 → 110 | 16.4 → 31.9 |
| eagle_spires | 0.5 → **0.0** | 2.5 → 5.5 | 18.6 → 10.8 | 144 → 172 | 20.8 → 18.9 |
| fernwood_moon | 0.0 → **1.0** | 0.0 → 2.0 | 28.2 → 6.9 | 900 → 352 | 31.4 → 50.7 |
| flatpack_depot | 1.0 → **4.5** | 1.5 → 12.5 | 10.5 → 1.7 | 138 → 173 | 20.5 → 34.7 |
| fort_meadow | 0.0 → **0.0** | 0.0 → 0.5 | 3.9 → 0.8 | 6 → 10 | 35.2 → 38.1 |
| glacier_line | 0.5 → **1.5** | 1.5 → 11.5 | 11.3 → 1.4 | 129 → 181 | 29.9 → 46.6 |
| grand_marquee | 0.0 → **4.5** | 2.0 → 25.5 | 3.1 → 2.7 | 100 → 254 | 20.7 → 28.1 |
| iron_compound | 0.0 → **1.0** | 0.0 → 11.0 | 86.5 → 5.6 | 2068 → 297 | 0.0 → 30.1 |
| iron_maw | 0.0 → **0.5** | 0.0 → 1.0 | 24.2 → 5.8 | 308 → 131 | 28.3 → 43.2 |
| iron_tide | 0.0 → **0.0** | 2.5 → 20.5 | 15.2 → 4.7 | 802 → 386 | 20.4 → 30.9 |
| ironhold_prison | 0.0 → **2.0** | 0.5 → 12.5 | 9.0 → 9.6 | 148 → 148 | 22.7 → 32.5 |
| maple_court | 0.0 → **2.0** | 0.0 → 14.0 | 13.9 → 3.6 | 118 → 182 | 18.5 → 27.0 |
| market_town | 0.0 → **2.5** | 0.0 → 14.5 | 8.6 → 2.7 | 99 → 168 | 38.2 → 52.8 |
| neon_galleria | 0.0 → **1.5** | 0.0 → 12.5 | 11.3 → 1.8 | 103 → 144 | 16.2 → 30.3 |
| norman_shores | 0.0 → **0.0** | 0.0 → 3.0 | 24.2 → 10.3 | 96 → 114 | 16.2 → 19.3 |
| obsidian_orb | 1.0 → **5.0** | 3.5 → 10.5 | 17.1 → 12.2 | 524 → 238 | 32.6 → 59.2 |
| pantry_raid | 0.0 → **0.0** | 0.0 → 0.0 | 5.8 → 2.2 | 52 → 71 | 22.8 → 32.6 |
| pharaohs_reach | 0.0 → **2.5** | 0.0 → 12.0 | 10.1 → 3.3 | 54 → 188 | 18.6 → 25.0 |
| primeval_park | 0.0 → **0.0** | 0.0 → 0.0 | 30.2 → 12.9 | 172 → 94 | 17.4 → 27.9 |
| qasr_medina | 0.0 → **3.0** | 0.0 → 23.0 | 8.5 → 3.3 | 161 → 186 | 28.1 → 47.6 |
| rail_stockyard | 0.5 → **3.0** | 0.5 → 13.5 | 8.1 → 2.9 | 73 → 196 | 14.6 → 23.1 |
| riot_junction | 0.0 → **1.0** | 0.0 → 23.5 | 20.2 → 2.3 | 588 → 354 | 30.3 → 47.9 |
| runway_nine | 1.5 → **1.5** | 3.0 → 23.5 | 2.1 → 2.4 | 164 → 254 | 32.3 → 39.6 |
| saltmarsh_harbor | 0.0 → **0.0** | 0.0 → 2.0 | 22.0 → 4.6 | 657 → 614 | 22.7 → 39.0 |
| sandfall_colosseum | 0.5 → **4.5** | 1.5 → 21.0 | 9.3 → 9.0 | 246 → 266 | 21.8 → 28.4 |
| serene_city | 0.5 → **4.0** | 1.5 → 43.0 | 7.2 → 4.7 | 260 → 236 | 36.3 → 59.0 |
| serpent_gorge | 0.0 → **2.5** | 1.0 → 10.0 | 6.5 → 4.3 | 258 → 396 | 20.8 → 33.2 |
| st_johns | 0.0 → **0.5** | 0.0 → 2.5 | 23.9 → 7.6 | 52 → 77 | 22.2 → 31.0 |
| sunken_kingdom | 0.0 → **2.0** | 0.5 → 15.5 | 17.3 → 1.4 | 190 → 188 | 33.6 → 46.7 |
| sunstone_crag | 0.0 → **0.5** | 0.5 → 5.0 | 24.6 → 6.0 | 356 → 186 | 28.9 → 35.4 |
| twin_spires | 0.0 → **0.0** | 0.0 → 0.0 | 11.9 → 3.8 | 62 → 103 | 23.6 → 33.4 |
| underdrain | 0.0 → **0.0** | 0.0 → 0.0 | 33.0 → 14.4 | 209 → 106 | 11.3 → 21.6 |
| vinefall_sanctum | 1.5 → **2.5** | 6.5 → 12.5 | 9.2 → 6.7 | 186 → 407 | 22.4 → 31.3 |
| whiteout_station | 0.0 → **0.5** | 0.0 → 7.5 | 13.6 → 2.7 | 238 → 387 | 32.3 → 49.4 |

Still without a capture: Capitol Mall (249 m between the flags), Coldwater Gulch, Eagle Spires, Fort
Meadow (a midfield brawl), Saltmarsh Harbor, Twin Spires, Cinder Foundry, Midnight Keel, Norman Shores, Pantry Raid,
Primeval Park, Underdrain. Most have flag takes now and lose the carrier on the way home; Capitol Mall, Twin Spires,
Pantry Raid, Primeval Park and Underdrain have none: the attackers die on the way (group pushes are
BOT_AI_PLAN.md Phase B). Eagle Spires still strands bots on ledges of its mesas' cliffs and scaffolds (no route
down: a drop is never a route), Primeval Park has bots standing at a button that doesn't open their way (up to
218 s).

Other modes, same code (two matches of four minutes each unless one is shown): Team Deathmatch on Fernwood Moon
idle out of a fight 23.0 → 7.6 %, frozen 11.9 → 0.6 %, kills 29.5 → 33.1 a minute; Riot Junction 9.4 → 4.5 %,
stuck recoveries 471 → 185, kills 28.8 → 27.4; Frost Basin 12.6 → 4.4 %, frozen 9.3 → 1.3 %, kills 10.5 → 13.3.
King of the Hill (one match): Diamond Park 3.9 → 2.1 %, kills 26.8 → 31.3; Iron Maw 10.4 → 6.0 %, stuck
recoveries 309 → 63. Bomb on Diamond Park: 25.9 → 10.2 %, frozen 10.7 → 0.1 %, kills 7.9 → 10.4.

Cost (`pnpm bench:96:clump`, 96 bots, Team Deathmatch, before and after run side by side on a loaded 4-core box,
load 9.5): bot thinking 1.46–2.04 ms a tick before, 1.54–2.12 after (Norman Shores spread 1.96 → 2.12, clumped
2.04 → 2.07; Frost Basin 1.89 → 2.11 and 1.83 → 1.72; Riot Junction 1.48 → 1.54 and 1.46 → 1.63), within the
2.5 ms budget. (An earlier pair at load 15 read 1.46–2.14 and 1.67–2.54.)

### Escort and recovery (December 2026)

Owner, 2026-12-28, on St. Jasper's with both flags away: the bots move as one wall, follow the carrier, and the two
packs run into each other. Every attacker had the carrier's own place as its goal (4 m for three escorts, 10 m for the
rest), and once a carrier was home waiting for its own flag all but the escorts got the enemy carrier's place in the
same moment.

**Now** (`sim/modes/ctfParts.ts`, numbers in `bots/playbooks.ts`, `CtfRoles.parts`): while a side has the enemy flag out
(carried, or lying where the carrier fell) and at least five attackers besides the carrier, they share the work. Each
has a place of its own, counted along the carrier's way home and to its side.

- **Guards** (3, or 2 with fewer than ten attackers; 1 once the carrier is home among the defenders): beside it, off
  its line. A dropped flag is picked up by them and by whoever is within 10 m; the others keep out of the heap.
- **Vanguard** (18 m ahead and more), **flankers** (16 to 22 m to either side), **rear guard** (12 m behind and more).
- **Recovery**, with our own flag away too: a third of them at once, long before our carrier is home; every third
  straight at the thief, the others to its way home ahead of it. Our carrier home and waiting: half, and a tenth more
  every ten seconds, up to 95 %. A thief already home: a third of the recovery runs for it as a run group does.
- **Defenders** stay at the base and go after a thief only within 22 m.
- **A fight goes first:** within 25 m of its place a bot in a fight (or up to 2 s after) isn't kept to it: it takes cover,
  holds its ground and follows up as it likes. Guards stay with the carrier.
- **Changes** go one bot at a time. A gap is filled by the nearest bot of a part that has too many, not by whoever comes
  back from the spawn; a bot keeps its part at least 4 s.
- A place in water, over a drop or across a wall (no short way to it from the route) is given up for the route itself, as
  is any place of a bot in a vehicle.
- **Cost:** one route search every 2 s per flag that is away, and a short one when a side place moves on.

**Not changed:** sides with fewer than five attackers besides the carrier (6 v 6 and smaller: the old rule, to the
event), Fort Wars (it has a whole Capture the Flag inside; its bots keep the old rule), scoring, maps.

Measured with `tools/bots/ctfEscort.ts` (`--parts=0`: as before): docs/coordination/2026-12-28-ctf-escort/README.md.

## Standing still (November 2026)

Owner's report (Fernwood Moon, free camera): "why would some bots not be moving at all?" A bot now stands still
only when it holds a spot on purpose, and then it looks alive. Measured over the CTF suite and Team Deathmatch;
the causes, each fixed where it starts:

- **Cut-off patches of navmesh.** The navmesh keeps 0.8 m from walls and steps 0.3 m. (0.8, not the 0.6 its
  comment means, body radius 0.4 + 0.2: (0.4 + 0.2) / 0.2 is 3.0000000000000004 in floating point and rounds up to
  four 0.2 m cells. Left as it is: every map's navmesh and the bots' corner clearance depend on it; BOT_AI_PLAN.md
  Phase A.) A low roof over a step, a narrow strip or a pool's rim leave patches players walk off that have no route
  out: Diamond Park's two dugouts (three of each team's spawn points in each: bots spawning there stood until killed,
  and teammates spawned beside them), Capitol Mall's reflecting pool. The dugouts were the map's: their roofs ran
  1.6 m over the side walls' tops at the dugout ends, so a standing player (1.8 m) couldn't walk under them there,
  and the only standing way out, the 1.2 m strip in front of the roof, is narrower than the navmesh needs (1.6 m).
  The roofs are 0.4 m higher now (MapMaker; validate-map's 113 warnings on the map are gone). `NavWorld` now labels
  the navmesh's connected parts once (about 15 ms on a big map; a search across parts answers at once instead of
  exploring everything reachable), and `escapes()` finds, for a point on a smaller part than its goal's, up to three
  places within 14 m on the goal's part that a straight step or hop of up to 8 m reaches (nothing in the way at
  knee or head height, nor between that and lower ground it comes down to; rising at most 1.1 m). The bot walks to its
  patch's edge and crosses, hopping when held up
  (`planEscape`); a crossing not made in 8 s is left alone for 30 s.
- **A goal no route reaches** (a flag on a ledge, something on a roof, a carrier in the air): the bot goes as near
  as a route gets (`NavWorld.reachToward`, Detour's partial route, cached per part and goal) and keeps watch there
  facing it, rather than standing with "no route" until the flag goes home. The route is asked for again as the
  no-route back-off allows (0.2 s doubling to 4 s, from about the same place), and each time the bot also looks for a
  way off a cut-off patch, a button that opens the way and a lead nearer: Obsidian Orb's bots stranded on its
  reactor platform get off it so. (A route to a watch place used to clear the goal's back-off, and the watch was
  dropped every tick: Eagle Spires' attackers stood below the mesas asking 30 000 times a match. A version that
  watched for 4 s between asks took none of Obsidian Orb's flags in two matches, against 5 a match.)
- **Spawned inside something solid.** Sandfall Colosseum's spawn_269 stood inside the stand's steps: a bot spawned
  there stood all match (300 s). Moved in MapMaker; validate-map and MapMaker now warn (`spawn.blocked`: the spawn
  point's middle is inside a collider). 26 spawn points on 18 maps are inside collision by that check, most against
  or in a wall the body is pushed out of (HANDOFF lists them).
- **A start that holds a large body** (Reactor's `spawn_065`, lane B's JAM-SPOTS, 2026-12-24): the point's middle is
  free, but it stands between the pedestals of a control desk, 0.8 m apart, and a large bot stood there for 109 s.
  `spawn.tight` (`nav/tightStarts.ts`) asks where a large body doesn't fit, with the match's own things there too
  (breakable props, moving blocks, panes, breakable walls), whether at least three of sixteen ways lead it off;
  walked, because a body with its side in a wall slides off it. A warning in MapMaker, an error in `validate-map` and
  the all-maps test for our own maps; Reactor's is on the known list. The hub's check of community maps doesn't ask it.
- **Doors shut to the bot.** A route through a door no button opens for the bot's team emptied its path: Fernwood
  Moon's Garrison spawns inside its bunker, and the shortest way out is the blast door only the attackers open; its
  own rear door was a few steps away. Doors and path-blocking walls are now navmesh flags (`markOpenings`, the
  polygons under each), and such a route is asked for again keeping out of the shut ones (`findPath(…, shut)`).
  Fernwood's reactor core was moved 0.5 m (MapMaker) so the strip behind it, in front of the rear door, is 1.9 m
  wide, not 1.4: wider than the 1.6 m the navmesh needs.
- **Shut in** (2026-12-24, `shutInFor`): with no way anywhere but through a shut door (Ironhold Prison locks its cells for the
  first 8 s), a bot keeps that answer for a second instead of asking every other tick, or until any door or button
  changes; it is off as soon as the door opens. `botShutIn.test.ts`.
- **Doors that flap.** Several bots heading for one shut door each set off to press its button, and kept the plan
  after the first opened it: a toggle button shut it again. A press plan is dropped once its door no longer blocks.
  (Iron Compound's gate was also broken for players: its two rules on one press, "open if shut" and "shut if open",
  both ran, since rules run in order. Fixed in MapMaker; validate-map and MapMaker now warn, `logic.undoes`.)
- **Doors by hand** (`auto` off, and no rule opens or shuts it: `Scenario.handDoors`, December 2026). One stops no route:
  a bot looks along the next 3 m of its way (`handDoorAhead`, only with such a door shut near it: the doors
  are kept by square of the map, `Scenario.handDoors`, so a bot never goes through them all; what is shut to its side, the walls and the panes
  each keep the box worked out as the round began), turns to it and opens it
  as it comes, without stopping. A bot's press only ever opens (`Scenario.use`, `opensOnly`): two pressing in the same tick,
  or one just after somebody else, would shut it again. Followers find it opening and walk on. Aiming at an enemy a bot
  doesn't turn away to a door until the door has held it on its way for 0.15 s (falling back through it), and neither does a runner; slow for a moment, as at a turn, it goes on aiming and firing. Locked doors, another team's and those the logic moves are as before: a button, another way
  round, or a wall.
- **Stuck on the same spot** (a dropship parked on the route, the corner of Fernwood's landing pad): after three
  stuck recoveries in 10 s within 4 m, the bot takes a few steps to one side (3–5 m, on a short route) before going
  on (`planSidestep`); before, a bot sent somewhere had nothing to give up and walked into the obstacle for minutes.
  On water a craft has no road round a dock: once it has had to back out it first takes the open way nearest the goal's for 14 m,
  then the goal again (`roundOnWater`; before, it ran into the same place and its bot got out into the water: Norman Shores' berths).
  Vehicles: a plan to get in that runs out leaves that vehicle alone for 30 s, and bots press E within the match's
  whole enter radius (a big hull kept them from getting within 80 % of it).
- **Holding a spot looks alive** (`keepWatch`): a bot on station (a defender by its flag, an escort, a bot told to
  hold, a squad member waiting on its squad's next goal, a bot waiting near a goal it can't reach) walks to another
  place round the spot every 2.5–11 s (in sight of its middle, toward where the enemy comes from, on the spot's own
  part of the navmesh), watches that way with a slow sweep and a glance over its shoulder every 7 s, turns to a
  threat it knows of, and crouches and stands again. Campers on a vantage post shift a step to one side and back and
  stand up to look over their cover; snipers lying on their scope only sweep. Bots waiting for or riding a lift look
  about instead of at the shaft.
- **Lanes and places checked.** Lane waypoints and keep-watch places are taken only on the goal's own part of the
  navmesh (a sample on a roof sent bots nowhere), and a failed search backs off only near where it failed (one made
  on a moving lift said nothing about the lift's top).

`BotBrain.doing` says what a bot did on its last think and so why it stood still when it did; `pnpm bot-report`
reads it.

## Navigation audit (November 2026, BOT_AI_PLAN.md Phase A)

What bots can get to and out of, worked out from every polygon of the navmesh, not just from the first spawn point
(`nav/audit.ts` `auditNavigation`; `pnpm nav-audit [maps] [--pictures=dir]`; validate-map, the all-maps test and
MapMaker's validator run it on the navmesh as the match builds it, `sim/mapNav.ts`):

- **Routes** are the navmesh's links between polygons, one way: walking, and the off-mesh links (jump pads, ladders,
  portals, ziplines, lifts, ledge drops). A jump pad's flight comes down on the scenario's solids too (crumbling and
  breakable blocks, breakable props: the navmesh is built with them; Erosion's corner pads land on its crumbling
  decks). **Falls** are where a body walks off the walkable ground onto lower ground, traced against the level:
  nothing in the way at step, knee and head height, and room for a standing body (0.35 m round, from over a step to
  its head) all the way to the edge and just past it (rails, bars and lattices the rays slip between stop it: Bunker
  Cross's galleries have rails 0.1, 1.5 and 2.9 m over the floor, and its outer yard read as a 3,250 m² trap), then
  down. A landing is the navmesh polygon close below where the body comes down, not one beyond a wall from it (Rail
  Stockyard's ramp has slots down its sides whose floor is the underpass on the wall's far side). Landings in lava or
  deep water are left out: a bot there swims or drowns, it doesn't walk. Falls are how bots end up somewhere without
  a route there (knocked, pushed, a missed step); they aren't routes.
- **The main area**: the component of routes (polygons that all route to each other) the most spawn points reach and
  are reached from (both ways: a team's base bots jump-pad up into and can't route down from isn't it).
- **A trap**: a patch bots get into from where they spawn (falling, a one-way link, a jump pad) that doesn't route to
  the main area, and that the bots' own hop off a cut-off patch (`NavWorld.escapes`: a step or hop up to 1.4 m,
  within 8 m, onto ground that routes to the main area; below) doesn't get out of either. One with a fall out is a
  ledge with no way down (the drop links below fix those); one without is a pit nobody gets out of: the map's to
  fix. The hop's ways across are the place samples near the patch (7 m apart), those joined both ways to the goal's
  ground first (not a walkway whose way on is a drop link at its far end), then, when they give none, the goal's own
  ground nearest the patch (a sump or gully a couple of metres from any sample).
- **Where a fall ends** (`fallsFrom`): at the place on the navmesh nearest to where the body leaves the edge, moved out
  to half a metre past that edge where it lies nearer. Right under it a body still stands on the edge: a bot stood on a
  roof's curb over the very point it was to land on. Only on the same polygon or one that touches it: the next one may
  lie behind a wall.
- **Cut off**: a spawn point that doesn't route to the main area (`nav.disconnected`), an objective (flag base, hill,
  bomb site, hostage, rescue zone) some team's spawn points don't route to, a pickup no spawn point routes to
  (`nav.<kind>_unreachable`). "Routes to" is as bots get there: to the place, to within a step off the navmesh of
  it (a pickup on a crate, a flag on a prop; below), or by a hop from where routes get onto ground that routes there
  (M4 Outpost's uplink dais, a 0.75 m step 1.5 m from the gate's wall).
- **Severity**: errors on the official maps (maps/: validate-map and the all-maps test fail), warnings for creators
  in MapMaker. Findings left on official maps for the owner are listed with why in `nav/auditKnown.ts` (warnings).
- **Jump pads flown by a body** (`pad.flight`, `sim/padFlight.ts`; `pnpm validate-map` and MapMaker's check list,
  after the navigation check, in the same worker): a pad's predicted landing, the one bots are told, is a thin ray
  along its arc, so a player is flown off every pad in a match of the map (standing on it, no input, until back on
  the ground) and a pad warns, by its id and position, when the body comes down more than 2.5 m from the prediction
  (or 1 m above or below it), dies on the way or never comes down: a roof, beam or ledge over the arc that the ray
  passes (Iron Maw's first pit pad under Deep Drift's roof: "a player lands 14.2 m from its predicted landing").
  A warning on every map, official ones too; `packages/shared/test/pads.test.ts` flies the same flights over maps/
  and fails on a miss. One match flies a map's pads in turn; a flight that misses is flown again in a match of its
  own, from its first tick, before it counts.
- **Pictures** (`pnpm nav-audit --pictures=dir`; the nightly scorecard's artifact, with where searches failed): the
  navmesh top-down, the main area shaded by height, one-way areas teal, traps red, islands (patches nobody gets to:
  roofs, prop tops) purple, links yellow, drop links orange, spawn points green, objectives yellow, pickups cyan,
  failed searches magenta.

Generation bugs it found, fixed in code:
- **Floors inside solid boxes.** Recast rasterizes surfaces, not volumes: inside a closed box at least a body's height
  tall, the floor reads as open ground. Eagle Spires' two spires (stacked 2 m rock blocks) had a patch inside every
  block, 7,000 m² in all; falls and goals snapped onto them, and the audit saw traps there. A ground polygon with no
  room to stand over its surface at its middle and at most points part way to its corners now gets flags 0 at build
  (`NavWorld.disableInsideSolid`), which every search and nearest-polygon lookup leaves out. The surface is the
  detail mesh's height there (kept within the polygon's corners' heights: a sliver's detail mesh can read metres off),
  not the corners' average: on terrain that is often half a metre or more under a rise, and the first version of the
  check took thousands of square metres of open hillside out of every route (Frost Basin 17,550 m², Sunstone Crag
  23,400, Iron Maw 16,000, Coldwater Gulch 15,300, Sandgate 15,000; with it, the audit's errors on the official maps
  went from 148 to 36).
- **Ledges with no way down** (Eagle Spires' cliff ledges, roofs and scaffolds bots fall or pad onto, Bunker Cross's
  base roofs): one-way **ledge-drop links**, brought forward from Phase C, generated at load (`audit.ts` `trapExits`,
  `NavWorld.build` `drops`): from each patch that doesn't route to the main area, up to three falls onto ground that
  does (lowest first, 4 m apart), then again from patches those now lead out of. A long patch (a walkway along a pool,
  a gallery: its open edges over 48 m round) gets one per 16 m of them, 8 m apart, up to 12 (Capitol Mall's pool rim
  sent its bots 30 m to its one drop at the far end). A fall that lands on ground too steep to stand on (Frost
  Basin's ice ridge, a rock's flank) goes on to the navmesh at the slope's foot it slides to (within 8 m, downhill all
  the way, nothing in the way; the audit's own falls into places stop where they land). Within fall damage: with it
  on, only drops that cost at most about 30 health (8.3 m at normal gravity, `DROP_HURTS_UP_TO`); with it off, any drop
  onto the navmesh. Not into lava or deep water. A map without such patches gets none, and its navmesh is the same as
  before.
- **Falls that weren't** (above): through rails and lattices a body can't pass (Bunker Cross's outer yard), and onto
  a floor beyond a wall (Rail Stockyard's two "pits"). Each check runs only for an edge that does drop, so the audit
  got faster, not slower (the scenario's solid boxes' bounds are worked out once per list: Iron Maw's audit 543 → 264
  ms).

**Where the official maps stand** (`pnpm nav-audit`, 90 maps; the pictures are the nightly's `bots-report` artifact):

| | Errors | Traps | Maps with findings |
|---|---|---|---|
| Start of this round (after the drop links and the inside-solid fix) | 28 | 21 | 14 |
| Now | 0 (15 findings listed, warnings) | 11 | 9 |

Fixed: Bunker Cross's yard and Rail Stockyard's slots (the audit's falls, above); St Jasper's court (a 0.4 m curb at its
ramp's foot), Undergate Transit's four track beds and Sunken Kingdom's sunken patch (1.4 m down: bots hop out, the
legs tucked up) and three of M4 Outpost's five pickups (onto the uplink dais) by the bots' hops (below); Dune Harbor's
(since deleted) aisle between two consoles, whose end was 1.3 m from the ramp (MapMaker: the consoles 1.2 m shorter). Listed for the
owner in `nav/auditKnown.ts`, each with why: Skyward's four pad perches and the two spawn points on its towers and Sky
Islands' sky platform (one-way by design: "ride the pads up... fall off and you are gone"); Grand Marquee's marquee
top (the street pad throws you up, nothing gets you down); Obsidian Orb's reactor shaft (its core's box rose to 3.8 m
under the bridges; since the slack pass the core collides as its shape, so a fall goes past it to the shaft's floor
32 m down, above the kill height, though the map's shaft is "bottomless"); Reactor's yard outside the plant (off a roof
corner, no way back in); Serpent Gorge's gorge floor along the river and slivers by its crypt's walls; Erosion's lower
deck (its corner pads stand on pillars that meet the deck only at a corner); M4 Outpost's last two pickups (the
uplink room's 1.5-2 m gaps round the dais, too narrow for the navmesh). The Skyward, Grand Marquee, Obsidian Orb,
Reactor, Serpent Gorge and Erosion places strand players too; each entry says what would fix it in MapMaker.

**Navmesh clearance: 0.8 m, kept.** The code meant 0.6 m from walls and edges (the body's 0.4 and 0.2, so
corner-cutting bots don't snag door frames) and built 0.8 (`Math.ceil((0.4 + 0.2) / 0.2)` is four cells: in floating
point the quotient is 3.0000000000000004). Every tile's stairs, towers and doorways were built and tested against 0.8,
and 0.6 is worse there: Recast breaks the narrow switchback flights of the Desert, Jungle, Medieval and Snow watch
towers and the Desert outside stair into scraps it drops (nine of the tile packs' reach tests fail; the towers' sniper
perches on Qasr Medina, Market Town, Whiteout Station and Vinefall Sanctum were cut off). 0.6 opens doorways and steps
1.2–1.6 m wide (M4 Outpost's uplink dais), and on the CTF suite (one seed of 180 s, the 32 maps both runs finished)
it gave fewer stuck recoveries (3.08 → 2.54 a bot-minute) and a little less idling, but more failed searches (0.13 →
0.17 %), fewer matches with a capture (15 → 14) and the same captures (table in BOT_AI_PLAN.md, "Phase A, measured"):
not better on the measures that count, and worse for the tiles, so 0.8 stays (`NAV_RADIUS_CELLS`, its comment says
why). Narrow passages are Phase C's; the bots' hops (below) get them over a step or gap the navmesh misses.

**Winding stairs: 0.6 m on their treads** (STAIR-SPIRAL-GRID, 2026-12-23, for St. Jasper's chapel). Whether bots could
climb a spiral stair went by where it lay on the navmesh's 20 cm grid, which starts at the lowest corner of the map's
built geometry: a wall moved at the far end of a map could cut a stair nobody had touched. As a match builds it, jump
links and all, there was no way up at 12 of 100 places on the kit's Spiral Stair, at 8 of 100 on MapMaker's own
(ordinary blocks) and at 20 of 100 on two storeys of it. A bot sent up the kit's stayed on the ground floor for good; up
MapMaker's in an open hall it hopped, half as often. (The walked way alone, at every centimetre: cut on 562 of 3,200
ways on the kit's, up and down; 40 of 200 on MapMaker's, 24 of 128 on the library's.) Two causes. Near the newel the
treads are too narrow for a cell to count, and 0.8 m off those and 0.8 m off the wall left a lane of one to three cells;
one cell wide it could break at a corner. And one region ran all the way round the flight and over its own foot, whose
outline can't be cut into polygons (Recast's own notes warn of spirals). Now the navmesh keeps 0.6 m on a winding
flight's treads, begins where a tread is 0.6 m deep, and is built a quarter of a turn at a time there (`treadSpans`,
`TREAD_CLEARANCE`, `TREAD_DEPTH`, `nav/solo.ts`). A flight is told by its shape: five boxes or more, each a riser up and
the same turn on round one middle (`windingTreads`, `nav/winding.ts`), so the kit's stairs, MapMaker's and those built
by hand all have it and no map carries a mark. None of those places is cut now, a real bot goes up and down in 4 to 10 s
wherever the stair lies, and the maps without a winding stair (88 of our 90) have the navmesh they had, byte for byte.
Tests: `windingStairs.test.ts`.

## Each storey at its own height (December 2026)

On a stair that turns back above its own foot (Lighthouse, Outside Stair, Watchtower, Bell Tower, Watch Tower) the bots'
floor mixed the storeys up. Recast makes one region of the whole climb and takes a polygon's inner heights from the first
floor of that region it meets in a column, so the upper flights lay at the lowest flight's height along their walls. A
jump meant for the first flight then hung on the third, and a bot up there was sent down through the stair until it gave
up: always at the same towers, up to 113 stuck moments in one match. `nav/storeyHeights.ts` holds every inner point against
the polygon's own corners and gives it the floor of its own storey. Floors that don't lie over themselves stay as they
were, to the last byte: 79 of 87 maps. Numbers, places and the counting script: docs/bots/2026-12-24-storey-heights.md.

## Never standing still on a failed route (Phase A)

A failed search used to back the bot off 0.2 s, doubling to 4 s, standing still meanwhile (`followPathNow`). Now:
- **A goal no route reaches** (exact: `NavWorld.routable` knows each polygon's component of routes and what routes
  from it reach, so there is no search for what can't be reached) is swapped for a **stand-in**, the place nearest it
  a route from the bot does reach (`NavWorld.standIn`; a flag on a ledge: below it; a carrier in the air: under it),
  remembered per component of routes and goal for the match. Within a step off the navmesh of the goal (2.2 m, in
  the clear: a pickup on a crate, a flag on a prop) the bot walks the last bit straight there. At a stand-in a bot
  sent somewhere keeps watch facing the goal, asking again each second (`outOfReach`).
- **A bot off the navmesh** (knocked onto a narrow ledge or a cliff face, spawned badly, in a gap too narrow for it)
  walks onto it first, level or below, up to 60 m down (`NavWorld.wayOnto`): to the nearest place that routes back to
  the main area, a pit only where there is none, and only where nothing stands in the way: clear straight across at the
  height of the higher of the two, then down to the lower one's ground (`nav/crossable.ts`). Until 24 December 2026 only
  the first half was asked, so the floor under the one it stood on passed for a way: bots hopped on small landings, on
  ledges, on wall tops and in gaps beside decks for good. The hops off a cut-off patch and the audit asked the same: on
  our maps 741 of their 1,791 ways led through a floor or a wall. Places are tried by level, a dozen or two of each, so
  that a hall full of posts below doesn't use up the tries for the strip behind a sill. In the air no route starts from
  the far side of a wall or from a floor overhead, and a bot on a lift's platform stays aboard. Since 26 December 2026
  the way is asked for with room for the whole body (`bodyCrosses`: shoulders and head all along it, and down), beside
  the ground right under a body that stands on an edge also a step or two to each side of it, and up onto a ledge of the
  main area that the mantle reaches (2 m), where nothing level or below will do; a ledge it hasn't got up in 8 s is left
  alone for 30. Only where the body gets through nowhere does a clear line decide, as before. (Three bots stood for the
  rest of their matches: on a plate's corner over open ground on Riot Junction, on The Spillway's shelf with a slab at
  its forehead, and in the strip under Verdant Ziggurat's outer wall, 1.5 m below its gaps.)
- **Detour's partial route**: a search that runs out of nodes on a very long way gives back the corridor as far as it
  got; the bot walks it and asks again. With doors shut to it and no button to open them, as near the goal as it gets
  this side of them (it waits there, keeping watch, for the door or a button to be ready).
- **Goals of its own are only picked where a route gets**: roam goals and lane waypoints (`pickAdvanceGoal`,
  `orderTarget`), pickups (one out of reach is dropped for 90 s and the next best taken; one a route reaches but none
  comes back from, on a perch a jump pad throws you onto or in a pit, isn't taken at all: Skyward's and Sky Islands'
  perches), and the director's regions, squad lanes and campers' and snipers' vantage spots, which come from the main
  area's places (`NavWorld.mainPlaces`).
- **A hop off a cut-off patch keeps going** when a fight starts or the goal changes in mid-hop (before, the new
  route's stand-in on the patch pulled the bot back down: Capitol Mall's pool, 14 s instead of 1.4). It is made once the
  bot stands there: in mid-air over a sill it passed for across, and a way planned from the patch behind turned it back,
  time after time.
- **Hops go by routes, one way** (`NavWorld.escapes`): a bot no route from which reaches its goal hops onto ground that
  does route there (routes as they go: drops, falls and one-way links one way). It used to judge by the navmesh's
  connected parts, which count every link both ways, so a patch a one-way link led into was "joined" to the rest and
  never hopped off (St Jasper's court: a 0.4 m curb at its ramp's foot). A bot on ground that routes to the main area
  hops only onto ground that routes back to it too: over a gap or step the navmesh is too cautious for (M4 Outpost's
  uplink dais, 1.5 m from the gate's wall), never down into a pit after a goal.
- **Up a ledge of up to 1.4 m** (`ESCAPE_RISE`): a jump clears about 1.1 m; a hop up a higher ledge tucks the legs up
  in the air (crouch while airborne, as players do, about 1.5 m; `tuckHop`). Undergate Transit's track beds and Sunken
  Kingdom's sunken patch, 1.4 m down, held bots that fell in.
- **Teammates push aside, not back** (`separate`): going somewhere out of a fight, the push from allies close by only
  steers a bot aside, at most as strongly as its way (0.8), never back; at a ladder's foot and on a ladder, none at
  all, since everyone goes through that one place (bodies don't block each other). In a fight, and round a lift, it
  stays as it was (spread out, bots die less: capping it in fights too cost a tenth of the CTF flag takes). The owner's
  playtest of Shingle Point (bots stuck at the feet of the seawall ladders, at the MG nest by hill 1, in the HQ):
  three or four bots at a ladder pushed each other off it for seconds, and two meeting in the MG nest's narrow way
  pushed each other back and forth. Shingle Point, King of the Hill, three seeds of 180 s: stuck recoveries 1.31 →
  0.80 a bot-minute, idle out of a fight 4.0 → 3.7 %; Bomb, two seeds: 1.41 → 0.46. Five CTF maps, eleven matches:
  2.31 → 2.01, idle spells of 10 s and more 3.5 → 1.0 a match, captures 5 → 8. The HQ is bomb site B: six of the
  defenders guard it (Bomb sends half to each site), and six bots keeping watch in one small room still trip over each
  other now and then; the playbook is Phase B's.
- **No route requests from a ladder** off the navmesh (as none in the air): a bot whose goal changes mid-climb carries
  on along it and asks off it. Fernwood Moon's vine ladder made hundreds of failed searches a match.
- **At a button, it looks at the button and presses** (`pressReach`): in reach, the turn to the button is the tick's
  only turn, from where the bot looked as the tick began, and it doesn't run. The look along its route, or running for
  its goal (an escort, a carrier's team), turned it level again every tick: the turns cancelled, and a bot under a
  console's button never faced it. It stands on the floor in front of the button where its route ends, not at the
  button's own height. Serene City's thaw console held eight bots for minutes once teammates stopped shoving each
  other about it (idle out of a fight 18.7 % of the match; CTF, two matches of 300 s, with both fixes: 3.1 %, no idle
  spell of 10 s; Iron Compound 15.5 → 9.9 %, its frozen time 11.4 → 5.2 %). Aiming at someone, it fights first.
- **A pickup it stands at and doesn't get is given up** (`refused`, 90 s like one it can't reach): within pickup reach
  of an item still lying there, the match offered it and it wasn't taken (a dropped spear the bot already has, its
  ammo full), and the next pickup check sent the bot straight back to it. Sandfall Colosseum, CTF, two matches of 300
  s: five bots round one dropped spear for half a minute; idle out of a fight 13.3 → 5.1 %, frozen 9.2 → 1.7 %, idle
  spells of 10 s and more 15.0 → 0.5 a match. Pharaoh's Reach: 6.3 → 1.3 %, 5.1 → 0.1 %, 5.0 → 0.
- **Spawning beside a teammate only on walkable ground** (`Match.squadSpawnSpot`, the navmesh within a step of both
  the teammate and the spot): a rider a vehicle left under one of Dune Harbor's (since deleted) street floors drew the squadmates
  spawning after it in with it, four a round.

Left for Phase C (found on the way): a mount's body isn't on the navmesh. Iron Compound's gantry MG turret
(`mount_148`) stands in the 1.6 m walkway with 0.8 m beside it, and bots coming back along the walkway walk into it
(most of Iron Compound's stuck recoveries, there before this round too); a bot's sidestep gets it round, but the
mode's goal sends it back along the same line. (A dropship landing beside Dune Harbor's sunken room left its riders
under the street floor; the map was deleted on 2026-11-09.)

## Smoke (November 2026)
The Smoke Grenade (docs/ARSENAL.md) hides whoever is behind a cloud. Bots see it as the match does: their sight lines
(target acquisition, `canSee`) and the match's own (sentries, arc turrets, homing, spawn safety: `Match.sees`) are
blocked by 1.6 m or more of a cloud (`smokeBlocks`, the clouds in `BotWorldView.smoke`); shots still pass through.
- **Using it:** a bot carrying smoke, caught in the open (no cover spot) by an enemy 10-45 m off and hurt (under 70
  health) or shot at, throws it a few metres toward the enemy (`considerSmoke`, then `smokeScreen`), so the cloud
  stands between them while it carries on; Tactical bots do it more often. Bots never throw smoke as a frag.
- **Crossing open ground:** bounding cover to cover ("Cover-to-cover advance", `boundPhase`), a bot of the moving half
  with no cover round it (it left its cover for one further on, or there is none) throws its smoke a few metres toward
  the enemy first, every time it carries some (no dice), and crosses under it. `BotBrain.smokeScreen(view, threat)`
  throws one toward a threat and says whether it could.
- **Who carries it:** a bot that picks up Smoke Grenades (`core.smoke_grenades`, placed on a map; random pickups roll
  only weapons), and in Breakthrough every attacking bot that moves up cover to cover (its playbook's `smoke`: the mode
  swaps its frags for smoke as it spawns; Arena bots and berserkers, who never bound, keep frags); the Military and
  Sci-fi weapon sets will hand it out (docs/WEAPON_SETS_PLAN.md).
- **Tests:** `smoke.test.ts` (a bot fires across an open yard and not through a cloud; a hurt bot in the open throws
  smoke between itself and the enemy; a Tactical bot bounding toward the enemy's flag across open ground sends smoke
  ahead, an Arena bot, which never bounds, doesn't).

## The Hyper Lumen in a match (December 2026)
With the group 1 weapons in random spawns (2026-12-18), bots were measured with the Lumen in mixed-up matches
(`tools/bots/group1.ts`: Cinder Foundry, Standard set, the host's mix-up on, 4 seeds, 8 min). They took it and fired
it, but hit with 4 of 113 shots (the Gilded Pistol: about 30 %): letting go fires, and they let go into cover. The line of
fire was asked only as a charge started, so a target that stepped behind something took the shot into the wall, and a
target out of sight a tick (its fire held) let the charge go at once. Now a charged bot lets go only lined up with a
clear line, holding at most a second past the charge it wanted for that, and keeps its charge through a moment out of
sight (`AimModel.trigger`, `CHARGE_HOLD_TICKS`): 16 hits in 106 shots, Lumen kills 2 → 5 over the 4 seeds. The Lumen is
the only charge weapon, so nothing else moved. The Stormvolt needed nothing (23 kills over the same matches); the
Repulsion Cannon kills by shoving (above).

**Bots still let go into cover, on purpose (QA48 P2, 2026-12-19; not changed).** GPT's whole-match check found that a
bot whose target stepped behind a wall or into smoke let the Lumen go at 20-27 % charge into it: on every tick the bot
isn't firing on purpose (target out of sight, waiting, sprinting) the brain sets the fire button up, and letting go
fires. A fix that holds the charge through the loss was built and measured (`wip/fix-lumen-hold`, unlanded: a match test,
`BotBrain.keepCharge`, a settle after reacquiring) and it costs the bots a third of their Lumen hits. Pharaoh's Reach,
15 seeds with a Lumen taken, shots let go by kind (shots, hit rate, mean charge):

| Version | Lined up | Let go (target lost) | Held, then timed out | All hits |
|---|---|---|---|---|
| main | 659, 29 %, 0.35 | 200, 12 %, 0.22 | 6, 0 % | 213 of 865 |
| hold through the loss | 517, 24 %, 0.45 | 40, 0 % | 62, 6 %, 0.94 | 128 |
| hold + settle, 2 s | 539, 24 %, 0.40 | 63, 3 % | 45, 0 %, 0.90 | 132 |
| hold + settle, 0.5 s | 465, 28 %, 0.41 | 32, 3 % | 89, 6 %, 0.75 | 136 of 586 |

The Lumen's rate of fire is its charge time. On main a bot that loses its line spends a cheap low charge (one in eight
still lands: cover is often partial or brief) and is charging again at once; holding spends that time waiting for a
target that often doesn't come back. The settle brought the lined-up hit rate back to main's, but no hold length kept the
total. So the early let-go stays. A narrower version (hold only above half charge, at most about a quarter second, and only
when what blocks the line is near the target) is possible if the look is wanted at a measured cost. `tools/bots/group1.ts`
on that branch counts hits and charge per shot. Cinder Foundry (8 seeds) showed no difference
(main 407 shots, 67 hits, 21 kills; hold 397, 69, 22), but its Lumen counts are small.

## Jump pads (December 2026)

Bots take a jump pad by its navmesh link (`navLinks`: the pad's start, then where its flight comes down), and before
this they walked that link as two ordinary corners. The pad (PAD_RADIUS 1.1 m) throws you before you reach the start
corner, so a bot in the air kept steering back toward it for the whole flight; air control moves a pad's landing
about 6 m, and it came down short. On Void Yard, whose islands sit over nothing, that was 220 of 342 fall-outs in
four 16-bot matches. Most of the rest came 1.5–3.6 s after a flight steered back onto the platform: its corners on
the island had been passed over in the air, so it walked on toward them, off the edge.

Now the match tells bots where the pads are (`BotWorldView.pads`, only on maps that have them, so the others play
as before), and `watchPadFlight`:

- **Thrown:** off the ground within PAD_TAKEOFF_S (0.5 s) of standing within PAD_TAKEOFF_REACH of a pad's middle
  (its radius + 0.6 m, the step that put it on), a bot lets its input go until it lands, and its route's corners
  wait (passing over them isn't walking them). The pad carries it to where padFlight says it comes down. This goes
  on under a canopy: a bot's opens by itself on a long drop, and steered for its goal it glided past the landing
  (Sky Islands' tower pad). A flight ends after PAD_FLIGHT_MAX_S (6 s), landed or not.
- **Down:** on from the corner of its route still ahead that it came down within PAD_ROUTE_REACH (3 m) of, on its
  level; none (short, long, knocked off its way), and it plans again (`padReplans`).

Measured with `tools/bots/walkoffs.ts` (every fall out of the world: the bot's last takeoff, what it was doing, a pad
under it, a throw, its route's corners and its steering in the air), four seeds, 8 minutes, 16 normal bots:

| Map | Fall-outs before | After | Pad flights | Walk-offs ≤ 4 s after a pad |
|---|---|---|---|---|
| Void Yard | 342 (65–104 a match) | 16 (3–5) | 220 → 4 | 102 → 0 |
| Sky Islands | 973 | 973 | 2 → 0 | 1 → 4 |

Sky Islands' fall-outs are almost all something else: bots fighting walk off a ledge on the navmesh (about 800 of
them at x −30 to −10, z 0); QUEUE has it. Plain TDM on Iron Compound (no pads) is byte-identical.

**A run clear and a sidestep look for the edge too** (SIDESTEP-EDGE, 2026-12-23). A bot runs from where a grenade comes
down, its own too, along one heading for up to 3 s; it never looked where that led, and in a fight the sidestep only looked
for holes in a floor. On Void Yard 57 of 193 such runs ended off the edge (12 matches). Now `edgeAhead` looks down at 0.6, 1.4
and 2.4 m along the run: nothing there but a fall out of the world, or one that hurts where fall damage is on, and the
run turns by the least that keeps it on the floor (up to 126 degrees either way), or holds. A sidestep over an edge is held and turns the
other way, during a hop as well. A lower floor it lands on unhurt is no edge. Void Yard: 87 falls became 11, all but one of
them knocked off. `botEdge.test.ts`; `BOT_SWITCHES.edges` turns it off.

**Lava is no floor** (LAVA-FALLS, 2026-12-26). The look over an edge took the bed under lava for a floor to land on, and closing in, or
carrying on along a route with the view on an enemy, didn't look at all: on Cinder Foundry 246 of 1,320 deaths in six TDMs were bots
in the lava with nobody's shot. Now lava under an edge is an edge (`edgeAhead`), and any other step of a fight that would take a bot
from sound ground into lava turns to the nearest way that doesn't, or holds (`offLava`; not on a parkour link, a pad's flight or a
way off a cut-off patch, and not once it stands in it). Not outside a fight: routes run nearer to an edge than it looks. Acid is left
alone: routes may lead through it.

- **Not thrown yet (24 December 2026):** a pad's corner of its route counts as passed only once the pad has thrown the bot
  (`padStillToTake`: the next corner is where the pad lands, with no walking to it). A bot that hopped over its pad or
  passed it wide ticked it off and walked straight at the landing, off Void Yard's edge.
- **Come down on a pad out of the air:** the pad throws in the same step, so the bot is never seen standing on it. Falling and
  then rising, from a pad, is a flight too. Numbers: docs/bots/2026-12-24-pad-hop.md.

## The Repulsion Cannon (December 2026)
The group-1 plan's bots line (docs/weapons/2026-12-14-group1-plan.md, "Repulsion"; lane B's lead, 2026-12-18).
- **Where a shove ends** (`bots/shove.ts` `shoveOutcome`): the blast's throw played forward from where the target
  stands, as `Match.coneBlast` throws (out along the line from the shooter and up, full at 2 m, a third at the cone's
  far end; a wall stops the sideways part; gravity by the map's): `'void'` below the map's kill height, `'hazard'`
  landing in one of the bot's `hazards`, `'fall'` a drop that kills with the blast's damage (fall damage on), else
  null. It doesn't steer in the air as a person can, so a near thing is a guess. The bots' view carries the map's
  `fall` (kill height, gravity, fall damage) for it.
- **Shoving:** holding the cannon, a bot fires it out to 95 % of its reach (`SHOVE_REACH`) when the shove would kill,
  else at 75 % as before; worked out at most every 4 ticks per target (`shoveKills`). Carrying it, it draws it for
  such a shove (`weaponScore` `shove`, +1.5).
- **Teammates:** the push throws teammates too, friendly fire on or off, so with one in the cone (8° wider, 1 m
  longer, in sight) it holds its fire (`allyInCone`, in `clearShot`).
- **The wail:** an enemy starting to wind one up (`Match.wails`, kept half a second; the view's `wails`, enemies within
  15 m) with the bot in front of it (within its reach + 1.5 m and its half-angle + 0.25 rad): after its reaction time
  (at most 6 ticks of the 15-tick wind-up), if it reacts at all (hard 90 %, normal 60 %, easy 30 %), it runs out
  sideways and a little away (65° off the blast's line) for 0.7 s (`dodge`, as from a vehicle). A quarter second only
  takes it about half a metre: it clears the cone from its edge, not from the middle at 5 m (3.6 m wide there).
- **Measuring:** `tools/bots/repulsion.ts` plays a bot team deathmatch on a map (default Void Yard, a platform over
  nothing) with its shotgun, SMG, plasma, rocket and railgun pickups swapped, in memory, for the Repulsion Cannon's (kept
  fixed, and no weapon set: Void Yard's sci-fi set would swap it out), and counts blasts, enemies and teammates thrown,
  throws followed by a death within 4 s (out of the world or shot), plain hits, wails run from. Void Yard, 16 bots,
  8 minutes, seeds 1-4 (2026-12-18), before → after: 140 → 146 blasts; enemies thrown out of the world 2 → 20;
  teammates thrown 7 → 0; deaths within 4 s of a throw 48 → 54; plain hits 48 → 56; wails run from 216. (Bots fall
  off Void Yard 70-89 times a match either way, mostly not from the cannon.) `BotBrain.shovesSeen` and
  `wailsDodged` count the bot side.
- **Nothing else moved:** without the cannon in a match nothing reads the new view fields: `tools/bots/modes.ts
  --mode=core.tdm` on Iron Compound and on Void Yard (seeds 1-2, 4 minutes) writes byte-identical results before and
  after.
- **Tests:** `botRepulsion.test.ts` (where a shove ends on Void Yard's edge and in the middle, into a hazard; a bot
  shoves an enemy at the edge from 7 m and they fall out; in the open it still waits; a teammate in the cone holds its
  fire; the wail and it runs sideways).

## NPCs and cover (December 2026)

A map's NPC with a short-range gun used to take cover for a "fight at range" (over 11 m) out of its gun's reach, and stay
there without firing. Two rules, for NPCs only (slots from `NPC_ID_BASE`). Player Bots are unchanged
wherever no NPC with a gun is on the map; on a map with NPCs of its own (Primeval Park) only through the NPCs they meet:
- `npcCloseIn`: past the held gun's `botRange`, the distance alone is no reason for cover, and cover taken there is left
  unless it is shot at, hurt, low, reloading or retreating. So the Gunner, Pirate and Boglurker close in.
- `npcFewShells`: a gun of fewer than four shells is low when empty, not at a quarter (one shot from a Sawed-Off).

Measured in docs/core-feel/2026-12-22-npc-cover.md; test npcCoverRange.test.ts.

## Mines (December 2026)
(Until December 2026 armed Proximity Mines lay in every bot's `hazards`, its own side's included, as the next lines say;
now see "Past Proximity Mines" below.)
Armed Proximity Mines lie in every bot's `hazards` (boxes at their reach, `Match.armedMines`), every one for every bot,
as before. Gravity Inverters reach each bot as its own list (`BotWorldView.mines`, `Match.minesFor`): where, how near
sets it off, armed or not, its own side's or not, whether a shot pops it, whether it lifts.
(Since 27 December 2026 an Inverter waits for an enemy's foot: the match gives a bot its own side's with no reach at all,
so it walks over them, neither stepping round, waiting nor shooting. What follows about its own side's holds for the
Rewind Mine. An enemy's is as near as its trigger, 0.7 m: going round one a bot still passes through the
square it lifts in, which only goes off under an enemy of its layer; then it lifts bots of both sides, the layer too (`Match.lift`). One set per bot, two per team, four in a match, as for people (`Match.setLimit`): while it
can't set the one it carries it is told it has nothing to throw, and it is never sent after a second.)
- **Stepping round:** a bot stops short of a Gravity Inverter on its way (`mineAhead`, part of `hazardAhead`), armed or
  still arming (standing on one as it arms lifts you too), when it is its own side's, or an enemy's it has noticed
  (`noteMines` at each decision: in sight within 15 m, or within 2.5 m whatever the sight line; in a fight, one in sight
  is noticed only after `MINE_NOTICE`, 1.2 / 0.8 / 0.5 s by difficulty, its eyes being on its target; forgotten once the
  mine is gone). Every step is checked, not only its route: a strafe, backing off or a teammate's nudge onto one stops
  it that tick, and a strafe turns the other way (until 2026-12-18 only the route was, and with Inverter pickups on a
  map teammates were lifted about as often as enemies). An enemy's Inverter it hasn't noticed it walks onto. (Until 2026-12-17 every armed mine lay in every bot's `hazards`, so an Inverter
  laid against bots did nothing.) Already standing in one's reach (an Inverter arming under it), it walks on out.
  Seen-only and popping are the Inverter's alone (lane B's lead, 2026-12-17): for the Proximity Mine they would change
  how bots fare against it on every map, a balance change for its own item.
- **No slide over one** (`mineOnSlide`): a slide into cover neither stops nor turns, so under fire a bot runs in instead when a
  mine it knows of (a Gravity Inverter, or a Proximity Mine that goes off for it) lies on the slide's up to 6 m.
- **Popping one:** stopped by an enemy's Gravity Inverter (one shot breaks it), with nobody in sight and a hitscan gun
  with rounds in it, it aims at the mine and fires (`popPlan`) until it breaks; its own side's after waiting 4 s,
  whichever look stopped it: the one along its way or the one at the step it takes (`waitAtMine`). A mine stops a bot only
  on a way toward it, never one walking off (docs/bots/2026-12-24-own-mine-wait.md).
- **The Rewind Mine** (25 December 2026; `botRewind.test.ts`): on the same list (`rewinds`), its side's always known, an
  enemy's once seen (`noteMines`). From there it goes by the Proximity Mine's rule (`proxWay`: round it if there is a
  way, however long; shot only if there is none, from outside its reach, no teammate on it), its own side's after the 4 s
  wait. It has no blast, so its reach (1.5 m) is the ground kept clear. The 2 m look ahead stops at the route's next
  corner: with the route this close, straight on past a corner ran into the mine, and the bot stood there for good.
  Sent back, a bot thinks anew (`BotBrain.moved`, from `Match.rewind`, and from `stepOutOfBounds` when it is put back into play): route, steps under way, ladder, door button,
  cover and throw go; its goal, whom it knows of, mines seen and places shut to it stay. A bot doesn't lay this mine
  yet, throws none as a grenade and goes for no pickup of it.
- **Laying the Rewind Mine** (`considerInverter`, the Inverter's two moments): chased, 2.7 m out in the chaser's way; holding a spot, 4 to 6.5 m out where an enemy would come. On the run with a flag, always, gained on or not. Never for somebody it hurt in the last 3 s (they'd get that health back: `BotWorldView.struck`), never a third while its own two lie, and not within 3 m of where a teammate is about to lay one (the side's board, `PickupClaims.layMine`). In no supply, on no map and in no loadout yet.
- **Laying the Gravity Inverter** (`considerInverter`, at each decision): chased (an enemy on foot in sight 7-14 m off,
  closer than at the last decision), it drops one 2.6 m out on the line to them and backs off (a runner arrives after it
  arms: it flies about half a second and arms 1.2 s after landing); holding a spot (an objective to stand on, a post)
  with nobody in sight but an enemy seen in the last 20 s or heard in the last 10 s off that way, it lays one 4-6.5 m out
  toward them, in the first doorway the line crosses. Never within 2.9 m of a teammate, by one of its side's mines, or
  within its own reach. Tactical bots do both more often. It picks the pickup (`core.inverter_mines`) up when it has no
  grenades (`botValue` 0.45); only maps that place it have one (it never rolls).
- **Measuring:** `BotBrain.invertersLaid` (throws planned; about a quarter are overtaken before the throw) and
  `minesPopped` (times it opened fire on one). `tools/bots/inverters.ts --place` plays a bot team deathmatch on a map
  with its grenade, mine, sandbag and small-armour pickups and one weapon pickup swapped, in memory, for the Inverter
  pickup, and counts pickups, Inverters laid, whom they lifted and how many were shot. On Iron Compound (16 bots,
  8 minutes, seeds 1-4, 2026-12-18): 25-34 pickups and 12-17 Inverters laid a match; 3 enemies and 2 teammates lifted
  in all (before every step was checked: 17 and 14), 44 shot out of the way. Bots that see one land mostly go round or
  shoot it: against bots it is an obstacle that costs time more than a trap.
- **Nothing else moved:** bots never plant Proximity Mines and no map places the Inverter pickup, so a bot-only match
  plays exactly as before: `tools/bots/modes.ts --mode=core.tdm iron_compound --seeds=1,2 --cap=4` writes byte-identical
  results on main (eb463fce9) and on this change.
- **Tests:** `botMines.test.ts` (which Inverters it steps round, arming ones too; noticing one in a fight; an armed Proximity Mine still in the hazards, not on the
  list; the view's sides; an enemy rushing it is lifted; laying one
  while holding, none roaming or by a teammate; hemmed in by seen Inverters, it shoots one and walks out).

### Past Proximity Mines (December 2026)
What bots do about an armed Proximity Mine on their way (`BotBrain.proxWay`, the view's `prox`, `Match.minesAgainst`).
What they know of mines is as before: every armed one. A mine is on a bot's way only where the route would set it off (its
trigger, plus the body and 0.15 m): one whose blast reaches the route but whose trigger doesn't, it walks past. Once it goes
round a mine, it keeps out of the whole blast. They still never lay one, and Gravity Inverters keep their rules.
- **Its own side's** (or its own): no hazard, it walks over it. A mine stays with the side it was laid for.
- **An enemy's within about 7 m along its route:** round it, outside its blast (reach 4 m, plus its body and 0.6 m), on a
  circle over the navmesh or by a place off to the side. It keeps to one side for a while, so it doesn't dither.
- **What counts as no way round** (the owner, 2026-12-22: only "when no alternative route exists"): no circle round it, none of
  16 places 7 or 13 m off with a way there and on that keeps out of every blast, and no route to its goal, however long, with the
  ground round every enemy mine closed (`NavWorld.findPathClear`). A longer safe way it takes, and keeps to: its routes there are
  planned with the mines closed, wherever its goal goes, until the plain one is clear too (`mineDetour`). It looks a few route searches a tick
  (`PROX_SEARCHES`, out of the tick's budget), and shoots only after a finished look for this mine, from about here, in the last
  2 s, that found none; a look skipped (a fight, a ladder, in the air) or not finished doesn't count. The closed search closes
  whole navmesh polygons; where that finds none, the ground between the blasts inside them is searched too, however large they
  are (`nav/clearWay.ts`; it misses only gaps a few decimetres wide; a quick look says first
  whether there is any way, and `clearWay.test.ts` holds it to the search's own answer: 19,800 cases on five maps, all the same), and it is asked once more just before the first round.
- **A teammate who comes into the blast** while it is shooting: it holds its fire and waits.
- **No way round:** it stands outside the blast, stepping back to there first (to the side where straight back is blocked), and shoots the mine: only with nobody to
  fight in sight, a gun in hand that can (`canPop`), a clear line, and no teammate in the blast. It aims from its own
  body's eye (a small or large body missed from close up).
- **Otherwise it stops** at the mine's trigger circle, as before: in a fight, out of ammunition, a teammate in the blast.
- **A mine at a ladder's foot** is on the way of whoever climbs it (it was judged by the ladder's top, and missed).
- **For a player:** a mine no longer holds a doorway against bots by itself. In a one-tile lane with a defender, one mine
  let 1.1 attackers through in 2 minutes before and 10.5 now (10.3 with no mine); two let 8.9 through now, three 9.4 (before: none).
- **Against the first version of these rules** (shot sooner; same code otherwise, Runway Nine Capture the Flag, 48 pairs): no loss of
  captures shown, 1.56 a match against 1.60, difference −0.04 (95 % interval −0.38 to 0.29). That doesn't rule out a loss of up to about 0.4.
- **Measuring:** `BOT_SWITCHES` minePass, mineRound, minePop (`BOT_OFF=…`); `BotBrain.minesRounded`, `proxPopped`; the
  study is docs/core-feel/2026-12-22-bot-mine-nav.md. Tests: `botMineNav.test.ts`.

## Its own eye (December 2026)
The match starts a round or a throw at the body's own eye (`Match.eyeOf`): 1.25 m up on a small body (0.78), 1.6 m on a
full-size one, 1.89 m on a large one (1.18). Against players bots always aimed from there (`aimContext`); four other places took
the full-size eye. A small bot never hit a Gravity Inverter 5 m off, a large one took 23 rounds, and their throws came
down 0.5-1 m off. All four now use `ownEye`: shooting an Inverter in the way, grenades (and walkers), the smoke screen,
laying an Inverter. Seeing an enemy's Inverter (`noteMines`) and looking at a place (`lookAt`) followed on 24 December. Tests: `botOwnEye.test.ts` (small, full-size and large).
- **Left as they are, they only turn the look or cast a sight line:** `lookAlongPath`, `keepWatch`, `glanceAt`,
  `scanFrom`, `checkCorners` and `hearsThrough`.
- **Right as they are:** `pressReach` and the turn to a button's face (the match measures a press from the full-size eye
  for everyone), vehicles, turrets, drones and breakables shot as targets (`aimContext`, already the own eye), and a
  gunner in a seat (`eyeScaleOf`: full-size for everyone).

Measured on the full scorecard (368 matches, docs/core-feel/2026-12-22-bot-own-eye/README.md): every limit held, and small,
standard and large bots are as strong as before.

## Eyes and hulls (December 2026)
A round passes the box of an open vehicle to the riders on it (`Match.openHull`); a bot's eyes stopped at that box, its
own ride's and the other one's. Three vehicles have boxes taller than their crews' eyes, so those crews saw nobody and
nobody saw them. Counted from 32 directions, 8 to 38 m away, before the mend:

| Vehicle | Its driver seen from the ground, standing / crouched | What its seats see |
|---|---|---|
| Gunship | 0 / 0 % | pilot and both door gunners 0 % |
| Armored Rover | 0 / 0 % | driver and five passengers 0 % |
| Troop Truck | 0 / 0 % | the two in the cab 0 %, the others all |
| Hauler | 12 / 0 % | driver 7 % |
| Gun Jeep | 57 / 7 % | driver and passenger 63 % of the standing, 9 % of the crouched |

All other vehicles: 92 to 100 %. The five stand on 7, 5, 3, 8 and 13 maps.

**The rule now:** a sight line (and the check that a round would arrive) leaves out both riders' own open hulls and no
others: `CombatantView.hull`, set by `Match.openRide`; `PhysicsWorld.lineOfSight`, `botShotHit` and `botShotLine` take the two
colliders. Someone behind a third vehicle stays hidden, and the Tank stays shut. Two faults beside it went with it: a rider
with nobody to shoot at looks the way its seat faces (the Gunship's door gunners looked ahead, past the end of their own
guns' arcs), and a bot no longer lies in wait, or goes round, for someone it is looking at (`BotBrain.inView`): it weighed an
enemy just seen and not yet taken in as one it had lost, and in a minute and a half of Market Town 13 of 18 ambushes began
with the enemy in full view. Tests: `botHullSight.test.ts` (17, 13 of them red on the old rules), `botNotice.test.ts`.

**Whole matches,** twelve maps with such vehicles, Team Deathmatch, 16 bots, 150 s, seeds 1 and 2 on
all and 3 and 4 on eight:

| | Before | After |
|---|---|---|
| Drivers aboard, and how much of it they see an enemy | 3,520 s, 15 % | 3,395 s, 22 % |
| Gunners | 698 s, 17 % | 483 s, 28 % |
| Passengers | 360 s, 20 % | 431 s, 20 % |
| Hits from seats, of rounds fired | 228 of 2,084 | 297 of 2,641 |
| Kills from seats | 48 | 81 |
| Killed aboard | 16 | 31 |
| All kills | 1,328 | 1,348 |

By map the kills go both ways (Riot Junction 171 → 150, Capitol Mall 88 → 119). Bots stood stuck longer in these matches
(1,259 → 1,537 s), all of it on Express Lobby, which has no such vehicle; four more seeds in two modes there gave 2,498 and
2,531 s, so that was chance. Kills on Express Lobby rose in the first seeds (93 → 114) and fell in the further ones
(495 → 447): not explained. Bots aboard now see out and are seen: twice as many die there, nearly twice as many kill from there.
Drivers who got out with their target near: 117 and 129, about one in three both times, so the rule for getting out stays.

## Scored choices (Bot AI Phase B)

With nobody in sight, a bot chooses what to do next by score (`bots/choices.ts`, a pure function the brain feeds about
ten times a second; BOT_AI_PLAN.md Phase B item 1): its goal (or roaming, without one), keeping up hide-and-peek behind
cover, running on from a threat, a pickup, an enemy that slipped out of sight, a noise. The best wins; the one chosen
last counts 0.25 more, so a bot doesn't dither between two. The brain's states stay the "how" (`BotBrain.choose`
applies the choice).

- **The goal**, by what it is: a carrier's run home 6 (above everything), a person's order 2.4, one to keep to (CTF
  attackers, escorts, an interceptor's cut-off point) 1.0, one to hold (a defender's flag) 0.9, any other (a hill,
  co-op's, Bomb's sites) 0.8; up to 0.3 more for bots that care for objectives. Roaming 0.3.
- **The old rules' order is kept** where it was measured and tuned: hide-and-peek in cover 2.9, a real gun when holding
  only a sidearm 2.75, running on from a threat 2.6, an enemy that slipped away 1.6-2.4 (more for persistent bots and
  fresh sightings), a noise 1.5-2.1 (more for aggressive and curious bots and fresh ones).
- **Leaving the goal costs** (`leaveCost`): a carrier never leaves its run; a person's order outweighs everything but
  cover and a gun (bots still fight what they see); on the way to an objective only what happens within 12 m draws a
  bot aside, as before; a bot holding a place looks into what happens within 12 m past its radius, less the further
  off, never a fight 30 m from it (a CTF defender stays by its flag; a bot on the hill stays on it).
- **New weights:** a hurt bot never chases and cares less for noises; one short of ammo less for a chase; one on its
  way to a goal takes the health, armour or ammo it needs within its detour (8-20 m by how much it cares for
  objectives).
- King of the Hill's goal is one to hold (it was pushed, in an earlier try): bots on the hill look into what happens
  near it, not gunfire across the map, and keep taking cover when shot at. **Since mode fixes 1 (2026-12-12)** the
  hill has keepers (`KothMode.hillKeepers`): half of a side holding it (at least 2, by slot), all of a side that
  doesn't. A keeper's goal is pushed and stood on (`OrderGoal.stand`): in a fight it makes for the hill whatever the
  range and fights from on it (no closing in, backing off or cover off it), and leaves it only for what happens on it
  or within 1.5 m of its edge (`STAND_NOTICE`). The rest hold round it as before. The hill went from empty 69 % of the
  time to the numbers in docs/bots/2026-12-12-mode-fixes1.md. A berserker keeper too (2026-12-12: its charge-in fight
  had been left out, so it strafed and charged off the hill; on it now it stands and shoots, never sprints), and a
  keeper on its goal neither steps off to check a half-noticed enemy nor flanks to where shots came from (noticing,
  below). Lane B's test (modes.test, the keeper on the hill over 0.9 of a 6 s fight) read 0.73-1.00 over seeds 1-12
  before; 1.00 on every seed and profile since.

### One table (December 2026)

In a fight too, a bot now picks from the same table (`BotBrain.pick`; docs/bots/2026-12-12-choices.md). The rules that
used to be a fixed list in `decideNow` are weights far above the weighed options and 1 apart, in their old order: a lift
worth taking 17, hurt in a fight (away) 16, outnumbered (back to a teammate) 15, an enemy in Overdrive close by (away)
14, a launcher for an enemy vehicle 13, the fight 10, a target out of view a moment on station 9, the while after a
kill 8. Neither the 0.25 margin nor an easy bot's noise can reorder them (a unit test holds that). An option is only
worked out while nothing outranks the most it could score, so a settled rule ends the pass.

Three options were added on top (Player Bots with no objective or order of any kind, so Deathmatch and Team Deathmatch
mostly; `BOT_OFF=moreChoices` plays without them). Objective modes play as before: allowed for a bot holding a place,
the ambush left King of the Hill's hill empty 12-23 % more (docs/bots/2026-12-12-choices.md, section 3).

- **Press** (in a fight, `pressScore`): close in at full pace, out of cover, on a target that is nearly down (40 health
  and armour or less), busy (healing, resupplying, frozen) or outnumbered 2 to 1. Scores 9.7 + aggression × 0.5 −
  selfPreservation × 0.2, + 0.3 nearly down, + 0.3 busy, + 0.2 for each point of odds over 1 (0.4 at most), against the
  fight's 10.25 (the one it is doing counts the margin). Needs a third of a magazine and half its health. Not for
  berserkers, bots on a vantage spot, recon guns, launchers, or against vehicles. It ends the moment any other rule
  takes over (hurt: away, to cover, as any bot) and with the bot's life (`packages/shared/test/botPress.test.ts`).
- **Ambush** (an enemy slipped away): wait low, watching the place, from cover within 5 m when there is some, for
  2.5 s + 4 s × caution. Scores 1.85 + caution × 1.2 − pursuitPersistence × 0.4 (+ 0.3 short of ammo), against the
  chase's 1.6-2.4. Only with the place in view (looked up only when the ambush would win), 6-45 m off, not on a
  vantage spot, and not for an enemy who has fallen since.
- **Flank** (an enemy lost 20 m or more off, within 3 s): by a side lane's waypoint, then on to the spot. The chase's
  score + 0.3, for flankers by their traits who are in no squad, on half of the sightings.

A bot holds the option it is doing as its mark (the margin goes to it; an ambush looks for cover once, as it begins).
The marks of these three end with what they were for (`BotBrain.endMark`): a press whenever it isn't chosen again, an
ambush or a flank when a rule cuts it short, all of them with the bot's life.

The gun to hold is weighed every 4 ticks instead of every tick, and at once when the gun in hand, its magazine, the
guns owned, the target or a vehicle to fight changes (`BOT_OFF=gunCache`: every tick, as before).

### Hurt bots retreat (measured, Phase C item 0)
A bot under its self-preservation share of its health (`BotBrain.hurt`: selfPreservation × 0.6 of full health, 0.8 for
cowards) retreats while it sees an enemy, to health if any is about, else away from the threat (the farthest spawn
point), and runs on 3 s after losing sight; with nobody in sight its scored choice is its objective again. Nothing
regenerates, so on maps without health a hurt bot does this until it dies. Seven ways of cutting the retreat short
(giving up after a few seconds, a life or a fight; fighting from cover instead; never leaving an objective it stands
in) all made the Breakthrough Range's attack worse, a lot (8 v 8: 5 to 9 breakthroughs in 12 against 11): hurt
attackers that stay die, and their deaths spend the pool. Kept as it is; the numbers are in BOT_AI_PLAN.md, "Phase C
item 0, measured".

## Parkour (Bot AI Phase C item 1)
At load the navmesh build (`NavWorld.build`, `nav/parkour.ts`) adds one-way links for the moves a player makes off the
walkable ground, so routes take them:
- **drop**: walking off a ledge onto ground below, no more than a fall that doesn't hurt (5 m at normal gravity);
- **gap**: a running jump across a gap (a metre or more of it, over ground at least a metre lower) onto ground about as
  high or up to 3 m lower, up to 5.5 m across;
- **up**: a jump up onto a ledge 0.45-2.1 m higher within a body's reach, the legs tucked up in the air (crouch while
  airborne, as players do) for the higher ones; past a plain jump's 1.2 m the jump at the wall is a mantle (docs/GUNPLAY_SPEC.md, "Mantle and vault"; 1.8 m before 2026-11-29).

Candidates come from every open edge of the navmesh (every 1.5 m), and only where the move saves a real walk: the walk
round is 2.5 times the move or more and at least 9 m, or there is none within 60 m. Best savings first, each candidate
is **played through the real movement code** (`stepMovement`) with the inputs a bot gives (`parkourInput`: face the
link's way, run, sprint for a gap, jump at the takeoff, tuck in the air), from takeoffs a little before and past the edge;
the takeoff kept is one that also works 0.15 m early and late, for the standard body from the middle, a small body from
one side and a large one from the other (a drop: the standard body once). One link for a stretch of ledge (4 m apart);
none beside a candidate that failed. A link that would lead from ground that routes back to the main area onto ground that
doesn't (a pillar with no way off) is left out. At most 160 a map (50 drops, 80 of each jump), 240 candidates played; the
links are cached per navmesh, so the next match on the map reuses them. Lifts, rope lifts included, were links already
(`liftLinks`); moves players don't have (vaults, mantles) aren't made.

**Not off the edge at a gap** (2026-12-31; `parkourMove`, `watchPadFlight`). On a draft of decks in the void, whose gap jumps come down beside jump pads, bots fell
20.9 times a match by themselves (18 matches, 8 bots; 12.1 since); three faults at a gap jump were part of it. Come to the jump in the air (a fight's hop), a bot ran on over the edge without
jumping: now it comes down first. Put down beside a jump's start by the jump before, it walked straight at the far end: now it goes back to the start (6 s at most). Come down
on a pad, it steered against the throw: now the jump counts as missed and the pad carries it (three misses shut the jump, as before). `parkour.test.ts`, "over a deep gap".

**Off a roof its parapet shuts in** (`overDrops`, 2026-12-23; map/parapets.ts): a roof nothing leads off (no ladder, stair,
plank, open edge or link) gets the drops it would have if the wall weren't there (`trapExits`' falls, traced past it),
(since 24 December 2026 also over the battlements, copings and cornices of the fronts built from boxes: gothic and
collegiate stone, desert ashlar and plaster; `roofWall`),
each a `drop` with a takeoff: run at the wall, jump as soon as the arms reach it (by body size), again if the bot slips
back, over the top (a mantle; a hop over a low ledge), let go behind it and come down there, under its canopy. Each is
played through for the three bodies at load (14 to 85 ms on the maps that have such roofs); one still before the wall 4 s
after its first jump has missed.

**Routes:** parkour links are navmesh area `PARKOUR_AREA`, which costs 1.6 times walking a metre, so a bot walks unless
the move saves a real walk; **agile** bots (flankers, the recon pair, snipers, the Arena style: `BotBrain.agile`, the
`findPath` `agile` flag) take them at walking's cost.

**Running one** (`BotBrain.parkourMove`): when its route's next leg is a link (`NavWorld.parkourAt`, the leg's corners
the link's start and end), the bot faces the link's way, runs (sprints for a gap: out of breath, it waits at the start
for its stamina), jumps at the takeoff and tucks in the air, with no shooting, scoping or stance meanwhile; the match
has it think every tick, and move in full detail, until it lands (its jump is timed to the tick). Down by the link's end
counts as made, anywhere else as missed. One it can't make (at it 4 s without going: 8 for a running jump; the clock
goes on across stuck recoveries) is given up and **switched off for everyone** for the match (`NavWorld.linkFailed`: its
navmesh polygon's flags to 0, bots plan again), and so is one missed three times (`bot-report`: links, made, missed, given
up). Links are played through with the scenario's window panes, door panels and breakable walls in the way (they join
the level only after the navmesh: a drop out through a window was made without its pane). A navmesh rebuilt mid-match
(Fort Wars' pieces) has none: playing them through would be a hitch, and over the forts' walls they took attackers off
the way to the flag. (Only the ways over a parapet stay, not played through: the roof has no other.)

**Snipers' spots others don't go to:** `NavWorld.parkourPlaces()` are the main area's places that walking and the map's
own links don't reach from the spawns, only parkour (a roof a jump gets onto). Vantage spots are looked for on them all,
on top of the spread-out samples, and a sniper spot there is worth 0.45 more (`bots/vantage.ts`; `bot-report`: spots
"only parkour reaches"). Few maps have such places: most roofs have stairs, or are higher than a jump.

**What it costs:** nothing a tick but bots on a link thinking every tick. At load, about 13 % more for the navmesh build
on ten big maps together (measured at load 11 on 4 cores; Qasr Medina, with its 280 drop candidates off flat roofs, the
most: a second or so).

## Bot hints (map data)
Map format v33 (BOT_AI_PLAN.md Phase D item 5; MapMaker overhaul Phase 4 item 3): places the map's maker marks for bots
in MapMaker (the Bot hints tool, Y). They are **map data on top of what bots work out themselves**: the computed spots
(vantage spots, parkour links) stay the default, and a map with no hints plays as before.

**What bots do with them** (Phase D item 5, `bots/hints.ts`; read once per match or per side, nothing per tick; a hint
with a `team` is that side's only, except jump links, which go into the shared navmesh for everyone):
- **sniper, camp**: vantage spots of their own (`hintSpots`, added to the match's `VantageBoard` with the computed
  ones), scored 2.6 (sniper) and 2.2 (camp) against the computed spots' 1-3, so a camper or sniper near one usually
  takes it. A computed spot of the same kind within 8 m of a hint gives way to it. Facing: the hint's, else the most
  open of eight directions. Only campers and snipers use them (the roles: "Roles").
- **staging**: a group of attackers gathers at the staging hint by its corridor (`stageHint`: within 14 m of the
  route and 40 m of the spot the team brain worked out, not nearer the objective than that spot by more than the
  hint's radius) instead of the computed one (teamBrain.ts `stageOn`).
- **choke**: a bot holding a spot near one (35 m, in sight) scans it (see "Holding a spot: the scan" below).
- **jump**: a parkour candidate before any computed one (`dropOptions` → `parkourLinks`), whatever walk it saves,
  played through the movement code like the rest: a hinted jump the movement can't make is left out (its two ends
  are taken on the navmesh within the hint checks' 1.2 m; its kind by the rise: up past a step, a running jump across
  1.5 m or more, else a drop). `parkourStats.hints` counts those given and made. Links are cached per navmesh and
  hints, so MapMaker's "What bots know" shows the hinted links too.

**The format** (`MapDocument.botHints`, `map/schema.ts` `BotHint`; absent: none; at most 256 a map):

| Field | What |
|---|---|
| `id` | a stable id (`hint_…`) |
| `kind` | `choke` (a chokepoint: a doorway, a bridge, a gap between buildings, worth holding or pushing through), `sniper` (a long-sight spot to hold), `camp` (a tucked-in spot to hold), `staging` (where a side gathers before a push), `jump` (a jump a player can make) |
| `position` | `[x, y, z]` world metres, on the ground or a floor (a jump link's start) |
| `to` | a jump link's landing `[x, y, z]`, on the ground; only jump links have it, and they always do |
| `yaw` | radians, as a spawn's (0 north, +z; `viewDirection`): the way through (choke), to watch (sniper, camp), to push (staging); absent: no particular way (jump links never have one: they run from `position` to `to`) |
| `radius` | metres, 0.5-40: how far round the spot counts (new ones: choke 4, sniper and camp 1.5, staging 6, jump 1) |
| `team` | a faction id, as a spawn's (`mapTeams`): only that team's bots use it; absent: every side's |

**Reading them** (read-only, `map/botHints.ts`, exported from the shared index): `mapBotHints(map, kind?, team?)` (a
team gets its own and every side's), `hintAt(h)` and `hintTo(h)` as `Vec3`, `BOT_HINT_SPECS` (labels, default radii,
whether the facing means something), `hintJumpReach(rise, gravity)` and `jumpTrouble(h, physics)` (the movement numbers'
verdict on a jump link). They are in the content hash: changing them changes the map.

**Checks** (warnings only; the hints are advice, bots do without): validateMap (`botHintIssues`): a spot or end outside
the map's boundary (`bothint.outside`), a jump link a player couldn't make by the movement numbers (`bothint.jump`: a
running jump at the map's gravity, the legs tucked for a ledge over the jump's own height, as parkour's jumps up; a metre's
slack for the two points; a drop that hurts with fall damage on), two of a kind and team within a metre (both ends, for
jump links: `bothint.duplicate`). The navigation validator (`validateMapNavigation`, MapMaker's and validate-map's):
a spot or end off the navmesh (`bothint.offNav`, more than 1.2 m across or 1.6 m up or down from it). Not "out of
reach": a jump link's landing is often ground only that jump gets to.

**What bots already know** (MapMaker's "What bots know", read-only): `validateMapNavigation(map, official, { computed:
true })` also returns `computed` (`ComputedBotSpots`): the vantage spots (`vantageFor` on the main area's places and the
parkour places, as the match works them out before the trips' lanes reweigh them) and the parkour links. Bots work out
no chokepoints or staging spots of their own today.

## Memory and callouts (Bot AI Phase D item 1)
Each bot keeps a small memory of its enemies (`bots/memory.ts` `EnemyMemory`, 8 entries, `BotBrain.enemies`): where
each was last seen, where shots at it came from, what it heard, and teammates' callouts, each for its skill tier's
`memorySeconds` (easy 8, normal 15, hard 25), across its lives. The dead are forgotten (checked once a second).
- **Callouts:** a bot that has someone in its sights says where (`CalloutBoard`, one per side in the director, a ring
  of 64; once every 2 s per caller and enemy at most). Teammates within their tier's `calloutRange` of the spot (easy
  25 m, normal 45, hard 60) take it into their memory at their next look about. Squad alerts (a leader's enemy, an
  order) still send squad members to look, as before.
- **What memory does:** it sends nobody anywhere (chasing and noises stay the scored choices', so objectives play as
  before). A bot holding a spot watches the freshest threat it remembers (a shot most: once its tier has turned to it,
  `shotTurnMs`); one on its way checks (pre-aims) a remembered spot within 30 m while it is within 75 degrees of the
  way it goes (not a flag carrier); a camper or sniper on its spot watches one within its view; and someone showing
  where it expected them is reacted to faster (see "Skill tiers").

## Noticing (December 2026)
The owner (2026-12-11): "if I go up stairs to a roof, the bots on the ground know I'm up there before I take any
shots." Before this, one clear ray to an enemy made the sighting (after the tier's reaction delay). Now each bot keeps
a **notice meter** per enemy (`bots/notice.ts` `NoticeMeter`, `BotBrain.notice`). The meter fills while that enemy is in
sight, and only a full meter makes the sighting count: becoming the bot's target, the reaction delay after that,
callouts and the squad's word. Out of sight it drains slowly. Every number is in `NOTICE` and `STEPS` (notice.ts) and
in each tier's `noticeRate` (profile.ts); tune there, not in the brain.

**How fast it fills** (a second): `NOTICE.base` times one factor for each of:

| Factor | Rule (NOTICE) |
|---|---|
| Distance | `closeBoost` 4 up to `close` 12 m, then (12 / d) ^ 1.5 |
| Sideways in view | 1 straight ahead, down to `edge` 0.35 at `halfView` 55°; out of view only heard (close by): `heard` 0.5 |
| Up or down | 1 within `levelBand` 10°, falling to `steep` 0.1 at `steepAt` 30° and beyond |
| How much shows | rays to head, chest and hips (one cast every `shownEvery` 12 ticks per filling enemy): share ^ 1.5, at least `shownMin` 0.15 |
| Movement | still (under 0.3 m/s) `still` 0.2; moving 1 + 0.25 a m/s up to `fastest` 1.8; in the air `air` 1.8 |
| Stance | standing 1, crouched 0.6, prone 0.35 |
| Skill tier | `noticeRate`: easy 0.7, normal 1, hard 1.4 |
| Alertness | calm 1; expected there (memory says so) `expected` 2.5; fighting, under fire or hurt within 3 s `fighting` 2; heard a shot within 5 s `heardShot` 1.5 (the highest counts) |

`base` is 3. The rooftop sim (`packages/shared/test/botNotice.test.ts`, "a rooftop over a street", seeds 1 to 3) puts
a player crouched at the street edge of a roof 7 m up, with a normal bot walking the street below it, looking the way
it walks. A still camper is noticed after 4.23, 4.23 and 5.97 s. One who starts firing at 1 s is noticed at 1.3 s on
every seed, and so is one who starts running along the edge at 1 s. That second number was about 0.3 s after the
action began. Before this work, any of the three was seen as soon as one ray reached them (then the tier's reaction time).

**At once:** within `instant` 4 m; an enemy who fired within earshot (their shot's noise within its range, the last
0.5 s) or whose shot hit or passed within 2.5 m of the bot (`gaveAway`); a vehicle, turret or machine; anyone it noticed
and has seen within its memory (`memorySeconds`). The meter drains at `decay` 0.3 a second out of sight. NPCs
(campaign, encounters, horde) keep seeing at once.

**"Huh?":** a meter past `glance` 0.4 draws a look toward where the enemy showed from a bot that isn't busy (within
100° of its way, `lookAlongPath` and the watch).

**Investigate, don't know:** a meter past `check` 0.5, not yet full, with nothing in its sights and nothing louder to go
to: the bot goes a few metres (`checkStep` 4) toward where they showed, as a noise to the scored choices. So an
objective, an order or a carrier's run still wins (`leaveCost`). It does this at most once every `checkEvery` 4 s, and
it fights only once the meter is full. A hill keeper on its goal (`OrderGoal.stand`) doesn't: it watches from there,
the glance turning its look.

**Footsteps** (`STEPS`, made by the match: `sim/match.ts` `noteSteps`, one pass over the movers, only with a living bot
in the match): sprinting and a landing after 20 ticks in the air are heard at 15 m, walking (over 1.2 m/s) at 7 m.
Crouch-walking, prone and standing are silent. A heard step turns the bot to look and fills that enemy's meter by up to
`fill` 0.45 (closer is more). It never counts as knowing.

**Where shots came from:** a noticed enemy's shot noise goes into memory as `fired` (memory weight 1.5, the spot kept
for its memory's time; a fired note upgrades a same-enemy entry within 4 m). A bot going for that spot from 15 m or more
goes the long way round, through a waypoint halfway along and 12 m off to one side (`flankVia`), off the line of
fire (not a hill keeper: it keeps to its goal). A bot with a grenade lobs one at a fresh fired spot 7 to 24 m away that is out of its sight
(`considerGrenade`).

**An airstrike has a rule of its own** (`considerAirstrike`). A kill streak gives one, so by the grenades' rule it was
always "the last one", kept for being pinned behind cover, and most bots died with it in hand. A bot now calls it in as
soon as an enemy it sees, or saw within 5 s, is 12 to 23 m off: the marker at most 14 m out, the line of bombs reaching
on to them. Not under a roof, not where a bomb would fall by a teammate (friendly fire on or off), not where the
nearest would fall on itself; it then backs off while the flare burns.

**The noticed cue** (client, `game/noticedCue.ts`; Options → HUD → Noticed cue, on by default): a small calm eye at the
screen's edge toward the one or two hostile bots whose meter on you is filling. The eye opens as the meter fills. The
host sends them only in the player's own private state (`me.nb`, in tenths, at most two; docs/MULTIPLAYER_PROTOCOL.md).
The eye eases in and out (alpha 0.3 to 0.7, 0.5 with Reduce flashing on), never blinks and has no flash. It has a
moment in the flicker check (`noticed`, flow `flashing6`).

**Darkness, quieter guns and glass** (2026-12-12; QUEUE "Later, bot perception"; switches `BOT_SWITCHES.darkness`,
`quietGuns`, `glass` in brain.ts; tests `packages/shared/test/botSenses.test.ts`):

| Sense | Rule |
|---|---|
| Darkness (`bots/light.ts` `DARK`) | how dark the spot the enemy stands on is, 0 lit to 1 black: outdoors the hour's darkness (the match's day cycle on the match tick, as the client's clock: `darkAt`, 0 by day, 1 at night); under cover (a ceiling, roof or floor above: `underCover`) at least `indoor` 0.45; less what the map's lights light (full within `lampFull` half their range, fading to their edge, times their intensity up to 1; a light that starts off stays off). The meter fills at 1 - 0.7 x darkness (`rate` 0.3 at full dark), and past `reach` 30 m / darkness (30 m at full dark, 67 m in an unlit room by day) not at all by sight. |
| Quieter guns (`notice.ts` `LOUD`, `SHOT_HEARD` 45 m) | a shot is heard over 45 m x the gun's loudness x its attachments' `heard`: the weapon's own `heard` (the Desert Carbine, suppressed, 0.45), else its gunplay family's (machine gun 1.5, precision 1.4, shotgun 1.3, marksman 1.25, battle rifle 1.2, revolver 1.15, rifle 1, SMG and machine pistol 0.9, pistol 0.85), else its category's (launchers 1.6, snipers and shotguns 1.3, special 0.8, melee 0.3). Guns that launch a projectile are heard like the rest since 2026-12-23 (one `shot` event a discharge, `Match.launchedShot`), so launchers carry 72 m; the three on mounts have a number of their own, chosen by hand: the tank's cannon and the mounted rockets 1.6 (72 m, as the explosives), the speeder's blasters 1 (45 m, as the Mounted MG). A shot from a mount's seat carries the height of what the mount stands on and its hull (`NoiseView` `floor`, `hull`; MOUNT-EAR, 2026-12-23): the bot looks for the place to go from there, not within 3 m under a roof gun up to 4 m high, and the hull between gun and ear is no wall. Before, no bot heard the tank's, the hauler's or the Armored Rover's roof guns at any distance, and the gunship's only to about 0.6 of their range (`test/mountHeard.test.ts`: every seat with a gun, from ahead and behind). A second trigger's launch keeps its own event, as before. A shot of at least `loudEnough` 0.8 gives the shooter away at once anywhere it is heard, as before; a quieter one (any suppressed gun) only within `quietInstant` 0.35 of its range, and past that, still within it, the meter fills `quietFill` 5 times as fast. |
| Glass (`notice.ts` `THROUGH_GLASS`, `PhysicsWorld.glassBetween`) | someone seen through a pane (a window, a glass block; one ray, cast with the share shown and only on maps with panes) fills the meter at `sight` 0.5. A sound (a shot, a step) heard past `wall` 0.6 of its range is checked with a ray from the bot's ear: through a wall not heard, through glass heard within `hear` 0.8 of its range. |

Measured (the test's open yard, a normal bot looking straight at a crouched, still player 20 m off): by day 1.3 s, at
night 4.9 s, at night under a lamp 1.3 s, at night 40 m off never (firing still at once). Standing, through a pane
1.7 s against 0.77 s in the open. A rifle fired behind a bot 30 m off is heard, the suppressed carbine not; a rifle
40 m off behind a pane not. In sight 25 m off, firing the rifle gives the player away at 1.3 s, the carbine (heard
over 20 m) not (as if not firing); 15 m off at night, the carbine fills the meter in 0.6 s of the first shot against
3.2 s not firing. Not modelled: weapon lights and muzzle flash (the sim doesn't know whether a beam is on; firing gives
the shooter away anyway), lights switched by logic, night-sight characters (the client's look only).

**Debug view:** over each bot, up to two partial meters ("? Name ######.... 60%").
Pictures: `docs/pictures/bots-notice-roof.jpg` (a player crouched on a roof 7 m up, `?botdebug=1`: the bot below is at
54% and on its way to check), `docs/pictures/bots-notice-eye.jpg` (two bots filling, the eyes toward each).

**Cost:** the extra rays for how much shows count in the sight budget (`SIGHT_SEARCH`/`SIGHT_TRACK`) and are cast every
12 ticks per filling enemy. Footsteps are one pass a tick over the movers. Decay is worked out when a meter is read.

**What else gives bots positions without sight** (unchanged, mode logic): Elimination's hunt after
`HUNT_AFTER_SECONDS` (sim/modes/elim.ts); co-op and Zombies/Horde goals (`coopGoal`, `holdOutGoal`, `nearestGoal`)
that head for the nearest hostile's true position. A ping's noise is credited to the pinged enemy, so the pinger's
bot teammates notice them at once, as a callout. Fireteam alerts and the director's `enemyAt` come from targets, so
noticing gates them already.

## After a kill (November 2026)
The owner (Shingle Point, Team Deathmatch, the only player among 63 bots): "I saw them all pause, crouch and look in the
same direction after I was shot down." The cause: a bot dropped a dead target on the tick it fell (`think`: not among
the living `others`) and kept its `lastKnown` spot, so every bot that had been shooting went on, within the same decision
window, to hold the angle on that spot (engage or cover with no target), to chase it, or (tactical styles) to crouch
and aim at it for a second first (`chase`'s "hold the angle"); their shots' spots in memory and `threatFrom` kept the
holders facing it after. Now (`BotBrain.targetDied`, `takeKillIn`):
- **Only for bots with nothing to keep to** (no objective or order: Team Deathmatch, free-for-all, roaming): a bot
  with an objective goes on as before. Its goal already gives each its own way to go, and going on to where the fallen
  enemy was carries attackers forward: a beat and the fallbacks there left Fort Wars' attack short of the flag on 5 of
  8 seeds, against 1 before; without them there, the same as before.
- **A beat of its own:** it takes the death in after 0.2-0.9 s (hard), about 0.3-1.0 s (normal) or 0.5-1.2 s (easy), by
  its tier's reaction time and its own seeded draw (`lossRng`, a stream of its own, so other choices stay as they were by
  seed). Until then it carries on as it was (no re-plan; a strafe goes on). Someone else in its sights ends the beat.
- **It lets the dead go:** their memory entry, the shot spots within 6 m of where they fell, `threatFrom` there and
  `lastKnown` of them; cover kept against them is given up. (A spot of someone killed by another, once a second.)
- **Then, by personality and draw:** after another enemy it knows of (memory and callouts, the freshest within 80 m:
  investigate) first; else push on (its goal, at the next decision; weight 0.25 + aggression), search on 6-16 m past
  where they fell (0.15 + pursuit persistence), regroup on the nearest teammate 8-45 m off for 4-8 s (0.1 + team
  loyalty), or hold for 1.5-4 s, keeping watch on a sector of its own (out from its teammates within 20 m, ±35°;
  0.15 + tactics). Under fire, on a vantage spot or still coming down under a canopy it does what those say.
- `fallen` (BotWorldView, from the match): whether a player has died. Its `others` hold only the living it may notice,
  so someone missing from them may be alive (in the drop plane, past a mode's awareness).
- Test `botReact.test.ts`: on Shingle Point with 47 bots, when the player 6-12 bots are shooting falls, at most 3 of
  them change state or stance on any tick (before: 4-7), at most half face where they fell 1.5 s on (before: 9-10 of 12;
  after: 0-4), and none chases or holds that spot after the beats. Seed-sensitive tests moved: the arena hunt (match.test)
  now counts kills over seeds 7, 8 and 12 (seeds 1-12 × 3 profiles: 80 kills before, 79 after; seed 7 alone 4 → 1),
  the air drop (airplane.test) seed 2 (seed 1's third bot steered onto the yard's wall top after the others' knife
  fight; 2-8 land on the floor before and after).

## Holding a spot: the scan (Bot AI Phase D item 2)
On top of "Standing still"'s keeping watch (shifting between places round the spot, crouching, the glance over the
shoulder), a bot holding a spot with nothing to look at scans: the way it watches, then chokepoint hints near it, then
the two most open of eight ways (rays at eye height, once per place it stands; each angle at least 50 degrees from the
others), one at a time, dwelling on each for its tier's `scanDwell` (easy 3.2 s, normal 2.4, hard 1.6; ±25 %) with a
small sway. Where the way it watches is blocked within 2.5 m (a wall's corner beside it), it **peeks**: a step of
1.2 m to the side from which it is open, for one dwell in three, then back.

## Skill tiers (Bot AI Phase D item 3)
Easy, normal and hard differ in more than aim error (`BotDifficulty`, profile.ts; normal plays much as before):

| | easy | normal | hard |
|---|---|---|---|
| reaction (as before) | 650 ms | 380 ms | 220 ms |
| a fresh contact (nobody it knew of) slower by up to | 40 % | 25 % | 15 % |
| someone showing outside its view | +60 % | +25 % | +10 % |
| someone showing where it expected them (a spot at least 1 s old) | - | -25 % | -45 % |
| memory | 8 s | 15 s | 25 s |
| callouts reach it from | 25 m | 45 m | 60 m |
| turns to an unseen shooter's rounds after | 700 ms | 350 ms | 150 ms |
| noise on its scored choices | ±0.35 | ±0.08 | none |
| dwells on each angle when holding | 3.2 s | 2.4 s | 1.6 s |

The noise on scored choices (choices.ts; MARGIN is 0.25) has an easy bot now and then do the second-best thing (chase
a noise instead of its goal, keep to cover a moment longer); a carrier's run home is never noisy. These draw from a
random stream of their own (`skillRng`), so the bot's other choices stay as they were by seed.

## Moving like people (BOT_AI_PLAN.md "Human-like movement", step 1, November 2026)
Owner, 2026-11-28: "the bots … are very 'robotic' with their movements". Step 1 is shared by every bot and every NPC
that thinks with the brain; Hard keeps its deadliness.

- **Turning** (`bots/turn.ts`, `TurnController`): a spring-damper on yaw and pitch, with each tier's peak speed and
  acceleration (`BotDifficulty.turn`: easy 5 rad/s and 40 rad/s², normal 10 and 100, hard 15 and 190), in place of
  the constant-rate clamp (3/6/9 rad/s). A look speeds up, eases in, and a big flick (over 0.5 rad) lands a little past
  and comes back (`flickZeta`); pitch is slower than yaw (`pitchScale` 0.65); each bot's peak and acceleration vary by
  ±10 % and a fast turn wavers a little (`noise`). The spring is fed the target's own turn rate, so tracking a target
  crossing the view doesn't fall behind. Asked to look more than once in a tick, the last ask wins (each starts from
  where the tick began: the old clamp turned twice, 18 rad/s, when the brain aimed and then faced its sprint). It
  drives the aim, scans, glances and sprint facing. A bot thinking every few ticks (big matches coast the ones out of
  a fight) turns for the ticks since its last think (up to 4).
- **Two-phase aim** (`aim.ts`): the flick onto a new target lands off by `acquireRad`, held ~0.1 s (`flickSeconds`),
  then a correction takes it out (`correctSeconds`, default a third of `settleSeconds`; Hard 0.1 s); the wander rides on
  top. The aim point is spread over the hit shape (`pointSpread`: across the body and up and down the torso, or the
  head), re-drawn with each chest-or-head pick. Hard loses a little tracking when a target reverses after a steady run
  (`reversalLoss` 0.03 s of its crossing speed, decaying over 0.15 s). These draw from a stream of their own.
- **Routes** (`BotBrain.roundCorner`): within 1.5 m of a level corner it heads for a point that far along the next leg,
  0.6 m out on the outside of the turn, where the straight way there stays on the navmesh (`NavWorld.walkable`, a
  Detour raycast; half as far, else the corner itself; checked once per corner and every 8 ticks), so the turn is a
  curve, not a pivot on the corner's point (`BOT_SWITCHES.roundCorners`; `cornersRounded` counts them). The look goes
  on round a corner within 3 m of it, into the opening. It eases into a stop (full pace until 1 m out, 60 % at the
  spot; not after something that moves, nor on a walk already slow: keeping watch, edging round a corner) and slows
  into a sharp turn (up to 30 %).
- **Pace**: the situation's moveScale, the route's pace and the bot's own (95-100 %) are eased (0.3 s up, 0.12 s
  down) rather than stepped, out of a fight; in a fight, under fire, in cover or retreating it moves as it means to at
  once. Out of a stop (out of a fight) it builds up speed over about 0.3 s. Backing off never steps off a ledge
  (navmesh ground 1.6 m that way, looked for again every 12 ticks; none either side: straight back, else it holds). A sprint starts facing within 0.5 rad of its way and is kept through turns up to
  0.9 rad. Backing off in a fight goes back and 0.45 rad aside, to the side with something to get behind (two rays,
  chosen as the back-off starts).
- **Glances** (`BotBrain.glanceAt`): the look dwells on the way it goes or watches, and every few seconds (by its own
  draw) goes to something real for 0.4-1.2 s: a noise it heard, a remembered enemy, the more open of two ways beside it
  (a doorway, a side street: two rays at a new glance), or a small shift of the eyes; then back. Between glances the eyes still shift a little (up to 0.16 rad every
  half second or so; without it the dwells alone took the scorecard's frozen time from 0.4 to 2.3 %, limit 2 %). It replaces the sine
  sweeps of the route look, keeping watch, a vantage spot and the lift wait; a chase that found nobody looks round in
  dwells (0.35 s each) instead of a sine sweep.
- **Its own time**: periodic things (crouching while keeping watch, a camper's side step, the lift's look back, the
  oil slicker's igniter, the empty gun's punch, the step aside off a blocked shot) run on a per-bot seeded phase and
  beat instead of its slot. Perception and decision staggers stay on the slot (they spread the work).

Measured (`BOT_TTK=1 BOT_TTK_SEEDS=32 npx vitest run packages/shared/test/botMoveBench.test.ts`: a Hard bot starting
60-150 degrees off a player strafing at walking pace, 256 engagements a case; time to deal 100 damage, hits by damage):

| Hard | before: mean (median) TTK, hit rate | after |
|---|---|---|
| rifle 15 m | 2.28 s (2.05), 47.6 % | 2.16 s (1.93), 50.6 % |
| SMG 9 m | 1.75 s (1.52), 41.3 % | 1.80 s (1.62), 41.3 % |
| pistol 8 m | 2.56 s (2.20), 46.1 % | 2.60 s (2.17), 46.0 % |
| rifle 22 m | 3.15 s (2.97), 35.2 % | 3.08 s (2.87), 36.6 % |

To hold it, Hard's settled wander went from 0.028 to 0.027 rad and its correction is quicker (0.1 s). Normal and easy
were left as they came out (a little slower at the longest range).

## How bots feel (core-feel review, December 2026)

The core-feel review (docs/core-feel/2026-12-11-review.md, section 4) measured bot-against-bot matches and found three
things a player notices. Each is measured with `tools/bots/feel.ts` (below, "Measuring"), same seeds before and after:
St. Jasper's (`st_johns`) Team Deathmatch with 32 bots (seed 7; four seeds 7-10 where a number is noisy), its Capture
the Flag with 32 (seed 42), Atomic Court 4 v 4 (seed 3), 3 minutes each, Normal.

### Running between fights (B1)

Bots strolled: out of a fight they sprinted 1-4 % of the time in Team Deathmatch (a player sprints at 7.8 m/s; they
averaged 3.9). Only a far chase, a retreat, the dash to cover and an objective push asked for sprint. Now a bot on its
way with nobody about (roaming, to its squad's goal, to a pickup, catching up with its leader, on a long way to its
vantage spot) runs the long open legs (`BotBrain.travelRun`, the constants in `RUN`):

- **A long open leg**: 8 m or more of its way nearly straight (corners that turn under 0.45 rad count as the same leg;
  stairs and drops end it) starts a run; with under 3 m of the leg left it walks on, so it arrives at a corner, a
  doorway or its goal at a walk, looking. The corner and doorway checks go first: a corner it is pieing, or a room it
  is clearing, is walked.
- **No recent contact**: not for 2.5 to 7 s (by the bot) after it last had a target, was shot at or was hurt; not with
  a noise under 6 s old to go to or come from (investigating is walked, noticing's short checks included); not with an
  enemy half noticed (notice.ts); not within 30 m of a spot it remembers an enemy at or last saw one.
- **Stamina**: read from the sim (`SPRINT`, `SLIDE`), nothing hard-coded. It starts a run with 0.75 to 0.95 of the bar
  and stops with a reserve above the most a fresh sprint or a slide needs (0.03 to 0.25 over
  `max(SPRINT.restart, SLIDE.cost)`), so the dash to cover is still there and it never runs itself out of breath.
  Stamina comes back only at a walk, so a bot runs in spells.
- **Each its own**: how keen it is (`runKeen`: aggression; berserkers, arena and reckless characters more; methodical
  ones, snipers and cowards less; and a draw of its own, a stream of its own so nothing else changes) sets the quiet
  time, the stamina it starts with and the reserve: a side doesn't break into a run together.
- **Not up a teammate's back**: with a teammate within 8 m ahead on its way it walks (they would queue at the next
  doorway); slowed for its squad (a leader waiting for stragglers, a member ahead of its leader) it walks; running
  into something (under half a walk's pace for a third of a second) it walks for 3 s.
- A running bot faces its way, as any sprint does (no glances to the side while it runs), and its steps carry further
  (notice.ts `STEPS`): the same trade a player makes. No slides between fights (the slide into cover stays).

Before and after (out of a fight: no target; stops and stuck recoveries a bot-minute):

| | sprint share | mean speed | stops | stuck |
|---|---|---|---|---|
| St. Jasper's TDM 32, seeds 7-10 | 1 % → 15 % | 3.9 → 4.4 m/s | 13.3 → 11.3 | 0.48 → 0.43 |
| St. Jasper's TDM 32, seed 7 | 1 % → 17 % | 4.0 → 4.5 m/s | 9.3 → 9.6 | 0.36 → 0.58 |
| St. Jasper's CTF 32, seed 42 | 36 % → 40 % | 5.4 → 5.7 m/s | 4.3 → 3.8 | 0.55 → 0.46 |
| Atomic Court 4 v 4, seeds 4-8 | 4 % → 7 % | 3.7 → 3.8 m/s | 12.2 → 12.7 | 0.68 → 0.63 |

One seed's stuck count swings by half either way (a match plays out differently after any change); over the seeds it
did not rise. Kills a minute rose in Team Deathmatch (15.2 → 19.9 over the four seeds): sides meet sooner.

The share is under the review's hoped-for 30-50 %: about 43 % of a bot's time out of a fight is on legs it may run at
all (the rest is at a post, investigating, at corners, in cover, in single file or slowed for its squad), and the
sim's stamina (0.22 a second out, 0.3 back after 0.8 s) lets even an open road be run a little over half the time. A
longer sprint (lane B's stamina change) lifts it by itself: the brain reads the sim's numbers.

### Holding a target (B2)

Bots lost and found the same target about twice a second: on Atomic Court a target was held 0.4 s at the median. Sight
is one line from eye to eye, looked along every few ticks (8 on Normal); one blocked look dropped the target, its
reaction and, at the next decision, the bot's state. Now:

- **A contact is held through a moment out of sight** (`HOLD_SECONDS`, 0.5 to 0.8 s by the bot's own draw): an enemy
  it was tracking stays tracked (its sighting and its reaction kept) for that long after the last look that saw them.
  If it was the target and nobody else is in sight, it stays the target (`BotBrain.holdTarget`), so the state (engage,
  cover, retreat), the cover and the spacing carry on. Someone else in sight is fought instead, as before. Not from a
  seat, and not for a target in a vehicle or a machine.
- **Nothing follows them through a wall.** Held out of sight, the target the brain works with is a copy of them as
  last seen with its place frozen at the last sighting (`unseen`); nothing after perception reads where they are. The
  aim model takes in no positions (`aim.track(null)`), the gun stays on where they were, and it **holds its fire**. No
  cover is searched against a target out of sight (where they show again is what it has to cover).
- **Back in sight, a beat before it fires again** (`RESIGHT`, 0.75 of its reaction: about 0.3 s on Normal, counted from
  the look that sees them). Its state and its look are on them at once; only the trigger waits. A break in sight
  therefore costs about what it did (a new sighting of someone known took the whole reaction), and the first sighting's
  reaction is not shortened at all.
- **A second sight line, to the chest** (`CHEST_SHARE`, 0.7 of the eye's height), cast only when the eye's line is
  blocked and only at an enemy already tracked: a head behind a beam or a branch isn't a person gone. It never makes a
  contact (that still needs the eye's line and the noticing meter), and it costs a ray only then.
- Smoke and bushes hide as before: a target a cloud closes over, or who steps into a bush out of tracking range, is
  held that moment (looked at where they were, not fired at) and let go. Noticing (notice.ts) is untouched: a contact
  still starts with a full meter.

Before and after (after B1, same seeds). "Refinds": the same target again within 3 s of losing it. "Flips": a state
left and come back to within a second, all kinds; "out of sight" counts the ones between fighting and
chasing/holding the objective, which is the flicker. First shot by the real eye-to-eye line, measured from outside
(`byRealLine`): after a first sight, and after a sight line that broke and came back.

| | hold median | refinds | flips (out of sight) | first shot, first sight | first shot, seen again | hit rate | kills/min |
|---|---|---|---|---|---|---|---|
| Atomic Court 4 v 4, seed 3 | 0.40 → 0.82 s | 198 → 74 | 269 → 193 (156 → 68) | 0.30 → 0.30 s | 0.35 → 0.35 s | 29.3 → 31.9 % | 17.0 → 18.0 |
| Atomic Court 4 v 4, seeds 4-8 | 0.40 → 0.84 s | 173 → 70 | 247 → 159 (130 → 53) | | | 34.6 → 32.9 % | 15.3 → 15.2 |
| St. Jasper's CTF 32, seed 42 | 0.53 → 0.93 s | 257 → 97 | 858 → 744 (444 → 312) | 0.38 → 0.35 s | 0.52 → 0.40 s | 17.2 → 16.3 % | 49.3 → 50.3 |
| St. Jasper's TDM 32, seed 7 | 0.40 → 0.93 s | 165 → 34 | 326 → 169 (156 → 55) | 0.35 → 0.38 s | 0.42 → 0.37 s | 22.3 → 22.5 % | 23.7 → 14.7 |

Refinds fell by 60-80 %. Flips fell by less than the half hoped for (13-48 % in all, 30-65 % of the out-of-sight
ones): what is left is mostly a target really gone for longer than the hold and found again inside a second (454
fights in the CTF match ended with the target lost; 80 changes of state were a new target not yet reacted to), and
cover taken and left. With `RESIGHT` at 0.5 the seen-again shot came 25-30 % sooner (0.25 s on Atomic Court); at 0 (the
reaction simply kept) twice as fast (0.17 s): 0.75 keeps a re-peek about as it was. One seed's Team Deathmatch
kills swing by a third either way (four seeds before any of this: 10 to 20 a minute).

In big matches a holding bot steers between its thoughts like one with its target in sight (BotBrain.steer: the look
on where they were, the move carried on, no fire): without it the clumped 48 v 48 cost 6-8 % more CPU a tick than
before (clumpPerf.test.ts x1.27-1.38 against x1.22-1.29; with it x1.24-1.29, and the bots' clumped thinking over seeds
41-47 costs what it did before: 10.5 ms summed against 10.2).

### Long shots (B4)

On St. Jasper's a quarter to a third of all rounds were fired at 35-60 m, where they hit 6-9 %: only a sniper on its
spot checked its gun's reach (sniper.ts `goodShot`); everyone else burst-fired at whatever they could see. Now every
bullet gun has a reach (`weaponBands.ts` `fireReach`, `[reach, far]`), and the trigger (`AimModel.trigger`) keeps to it:

- **Up to its reach**: as before (bursts, taps, sprays up close). The reach is the hand-set `botRange`'s far end, where
  the gun's fights are meant to happen (rifle 35 m, SMG 18, pistol 25, shotgun 9); a scoped gun's is its measured band's
  far end when that is further (marksman rifle 137 m, sniper rifle 150).
- **Past its reach, up to its far end**: single aimed shots. One round when its aim has settled to within 2.5 times
  the target's half-width (or it has tracked them 1.5 times its settling time: 0.9 s on Normal), then its tier's tap
  time plus 0.1-0.35 s before the next (`LONG_SHOTS`).
- **Past its far end** (`FAR_SHOTS.k` 1.75 times the reach, or the measured band's far end if that is further: rifle
  67 m, SMG 31, pistol 44, shotgun 16): it holds its fire, unless it was shot at or hit in the last 2 s; then it answers with the
  same single shots.
- Not for launchers and anything that throws a projectile, melee, spin-up and charge weapons, planted shields, mounted
  guns, or covering fire at a spot (suppression is sprayed on purpose: `AimSolution.spray`).
- Closing in and cover were there already and are unchanged: a bot further out than its preferred range (which is
  inside its reach) closes in, and at range it looks for cover by its tactical sense. (Closing in at full pace past
  the reach was tried and dropped: no gain measured.)

Before and after (after B1 and B2; St. Jasper's, Team Deathmatch seeds 7-10 and Capture the Flag seeds 42-44):

| | rounds past 35 m | hit rate 35-60 m | hit rate 20-35 m | hit rate, all | rounds a match | kills/min | stuck |
|---|---|---|---|---|---|---|---|
| TDM 32, four seeds | 27 % → 13 % | 8.6 → 13.5 % | 18.7 → 16.4 % | 22.4 → 23.2 % | 1824 → 1786 | 21.4 → 21.6 | 0.50 → 0.59 |
| CTF 32, three seeds | 33 % → 15 % | 8.7 → 13.3 % | 15.1 → 15.6 % | 17.7 → 20.6 % | 5325 → 4273 | 50.0 → 46.9 | 0.55 → 0.65 |

Kills a minute held in Team Deathmatch and fell 6 % in Capture the Flag (the limit asked for was 10 %). A first try
(shots only once settled to 1.5 half-widths or tracked 2.5 settling times, 0.25-0.6 s apart) cut the long rounds to 7 %
but cost 12 % of Team Deathmatch's kills. Atomic Court has almost no fire past 35 m (3 % of rounds before) and plays
as it did. Stuck recoveries read a little higher over these seven matches (one seed's count swings by 0.2).

### Going for an objective (after B1, B2 and B4)

A bot going for an objective (`BotOrderGoal.push`: a flag attacker, a carrier, a squad on an order) neither runs
between fights nor holds a target out of sight: its sprint is the push's own rule, and it carries on as soon as nobody
is in sight (`BotBrain.onPush`, set at each full thought). With both, objective play fell. Bunker Cross, Capture the
Flag 4 v 4, five minutes, seeds 1-42, flags taken / captures / matches with a capture:

| Build | taken | captures | with a capture |
|---|---|---|---|
| before the fixes (bot-notice) | 195 | 62 | 33 |
| B1 + B2 + B4, everyone alike | 151 | 54 | 31 |
| ... running off for everyone / for objective runners only / for the others only | 170 / 163 / 150 | 52 / 58 / 59 | |
| ... holding off for everyone / for objective runners only / for the others only | 175 / 160 / 152 | 54 / 56 / 51 | |
| ... long shots off | 155 | 52 | |
| objective runners neither run nor hold (now) | 195 | 59 | 30 |

(One build's total over 42 matches moves by about 15 by chance.) So it was the runners' running and holding, each for
about half, not the long shots. Why holding costs them was not pinned down further: letting a holding runner keep
its sprint toward the goal instead (and hold) gave 159. (modes.test.ts's bot-only flag match has since become twelve
matches counted together: a take in at least 10, a capture in at least 7.)

The price, St. Jasper's Capture the Flag 32, seeds 42-44 (most of its bots are objective runners): targets lost and
found again 79 a match with everyone holding, 219 now (about 257 before B2 on seed 42), state changes back within a
second 673 to 778, median hold 0.95 to 0.66 s; stuck 0.65 to 0.50 a bot-minute, kills 46.9 to 47.0 a minute, rounds
past 35 m 15 % both. Team Deathmatch has no such goals: its matches are tick for tick the same.

### With fix 9 and noticing underneath (2026-12-12)

Since these were built, main gained the bot review's fixes (docs/bots/2026-12-11-fixes3.md: fix 4 pickup claims, 5
snipers, 9 `engageKeep`, 10 reading the fight) and this branch sits on lane A's noticing (notice.ts). Fix 9 is this
section's B2 for a bot with an order goal: it keeps the bot's state through a short loss of its target. So each change
here has a switch (`BOT_SWITCHES.travelRun`, `holdTarget`, `longShots`, all on; `BOT_OFF=` in `tools/bots/feel.ts` and
bot-report), and they were measured against each other on the same seeds. With all three off a match plays as lane
A's branch alone does (the same figures in an Atomic Court match and in twelve Bunker Cross flag matches). Means over
seeds, three off → all on:

| | sprint share | hold median | lost and found again | rounds past 35 m | kills/min |
|---|---|---|---|---|---|
| Atomic Court TDM 16, seeds 1-5 | | 0.37 → 0.80 s | 222 → 68 | 5 % → 2 % | 29.8 → 32.2 |
| St. Jasper's TDM 32, seeds 1-3 | 4 % → 15 % | 0.53 → 0.93 s | 186 → 81 | 27 % → 12 % | 25.2 → 23.2 |
| St. Jasper's CTF 32, seeds 1-3 | | | 193 → 204 | 37 % → 15 % | 43.3 → 41.7 |

- **In Team Deathmatch the held target does the work**: fix 9 does not apply there (no order goals), and with
  `holdTarget` off the figures fall back (Atomic Court: hold 0.40 s, 237 lost and found).
- **In Capture the Flag fix 9 does it**: fights left for a moment and rejoined (engage to hold and back) are about 40
  a match with fix 9 and over 300 without, whatever `holdTarget` is; most bots there are objective runners, which
  neither run nor hold by this section's own rule ("Going for an objective"). The two complement each other and
  neither undoes the other. Long shots still halve the rounds past 35 m there.
- **A bot hit while it has no target** finds one as fast as before. St. Jasper's CTF 32, seeds 1-11: slow answers (over
  2 s) 12.1 a match with the three off and 12.5 with them on (21 % and 24 % of 58 and 52 such hits a match); the
  median over the matches reads 0.62 against 0.73 s because the quick cases (a target lost for a blink and found
  again) are fewer, and one match's median swings from 0.3 to 1.5 s. (Three seeds alone read 0.50 against 0.97 s.)
- Bunker Cross flag matches, 4 v 4, five minutes, seeds 1-24: a capture in 20 matches with the three off, 19 with them
  on, 18 with fix 9 off; flags taken 114, 115 and 108.

## Bot debug view (Bot AI Phase D item 4)
`?botdebug=1` on the page's address, in a match that runs in this browser (offline, MapMaker TEST, Host game: the
LocalTransport; not a guest's or a dedicated server's, and not while a friend plays in the hosted match: it shows
every bot through walls). Four times a second the match sends a frame (`Match.botDebugFrame`, `bots/debugView.ts`;
nothing runs while it is off), and the page (`game/botDebugView.ts`) draws:
- each bot's route in its team's colour, a thin line on to its goal, its remembered enemy spots (orange posts) and
  its scan's angles (cyan);
- every failed route search of the match (the latest 200): a red cross where it was going, a dark red line from where
  it asked;
- over each bot, its name, state and what it did on its last think (`BotBrain.doing`), the distance to its goal, and
  "stopped:" and why when it meant to stand or couldn't move;
- a panel: every bot's team, role, skill, state, what it did, its scored choice and top three scores, why it stopped,
  its failed searches and stuck count.

## Ground that goes (Bot AI Phase C item 2)
The navmesh is fixed for the match and has breakable props and free blocks that crumble, break, hide or show, and
movers' blocks, as they start (a mover's at its first point). Doors and walls that block paths were openings already
(flag bits routes keep out of when shut). Now the ground bots stand on that can go is too: the tops of breakable props,
of free blocks and of movers' blocks that aren't lifts (`Scenario.surfaces`: bridges, trapdoors, crumbling floors,
drawbridges) are tracked too, and a few times a second the match tells the navmesh which are gone now
(`Scenario.surfacesGone`: broken, crumbled, hidden, a mover away from its first point; `NavWorld.setGone`). Every route
search keeps off gone ground, and a bot whose route was planned before plans again. When the ground comes back, so do
the routes.

**One bit for all of it (December 2026).** The navmesh's polygon flags are 16 bits (Detour): bit 0 walkable, bits
1–14 openings (one each, since each is shut or open per team: `Scenario.openingsShut`), bit 15 `LIFT_FLAG`. Before,
surfaces took one bit each after the openings, 14 in all with them, and the rest went untracked: Sky Islands has 28
surfaces (its west bridge got none) and its bots' routes went on over the fallen slabs. Now gone ground is one bit
shared by every surface, whatever their number: the first bit the map's openings leave free (`NavWorld.goneFlag`).
`setGone` counts, per polygon, the gone surfaces under it and sets the bit while any is. A polygon is a surface's if
its middle is over the surface's top, or if all its corners are over surfaces (Recast merges a bridge's slabs into
polygons longer than one slab, whose middles may be over none: such a polygon goes when any slab under it does). A map
with 14 or more openings that aren't windows has no bit free: its doors and boards keep all 14 and its gone ground stays
untracked, exactly as before (Ironhold Prison and Neon Galleria; QUEUE GR-B2; `navGone.test.ts` pins Neon Galleria).
Where the 14th is a window's, it gives its bit to gone ground (GLASS-BOT-STICK, `Scenario.places`): nobody walks under a
window, so its bit kept no route out of anything, but without the other, bots walked up to a secret bookcase that had slid
shut (first point open, a sill that slides with it) once a map had 14 panes (docs/bots/2026-12-30-glass-bot-stick.md). A route that starts or ends on a gone polygon starts from
the nearest one that hasn't gone within 0.6 m (Recast merged each end slab with the strip of island at its foot, so a
bot at the island's edge stood on gone ground), and only with none (a bot riding a button-called lift) does that search
let gone ground in.
**Not standing on it (December 2026).** Routes keeping off ground that has gone left the ground about to go: on Sky
Islands, after the change above, 210 of 483 falls in four 8-minute TDMs were a bridge's slab going under a bot that stood
on it (207 standing still: fighting 89, no route 98). A floor that gives way when stepped on (a crumbling floor or a
trapdoor with a step trigger) goes a set time after the first foot (0.9 s on Sky Islands' bridges), so a bot no longer
stands on one: the match hands bots the ones standing and when each goes once stepped on (`Scenario.giveWayFloors`,
`BotWorldView.giveWay`), and `BotBrain.offGiveWay` crosses one on its route at full pace for at most 0.45 s (and only
while it has longer than that left), else steps off by the nearest way (`stepOffTo`): sound ground first (a few
metres round, on the ground and walked to straight), or with a way it means to go the way on, slab by slab across a
bridge of them, never onto one that is already going. Off one, it doesn't step onto one that is going: it waits, and
the route then keeps off where it was. Same four matches: falls with the slab going under the bot 210 -> 31, all falls
483 -> 278 (`tools/bots/walkoffs.ts sky_islands --dump`; `botGiveWay.test.ts`). Maps without such floors are as before.

**A crumbling floor or trapdoor has polygons of its own (24 December 2026).** Recast makes one region of ground that joins
up, so a bridge of short planks came out as one strip whose middle was over none of the crumbling ones: no polygon was
theirs to mark, routes went on over the gap, and bots stood before it until the plank was back (about 35 floors on eight
maps). The build now gives each such floor an area of its own while the regions are made (`floorsThatGo` in sim/mapNav.ts,
`goes` in nav/solo.ts), out of four, never one a floor it touches has. In the end it is walkable ground like any other, low
where the ceiling is low (`LOW_AREA`), and marked along its whole slope where it is tilted. When it goes, only its own
polygons go (`Aabb.apart`), not those of the trapdoor beside it. The navmesh, and the key it is kept under, change only on
maps that have such floors. Tests: `navGoneStrip.test.ts`, with every shipped map in it: a new map whose floors melt
together fails it. Numbers: docs/bots/2026-12-24-bridge-wait.md.

**Not stepping into the hole (December 2026).** Of those 278, 121 were onto ground already gone, most of them at a
bridge's end in a fight (59) or backing off (38): the route keeps off a gone slab, but a fight's steps, backing off and
a nudge don't follow a route, and the navmesh query backing off asked for ground (`groundAlong`) still has ground
there. The match now also hands bots the floors that give way that are gone (`Scenario.holeFloors`,
`BotWorldView.holes`): a step toward one (0.6 and 1.1 m ahead, within 0.3 m of its edge for a body's width, with
nothing a metre under it) is held that tick, a strafe turning round (`BotBrain.holeAhead`, after the move is smoothed,
beside the Gravity Inverter check); backing off counts a hole as no ground; and a step off a slab that's going picks
a spot whose straight way crosses no hole. Same four matches: falls onto ground already gone 121 -> 13, all falls
278 -> 119, kills a bot up on each seed; the scorecard holds. Going along the hole's edge instead of holding was
tried: it took bots off a bridge's sides (229 falls). Bots stuck (no progress in a window) rose 266 -> 359, mostly at
one spot that had them before (west island near (-35, 5), by its trapdoors: 106 -> 148, bots living longer to get
there); near holes 78 -> 90. `botOpenHoles.test.ts`: the first two minutes of seed 1, falls into a gone slab's gap
11 -> 1.
A breakable crate or wall that opens a way when it breaks doesn't open a route (the navmesh has no ground under it):
that needs the navmesh rebuilt there (a tiled navmesh: not done). The same goes for MapMaker's breakable walls (format
v54, BUILDING_KIT.md "Breakable walls"): they stay in the navmesh, so bots route as if the wall stood, though they see
and shoot through the hole.

## Parked vehicles, wrecks and turrets in the way (Bot AI Phase C, moving obstacles)
The navmesh is built once, without mounts (vehicles move), so a route can run straight through a parked vehicle, a
wreck or a turret. Before, a bot walked into the hull until it was judged stuck three times, then stepped 3-5 m aside
(`planSidestep`): six seconds or more against a parked jeep or a landed dropship. Now a bot on foot looks along the
next 7 m of its way every few ticks (`BotBrain.pastHulls`, `bots/hulls.ts hullDetour`) for a hull standing still
(`stillHull`: a turret or sentry, a vehicle slower than 1 m/s, a wreck while it lasts; `MountView.wreck`) and heads for
the corner of the hull that makes the shorter way round, 0.95 m off its sides, then on along its route. It keeps to the
side it chose for that hull (the other must be 1.5 m shorter), and every leg of the way round is checked for walls and
ground (`walkClear`, the navmesh under the corner), so a vehicle parked against a wall is gone round by its open end.
When the route's own corner lies under the hull (a vehicle left in a passage), it goes round to the route's first corner
beyond it, and straight on there once it is in sight (`insideHull`, `cornerBeyond`). Not for the mount it is getting
into, nor for a goal under a hull. The match hands every bot on foot the hulls (`BotWorldView.hulls`), even a flag
carrier, whose `mounts` are left out. When no way round is clear (a hull plugging a passage), the stuck recovery is as
before. `bot-report` prints hulls walked round and stuck recoveries within a metre of a still hull; `BOT_OFF=hulls`
plays without it. Measured: BOT_AI_PLAN.md, "Phase C, measured".

**A place it jams at again and again, and standing on top of things (2026-12-24, JAM-SPOTS).** Two rules in the stuck
recovery, for what the navmesh doesn't know of:
- *Closed to that bot for half a minute* (`closePlace`, `pastJams`): stuck three times in ten seconds within 4 m, outside
  a fight, it closes the place just ahead on its way (1.1 m, or the ground of the still hull that stands there: `hullDiscs`) to
  itself alone for 30 s. A route that crosses it is planned round it (`NavWorld.findPathClear`); with no other way it keeps
  the old one and the place is open again. Never where it is going (the hill, a flag, the bomb). Iron Tide: a wrecked or
  parked tank plugs a passage, and the way round is 103 m instead of 19.
- *Down first* (`planStepDown`): stuck on top of a thing (0.7 m or more over the floor its route is on), it steps down to
  that floor beside it: a spot within 2.2 m where a body of its size fits, reached clear over the top, not deep in water
  (`BotWorldView.deepAt`), not a hole or a drop that hurts, with a way on from there. Undergate Transit's generator, 0.8 m
  before a doorway: a large body hopped on it for minutes, its head against the lintel.
`botJamSpots.test.ts`; the places one by one: docs/bots/2026-12-24-jam-spots.md.

**Cover beside a parked hull (December 2026).** Sky Islands' worst stuck spot was beside the skyfighter parked on its west
island (-34.5, 6.8): bots in a fight took cover behind it, and cover behind a hull was mostly under it (findCover takes
any navmesh point, and the navmesh doesn't know of mounts), and on the way to a spot beside it they walked into its
side and pushed there. Three faults, all fixed: findCover leaves out a spot on a still hull's footprint
(`CoverQuery.blocked`, `BotBrain.inHull`; the footprint itself, not a body's radius round it, so the spot behind a
turret where its gunner stands is still cover and a bot taking it gets in); hullDetour no longer leaves a hull out when
the goal is within a corner's reach of it (the straight way there can still cut through it); and from a body standing
within TOUCH of its side, the legs from where it stands are tested against half that margin (before, each started
inside the margin, counted as blocked, and the answer was "no way round"). Measured with `tools/bots/stuckSpots.ts
sky_islands` (stuck events by 4 m square, with what the bot was after and the hulls near it), 8-minute TDMs: seeds 1-4
298 → 144 stuck events (stuck loops 29 → 12), seeds 5-8 431 → 208 (43 → 16); the squares beside the skyfighter 266 →
about 110 on seeds 5-8. Still open: its west end's square, 92 on seeds 5-8 (84 before), mostly bots in a fight closing on cover at its side
within a metre or two (moving under 0.6 m a second, so counted as stuck); counting a goal that near its side as not
under it made it worse (212 on seeds 1-4), so it stays. Test: botParkedHull.test.ts (3 minutes of seed 1: 23 stuck
events beside the skyfighter before, 3 now), botHulls.test.ts.

**Cover beside a vehicle (2026-12-24, HULL-COVER).** A cover spot closer to a vehicle or wreck than a body is wide counts
as under it (`inHull`, `HULL_TOUCH`): for such a spot `hullDetour` left the hull out, so a bot on its other side walked
straight at it. Sky Islands' parked skyfighter, 24 three-minute matches: stuck against the hull 78 → 11 times, beside it
185 → 95, anywhere 349 → 260. Turrets keep their spots (a gunner stands there). Test: `botParkedHull.test.ts`.

## Crowds (Bot AI Phase C item 3)
Bodies don't block each other in this game (the movement code ignores other players), so crowds never jam: bots pass
through each other. They did so head-on in doorways, tunnels and on stairs. Now a travelling bot with a teammate within
4 m ahead coming the other way (facing it) steers to its right, as both do (`BotBrain.separate`, on the allies' grid in
big matches), so they pass side by side. And a bot strafing in a fight is no longer judged stuck when its runs reverse in
the same second (they reverse by themselves when something stops them: the stuck recovery only threw away its cover and
route).

## Low roofs and large bodies (Bot AI Phase C follow-up, part 2)
The navmesh is built for the standard 1.8 m body. Ground with less headroom than a large body (2.12 m) stands in, and
a large body's radius round it, is marked `LOW_AREA` (`nav/solo.ts`). A large body's route search (`NavWorld.findPath`
`tall`) prices it at `LOW_ROOF_COST` = 4 a metre (`nav/index.ts`; the owner's moderate price, 2026-11-08; it was
1,000, any way round, in 0.9.0). So a large bot goes round a low stretch when the way round costs less than four times
its length, and crouches through it otherwise; a route that goes under (or starts or ends there) turns on its duck
(`BotBrain.lowRoute`, `mustDuck`). Small and standard bodies route as before. `bot-report` prints stuck recoveries by
body size, ducking, and tall routes under a low roof. Measured: BOT_AI_PLAN.md, "Part 2" and "The moderate price".

## Deep water (WATER-SHORTCUT)
The floor under deep water is on the navmesh like any other, and it used to cost a route nothing: bots took the way along a
harbour's bottom because it was the shortest, and drowned there. Ground under water a body swims in (1 m over it and
more; `deepGround`, `sim/mapNav.ts`) is marked `DEEP_AREA` while the mesh is cut (`nav/solo.ts` `deep`), so polygons end at
the shore, and a route pays `DEEP_COST` = 3 a metre for it. So a bot walks round where that costs less, and still goes
through where water is the only way or it is in the water already. Shallow water costs what dry ground does. Ground under low
headroom keeps its own area (above), and deep ground is never `OPEN_AREA`.

**Up for air** (UP-FOR-AIR, 2026-12-26). Nothing told a bot under water to swim up: it walked the bed after its goal until it drowned (17 a match on
Saltmarsh Harbor). After 8 s with its head under it now holds jump (`upForAir`) until its eyes are out, going on its way meanwhile; where a jetty or a
hull leaves no air it goes on along the bed until it is out from under, and beside one it keeps a body's width off the edge as it rises (one pressed
against boards with jump held can't move sideways either). `botUpForAir.test.ts`. A body breathes at its own eyes (`Match.stepLiquid`,
`breath.test.ts`): counted at a standard body's, a large one drowned with its head out of the water.
**Since air comes back gradually** (2026-12-27, docs/AUDIO.md "Under water"): a bot goes by the match's own count of its air
(`BotView.breath`), not by a clock of its own; 8 s used, it swims up, and it treads water at the top till no more than 2 s are missing (one gulp and down
again drowned it on the second dive). It doesn't crouch or lie down where that would put its eyes under. Seven water maps, two seeds, two
minutes each, before and after: nobody drowned in either, the most air any bot used 9.7 → 9.6 s; five maps played the very same matches,
Norman Shores 19 → 15 kills, Primeval Park 83 → 80.

**Ways out of a lake** (BED-EXITS, 2026-12-26). A body walks up 50°, the navmesh ends at about 37°: where a lake's banks lie between, no route left its bed, and a
bot that fell in stayed there (Norman Shores). `nav/bedExits.ts` walks a body from the bed's edges straight out with the real movement as the map's links are made; where it
reaches dry ground that routes on, and one steering for that very place gets there too (a body slides along a bank), a one-way link goes in. Nothing routes into the lake by
it, and a map whose beds have a way out gets none. `NavWorld.escapes` never hops from ground that routes to the main area into deep water. Such a bed counts as in play (it routes
back), but nobody starts on it: no squadmate beside one standing there, nobody on the ring round a full spawn point, no wave (`Match.startable`, `dryPlaces`). `navBedExits.test.ts`.

**Out of the water first** (ASHORE, 2026-12-26). Out of its depth in a fight, a bot makes for its order's goal, or the nearest dry place, and shoots as it goes (`wayAshore`; at a ladder out it faces the ladder and finishes the climb);
not when that goal lies in the water itself. As it gets in it drops a route it had along dry ground (`outOfDepth`: off a jetty it swam on the spot under the next corner, over
its head). On its way up a steep bank it finishes the climb before it plans again (`onBankLeg`, as on a ladder: a route planned halfway up began at the bank's foot, and it went
down and up again). `botAshore.test.ts`.

**The water's edge** (2026-12-26). Where the only way between two sides is a river (Pharaoh's Reach: 24 m wide, 2 m deep), that
rule by itself made it worse: a step of the bank lies exactly at a bot's depth (1 m), so a bot fighting someone on the far bank
was out of its depth and not, tick by tick, and turned between "out of the water" and "closer to them" for as long as the fight
went on; both teams stood there. Now it makes for a place with next to no water (`ASHORE_DRY`) and counts as out only once it stands
in half a metre or less (`ASHORE_DEPTH`). A foe over the water that its gun reaches (`OVER_WATER` of the gun's good range) it
fights from the bank: it doesn't close in through deep water, and no strafe or step back takes it in (`deepAhead`,
`offLiquid`). With a gun too short for that (a shotgun, a blade) it swims over to them, all the way. On its way to an order's goal
none of this holds. Six matches of 180 s of Team Deathmatch there, before the out-of-the-water rule / with it / now: stuck
188 / 434 / 184 times, kills 399 / 321 / 421.

## Routes along a group's corridor, and the search budget (Bot AI Phase C item 4)
The team brain's groups take different corridors to the objective (Phase B). A bot took its corridor by its via and
then the shortest way on, and was back on the main way by the trip's middle (60 % of a team on the busiest way on the
long CTF maps). Now a route for a group's job is planned along the corridor's own polygons all the way to the objective
(`NavWorld.pathAlong`: one short search onto the corridor polygon nearest the bot, then the corridor's polygons, the
straight path through them), when the corridor ends at the goal; when it can't (shut by a door, ground gone, off its
end), by its via as before, for 10 s (`bot-report`: routes along a group's corridor). The common trips' corridors are
cached per navmesh already (`findCorridors`).

**The per-tick search budget:** at most 24 route searches start in a tick (`NavWorld.beginTick`, `takeSearch`); a bot
over it keeps the route it has and plans next tick (one with no route left, or with ground gone under its route, always
searches). A 96-bot match averages about ten a tick; the budget only flattens spikes (a respawn wave, a flag taken)
(`bot-report`: searches put off a tick).

## Side lanes by a corridor (Bot AI Phase C, route spread)
A loose bot sent to an objective more than 50 m off takes the left (35 %), the right (35 %) or the straight way (30 %),
once per goal and life (`orderTarget`). The side ways were a place sampled to that side of the straight line
(`laneWaypoint`), which re-joined the main way by the trip's middle. Now a side lane takes a corridor of its side's trip
there whose via lies on that side and between bot and goal (`sideCorridor`; not the shortest; the cheapest by the team
brain's price when two do), by its vias (`viaRoute`, so the team brain's crowd price counts it); with none that side,
the sampled place as before. `bot-report` prints side lanes by a corridor; `BOT_OFF=sideCorridors` plays without.

## Team brain and route variety (Bot AI Phase B)

**Corridors** (`nav/corridors.ts`; BOT_AI_PLAN.md Phase B item 4): for the trips a mode's bots make again and again
(`ModeLogic.botTrips`: CTF, a team's flag to the enemy's; King of the Hill, each team's spawn to the hill; Bomb, each
spawn to each site; Hostage, the rescuers' spawn to each hostage and on to a rescue zone; Elimination and modes without
one, spawn to spawn), two or three ways that really differ: the shortest over the navmesh's polygons, then again with
the ground within 10 m of the ones found made costly, keeping a way only when under 40 % of it runs within 7 m of the
others and it is at most 1.6 times as long plus 30 m. Worked out at match setup (a few ms each) and kept per navmesh.
Each corridor has a **via**: its point (between a fifth and four fifths of the way) furthest from the trip's other
corridors. A bot takes a corridor by going to its via, then on to the goal, its own routes doing the rest. (A via in
the corridor's second half kept more bots on their way past the trip's middle, the busiest way on the long CTF maps 60
→ 56 %, but Sunken Kingdom's first capture in five minutes came in 4 of 6 matches against 6 of 6: kept as it was.) (Following a
corridor's points every 12 m went wrong on maps with floors: a bot on a deck over a corridor counted as on it and headed
for points on the ground ahead, and captures halved on the dev sample.)

**The team brain** (`bots/teamBrain.ts`), once a second per side, from what the mode says about the side
(`ModeLogic.botBrief`: what its attackers go for and whether as a group push, an enemy to cut off, the mode's playbook):
- **Prices** each corridor of the side's trips: its length × (1 + 0.15 per teammate on it + 0.35 per teammate who died
  near it in the last minute + 0.2 per enemy seen near it in the last 20 s, six at most). The recon pair's sightings
  count twice. A bot heading for the enemy's side on its own takes the cheapest (with a little taste of its own: up to
  ×1.3), so loose bots spread out by themselves and a team stops feeding one choke; a squad (big Team Deathmatch
  matches) the cheapest no other squad is on.
- **Groups**: the side's attackers (bots whose goal is the attack objective, not under a person's orders, on foot) split
  into a main push (the cheapest corridor by length, deaths and sightings: not by who walks it, or the groups swapped
  ways every second), flankers (45 % of the rest, the next corridor) and a recon pair (two from six attackers, one from
  four; explorers and lone wolves first; the third corridor, or the flankers'). Only on a long trip
  (`Playbook.groupsFromLength`, `splits`): its shortest way 180 m or more, with two corridors at most 1.35 times as long
  plus 20 m. In Capture the Flag that is Fernwood Moon (186 m between the flags) and the 12 longer maps (14 then) with a second way
  near the shortest (Riot Junction, Sunken Kingdom, Primeval Park, Midnight Keel, Coldwater Gulch, Sunstone
  Crag, Capitol Mall, Glacier Line, Eagle Spires, St Jasper's, Iron Maw, Norman Shores). On a shorter trip, or
  with only far longer ways round, each bot takes its own lane as before, the loose bots' prices spreading them: split
  over the ways on every map, Capture the Flag lost a third of its captures on the dev sample (BOT_AI_PLAN.md, "Phase B
  part 1, measured"); from 110 m, Diamond Park's attack went in two groups and its five-minute capture test went
  without a capture; flankers on a long way round got there late and alone. A group moves to another corridor only
  when that one is a third cheaper, and only for bots joining it after: a bot keeps the corridor it set out on until it
  dies (a group changing ways mid-push turned bots 20 m from the flag back).
- **Group pushes**: with the objective the enemy's (a flag at its base), bots coming up from their spawn gather at their
  corridor's staging spot (28-60 m back from the objective, out of its sight where the corridor allows) and go together
  once most of those on their way have gathered or 10 s after the first got there; when one group goes, every group
  waiting at its spot goes too, so the main push and the flankers arrive about the same time from different ways. A bot
  already nearer the objective than its spot never falls back to it, one that hasn't got to it in 25 s goes on, and the
  recon pair goes ahead on its own.
- **Interceptors** (a reaction: our flag carried off; built, but none by default, `Playbook.interceptors`): that many
  bots the carrier will run into (ahead of it on its way home and within 40 m of its route) wait for it on its route, a
  goal to keep to, and go straight at it once it's close; bots behind it leave it to the mode's chasers (the defenders
  and those within 22 m). Three, in Capture the Flag, were the attackers of the side whose flag was taken: its attack
  stopped while they waited, and carriers rarely got home (Diamond Park's first capture in 3 of 6 five-minute matches,
  against 6 of 6 without; one interceptor, 5 of 6). The reactions in play are the mode's: a carrier gets escorts,
  defenders close in on an enemy at their flag.
- **A person's orders win**: a bot under orders gets no job, and its order outweighs everything in its choices.
- **Playbooks** (`bots/playbooks.ts`, `PLAYBOOKS`: per mode, as data): the team brain's numbers (`Playbook`: group
  shares, when to split, staging distances, timings, bounds, prices, interceptors), which the mode hands over in its
  brief, and the mode's own roles (Capture the Flag's defenders by team size, escorts, response and threat ranges, the
  defenders' watch radius, the carrier's; Breakthrough's below). King of the Hill, Bomb, Hostage, Elimination, Team
  Deathmatch, co-op and zombies never split; Capture the Flag and Forts split on long trips; a mode without one (no attack
brief) plays by the default. King of the Hill
  straight: split over the ways, the hill was held 33 % of the time on the dev sample against 49 % going straight;
  gathering out of the hill's sight to retake it together, the side doing it held the hill 37 s to the other side's
  170 in the same matches.
- **Bomb and Hostage guards** (`sim/modes/guardPosts.ts`): each guarding bot takes the site or hostage with the fewest
  guards and keeps it for the round, whoever falls (by slot number, a whole side stood at one site). The bomb's carrier
  at a site, and one defender at the planted bomb, stand still and crouch until it is done (`BombMode.botInput`); the
  other defenders cover within 6 m of a defuse. Defenders don't run to the bomb: with that, attackers won 34 % of the
  rounds, against 47 % (docs/bots/2026-12-24-bomb-guards.md).
- **Elimination's hunt** (`ElimMode.botGoal`): from 30 s into a round each bot goes for the nearest enemy left, running and
  keeping to it (`push`): rounds that end on the clock or in a draw 14 → 1 %, a round 81 → 54 s (docs/bots/2026-12-24-elim-hunt.md).
- **A hill with something solid on its middle** (`BotBrain.watchSpot`, `KothMode.reachOf`): the floor nearest the middle stands
  in for it, and places a short walk from there count as in its sight (docs/bots/2026-12-24-hill-solid-middle.md).
- **Breakthrough's playbook** (the owner's brief for Iron Coast; the mode is `core.breakthrough`, its bot logic in
  `sim/modes/breakthrough.ts`): the attackers spread over the sector's ways on any length of trip (a main push,
  flankers and a recon pair), every style but Arena's bounds cover to cover up the beach from 12 m (`bound: 'all'`),
  a tunnel is pushed as a group (staging at its mouth), and smoke goes before open ground once the weapons have smoke;
  the defenders' shares: a quarter on the guns, 40 % in the trenches, 15 % sniping from the crest, the rest on the
  objective, and 30 % of them falling back early to the next line once the sector's capture passes half or half of
  them are down (`BreakthroughRoles`). **As wired:** the mode's brief names the attackers' objective (the least
  defended still to take in the sector in play, kept until taken or planted; `stage` while the defenders hold it) with
  this playbook's `team`, and its trips are each sector's spawn groups to each of its objectives (both teams' when the
  sides swap). The defenders' duties go by each bot's place among its side's bots (by slot order: the teams alternate
  slots, so `slot % 2` picked no defender at all) over the sector's posts: turrets, trench tiles and sandbag walls, and
  high ground that sees an objective, within 60 m of its objectives on the defenders' side of its line, so the
  crest's guns and trenches cover a beach's zones. Gunners and crest snipers stay on their posts; the trenches and
  objectives answer the attack (defusing, crowding a zone being taken); the early fall-back comes from the trenches'
  share. A bot within reach of a target to plant or a charge to defuse holds still, crouched, until it's done (the
  mode's `botInput`). Smoke: every attacking bot that bounds (all but Arena bots and berserkers) spawns carrying smoke
  grenades instead of its frags (the mode's `onSpawn`), so going up the beach the moving half screens the open ground
  it crosses ("Smoke" above): in a 150 s 8 v 8 match on the Range, 49 screens sent ahead in bounds and 28 thrown by
  hurt bots in the open. (Every other attacker by place first gave it, there, only to bots that never bound.) Tunnel
  groups wait for a map with tunnels (the team brain's staging pushes any held objective as a group). **Measured** on the Breakthrough Range (headless matches, bots only, the first
  round, Match Setup's suggested reinforcements and sector time, with smoke): 4 v 4 (6 an attacker, 3 min), eight
  seeds, the beach fell in 4 (106 s on average), the guns in 2, the fort in 2; 8 v 8 (6, 4 min), six seeds, the beach
  in 6 (61 s), the guns in 4, the fort in 2. Before smoke (frags for everyone) and at the old small-team suggestion of
  8: 4 v 4 the beach, the guns and the fort in 7 of 8 (with smoke at 8: 6, 5 and 4), 8 v 8 6, 4 and 3 of 6. Before
  the hold-still fix no attacker planted in 8 v 8 (the guns fell in none of six).

Bots read their job (`BotPlan.job`: group, corridor and staging spot, or an interceptor's cut-off point) and the side's
priced trips (`BotPlan.trips`) from objects the director updates in place. `bot-report` prints, per match, each team's
use of each corridor of its trips (`routes:`, bot-seconds by the nearest corridor) and the group pushes (`pushes`:
waves set out, got there, lost half first); its rows also keep the route choice (`routes[].cross`: each bot's corridor
once it is past a trip's middle, counted once a life, the way it really took rather than where it stood or fought).
The scorecard has "two routes" and "busiest route" (time) and "two ways" and "busiest way" (choice) per mode, and the
judge's line for each map its busiest route and way.

## Fireteams (docs/FIRETEAMS_PLAN.md, Part 1)

A variant of every team mode (`rules.fireteams`, the squad size 4-6; `sim/fireteams.ts`). It replaces the director's
squads by proximity with **fixed squads** made from the roster.

- **Squads** (`Fireteams.sync`, when the roster changes and every 2 s; slot order, no randomness): every person leads a
  squad of the size, their bots filling it; bot-led squads of the same size fill the rest of the team, as even as can
  be (11 bots in squads of 5: 4, 4, 3). No person is ever a member of another person's squad. A person joining
  mid-match (the match removes a bot for them, as before) takes over a bot-led squad, the one with a hole first: its
  bot leader steps down to a member, nobody respawns. A person's squad comes first: a hole in it is filled from a
  bot-led squad (the member nearest them walks over), and one over size gives its furthest member back. A person
  leaving (or away) hands their squad to its best bot leader (`leadAbility`: loyalty, tactical sense, cowards last).
  Player caps don't change: squads only group the players there are (more people than squads of the size: every
  person still leads one, the bots spread among them).
- **What members do** (Part 1; Part 2 changed bot-led squads, below) (`memberGoal`, through `Match.botGoal` ahead of every other goal but a carrier's): follow the
  leader (the squad's `anchor`, the leader's position moved on every 3 m, so routes aren't asked afresh every think),
  or the squad's order. A person's order is `OrderGoal.order` (ORDER_WEIGHT 2.4 in the scored choice: above noises and
  chases, below cover and a gun; bots fight what they see); keeping with a bot leader is `OrderGoal.squad`
  (SQUAD_WEIGHT 1.3: above the mode's goals, and a member turns to a noise or a chase within SQUAD_NOTICE, 15 m).
  A member carrying the objective (a flag, the bomb: `ModeLogic.blocksVehicle`) takes it where the mode says.
- **Bot-led squads use the team brain** (`directBots`): the leader is a normal bot (the mode's goal, the team brain's
  jobs, pushes and routes); its members follow it and are left out of the team brain's groups (`ordered`). In Team
  Deathmatch the director keeps its squad goals and routes for them (`BotDirector.update`'s `fixed`: the bot-led
  squads as its clusters, leader first), so a bot-led fireteam plays the same pushes a proximity squad did. Every bot
  plays the `squad` role (no lone campers or snipers wandering off).
- **Orders** (the order wheel: hold B, hold a controller's d-pad up, the Orders button on a phone; `PlayerInput.say`
  110-115, ORDER_SAY_BASE + kind): Follow me, Hold here (where the leader stands), Go there (their ping in the last
  10 s, else the point they aim at), Attack that (the enemy in their sights, else their fresh ping's; members are told
  where it is), Defend the objective (`ModeLogic.defendSpot`: the hill in play, the sector's objective nearest; else the
  nearest end of the side's trips to hold: its flag, a site, the hostages), Regroup. `checkOrder` checks them on the
  server: only a person leading a squad, alive, at most one every 0.3 s; a refusal tells them why (the 'squad' event,
  `deny`). The first member alive answers with a callout ("Holding here!": the 'squad' event, `ack`, in the chat
  feed). The B menu's Follow me! and Hold here! order the leader's own squad. Pings and the other quick messages work
  as before.
- **Ending orders** (`Fireteams.step`, 10 times a second): Attack that ends when the target is down (or after 45 s),
  Regroup when half the squad is within 8 m (or after 20 s): both turn back into Follow me. An order is **carried out**
  (`FireteamOrder.done`, measured) when half the squad's living members are within its radius (+2 m).
- **The leader down** (a person's squad; a bot-led one is led on by a member since Part 2): the squad holds and fights where each member stood (a Hold here, Go there or Defend the
  objective stays in force). Back, they form up on them (Regroup), a place order staying.
- **Respawn on the leader** (`Match.fireteamSpawn`): a squadmate respawns beside its leader when it's safe there
  (`spawns.ts leaderSpotSafe`: no enemy within 20 m, no fresh deaths, out of sight of the nearest enemies, by the spawn
  choice's own weights; the leader on foot on the ground, not hurt in 4 s, where the mode allows a squad spawn), else
  at its team's spawn (never beside another teammate).
- **Measured** (`bot-report --fireteams=N --orders`, squadMeasures.ts): cohesion (each member's distance to its leader,
  once a second), the share of members alive, and orders carried out and in how long (`--orders`: every squad's leader
  gets an order every 30 s in turn). With the variant off, the same squads are worked out alongside and measured, for
  comparison. Numbers: docs/FIRETEAMS_PLAN.md, "Part 1".
- **Hooks for Part 3**: a squad's `id`, `members`, `order` and `anchor` (scores and MVP read them); the 'squad' events
  carry the squad id.

### Fireteams Part 2: objective first, formations, bounding, the squad HUD (docs/FIRETEAMS_PLAN.md, "Part 2")
- **Objective first (bot-led squads).** A bot-led squad on Follow me plays one play: its members play the mode's
  objective themselves (`memberGoal` returns null for them), each with its **leader's team-brain job** (the same group,
  corridor and staging spot: `DirectorMember.unit`, `BotDirector.update`), and the mode's **role for the whole squad**
  (`ModeLogic.botUnits`; CTF `CtfBotPlan.squadRoles` / `ctfSquadRoles`: a squad defends only when it fits in the
  defenders wanted, so with squads of 4-6 every squad attacks and a flag in trouble is answered by whoever is near). A
  member more than `CATCH_UP` (25 m) from its leader catches up first (at a run). In Team Deathmatch the director's
  fixed clusters keep giving them the squad's goal, route and regroups as before.
  - **The leader falls:** a bot-led squad is led on by its best member alive (`Fireteams.step`, a handover that keeps
    the squad's order); the fallen one comes back as a member (beside the new leader when that's safe). A person's
    squad still holds for them (Part 1; a place order stays, Follow me / Attack that regroup on their return).
  - **A carrier leads:** a bot-led squad's member carrying the objective (a flag, the bomb: `blocksVehicle`) takes the
    lead, so the squad's catch-up and respawns go to it.
  - Tried and measured worse (FIRETEAMS_PLAN.md, Part 2): members keeping formation spots round a bot leader (at its
    pace, or round where its route goes next), the leader easing off for laggers, members playing the leader's own
    goal only near it, a whole squad of 4 holding a CTF base, CTF defenders picked singly out of squads.
- **Formations (a person's squad).** On Follow me and Regroup each member has a spot round its leader (`layFormation`,
  `Squad.spots`), laid again each time the leader has moved `ANCHOR_MOVE` (3 m): the shape by the free width across
  the leader's way (two sight lines at chest height, 12 m each side): under `FILE_WIDTH` (7 m) single file along the
  leader's own trail (its last anchors), over `OPEN_WIDTH` (18 m) an open wedge, a wedge between. Each spot is kept 0.8 m
  short of a wall between it and the leader and put on the walkable ground under it (`nav.closestPoint`, a step up or
  down; none: the leader's spot). On Hold here, Go there and Defend the objective (any squad) the members stand on a
  ring round the place (2.5, 3 and 5 m), not on one spot.
- **Spread out / Stay tight** (`spacing`, the wheel's seventh entry, `PlayerInput.say` 116): one entry that toggles
  the squad's spacing (`normal` → `spread` → `tight` → `spread`; its label says what it will do). Spread scales every
  offset and ring 1.6 and opens a wedge; tight 0.6 and closes an open wedge; single file stays single file. It keeps
  the squad's order. A bot answers "Spreading out!" / "Tightening up!".
- **Bounding.** While a squad is on the move (its anchor moved in the last 3 s) every member has a half
  (`squadHalf`: the leader 0, its members 1, 0, 1, ...; `OrderGoal.half`): in a fight at range on the way, the halves
  take turns (4 s each) covering and moving cover to cover (`BotBrain.boundPhase`, Phase B's advance), by style as
  before (Tactical from 12 m, Mixed from 18, Arena never). A person's squad on Follow me bounds too. **Covering fire:**
  a member of the covering half whose enemy ducks out of sight keeps firing at where it went (`suppress`, only while
  the rounds reach it, so from a peek) for 2.5 s (`coverShots`: bot ticks spent so, measured).
- **Alerts:** a bot leader in a fight tells its members within 45 m not in one where its enemy is (once a second).
- **The squad HUD** (`client/game/squadHud.ts`; the snapshot's `fs`, `squadSnapshot`): your squadmates' cards
  (portrait, name, health; greyed "Down"), the order line ("Squad · Hold here · Spread out"), your squadmates as ringed
  dots in the squad's orange on the minimap and the order's place (H, G, D), and the orange marker over their heads.
- **Measured** (`squadMeasures.ts`): besides Part 1's, squad-seconds in each shape, the members' distance to their
  spots, covering-fire rounds.

### Fireteams Part 3: squad scores, the squad MVP, the party preset (docs/FIRETEAMS_PLAN.md, "Part 3")
- **Points** (`sim/squadScores.ts` `SQUAD_POINTS`, `Fireteams.scores`): a kill 10, an assist 5 (a hostile hit on the
  victim by someone else in the last `ASSIST_SECONDS`, 10), an objective play 30 (each new count of the combatant's
  `objective`, the scoreboard's column, read every 6 ticks and at the round's end, so every mode's way of crediting it
  counts), King of the Hill 1 a second on the hill (`onHill`) while the player's team alone holds it. To the player and
  the squad they're in then. Team kills, falls and NPC kills nothing; no revives in team modes. Reset with the round.
- **Awards** (with the match's, `MatchAward`): `['bestsquad', leader, points, squad]` (ties to the lower squad id; a
  squad whose leader left is named by its first member still here) and `['squadmvp', slot, points, squad]` for every
  squad with a member still in the match and points (ties to the lower slot).
- **The board** (`client/game/squadBoard.ts`): the snapshot's `fs` carries each squad's points at index 9 (members
  from 10), `ScoreEntry.p` each player's; each team's rows grouped by squad (yours first, then by points), each
  squad's MVP on its line at the end, Best Squad marked.
- **The party preset** (`PARTY_PRESETS` `fireteams`): Team Deathmatch, Fireteams, the map's layout, `fireteamPartySize`
  (4 to 14 a side, 5 to 17, 6 from 18); `partyMapMove` moves to the first of its maps that fits the device when this
  map has no Team Deathmatch or fewer than `FIRETEAMS_SIDE_MIN` (8) a side.

### Fireteams follow-ups: CTF squad roles, squad points through a host handoff (docs/FIRETEAMS_PLAN.md, "Follow-ups")
- **CTF squad roles** (owner, 2026-11-10; `ctfSquadRoles`, `CtfBotPlan.squadRoles`, `ModeLogic.squadRole`): with
  `SQUAD_DEFEND_MIN` (4) or more squads on a side the **smallest defends** its own flag, ties to the **higher squad id**
  (squads are numbered as they form, a person's usually first, so a bot-led squad defends rather than a person's);
  with 3 or fewer every squad attacks (the lead's decision, 2026-11-10: from 3 squads it cost most captures on the
  3-squad maps, FIRETEAMS_PLAN.md "Follow-ups, measured"). Sizes count every member, people too, alive or not. The defenders play `ctfBotGoal`'s defend role: they
  hold round the base (`DEFEND_RADIUS`, watching the enemy's side), go and touch our dropped flag wherever it lies, chase
  our flag's carrier and close in on enemies at the flag. Worked out again at once when the line-up changes (who is in
  which squad, or a person's first order: the plan's line-up key carries both) and every 5 s otherwise.
  - **A bot-led squad** plays its role (all of it, leader included). **A person's squad** has it only as its default
    until the person gives an order (`Squad.ordered`: the wheel or the B menu, not the match's own): a person's squad
    on Defend by default has its bots play the defence (`Match.roleDefault`: `memberGoal` is skipped); after an order
    they do what they're told and count as attackers.
  - **The squad HUD's line** names your squad's role: "Squad · Attack · Follow me" (`#squad-order em`, `data-role`;
    the snapshot's `fs` carries it at index 10, members from 11). A steady word, nothing blinks. A person's squad's
    word goes once they've given an order (the snapshot sends no role for it; the team's plan keeps it).
  - `BOT_OFF=squadDefend` (brain.ts `BOT_SWITCHES`) plays Part 2's rule (a squad defends only when it fits in the
    defenders wanted), for measuring.
- **Host handoff carries the squad points**: the checkpoint's `squads` (members and leader by player index, each
  squad's tally) and each player's `sp`; the successor makes the squads again in their order with their points
  (`Fireteams.adopt`, `SquadScores.restoreSquad` / `restorePlayer`, `Match.restoreSquads`). Objective plays are counted
  on from the restored counts, so nothing counts twice.
- **bot-report**: a `squad scores:` line per match (every squad's points, most first, with its leader and CTF role;
  Best Squad; the MVP: of the squads' MVPs the most points), best-squad and MVP points in the squads table, and for CTF
  flags defended (a kill of an enemy within 20 m of the killer's own flag base, or of our flag's carrier), flag
  returns by defenders and squad-seconds on the defend role (the CTF defence table; `--compare` shows both sides).

## Slide and peek (November 2026)

Bots use the two movement moves (docs/GUNPLAY_SPEC.md section 27, "Slide and peek"), simply and on the same rules as
players (`bots/brain.ts` `inCover`):

- **Slide into cover.** Sprinting into cover under fire, a bot with the stamina for it (0.3 of the bar) may slide the
  last 3.4-7 m (2.6-5.5 m until 2026-12-11, when the slide grew from 4.6 m to 6 m): one try per cover spot, taken 40-80 % of the time by its tactical sense. It holds crouch for the
  slide, so it lands crouched behind the cover, where the hide phase wants it. A slide the match refuses (no stamina,
  in the air) is just a crouch.
- **Peek from cover.** Round tall cover, the peek steps out 0.8 m instead of 1.1 m and leans the rest of the way, to the
  spot's side (its right, facing the threat, for the +1 side), so its head and gun come out round the edge as a
  player's do.
- **Fair both ways.** A bot sees a leaning head where it is (the sight line goes to the leaned eye), sees from its own
  leaned eye, and aims at a leaning target's real head and chest (`bots/aim.ts`, the hit shapes with the lean). The
  match keeps a bot's lean off walls as it does a player's.

**Dodge-step and combat roll (2026-11-25): bots don't use them** (GUNPLAY_SPEC section 27). The simpler choice: a bot
under fire already strafes and jinks on its own, and a roll would lower its gun mid-fight. They take a player's dodge as
any other movement (they aim at where the body is; a roll's body is at crouch height).

## Snipers (Bot AI Phase B)

The sniper role plays like a sniper (`bots/sniper.ts`; BOT_AI_PLAN.md Phase B item 5; the owner: "camping in tucked
away high spots … to take calculated shots, some even moving locations after, acting like real snipers"):
- **The gun first**: a sniper-role bot without a scoped gun goes for a scoped pickup within 70 m before anything but
  cover (`SCOPE_WEIGHT` 2.8). In the Military and Sci-fi weapon sets it spawns with one in place of the set's main
  gun (`Match.sniperGun`: Military's marksman rifle, Sci-fi's railgun; docs/WEAPON_SETS_PLAN.md); a bot whose role is
  shared out after it spawned is re-armed at once (`Match.rearmForRole`).
- **Spots** (`vantage.ts`): a sniper spot scores its view, its height (up to 0.8), a wall behind (0.5) and walls close
  at its sides (tucked away: 0.12 each, four at most), and, once a match, how well it looks down the ways the enemy
  comes: the share of the trips' corridor points in its view and reach that it can see, × 0.8 (`VantageBoard.lanes`,
  24 sight lines a spot at most). A sniper with a goal to hold (a CTF defender's flag, a hill) takes a spot within 75
  m in sight of it (`OPT_POST`, 1.35: over the goal to hold); one with a goal to get to goes with its team.
- **Calculated shots** (`goodShot`): on its spot with the scope up it fires only once its aim has settled on the
  target (its wander within about the target's width), the target in the gun's reach, and still (under 1.2 m/s across
  its view) or not looking its way, or lined up 3.5 s at one walking across; otherwise it keeps tracking with the scope
  up and holds the shot (`held` in bot-report).
- **Moving after a shot or two**: two shots from a spot, three for the bold (aggression 60+), or a kill, then it
  leaves within a second and takes another spot 1-3 s later, at least 18 m away and not back toward the one before (`relocatePrefer`);
  also when the target it watches has looked straight at it for 1.5 s (spotted), and, as before, when hurt there or
  shot at by someone it can't see (`moves` in bot-report).
- **Staying while it pays** (December 2026, the review's fix 5): no ground-level spots at the map's edge, 35 m between a
  side's snipers, and a hold that runs on while it sees enemies or covers their ways (up to 90 s), shorter with nothing
  seen ("Pickups, snipers, holding and reading the fight").

## Cover-to-cover advance (Bot AI Phase B)

BOT_AI_PLAN.md Phase B item 6 (the owner: "We don't have nearly enough taking cover and using it to progressively
advance through a map or objective"):
- **Bounds** (`BotBrain.boundPhase`): a bot on its way to an objective (a goal to keep to, not a carrier's run) in a
  fight at range moves cover to cover by its style: Tactical from 12 m, Mixed from 18 m, Arena never (nor berserkers).
  Half cover while half move, on a shared clock by slot (3.5 s turns for Tactical, 4.5 s for Mixed), so teammates near
  each other take turns without anyone arranging it: the covering half holds cover facing the threat, peeking and
  shooting rather than running at it; the moving half leaves its cover for one further on (`findCover`'s advance), or
  advances in the open shooting where there's none.
- **In cover while reloading or hurt**: hide-and-peek keeps on while it reloads or is hurt, not only while shot at.
- **Routes that prefer cover** (`NavWorld.markExposure`): when the navmesh is built, each ground polygon with nothing
  within 3 m of its middle at chest height in any of four directions is open ground (navmesh area `OPEN_AREA`); a
  route across it costs 1.2 times as much for Mixed bots and 1.45 for Tactical ones, Arena bots as before
  (`findPath`'s `open`).

`bot-report` keeps each bot's style (`style`: Arena, Tactical, or neither) and `--compare` prints time in cover in a
fight by style.

## Measuring

`pnpm bot-report` (`packages/server/src/tools/bot-report.ts`) plays headless matches of Player Bots (added as the
server adds them: as their characters, normal skill) and reports per map and per bot: time by what each bot was
doing, moving or standing (`BotBrain.doing`); idle time (moved under 0.5 m in a second, alive, on foot) by reason,
with "stuck(...)" when it meant to move and didn't; idle spells of 3 s and more, with where they happened; "frozen"
time (out of a fight, not even turning); time going to the mode's goal and at it; for CTF each bot's role, flag
takes, captures, returns and drops, and every flag run (when, how long, how it ended); no-route searches, stuck
recoveries, kills and tick cost. `--suite=ctf` plays every map that offers CTF, `--shard=k/n` splits a suite over
processes, `--json=file` keeps the rows and `--compare=before.json,after.json` (several files joined with `+`)
prints the two side by side, per map. `--spells` lists the longest idle spells, `--bots` every bot.
**Breakthrough** (`--mode=core.breakthrough`, or `--suite=breakthrough`: the maps that list it): each match records
the sectors the attackers took of the map's, the second each fell, how the round ended (broke through, the line held,
or still playing when `--seconds` ran out) and when, and the attackers' reinforcements at the start and left
(`breakthrough` in the JSON rows); the match stops once its last round is over. Several seeds print a line per map and
size: sectors taken on average, matches broken through, and each sector's share of matches taken with its average
fall time. It is not in the nightly scorecard's suites.

**How bots feel** (`tools/bots/feel.ts`, the core-feel review's measuring script kept as a tool):
`packages/server/node_modules/.bin/tsx tools/bots/feel.ts st_johns --bots=32 --seconds=180 --seed=7 --mode=core.tdm
--out=dir` plays a headless match and reads the bots from outside (nothing in the sim is wrapped). Out of fights (no
target): sprint share, mean speed, stops and stuck recoveries a bot-minute. In fights: how long a target is held,
lose-and-refinds (the same target again within 3 s), states flipped back within a second, the first shot after a
target, hit rate and rounds by range, kills a minute; and bot thinking a tick. It prints the summary and writes
everything to `<out>/feel-<map>-<mode>-<bots>-<skill>-s<seed>.json`. `BOT_OFF=holdTarget,engageKeep` (any of brain.ts
`BOT_SWITCHES`) plays with those bot changes switched off, as in bot-report.

### Scorecard (Phase A)

`pnpm bot-report` is also the bots' scorecard. Per match it records, besides the above: route searches and the share
that found no way (bot route requests, `BotBrain.pathSearches` / `pathFailures`, and every navmesh path query from
any caller), with where they failed (from and toward: the nav pictures draw them); no-route idle; stand-ins; map
coverage a minute and spread; spawn deaths (within 3 s of spawning); kills a minute; bot thinking a tick (the
match's bot pipeline, wall clock); and per mode: CTF takes, captures and returns; King of the Hill time held (one
team alone on the hill) and contested; Bomb plants and defuses; Hostage rescues; Elimination (and Bomb and Hostage)
round times; Fort Wars pieces built.

Stuck recoveries and failed searches are read through `bots/botTrace.ts` (`BotTrace.look`, the counts since the last
look), which MapMaker's bot test run (`editor/mapTest.ts`, overhaul Phase 4) shares: its heatmaps of where bots got
stuck and where routes failed count exactly what the scorecard counts.

- `--suite=<mode>` plays the maps that list the mode (ctf, koth, bomb, hostage, elim, forts, tdm); `--suite=all`
  every scorecard mode on its maps.
- **Limits** live in `packages/server/src/tools/bot-limits.json`, like the perf budgets: per mode (`core.ctf`), for
  all modes (`all`) and per map where it matters (`core.ctf/eagle_spires`). Each measure is a most (failed searches,
  idle, frozen, stuck recoveries a bot-minute, spawn deaths, think ms) or a least (captures, takes, hill time,
  coverage, going to the goal); `METRICS` in bot-report.ts says which. A worse number fails. The idle-spell
  measures (10 s+ spells a match, the longest) leave out posts held (a camper's or sniper's vantage spot, still on
  purpose for 18-50 s: `ON_PURPOSE` in bot-report.ts; 2026-11-09, when the check's spells were all posts); `--spells`
  still lists them.
- `pnpm bot-report --check` plays the file's `check` list (Diamond Park and Eagle Spires CTF, Shingle Point King of
  the Hill, Fernwood Moon TDM; one seed, 90 s each: about a minute and a half on a CI runner) and holds it to
  `checkLimits`. CI runs it (the `bots` job, under `stop-on-failure.sh` like the other gating jobs) when a change
  touches the bots, navigation, the sim or its modes, the scorecard itself or one of the maps the check plays
  (`e2e/flowMap.mjs` `BOT_PATHS`, `BOT_CHECK_MAPS`; the plan's `bots` output, so `green_base` and the docs-only skip
  apply to it as to the rest), and the release waits on it.
- **A changed map's pace** (`pnpm bot-report <map> --base=origin/main`, `tools/paceCompare.ts`): the map as it is
  here and as it was at the ref, a short match of each (the same seeds, the map's first mode or `--mode`, 120 s
  unless `--seconds` says), then kills a minute and the time from a spawn to the first fight, before → after. A
  `WARNING map.pace` line when kills a minute fall below 60% of before, or the first fight comes half as long again
  and at least 5 s later. It never fails (a warning for whoever changed the map, not a gate) and nothing runs it by
  itself: run it by hand on a map you changed.
- **Nightly** (and from Run workflow) CI plays the full suite (`--suite=all`: 199 map and mode pairs, two seeds of
  three minutes, 14 shards of about 28 matches) and the `bots-scorecard` job holds it to `limits`
  (`--judge=a.json+b.json…`), with the report (every match's rows, the scorecard, `pnpm nav-audit`'s output for every
  map) and every map's nav picture (the maps the suite played drawn again with their failed searches) as the
  `bots-report` artifact. The nightly shards don't stop when another job fails (a flaky browser flow doesn't cost the
  night's scorecard; the run reads failure all the same). First run from Run workflow on `wip/bots-a` (run
  42264736565): 398 matches on 77 maps, the shards 3 to 9 minutes each and the judge with every map's picture 2,
  every limit held.
- The sim is deterministic by seed, so a run's numbers are the same every time on the same code; only bot thinking
  and tick times vary with the machine.

`pnpm bench` prints, per map, a behaviour line next to the CPU ones:

- **first 15 s**: kills in the match's first 15 s (warm-up included), and how
  many of the victims had spawned less than 3 s before;
- **spawn deaths**: share of all deaths within 3 s of spawning;
- **coverage**: share of the map's 21 m regions some bot stood in, per minute
  (for a 30 s run: in the 30 s);
- **spread**: how evenly bots used the map (entropy of bot-seconds per
  region, 0..1, 1 = evenly everywhere);
- **crowd**: the most bots in one region, averaged over one-second samples;
- kills per minute and stuck recoveries.

Clumped runs put everyone back in the clump when they respawn, so their spawn
deaths and coverage say nothing about spawning or routes.

**Cost.** All of the above in a 96-bot match is a director update once a
second per side (a few hundred distance checks), a few comparisons per bot
think, one extra grid query for big-match hearing and one for single file,
and region picks (24–40 samples) only when a bot needs a new goal. Vantage
spots and made-up spawn points are worked out at setup. The same pass made
the per-tick bot pipeline cheaper to pay for it: every bot view of an actor
has one object shape and is refilled each tick instead of made anew, the
movement environment is one reused object, and the near-miss check every
shot runs against every bot does scalar maths.

Numbers: PERF_96.md, "Bot behaviour pass".

## Score and time (November 2026)

Match setup suggests a score limit and a time for the match's size (players and bots together) and keeps them in
step with the size until the host sets them by hand (`suggestedLimits` in `packages/shared/src/sim/matchSetup.ts`,
tests in `packages/shared/test/matchLimits.test.ts`; HOSTING.md, "Save for next match" and Match setup). They are
fitted to how fast bots score, so a match is usually won near its time limit, not in two minutes, and they meet the
owner's anchors (2026-11-06): Team Deathmatch 4v4 about 40 points in 10 minutes, 24v24 about 500 in 15–20.

**The curve:**
- **Team Deathmatch:** a point for each player on a team per minute of the time limit, rounded to a step (5 under
  50, 10 under 300, 50 under 1,000, then 100). The time is 10 minutes up to 6 a side, 15 up to 16, 20 above: 1v1 10
  points, 4v4 40, 6v6 60 (10 minutes); 8v8 120, 12v12 180, 16v16 240 (15); 24v24 500, 32v32 650, 48v48 950 (20).
  With more than two teams the largest one counts.
- **Deathmatch:** the leader's kills, 12 × √players, in 10 minutes: 15 for 2 players, 25 for 4, 35 for 8, 40 for 12,
  50 for 16, 70 for 32, 80 for 48. The leader's kill rate grows about as √players.
- **Capture the Flag:** 3 captures as before (the leading team takes 0.1–0.5 a minute), the time by team size as in
  Team Deathmatch.
- **King of the Hill:** 20 hill seconds a minute of the time: 200 in 10 minutes, 300 in 15, 400 in 20 (12 a minute
  until 2026-12-12, when the leading team held the hill 5–21 s a minute; with bots keeping to the hill, mode fixes 1:
  docs/bots/2026-12-12-mode-fixes1.md, 180 came in 6–8 minutes of a 15-minute match).
- **Bomb and Hostage Rescue:** first to 4 rounds, the time by team size as in Team Deathmatch; **Elimination:** its 5
  rounds, the time by team size, rounds of 150 s from 12 a side (mode fixes 1).
- Disc Arena: knock-offs, 8 × √players (20 with 6, 30 with 12: bots reach them in 3 to 6 minutes; 10 for everybody
  took 2).
- Co-op, Zombies and Fort Wars keep their own.

**Measuring.** `pnpm bot-report` prints each match's team scores and its top bot's kills (the `scores:` line, with
the leading team's points a minute; `teams` and `top` in `--json` rows). It plays with no score limit or time, so a
rate is what bots score in an open match. The runs: 10 minutes (CTF 15), `--players=N`, seeds 1 and 2 at small sizes
and one seed at big ones; a map's rate is the mean of its seeds and a size's the middle (median) of its maps. Seeds of
one map differ a lot (Diamond Park 24v24 after Phase A: 22.7 and 34.9 points a minute). The scripts and every match's
rows are in the session scratchpad's `measure/` (before Phase A) and `measure-a/` (after: `run.sh`, `run2.sh`,
`compare.mjs`, `tables.mjs`).

**Team Deathmatch before Bot AI Phase A** (main a07cb65b, 2026-11-06): the leading team's points a minute, the middle
of the maps, the same per player on a team, and each map (* retired since).

| Size | Points a minute | A player | Maps |
|---|---|---|---|
| 1v1 | 1.4 | 1.40 | Bunker Cross 0.9, Sandgate 0.9, Iron Compound* 1.4, Atomic Court 1.8, Void Yard 2.5 |
| 2v2 | 3.0 | 1.50 | Bunker Cross 1.8, Iron Compound* 2.9, Sandgate 3.0, Atomic Court 3.8, Void Yard 6.3 |
| 4v4 | 5.4 | 1.35 | St. Jasper's 1.1, Diamond Park 3.3, Bunker Cross 4.0, Iron Compound* 5.4, Sandgate 6.8, Atomic Court 7.6, Void Yard 15.2 |
| 6v6 | 11.4 | 1.91 | Bunker Cross 7.0, Iron Compound* 10.4, Sandgate 11.4, Atomic Court 12.0, Void Yard 24.2 |
| 8v8 | 7.9 | 0.99 | St. Jasper's 3.7, Bunker Cross 5.5, Capitol Mall 6.4, Fernwood Moon 7.9, Diamond Park 8.4, Iron Compound* 11.7, Sandgate 12.8 |
| 16v16 | 13.9 | 0.87 | Iron Maw 5.7, St. Jasper's 12.3, Diamond Park 13.1, Sunken Kingdom 13.9, Capitol Mall 15.0, Fernwood Moon 17.4, Iron Compound* 22.7 |
| 24v24 | 30.6 | 1.28 | Iron Maw 13.1, St. Jasper's 22.0, Capitol Mall 29.8, Sunken Kingdom 30.6, Diamond Park 33.6, Fernwood Moon 33.8, Iron Compound* 38.1 |
| 48v48 | 56.5 | 1.18 | Iron Maw 33.0, Capitol Mall 80.0 |

About 1.3 points per player a minute in the middle, so a point per player a minute falls due at 70–115 % of the time
limit on the middle map: 4v4 at 7.4 minutes of 10, 8v8 15.2 of 15, 16v16 17.3 of 15 (the time runs out first), 24v24
16.3 of 20, 48v48 16.8 of 20. A small map at the size it's made for gets there sooner (6v6 on the arenas above: 5.3
minutes of 10), and a big map with few players runs out of time first (St. Jasper's at 4v4).

**Team Deathmatch after Phase A** (main adad4de7 merged into `wip/match-setup-2`): the same maps, seeds and lengths,
the retired map left out, plus Diamond Park's second seed at 24v24. No clear change, so the curve stays: at these
rates the suggestion falls due at 9.4 minutes of 10 (4v4, 40 points), 16.4 of 15 (8v8: the time runs out first, at
about 110 of 120) and 17.1 of 20 (24v24, 500).

| Size | Points a minute, before → after | A player | Maps |
|---|---|---|---|
| 4v4 | 4.0 → 4.3 | 1.01 → 1.06 | Diamond Park 3.3 → 3.2, Bunker Cross 4.0 → 4.3, Sandgate 6.8 → 6.1 |
| 8v8 | 8.1 → 7.3 | 1.02 → 0.92 | Capitol Mall 6.4 → 4.5, Fernwood Moon 7.9 → 6.5, Diamond Park 8.4 → 8.2, Sandgate 12.8 → 13.5 |
| 24v24 | 32.1 → 29.3 | 1.34 → 1.22 | Sunken Kingdom 30.6 → 28.6, Diamond Park 33.6 → 28.8 (seeds 22.7, 34.9), Capitol Mall 29.8 → 29.8, Fernwood Moon 33.8 → 31.7 |

**The other modes** (the middle of the maps; after Phase A on the same maps):
- **Deathmatch**, the top bot's kills a minute. Before: 2 players 1.8, 4 2.6, 8 3.8, 12 4.6, 16 7.0, 32 5.0 (St.
  Jasper's and Diamond Park: big maps). After, on Sandgate and Citadel: 8 players 4.7 → 4.8, 16 players 7.9 → 8.4.
- **King of the Hill**, the leading team's hill seconds a minute. Before: 4v4 9.4, 8v8 18.1, 16v16 10.4, 24v24 14.1.
  After, 8v8: Diamond Park 7.9 → 5.8, St. Jasper's 18.1 → 18.0.
- **Capture the Flag**, the leading team's captures a minute (15-minute runs). Before: 0.0–0.3 at 4v4 to 16v16 on
  Diamond Park, St. Jasper's and Iron Compound. After, 8v8: Diamond Park 0.2 → 0.5 (7 captures to 3), St. Jasper's 0.0 →
  0.1.

## Weapon sets' oddballs (docs/WEAPON_SETS_PLAN.md)

Bots weigh every weapon of a set as any other (`weaponScore`: range band, splash, flight, heat). Three things were
added so the sets' oddballs get used:
- **The sheep** (`BotBrain.considerWalker`): its throw (9 m/s) lands only 5-6 m out and it walks the rest (3.2 m/s,
  7 s fuse), so bots never threw it (they lob grenades 7-24 m and refuse a landing inside the grenade's own blast).
  Now, with an enemy in sight (or seen a moment ago) 6-20 m off on about the same level, a bot throws it short along
  the line to them where a knee-high line from its landing to them is clear, and it waddles in.
- **A big blast with a long fuse** (the holy bomb: a 9 m blast from a throw that carries 9 m): thrown so it lands at
  least half its blast away; the thrower then runs straight away from it until it has gone off (`ThrowPlan.clear`).
- **The oil slicker**: puddles round the target, then its igniter (the second trigger) about every three seconds of
  the fight; its bot value went from 0.3 to 0.45 now that it kills (Chaos on Atomic Court, a probe with everyone
  carrying it: 29 slicks laid, 22 lit, 8 kills in 120 s).

## The EMP (December 2026)

Rules in `shared/src/bots/empUse.ts`, asked by `brain.ts`; tests `shared/test/botEmp.test.ts`; measured by
`tools/bots/emp.ts` (which hands one side an EMP in memory: no map, set or supply has one for bots yet).
- **What for:** an enemy's vehicle (to 45 m), a turret with an enemy on it or an enemy's automatic one (to 60 m), or
  three or more enemies within 4.5 m of each other, 14 to 35 m off, when nobody presses it. Never one enemy on foot, a
  burning mount, one stopped already, or a route's vehicle no EMP touches (`MountView.carrier`).
- **How:** it draws the EMP, charges as far as the burst stays clear of its own, leads a moving vehicle, lets go lined up,
  and has its normal gun out again. Held 1.5 s too long without a shot, it puts it away for 4 s.
- **Its own side:** no shot whose burst would reach itself, its side's crewed or automatic mounts, its armed mines, or
  (friendly fire on) a teammate, a metre to spare. Counted in: the orb bursting on the near end of a hull, its own
  vehicles driving on or across the orb's way (`wayClear`), its own walk after the orb, a corner within 0.3 m of the line.
- **Hit by one:** a gunner leaves a dead turret with an enemy about; the crew of a stopped open vehicle waits, unless an
  enemy on foot is within 20 m; nobody holds a dead gun's trigger. A passenger with an EMP in hand changes to a normal gun.
- **Tiers** differ in how soon they think of it and how often they judge it worth it, not in what they may do.

**Measured** (2026-12-27, 6837bec58; 15 min team deathmatches, normal bots, coldwater_gulch and frost_basin, 12 seeds each:
24 matches a column):

| | nobody has it | side 1 has it | side 2 has it |
|---|---|---|---|
| Kills, side 1 : side 2 | 2222 : 2115 | 2227 : 2100 | 2235 : 2109 |
| Shots | 0 | 88 | 86 |
| Crewed enemy vehicles stopped | 0 | 54 | 51 |
| Empty vehicles stopped | 0 | 14 | 8 |
| Bursts that caught nothing | 0 | 25 | 30 |
| Itself, a teammate, its side's vehicle caught | 0 | 0 | 0 |
| Alive but standing about | 5.70 % | 6.21 % | 5.60 % |
| Tick, mean (ms, three runs at once) | 2.65 | 2.59 | 2.56 |

The side with it scores no better or worse than the same seed without: 0.0 kills a match (standard error 2.1). No errors.
On two maps without vehicles (bunker_cross, ironworks; 0bf45e004, before the last two rules) they hardly drew it: one shot, at a bunch,
in 24 matches with it.

**Known gaps.** A bot's view holds only its side's Gravity Inverters and Rewind Mines, not its Proximity Mines: it may switch
those off. In open ground the EMP often meets nothing: the vehicle turned or braked after the shot. A crouched bot
loses sight of a driver behind a vehicle's hull and stands still, with any gun (not the EMP's doing).

## Weapon choice from the measurements (gunplay G4, November 2026)

Which gun a bot holds (`weaponScore`) no longer comes from the hand-set `botRange`. It comes from each gun's time to
kill as bots fire it, measured in the shared sim by `pnpm gun-report` (`shared/src/bots/weaponBands.ts`, data in
`weaponBands.generated.ts`).
- **Band** (`botBand`): where the gun kills within 1.6 times its quickest kill (or 0.5 s more, at most 2.5 s).
- **Edge at the distance** (`ttkEdge`): the gun's TTK there against the benchmark guns' median. Under 15 m, a gun
  not in hand pays its measured draw first. So a shotgun beats a Precision Rifle at arm's length, though both are in
  band, and a bot keeps a loaded SMG at 6 m rather than draw a shotgun.

**Not measured yet: how far a bot stands.** `preferredRange` keeps `botRange`. The measured version (`botEdge`) kept
CTF attackers standing off: Diamond Park captured in 2 of seeds 1-6 against 6 (docs/GUNPLAY_AUDIT.md, "G4").

**All 77 guns measured (2026-12-19, docs/bots/2026-12-19-measured-bands.md).** A gun that kills at no distance is named in `BOT_TTK_UNMEASURED`, not given an all-null curve, which would have scored it -1 everywhere. The sweep fires the Hyper Lumen as bots charge it (`botChargeTicks`). One curve is held at an older measurement until the owner decides: the Heavy Revolver, in `BOT_TTK_HELD`.

Guns without a measurement keep `botRange`. After a weapon change, run
`pnpm gun-report --json=docs/gunplay-audit.json --bands`, then `pnpm bot-report --check`. bot-report prints each
gun's rounds, hit rate and hit distance (`weapon use`), and `--compare` shows the spread of weapon use.

## The bot footing set (parked, 2026-12-23)

Three repairs on `wip/fix-bot-footing` (no walking against a parked hull; no shoving a teammate over an edge; no stepping onto a hole where a
floor gave way): **parked, measured on 368 matches, no gain on a map in play.** On Sky Islands (retired) falls went from 663 to 374 over 16
matches. All 20 scorecard limits hold with it. Numbers and causes: docs/core-feel/2026-12-23-footing.md.
