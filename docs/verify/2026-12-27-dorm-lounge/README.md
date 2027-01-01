# Harlan Pryce: behind the stair, and the way into the lounge

27 December 2026, St. Jasper's helper session (lane A), for lane A's lead (order of 15:45 UTC, after the owner's screenshot). On `wip/stj-rooms-20261226` ae5b598f5. The lounge on the ground floor by the stair: blue rug, sofa, two chairs, low table.

**In short:**

- **The gap behind the stair is an empty recess, not a hole.** Nobody sees or shoots through it, and it holds nobody. It looks unfinished, though, and one wall closes it.
- **A small fault next to it:** the end of a mulch bed outside sticks 4 cm through the wall into the recess's back corner, a brown crumb on the floor.
- **The wider opening** shows the whole lounge from the corridor. It also opens it to fire: a third more lines of sight.

**Placed on 27 December 2026 as step 96,** after the owner's yes (GPT's MASTER.md, "DORM-LOUNGE", 17:33 UTC): the recess is closed, the mulch bed 10 cm shorter, the 2 m doorway stays. One solid block more; starts, bots' ways and traps as before.

![Before and as placed](sheet-placed.jpg)

Below is the page as it stood before; its pictures at the right come from copies.

## 1. The recess behind the stair

![Behind the stair's high end, today and closed on a copy](sheet-recess.jpg)

**What it is.** The straight stair rises toward the hall's east end and stops 1.1 m before it, because its landing on the floor above needs that room. Below the landing the space stays empty: 1.1 m wide, 2.7 m deep, 3.5 m high. The armchair stands across half of its mouth.

**Is it a hole?** No.

| Tried | Result |
|---|---|
| Rays from inside the recess, standing, low down and in its mouth, against the walls round it (980,000) | none gets through |
| Thin lines between stair, wall and floor, from 24 places on this hall's three floors, standing and crouched | only between the bars of the railing |
| Three body sizes, walking in and out | the armchair stops all three, both ways |
| The same with a jump | in after 0.8 s, out after 0.6 s |
| 40 bodies of each size let loose inside for 20 seconds, with a jump now and then | all 120 out, half of them within 2.4 s |

**The other floors:** the next flight's recess is the landing where this one arrives, so it is open and used. Only the ground floor has a dead one.

**The end stair bays** (all nine on the campus, both of Harlan Pryce among them) are built with another stair, which turns round a middle wall. The same search for thin lines on their three floors, eight places each: only the railings' bars, and once the slit beside an open door's hinge.

**Where it sits:** in the shared stair tile (`core.stairs_side`), as that tile is meant: it needs the landing. On this map only the Barracks Centre uses it, once. So the tile stays as it is, and the recess is closed here (lane A's lead, 16:48 UTC; placed only after the owner's yes):

- one wall flush with the stair's side, 1.12 m wide, in the stair's own terrazzo: one solid block. The stair then simply reaches the wall, and no seam shows;
- in the same step the bed outside 10 cm shorter at that end (`block_5ogyvj8jx5`).

The step: [steps-96-lounge-recess.json](../../map-briefs/st_johns/steps-96-lounge-recess.json), SEED=255. Tried on a copy: these two things change, nothing else.

## 2. The way into the lounge

![The opening today and 3 m wide on a copy](sheet-opening.jpg)

| | Today | On the copy |
|---|---|---|
| Opening | 2 m wide, 2.6 m high, dark timber frame | 3 m wide, 2.8 m high, plain plaster edges |
| Three body sizes from the corridor round table and chairs and up the stair | 3.5 s each | 3.5 s each |
| From the west, cutting the corner | all three catch on the jamb | through in 1.4 to 1.5 s |
| Places in the lounge and in the corridor that see each other, at chest height | 13.1 % of the pairs | 17.4 % |
| Corridor places that see any of the lounge | 196 of 555 | 214 of 555 |
| Draws at the two nearest starts (`spawn_2902`, `spawn_2903`), twelve ways round, middle and dearest view | High 294, 493; Low 149, 277 | High 294, 495; Low 149, 277 |
| Solid blocks | | 2 more |

- **What it gains:** from across the corridor one sees the sofa, both chairs and the stair instead of a corner of them, and the turn is easier.
- **What it costs:** who sits or crouches in the lounge is seen from more of the corridor, and the hall loses one of its frames; every other doorway on this floor has one.
- **Unchanged:** the broad arch beside it, the doors into the rooms, the turn upstairs, the starts.

**Decided** (lane A's lead, 16:48 UTC): the opening stays as it is, 2 m with its frame, like every other doorway on that floor.

## Not tried

Matches with bots on either copy, a real graphics card, the copies on Medium in pictures.
