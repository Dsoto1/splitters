# Empty rooms on the other maps (pictures and counts only)

1 January 2027, main at e12330ed0. Nothing is built or changed.

## How it was measured

At every metre a bot can stand under a roof (at most 9 m high, a wall within 16 m in at least seven of eight directions): how far the nearest visible thing is. A thing is a prop, a block of furniture's size, a vehicle or gun, or any surface between 35 cm and 1.9 m over the floor, so counters, stairs and low walls built from tiles count too. Spots with nothing within 2.8 m were joined into rooms; a room here is that bare part of the floor, 12 m² or more. Anything past 15 m reads "15 or more".

"Passed" is how often a bot walked into the room's parts (squares of 3 m) in one match of 75 seconds with up to 16 bots. It is one match, so read it as often or seldom, not as a count.

- **Measured: 57 maps** that players can pick. Left out: St. Jasper's, the training maps, test maps, retired maps, and lane B's claims (Maple Court, Atomic Court, Rockfall Canyon, Hollowmere Manor, Ravenscroft Hall, The Annex, Concrete Annex, Underdrain, Sandgate).
- **18 have no such room:** Apex Ring, Breakyard, Coldwater Gulch, Crossroads, Diamond Park, Eagle Spires, Erosion, Express Lobby, Fort Meadow, Grid Rings, Cradle of Idols, Mercy Ward, Primeval Park, Sunstone Crag, Sushi Belt Sumo, Twin Spires, Undergate Transit, Void Yard. Most of these have little or no indoors.
- **39 have 269 rooms** (at most 14 kept a map); no bot passed 127 of them. All are in [rooms.csv](rooms.csv).

## The five

Bare, and passed often, one a map. Chosen by eye from the top of the table: some places rank higher but are passages or are not bare to look at. All pieces named are our own (`kit.*`). The costs are estimates, nothing was placed.

![The five rooms](five-rooms.jpg)

| Room | What it should be | Cost |
| --- | --- | --- |
| 1. **Halcyon Station**, two rooms of the ring (8, 0, 16) and (16, 0, 0), 6 × 6 m each | Crew stores and a small laboratory: supply chests, a console with its chair, hanging cables, an item stand | about 12 props for both, 5 new kinds |
| 2. **Flavius Rule**, two of the four halls under the sand (-12, -4, 12) and (12, -4, -12), 14 × 14 m each | The gladiators' armoury and a waiting room: sword racks, round shields, benches, urns, a chest | about 20 props for both, 5 new kinds; no lamps (253 of 256 lights were used when it was built) |
| 3. **Grand Marquee**, the upper hall (-24, 8, 22), 6 × 11 m | The balcony's foyer: club chairs, plants, a runner, framed pictures | about 7 props, up to 5 new kinds |
| 4. **Serene City**, the underground hall (22, -4, 6), 11 × 10 m bare | A control room: map table, consoles with chairs, cabinets, a canister rack | about 8 props, up to 5 new kinds |
| 5. **Riot Junction**, a room with a wooden floor (122, 0, 76), 10 × 14 m | The pawn shop: counter, shelves, televisions, a radio, a lamp. The map's text names a pawn shop; I did not find out which building is meant | about 10 props, up to 6 new kinds |

Every one of these is a room people fight in. Furniture there is new cover, so clear lines and bots want counting before and after, as at St. Jasper's.

## Also looked at

![Six more](also-looked-at.jpg)

- Rail Stockyard (76, 0, 44): the largest bare room that bots pass at all, 131 m², but seldom.
- Riot Junction (124, 0, 54): as bare as number 5, a shop with one trolley.
- Backwoods Lodge (-24, 0, -40): the mouth of the long drain from the creek, so bare by design.
- Grand Marquee's lobby and Glasswork Office: bare floor in the middle, furniture at the edges; they read as what they are.
- Whiteout Station: bare floor between tall machines. Its highest place in the table (-16, 0, 0) is an open passage, not a room.

## The table: the forty highest by bare floor and passing

Place: x, height, z in metres. Props left of 1,500, kinds left of 120.

| Map | Place | Bare floor | Nearest thing, m | Passed | Props left | Kinds left |
| --- | --- | --- | --- | --- | --- | --- |
| Halcyon Station | (8, 0, 16) | 32 m² in 6 × 6 m | 10.7 | 138 | 1,456 | 95 |
| Halcyon Station | (16, 0, 0) | 32 m² in 6 × 6 m | 13.8 | 60 | 1,456 | 95 |
| Whiteout Station | (-16, 0, 0) | 16 m² in 4 × 8 m | 15 or more | 131 | 1,449 | 88 |
| Serene City | (32, -4, -9) | 22 m² in 6 × 4 m | 4.4 | 75 | 1,334 | 51 |
| Backwoods Lodge | (-24, 0, -40) | 38 m² in 6 × 7 m | 15 or more | 40 | 1,136 | 62 |
| Midnight Keel | (2, 4, 40) | 13 m² in 3 × 6 m | 4.5 | 51 | 1,195 | 43 |
| Serene City | (8, -4, 3) | 12 m² in 5 × 4 m | 5.3 | 54 | 1,334 | 51 |
| Halcyon Station | (0, 0, 16) | 24 m² in 6 × 6 m | 15 or more | 49 | 1,456 | 95 |
| Razor Edge | (24, 0, 12) | 33 m² in 6 × 15 m | 4.8 | 34 | 1,464 | 106 |
| Whiteout Station | (-28, 0, -6) | 46 m² in 15 × 9 m | 9.8 | 42 | 1,449 | 88 |
| Halcyon Station | (8, 0, -8) | 29 m² in 6 × 6 m | 15 or more | 49 | 1,456 | 95 |
| Silo Complex | (24, 0, 2) | 12 m² in 6 × 2 m | 15 or more | 25 | 1,460 | 91 |
| Serene City | (22, -4, 6) | 89 m² in 11 × 10 m | 12.1 | 23 | 1,334 | 51 |
| Whiteout Station | (-40, 0, -7) | 22 m² in 6 × 8 m | 15 or more | 45 | 1,449 | 88 |
| Grand Marquee | (0, 0, 1) | 65 m² in 16 × 6 m | 15 or more | 30 | 1,271 | 45 |
| Grand Marquee | (-24, 8, 22) | 50 m² in 6 × 11 m | 15 or more | 23 | 1,271 | 45 |
| Flavius Rule | (-12, -4, 12) | 126 m² in 14 × 14 m | 15 or more | 30 | 1,400 | 114 |
| Cormorant Isle | (87, 0, 6) | 28 m² in 4 × 10 m | 5.5 | 30 | 1,240 | 53 |
| Whiteout Station | (-36, 0, 4) | 63 m² in 15 × 15 m | 9.6 | 32 | 1,449 | 88 |
| Grand Marquee | (18, 0, 1) | 35 m² in 11 × 6 m | 5.7 | 33 | 1,271 | 45 |
| Flavius Rule | (12, -4, -12) | 125 m² in 14 × 14 m | 15 or more | 27 | 1,400 | 114 |
| Glasswork Office | (52, 0, 64) | 27 m² in 6 × 6 m | 8.5 | 33 | 1,228 | 64 |
| Qasr Medina | (-8, 0, -39) | 18 m² in 7 × 4 m | 15 or more | 30 | 1,449 | 97 |
| Serene City | (-2, -4, 8) | 13 m² in 5 × 5 m | 4.7 | 49 | 1,334 | 51 |
| Razor Edge | (-14, 0, 14) | 23 m² in 9 × 10 m | 7.8 | 32 | 1,464 | 106 |
| Jade Sanctum | (8, 0, 10) | 12 m² in 6 × 2 m | 6.3 | 26 | 1,406 | 101 |
| Gallows Yard | (14, 0, 2) | 21 m² in 9 × 5 m | 7.6 | 19 | 1,445 | 95 |
| Dustwater | (20, 0, 8) | 33 m² in 15 × 7 m | 15 or more | 27 | 1,351 | 54 |
| Riot Junction | (22, 0, 58) | 58 m² in 9 × 10 m | 6.5 | 22 | 1,000 | 41 |
| Midnight Keel | (2, 4, 64) | 14 m² in 3 × 6 m | 4.5 | 21 | 1,195 | 43 |
| Razor Edge | (-24, 0, -8) | 48 m² in 6 × 13 m | 8.7 | 18 | 1,464 | 106 |
| Grand Marquee | (-22, 8, 41) | 19 m² in 2 × 10 m | 15 or more | 20 | 1,271 | 45 |
| Riot Junction | (122, 0, 76) | 79 m² in 10 × 14 m | 15 or more | 22 | 1,000 | 41 |
| Cormorant Isle | (16, 0, 83) | 23 m² in 6 × 6 m | 5.8 | 29 | 1,240 | 53 |
| Grand Marquee | (-18, 0, 1) | 33 m² in 11 × 6 m | 5.7 | 27 | 1,271 | 45 |
| Dustwater | (-16, 0, 9) | 17 m² in 6 × 4 m | 7.3 | 31 | 1,351 | 54 |
| Cormorant Isle | (52, 0, 9) | 48 m² in 15 × 4 m | 13.3 | 20 | 1,240 | 53 |
| Glasswork Office | (44, 0, 64) | 26 m² in 6 × 6 m | 8.2 | 23 | 1,228 | 64 |
| Gallows Yard | (50, 0, 30) | 21 m² in 9 × 5 m | 7.6 | 28 | 1,445 | 95 |
| Riot Junction | (124, 0, 54) | 93 m² in 14 × 10 m | 9.3 | 16 | 1,000 | 41 |
