# The halls' outsides, one at a time

24 December 2026, Architecture session, for lane B's lead. Game pictures of the team's common copy with my two DeVarne lists and the
campus session's drafts for Brennock, Wexcombe, Lantern Hall and Aldergrove on it; **nothing here is on the map.** The reference
is described in `docs/map-briefs/st_johns/OWNER_NOTES_2026-11-21.md`.

**Four halls get something, four need nothing from me.** I recommend all of it. It costs no prop and no light, and it takes the map's
solid blocks down: the round turrets are built from 60 fewer, all the additions together take 11.

| Hall | What differs from the reference | What I offer | Solid blocks | Sheet |
|---|---|---|---|---|
| **DeVarne** | The owner's notes name slit windows in the round turrets; ours are blank. The top window over the north door is wide and arched there, a single sash here. A white ceiling shows behind the north battlement. | Three dark slits up the outer corner of both turrets, the arched window, the ceiling in stone | +6 | [30](30-devarne-outside.jpg) |
| **Clock tower** (Wexcombe) | The paving leads to a bare hole in the wall, and the stair's core behind it looks like a blank speckled panel. | A door frame of dressed stone, the stair in the same stone. The plinth ends at the door (a patch, below) | +5 | [31](31-clock-door.jpg) |
| **Lantern Hall** | The upper storey is dark red timber. Ours is nearly black: it wears clay roof tiles. | Painted boards in dark red | 0 | [32](32-lantern-hall.jpg) |
| **Marchbank gym** | Rough pale stone on the round tower and round the door, smooth pale panels between. Ours is white marble with swirls. | Those two stones | 0 | [33](33-gym-front.jpg) |
| **Harlan Pryce** | Approved by the owner as it stands | Nothing. Its three turrets get lighter and look the same | 0 | [36](36-halls-as-they-are.jpg) |
| **Aldergrove, Brennock, Wexcombe** | What was missing is in the campus session's drafts | Nothing more | 0 | [36](36-halls-as-they-are.jpg) |

The same views [on Low](34-halls-low.jpg).

## The lists

| List | Steps | Goes on after |
|---|---|---|
| `steps-gym-stone.json` | 22 | the common copy |
| `steps-lantern-timber.json` | 3 | the common copy |
| `steps-devarne-stair-head.json` | 1 | the common copy |
| `steps-clock-door.json` | 6 | the campus session's Wexcombe draft, which gives the stair its terrazzo. Its first step would sit better in that draft |
| `steps-devarne-after-patches.json` | 3 | the pieces on `wip/campus-pieces-2`; the choices don't exist before |

**Counted** with my DeVarne lists on the common copy: 2,771 solid blocks, 1,493 props, 116 kinds, 218 lights, 127 draws. With the lighter turret and the
arched window in and their list applied: 2,717 blocks, the rest the same. The common copy alone holds 2,745.

**For whoever applies them:** all lists in one run of `tools/maps/apply-steps.ts`, or a seed for each. With one seed for all, two lists that place
blocks can draw the same id, and the second is refused. `base.sh` gives each its own since 708aba3bd.

## The three changes to pieces: joined

All three are on `wip/campus-pieces-2` (cff383cdb) with the second set of pieces, and off my list. The choices kept their names, so
`steps-devarne-after-patches.json` fits them.

| Piece | What changed | On this map |
|---|---|---|
| Round Corner Turret | From 31 blocks to 19 with the same outline, and "Slit windows" as a choice. **The version that counts is the lead's,** `docs/coordination/2026-12-24-round-turret/round-turret-numbers.mjs` on `wip/notes-lead`; my script for the same is gone from this folder | five turrets, **60 blocks fewer**; three more for each turret with windows |
| Stair End Bay (3 floors, roof stair) | One more choice for its end wall: windows on every floor, the top one wide and arched | 0 |
| The clock tower's plinth | It ran 60 cm into the wide doorway, a stub in front of the stair. It ends at the door's edge now | 0 |

**The saving is measured, not only counted.** Rays from every degree at twelve heights, 4,320 a turret, against the walls the game itself
collides with, before and after my script: on Harlan Pryce's three turrets not one differs. On DeVarne's two only the new windows do, by the 2 cm they stand proud.

## Two things left as they are

The lead agrees with both (24 December).

1. **The same windows on Harlan Pryce's three turrets.** [Sheet 35](35-pryce-turrets.jpg), 9 blocks. The owner approved that hall without them.
2. **Lantern Hall's base** wears the campus stone. The reference has dark round fieldstones with pale joints. None of the four stones I
   held against it comes close.

## What I still fault

- **DeVarne's slits** are flat dark strips without a frame. Right from the lawn, plain from close by; a stone frame would take three more blocks each.
- **The arched window's head is stepped,** as on every arched window of the kit.
- **The gym's tower has eight sides,** and the courses of its stone don't meet at the corners.
- **Lantern Hall's boards** run on without a post or a joint, where the reference has timber posts between the windows.
- **The clock tower's front stays in shade** all afternoon; its frame shows because it is pale, not because it is lit. It is a doorway without a door, as before.

## Seen on the way, not mine to change

- **Gym:** the brick side walls stand up above the curve of the roof, and pale plinth stones lie like dashes along their foot (both the building kit, lane A).
- **Cairn:** cut blocks in courses, where the reference has rounded fieldstones. A change of model, low priority.
- **Doors on bare grass:** the gym's, Harlan Pryce's west door, the end doors of Brennock and Wexcombe. The first two
  have a walk in [the grounds](GROUNDS.md).
- **Beds along the walls:** the reference has them, our halls have none. Also with the grounds.

## Tested

- **The three changes to pieces, as I handed them over:** 158 of 158 set-piece tests in seven files with both scripts in, 126 of 126 in four files with the plinth's
  patch on top. How they passed once joined is lane A's to say.
- **The clock tower's door, walked** with the game's own movement along the ways bots take, both ways, walking and running, in all three sizes:
  lawn, walk, doorway, hall, stair. All 180 walks arrive. 2.40 m clear between the posts, 2.70 m of headroom.
- **Seams:** MapMaker's own check finds 236 places on the whole map, with and without all this.

## Not proven

- Real graphics cards and phones: the pictures come from a software renderer, and nothing was timed.
- The rough stone is new to this map and the marble leaves it; that is about 110 KB more to download. The number of draws stays the same.
