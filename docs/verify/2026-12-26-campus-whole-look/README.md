# St. Jasper's: every waiting list on one copy, seen by a person (CAMPUS-WHOLE-LOOK)

26 December 2026. A copy only: nothing is placed, `maps/st_johns.json` is as it was.

**Nothing found stops a landing.** One fault comes with the lists: two grass tufts stand on the gym's roof. It was my own list, and it is mended (below).
The other things a player would notice stand on today's map already, or are matters of taste.

## How it was looked at

- The copy: main b0fe33e58, then `land-parts.sh` of `wip/notes-lead` (e5d77e15b), `rehearsal`, `halls rest`: seven minutes, every part "changes exactly what it was
  checked to change". 2,922 of 3,000 solid blocks, 1,494 of 1,500 props, 118 of 120 kinds, 224 of 256 lights, 131 of 136 draws; 0 traps, 0 errors.
- 101 standpoints at noon on High and on Low, most at eye height, and ten close ones more on High. All looked at on contact sheets, about thirty of them large.
  Software pictures from this container.
- Counted beside it: things hanging over the ground by more than 5 cm, surfaces in one plane, bare floor edges, trees and lamps in walks; new map against today's.

## The table

| | Place (x, z) | What | Which list | How bad | Smallest cure |
|---|---|---|---|---|---|
| 1 | (109.5, 28.25) and (150.5, 28.25), 9.33 m up | two grass tufts on the gym's parapet | beds, `steps-beds-mulch-2.json` | clear once seen, from the roof or an upper window; not from the ground nearby | both 0.6 to 1.4 m north: **done** |
| 2 | (7.9, −93.4) and (8, −80) | a lamp post in the middle of the gatehouse's arch as seen from the street; and grass on both sides of its paved passage, no walk to it | today's map | the weakest view on the front street | the lamp (`prop_2778`) 4 m west, one short walk on each side: **drafted** |
| 3 | (24, −64) | a spruce whose branches hang over the cobbled walk and hide the clock tower's court door from the north | today's map (`prop_xksviyerzx`) | in the way of the eye, not of the feet | 3.5 m off the walk: **drafted** |
| 4 | (68.5, −10) | a pickup stands on the brick drive between the gate piers east of the cairn | today's map (`pickup_2891`); the brick makes it plainer | small | 2 to 3 m aside, onto the grass, once somebody has looked at the drivers' ways |
| 5 | (98.6, −60) church, (−45.5, −72) Brennock's west door, (77.6, −88) Wexcombe's south-east door | door stones of pale trim: very bright in the sun; the church's lies half across its cobbled walk, a step of up to 16 cm | places | taste | the church's goes, the others in a duller stone: **done** |
| 6 | (−64, −98…−136) | the gravel drive looks streaked at a flat angle from the crossing; near by it is good gravel | roads | small | none now |
| 7 | (160, −58.6) | the churchyard's iron fence ends at a post on the east side, with open grass beyond | today's map; yard only set two of its panels to the ground | small | none, or panels when there is room for them (six props are left) |
| 8 | (−130, −85) to (0, −85) and others | mulch strips very orange in the noon sun, on Low more than on High | beds | taste; the owner has said they like the strip | none |

[The places of rows 1 to 5](sheet-faults.jpg) · [four places on High and on Low](sheet-high-low.jpg)

## What was looked for and not found

- **Hanging or sunk outdoors:** none over 5 cm; the churchyard's obelisk looks lifted in one picture, it is its shadow. The one hit is a bookcase indoors at (35.9, −64.3),
  one corner 11 cm over a lower floor.
- **Surfaces in one plane:** 247 spots today, 314 with everything, 69 of them new. Nearly all lie at the gym's street door (165 to 171, z = 4.00; the largest 0.42 m²).
  From two eyes 10 cm apart the joint looks the same; I saw no flicker, but a still picture can't rule it out. The rest are hidden from below or a few centimetres.
- **A tree or lamp in a walk:** one lamp with a banner at (−105, −54.4), half a metre inside Harlan Pryce's walk, on today's map; the walk is wide enough beside it.
- **Seams:** bed against wall, hedge against drive, cobbles into brick, new roof beside old: no bare strip seen. Bare floor edges over 45 cm are three: Wexcombe's south-east
  door (its stone stands before it), the flagpole's base and (91.8, −57.8); none looked wrong.
- **Missing on Low:** nothing but shadows, moss on the stones and part of the grass, as meant.

## Mended since, 26 December, 12:20 to 13:00 UTC

- **The tufts** (`steps-beds-mulch-2.json`): all six at the gym's two corners stand on the ground.
- **The door stones** (`steps-places.json`): the old church's is left out. Wexcombe's, Brennock's and the health centre's are laid in the rough stone of the walls
  (`core.pbr_collegiate_rubble`), which the map holds already. Five stones tried; flagstone comes out nearly black on a block, concrete is as bright as before.
  [Before and after](sheet-doors.jpg). The health centre's was not on the table, but was the same pale stone. Looked at on Low too: the same stone as the walls beside it, nothing missing.
- **New numbers in `landing-outdoors.tsv`: only these two lists,** beds-mulch-2 9717b39837f9 and places c9a18ebefe5f, the same on today's map and in the whole landing. No later list
  changed its number.
- **The whole rehearsal again** with both in (`halls rest`, on b0fe33e58, the lists from the commit before this page): every list "changes what it was checked to change", 2,921 blocks, 1,494 props,
  118 kinds, 224 lights, 131 draws, 0 traps. The bots' 1,888 ways as before to the centimetre against the rehearsal with the flagstone. In lane A's `land-parts.sh` the commit line for this part
  still says "slabs at four doors"; it is three.

## The gatehouse, a small list for after the landing

`steps-gatehouse.json` in `docs/verify/2026-12-24-stj-architecture/` (SEED=218), four steps: lamp 4 m west, spruce 3.5 m off the walk, a 3 m cobbled walk from the street's edge to the passage
(10.7 m) and one from the passage to the court's walk (9.5 m). No prop, block, kind or light more, draws 131 as before, 0 traps. [Before and after](sheet-gatehouse.jpg).

- **Bots' ways:** 1,888 of 1,888, none lost; ways to the flags the same to 5 cm; over all, 9 get more than 5 m shorter (at most 15.9) and one 7.2 m longer. **Vehicles**, a bot at the wheel of each of the five to 14 places: 30 of 70 arrive within 30 seconds, the same drives as without the list.
- **Flaws:** the passage's paving stands 13 to 17 cm over the end of either walk. That gutter is on today's map in the grass (10 to 14 cm), because the ground dips under the piece's edge; the walk makes it plainer.
  A further point on the walk can't cure it: five ends tried, from 1 m before the paving's edge to the middle of the passage. The piece presses the ground 52 cm down under its floor, after the walks are laid, and the
  ground's grid is 2.5 m wide, so the slope begins 90 cm outside whatever the walk does. It would need a change to the piece or the ground's drawing.
  From the south-west, along the street, the lamp now stands before the arch instead.

## The rooms left open, judged now

[Sheet](sheet-indoors.jpg). The clock tower's ground, second and third floors (not the bell loft) and three of Aldergrove's bedrooms: nothing hanging, nothing in a door's way, furnished as meant.
**One bare spot:** Aldergrove's upper stair landing at (37…45, 33…43), some 8 by 9 m of floor and white wall with nothing in it.

## Aldergrove's upper stair landing, a second small list for after the landing

`steps-aldergrove-landing.json` (SEED=219), four props: two sofas like the common room's next door, a red rug, a row of paintings on the bare wall. [Before and after](sheet-landing.jpg).

- **Sofas, not benches:** our bench is 78 cm wide, a seat for one, and lost in that room. A notice board isn't there because ours is an outdoor one with a little roof.
- **Counts:** 1,498 of 1,500 props (two left), no new kind (118), 2,921 blocks, 131 draws, 224 lights, 0 traps. It goes on with or without the gatehouse list.
- **Ways:** all 1,888 as before to the centimetre. Between the stair and the hall's opening nothing stands; the nearest thing to that way is the flat rug, then the sofas 5 m off.
- **Cover:** both sofas stand against the wall, one of them right in the corner, so nobody fits behind them; the first draft, under the west window, would have hidden a crouching player with the stair in view.
- **Flaw:** the sofa in the corner stands beside its window, not under it, and the wall by the stair stays white.
- **The Dorm Bay's choices don't reach here:** the landing belongs to the Stair End Bay (arched), whose one choice is the rails. A "landing: bare or furnished" choice there would serve every hall with that stair, but it is lane A's piece
  and its props would count on the map just the same.

## Not proven

- No movement, no game played, no other hour than noon, no real graphics card.
- Indoors only the first look past the doors of the halls, the gym and the pool, and the rooms above.
