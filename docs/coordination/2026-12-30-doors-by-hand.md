# Ordinary doors are opened by hand (MODULAR-DOORS, 30 December 2026)

The owner: ordinary working doors are opened with Use and shut with Use again, and walking past leaves them alone;
opening by itself is for doors made for it. No new format number.

## New doors

- **A doorway made in a building** hangs its door by hand (`press: true` on the edge; `HAND_DOOR` in editor/building.ts),
  on a wall, inside a room and on open ground; so does a kind chosen for a Room doorway, a door hung in a tile's doorway, and
  every kind in MapMaker's own list (editor/operations.ts).
- **Sensor door** is a kind in the card's list: the sliding steel door that opens by itself. Another kind put in its place is
  opened by hand again. *Opened by* offers walking up for any door, as before.
- **Built-in pieces with doors** (18) have the choice **Doors**: *Open by themselves* or *By hand*. MapMaker gives a new copy
  *By hand*. Doors made to open by themselves do so whatever the choice: a piece's own sliding, blast and vault doors (Reactor
  Room and Server Vault have no others, so no choice), and the blast door a military look gives.
- **Step lists** (editor/mapActions.ts): `door` without `opens` keeps what opened the door; where none was, by hand.

## Doors there already

They stay as they are through saving, reopening, rebuilding, other edits and undo (packages/shared/test/handDoors.test.ts): a
doorway that says nothing opens as one walks up, a door without `auto` too, and a piece's copy without the choice. A
doorway made another shape keeps how its door opens. On one copy of a building used several times, a doorway put back
where the others have one is theirs again, its door with it.

## Bots, measured first

St. Jasper's, all 30 doors by hand on a copy (its 24 automatic and 6 by hand as they are now in brackets).

| 32 v 32, CTF, Chaos weapons, six minutes, normal bots | seed 1 | seed 2 | seed 3 |
|---|---|---|---|
| Walks through a door | 224 (259) | 312 (334) | 283 (314) |
| Times a door was opened | 10 (119) | 10 (108) | 6 (128) |
| Standing 5 s at a door; pressed twice; pressed for nothing | 0 (0) | 0 (0) | 0 (0) |
| Mean time per tick, ms | 4.6 (4.6) | 4.8 (5.5) | 4.8 (5.0) |

- Bots open and never shut, so a door they opened stands open until a player shuts it: 741 of the 819 walks were through a
  door another had opened.
- **A squad of four from each side at once, at each of the 30 doors:** at 29 all eight were through, the door opened once, never
  shut; 27 of them within 5 s, the slowest 11 s. At the third freezer seven of eight in 12 s, and the same seven with its door
  automatic: the room is that small.
- The 14 route flags don't limit it: only locked, team and logic doors take one (`sortDoors`, sim/scenario.ts).

Scripts: `docs/verify/2026-12-29-doors-82/doorbots.mts.txt` (the matches) and [squads.mts.txt](2026-12-30-doors-by-hand/squads.mts.txt).
Not tried: players among the bots, other modes, a phone.

## Our own maps

Steps in `docs/map-briefs/<map>/steps-doors-by-hand.json`, run with MapMaker's own actions. Doors stand where they stood and
no wall was cut. Bots: 12 v 12 team deathmatch, four minutes, seed 1, today's map in brackets.

| Map | What changed | Walks through its doors | Openings |
|---|---|---|---|
| Sandfall Colosseum | 16 oak street doors by hand | 0 (0): the bots stay in the arena | 0 (0) |
| Dustwater | the saloon doors by hand | 19 (20) | 1 (31) |
| Maple Court | five house doors: the Painted door (double, panelled, soft green, white frame); the liquor store: Gym door, grey | 242 (216) | 5 (69) |
| Glasswork Office | six Gym doors, grey (glazed, push bars) | 259 (224) | 6 (99) |
| Flatpack Depot | entrance, two exits, staff and yard door: Gym doors, grey; the entrance opens outwards only (a trolley stands inside) | 37 (36) | 5 (28) |
| Grand Marquee | three front doors: Gym doors, maroon with brass; the six the rules shut stay | 0 (0) | 1 (2) |
| Serene City | the warden's office: Gym door, grey; blast doors and vault stay | 4 (6) | 1 (6) |

From Maple Court on, sliding steel stood there. Bots standing 5 s near a door: Maple Court over five seeds 5 (5), nearly always an open one;
the others 3 (6) in all in one match. **Clear opening:** 2.80 m (Painted: 2.79) where sliding steel left 3.00 m, agreed with the lead: a swinging leaf
takes its own thickness and frame. The Painted door has one colour; the kit has no other plain double door for a 3 m doorway.
Compared as played, each map differs from before in these doors alone: same places, walls, props and lights.

Pictures, today's left of each pair (from both sides shut, and open), High: [Maple Court](2026-12-30-doors-by-hand/maple_court-high.jpg),
[Glasswork Office](2026-12-30-doors-by-hand/glasswork_office-high.jpg), [Flatpack Depot](2026-12-30-doors-by-hand/flatpack_depot-high.jpg),
[Grand Marquee](2026-12-30-doors-by-hand/grand_marquee-high.jpg), [Serene City](2026-12-30-doors-by-hand/serene_city-high.jpg); Low, all five:
[houses-low](2026-12-30-doors-by-hand/houses-low.jpg).

## Doors the rules run: another look

Seventeen sliding steel doors in a manor and two theatres have a fitting look (the lead, 30 December 2026). Rules, names, locks, start state and opening
by themselves are as they were. Steps: `docs/map-briefs/<map>/steps-door-looks.json`.

| Map | Doors | Look |
|---|---|---|
| Hollowmere Manor | great hall 5, secret door, crypt gates 2 | Oak entrance, oak (dark oak could hardly be seen on those walls), a wooden threshold. The crypt gates open to one side only: on the other a coffin stands in the way |
| Dead Reel | lobby, auditorium, booth | Gym door, maroon with brass |
| Grand Marquee | the auditorium's 6 | the same as its front doors. The two pit doors open outwards only (steps inside); the four upstairs stand 25 cm deeper, in the middle of their wall: open, the steel leaves had stood out in front of it |

`packages/shared/test/lookDoors.test.ts` asks of each of the seventeen: the maps' own rules shut, lock, unlock and open it second by second as they did
sliding steel; shut, nobody walks through and no shot goes through (24 rays from each side); open, one walks through from either side; open to every side it
opens to, its leaves stand in nothing; somebody at any of 16 spots where the leaves swing, as it is opened or shut on them, is in no leaf afterwards and walks away.
Bots, 12 v 12, today's in brackets: Manor, eight seeds, 44 minutes: 3,186 (2,947) walks through, 8 (6) stands of 5 s near a door. Grand Marquee,
eight seeds, 32 minutes: 1,714 (1,841) walks, 2 (4) stands; one seed alone gives 150 to 336 (154 to 462), so the difference is chance. (Taken before the crypt gates were turned to open to one side.) Dead Reel is a map
against robots: no bot match.

Pictures, today's left of each pair, from both sides shut and open: Hollowmere Manor [High](2026-12-30-doors-by-hand/hollowmere_manor-high.jpg),
[Low](2026-12-30-doors-by-hand/hollowmere_manor-low.jpg); Dead Reel [High](2026-12-30-doors-by-hand/dead_reel-high.jpg),
[Low](2026-12-30-doors-by-hand/dead_reel-low.jpg); Grand Marquee [High](2026-12-30-doors-by-hand/grand_marquee-inside-high.jpg),
[Low](2026-12-30-doors-by-hand/grand_marquee-inside-low.jpg).
