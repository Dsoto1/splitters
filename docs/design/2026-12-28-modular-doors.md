# Doors made of parts (MODULAR-DOORS)

Lane A, helper 3, 28 December 2026. **A plan, nothing built.** Approved by the owner on 28 December, 19:59 UTC (GPT's list, "modular-doors"): St. Jasper's first, then every tileset. Accepted by lane A's lead at 21:50 UTC; the answers are written in. It comes after map format 81. Read and counted on format 81 with the small MapMaker batch.

**In one line:** a door becomes a frame that belongs to its wall, one or more leaves from our kit, and one table that says how each leaf moves. Every door on a map today stays as it is, to the byte.

## 1. What a door is made of

| Part | Today | What is new |
|---|---|---|
| Opening | Doorway 3 × 3 m, Arched 3 × 3.6 m, Room 2 × 2.6 m. The Wide one (5 × 3.5 m) takes no door | a pointed (Gothic) one, 3 × 3.2 m: two arcs from 1 m up to the point, so that the whole arch stands under a storey's ceiling. Built as well: a round one of its own for the Chapel door, 3 × 3.2 m, the arc from 1.7 m (`door_round`): the Arched doorway's crown at 3.6 m is cut off by a storey's ceiling, and it stays as it is for today's maps. The Wide one waits for a later round |
| Jamb and trim | the wall draws a frame round every opening; some door looks draw a second one of their own | the new doors use the wall's frame, in more shapes, and a lining 6 cm thick inside the opening (none in the arched one). Both are part of the wall, so "Keep current look" and painted frames work for them too |
| Threshold | none | a board, a stone or a metal strip, drawn only, at most 3 cm high |
| Leaf | 8 looks, built of boxes in code. The kit makes better ones as still props: planks, glazed, diamond panels, framed, shop | the kit's leaf without its frame, so moving and still doors look alike |
| Hardware | a ring, a knob, straps, part of each look | strap hinges, brass knob, push bar, pull, vents, a number plate |
| Motion | two leaves sliding into the wall, for **every** door. Oak, painted, arched, saloon and vault only look as if they swing | swing, slide or rise, the same for picture, shots and movement |

**The first five:**

| Preset | Opening | Leaf | Hardware | Needs new |
|---|---|---|---|---|
| Dorm | Room | panelled oak | brass knob, room number | leaf, number plate |
| Oak entrance | Doorway | planks, two leaves | strap hinges, ring | leaf from the kit's plank door |
| Chapel | Round, or Pointed | planks to the curve, two leaves | long decorative hinges | leaf from the kit's arched one |
| Gym | Doorway | glazed, two leaves | push bars | glazed leaf in a steel frame |
| Utility | Room | grey steel | pull, vents | the whole leaf |

## 2. How it is stored

- **Five new values of `style`:** `dorm`, `entrance`, `chapel`, `gym`, `utility`. So a style pack can choose one through its `door` role, as it chooses the oak door today.
- **One optional field, `parts`,** for what differs from the preset: `finish`, `handle`, `hinges`, `metal`, `threshold`, `motion`, `hinge` (left or right), `into` (which side it opens to), `top`, `number` (up to 4 characters). On a door, on a building's door and on a set piece's.
- **Openings:** one new wall style, the pointed doorway (`door_gothic`). It is the Chapel door's second shape: `parts.top: "pointed"`; in a building the doorway says it. Each of the five has one size, its doorway's.
- **Defaults:** without `parts`, the preset. An old style is drawn as today, also after a save; its body has moved as it is drawn since 29 December (below).
- **It needs format 82.** An older page would drop `parts` when it saves. With the number it refuses instead: "This game runs a newer map format (v82; yours reads up to v81)…", and MapMaker says the same in its words.

## 3. The table both lanes read

**Built with today's doors (step 1).** Beside `DOOR` in `sim/scenarioDefs.ts`: `doorMotion(door)` gives a list, one entry a leaf, and `leafBox(leaf, …, open, side)` its body at any moment. The picture and `doorLeaves` (shots, movement) are both worked out from it.

Each entry: `kind` (swing, slide, rise) · `at` (where the hinge or track is, metres from the door's middle, + to its right) · `way` (which way the leaf reaches from there) · `width`, `height`, `thick` · `travel` (radians or metres; the table below says degrees) · `seconds` · `into` (`+z`, `-z` or `away` from who opens it).

| Door | Leaves | Hinge or track | Travel | Seconds | Swings to |
|---|---|---|---|---|---|
| Every door of today | 2 | slides from the middle | half its width | 0.6 | – |
| Dorm | 1 | +0.94 m | 90° | 0.5 | into the room |
| Oak entrance | 2 | ±1.44 m | 90° | 0.6 | away |
| Chapel | 2 | ±1.50 m | 90° | 0.8 | outwards |
| Gym | 2 | ±1.44 m | 90° | 0.4 | away |
| Utility | 1 | +0.94 m | 90° | 0.5 | outwards |

The first line is what the code does; the others are proposals, to be tried by hand. A dorm door opens into the room because its leaf (1.88 m) would shut off the 2.4 m corridor.

**The leaves as kit pieces** (step 2, drawn by the lead): the leaf only, its hinge edge at x = 0, reaching to +x, its foot at y = 0, the middle of its thickness at z = 0, 8 cm thick, both faces alike, one material, **without hardware**. Dorm and Utility 1.88 × 2.54 m; Oak entrance and Gym 1.44 × 2.94 m, one leaf that is turned for the other side; Chapel 1.50 m wide, its top on the arch, from 2.1 m at the hinge to 3.6 m in the middle. **The hardware:** straps from the hinge edge; knob, ring, pull and push bar from the free edge, reaching back, so one piece fits every width.

**For lane B to settle:**
1. `away` needs the side a door was opened to in its state; today that is only how far it is open.
2. Does an open leaf stop a body, or only shots? The bots' ground knows nothing of leaves. Shots only at first (the lead agrees); lane B decides it with its collision.
3. By hand or by itself is `auto`, as today, no new field. Our presets lay automatic doors until lane B's bots open doors by hand; one constant turns that.

## 4. Cost: a corridor of 14 doors

Counted with the game's own drawing code, no browser:

| 14 doors | Draws | Triangles |
|---|---|---|
| Today, Oak, room size | 4 | 2,240 |
| Today, Painted, room size | 5 | 13,384 |
| Today, Sliding | 17 (each has its own lamp) | 6,608 |
| Planned, Dorm (**an estimate**) | 2: all leaves, all number plates | under 8,000 close by, about 1,100 from 40 m |

- The estimate takes the kit's Slim Oak Door as its measure, frame included: 552, 296 and 78 triangles near, from 14 m and from 40 m.
- **Frames and thresholds** are part of the wall and go into the level's batches: no draw of their own, nothing to update.
- **Leaves** are bare and the hardware is a piece of its own, so either can be changed. All are on the kit's one palette picture: what hangs on one leaf is merged into one mesh when the match is built (`mergeRigidParts`), and equal ones share it. Still one draw a kind of door. Turned by half a turn a leaf is the left-hand door, so both faces are made alike.
- **Numbers** are read from one small sheet, one draw for the whole map.
- At rest a leaf isn't touched and its shadow is kept (DOOR-SHADOWS, parts at rest).
- To prove: St. Jasper's, 32 against 32, before and after, in frames and draws. No preset may get slower.

## 5. In MapMaker

1. Click the wall. 2. **Door** on its card: the presets as pictures, first those that fit its opening. 3. Click one.

The wall is cut to fit, as today. A plain wall gets the preset's own opening. Under **Parts**, closed at first: leaf, hardware, threshold, hinge side, opens to, number, colour. The old looks stay in the list under "Classic".

## 6. Steps, each landable alone

| | What | Number? |
|---|---|---|
| 1 | `doorMotion` with today's doors only. Same picture, same play, proved over all 90 maps. **Lane B can begin on it** | no |
| 2 | The five leaves from the kit, three levels of detail. Pictures, not placed yet (the lead, `wip/door-leaves-20261228`) | no |
| 3 | `style`, `parts`, the pointed doorway; drawing; one of each on the coverage map | **82** |
| 4 | MapMaker: the card, Parts, step lists | no |
| 5 | St. Jasper's entrances, through its own edit lists, with Aldergrove. It has 18 doors that open: 16 oak, 2 arched. Bots tell the first 14 openings of a map apart, so the 14 that matter for routes come first in the map file | no |
| 6 | Doors by hand, once lane B's bots open them | no |
| 7 | A third size, 1.5 m, for the dorm rooms (below) | to be seen |

**Still doors stay.** St. Jasper's has 228 leaves that never move, many of them cover. None is replaced by this.

## The dorm rooms' own doors

154 of those 228 still leaves are 1.5 m wide, as the owner asked in November: the opening is 2 m, brought in by a jamb on either side (the piece's *Room doors* option; all 39 dorm pieces use it). A door that moves is 2 m at least, since bots can't find their way through 1.5 m by themselves; an open still leaf carries them on a link of its own (`sim/passages.ts`).

- **First round: they stay still.** The Dorm preset goes where the opening is 2 m.
- **After step 6: a third size, 1.5 m, with the same link,** shut off while the door is shut or locked. It keeps the owner's width. Lane B's bots have to know it.
- **Not:** widening the openings to 2 m.

Past the first 14 openings of a map a **locked** door is walked up to in vain. That counts for step 7; `OPENING_BITS` stays as it is now.

## The older styles move as they are drawn (DOORS-OLD-STYLES, 29 December 2026)

Oak, Vault, Saloon, Arched, Painted and Portcullis were drawn swinging or rising while two unseen leaves slid into the wall for shots and bodies. They have their drawn motion in the same table now (`doorMotion`, `olderLeaves` in `sim/scenarioDefs.ts`), and the drawing takes its angle from it. Sizes, the 0.6 s, ids, settings and the map format are as before.

- **On the maps:** 61 doors on nine maps. St. Jasper's: 10 Oak. Sandfall Colosseum: 16 Oak, 12 Portcullis. Vinefall Sanctum: 4 Portcullis. Market Town and Qasr Medina: 1 Portcullis each. Dustwater: 1 Saloon, 1 Vault. Serene City and Whiteout Station: 1 Vault each. The coverage map: 3 Oak, 4 Portcullis, 2 Vault, 2 Arched, 1 Saloon, 1 Painted. `packages/shared/test/oldDoorsMaps.test.ts` goes through each from both sides and stands in it, beside the bodies they had: as far as before, and none shuts on somebody.
- **What changes in play:** an open leaf stops shots where it stands, never a body. While a door opens, a body goes through from half open on (a swing), or once there is room under it (a Portcullis). A shut Saloon door lets shots pass over it (2.11 m) and under it (0.69 m).
- **A Vault swings a little faster** than it was drawn (0.83 s before): with its body, 0.6 s.
- **Where a leaf meets a wall:** an Oak door and a Vault turn past a right angle, so at the end their inner edge lies a few centimetres in their own wall, as it always was drawn. Nothing on a map was moved.
- **Not changed:** a Blast door's leaves are drawn 40 cm thick and stop shots as if 20 cm; they do slide. A Portcullis that is all the way up stops nothing, as every leaf that has gone into its wall: its lowest 30 cm, seen under the lintel, is air for shots.
