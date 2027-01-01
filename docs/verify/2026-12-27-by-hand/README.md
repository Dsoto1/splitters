# MapMaker by hand, 27 December 2026: what was still owed

Main's released build (`87d6aafb5`), served on this machine; Chromium with its software renderer. A script moved the pointer,
pressed the keys and clicked the buttons; the camera, the tool in hand and the things to hang were set through the editor's
own objects. Every picture on this page was opened and looked at.

## Roof walls on the ten maps not tried before

On each map: opened, every piece of its roof walls counted in the scene against the map's own count; the thing nearest to a
roof wall moved a metre and put back with Ctrl+Z; a plank laid at the roof line, looked at, walked over in a Test, taken away
with Ctrl+Z; then a walk at the closed wall in a Test, upright and lying down.

| Map | Pieces of wall | Out over the plank | Upright, one stops before the face | Lying down |
|---|---|---|---|---|
| Serene City | 110 | yes | 0.55 m | 0.38 m |
| Diamond Park | 150 | yes | 0.55 m | 0.38 m |
| Glasswork Office | 90 | yes | 0.95 m | 0.46 m |
| Halcyon Station | 93 | yes | 0.82 m | 0.82 m |
| Hollowmere Manor | 111 | yes | 0.95 m | 0.46 m |
| Mercy Ward | 94 | yes | 0.55 m | 0.38 m |
| Shingle Point | 49 | yes | 0.95 m | 0.46 m |
| St. Jasper's | 130 | yes | 0.95 m | 0.46 m |
| Coverage Test | 132 | yes | 0.95 m | 0.46 m |
| Underdrain | 43 | yes | 0.95 m | 0.46 m |

- **No piece missing, on any of them:** none hidden, none without its material, before and after the edits and the Tests.
- **The plank opens the wall and its ends are closed.** After Ctrl+Z the picture of the wall is the same as before on all ten
  (no point of it more than 12 of 255 off).
- No page errors.

![The ten maps' roof walls as opened, with a plank at the roof line, and after the undo](roof-walls.jpg)

On Diamond Park a higher wall stands close before the plank and hides most of the opening from this side.

## A building too long

A room of 64 by 2 bays (256 m) drawn in one drag on an empty 320 m map: built, one step.

- **Eight bays more at its end are refused, before and after letting go.** Held, the preview is red and the card says "Too
  long: a building reaches at most 256 m from where it was started"; let go, the message at the bottom says "Room: nothing
  changed. Too long: …". The map is the same to the last letter, and there is no step to undo.
- Two bays more are taken (264 m: the limit counts from where the building was started); one Ctrl+Z takes them back.
- In the Structure Designer six bays more were drawn at its west end (280 m). Save refuses it: "Can't save: Too long: a
  building reaches at most 256 m from where it was started"; one stays in the designer with the drawing, and "Back to map",
  Discard, leaves the map as it was.

## What hangs, and what floats

On an empty map with a house: boards and shelves on its walls inside and out, a chandelier under the ceiling, a crate across
two others, three logs in a pile, and three things left in the air. The Problems list says "3 props float above the ground".

- **"Settle all props on ground" brings down only those three.** The boards, the shelves, the chandelier, the crate on the two
  others and the logs stay to the millimetre.
- One Ctrl+Z puts all three back in the air; Ctrl+Y settles them again.
- Saved, the page loaded anew, opened: the same heights, and the list is empty.

## A stairway out of a cellar

A house of 4 by 3 bays; "Dig basement" gives it a cellar with its stair. The cellar drawn four bays further east, a straight
stair up in that part, and a Test from there: one walks out of the cellar into the open.

**Found: nobody could walk into a house with a cellar.** Its walls draw the lawn along the house down by some 40 cm, and one
stops at the door. Fit ground, a raised lawn or a laid path didn't help; a step did. Since then, on
`wip/fixes-20261226-editor2`:

- the Problems list names such a door, by the ground as it is played, and puts a step before it with one press
  (docs/BUILDING_KIT.md, "Doorway sills"); tried here on that branch's build: before it nobody gets in at the door or at an
  arch, after it one walks in at both, undo takes the steps away. A door upstairs that opens on to a hill has the same fault
  and is named too (tried in the browser further down);
- Fit ground no longer digs a pit 4 m deep round a house with a cellar;
- the cure of the lawn itself lies ready for the next map format step
  (docs/map-briefs/st_johns/patches/cellar-lawn.patch).

![The long building refused; what hangs and what floats, before and after Settle; the door over a cellar, before and after its step](by-hand.jpg)

### The door warning on main

Once more on main's own build after it landed there (`85e55854a`), the same house: a door on its south side, an arch on its
east side, a cellar under both. A Test without bots, straight at the middle of each.

- **Before:** the list names both (46 cm up, a player gets up 41); one stops 0.42 m outside the door, and outside the arch.
- **"Put a step there"** puts a step before both at once and both lines go. Ctrl+Z takes both steps away and the lines are back;
  Ctrl+Y puts them again.
- **After:** one walks in at both, 6.3 m and 5.1 m past the wall. No page errors.

![The list and the door before; the door and the arch with their steps; the walks in at each, before and after](door.jpg)

**A door upstairs that opens on to a hill,** the same way: a house of two storeys against a hill whose ground lies 15 cm under
the upper floor. The list names it (46 cm: the walls under it draw the hill down); one stops 0.42 m outside; the step put, one
walks in on the upper floor, 4.1 m past the wall. Undo and redo as above, no page errors.

![The house against the hill; its upper door before and after; the walk in, before and after](door-upstairs.jpg)

## Not tried

A graphics card, touch, and a gamepad: this machine has none.

## A house on a hill

Afterwards, on the repair's own build beside main's (`87d6aafb5`): a plateau 40 m wide, its top 15 cm under Level 1; a house of
4 by 3 bays drawn on it with the mouse, a door in its south wall; then the buttons of its card.

| | Before | Now |
|---|---|---|
| **Fit ground** | the hill dug away under the house, 3.85 m deep | the ground 15 cm up to its floor |
| **Settle** | the house 4 m up, off the hill | "it is on the level nearest the ground already" |
| **Plinth, 1 m** | up a metre with nothing under it; in a Test one is stopped at the door | a base and steps; one walks in |

Ctrl+Z puts each back. A room drawn against the house on its plinth joins it. No page errors. While such a house is drawn, the
card now says "on the hill: it stands on the ground here" (it spoke of supports that nobody sees).

![Fit ground, Settle, a Plinth and its door: before above, now below](hill.jpg)
