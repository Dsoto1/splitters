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
| Maple Court | five house doors: Oak entrance, plain hinges, a knob, in three finishes; the liquor store: Gym door, grey. By hand, where sliding steel stood | 204 (216) | 5 (69) |

Maple Court over seeds 1 to 4 (22 minutes each way): 1 bot stood 5 s near a door, 4 did with the sliding ones; each was chasing or in cover,
the door open. **Clear opening:** 2.80 m where the sliding steel left 3.00 m: a swinging leaf stands 10 cm inside its frame on each
side, and none of our swinging doors leaves the whole 3 m (Chapel 2.92, Arched 2.88, but they need another doorway).
Pictures, today's left of each pair: [High](2026-12-30-doors-by-hand/maple_court-high.jpg), [Low](2026-12-30-doors-by-hand/maple_court-low.jpg)
(a house from inside, outside and open; the store from inside, outside and open).
