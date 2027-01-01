# The two short ends at the low west wing's arch

26 December 2026, on main's map (content de9c985e4a38). A proposal for lane A; nothing applied.

![Above: main. Below: with the stone foot.](west-wing-foot.jpg)

**What they are.** Not loose stubs on the grass, as my first note said, but the ends of two foot bands that meet at the corner post, at about -140, -68:

| End | Belongs to | Where |
|---|---|---|
| Red, 60 cm high | the stair hall next door, `setpiece_4tw978dgz3` (Stair End Bay, red dressing): its facade's foot band, which shows for 13 cm between the hall's buttress and its corner. A second bit, the end of its west side's band, shows as a dark red patch beside the post | x -140.24 to -139.87, front at z -67.76 |
| Pale, 45 cm above the wing's floor | the wing, `bld_r4pyyfgjon` (piece `local.building_12`), wall part 4: the foot the game draws at each pier of the two arches. Drawn only, not solid | x -140.40 to -139.94, front at z -67.94 |

**How they came about.** The wing was set against a hall that carries its red band round the corner, so two bands of different colour, height and depth end in the same 50 cm. The stone pier of steps 38 and 39 (`block_iywu1l1pe2`) hides the hall's old buttress behind the post; the bands' ends stand 10 to 30 cm in front of that pier and stayed in sight.

**The smallest cure:** one block, a stone foot 62 cm high from the buttress to the post, in the post's stone: [`steps-west-wing-foot.json`](steps-west-wing-foot.json), 2 steps (place, paint). Tried with MapMaker's own steps on a copy of main's map: one block more, nothing else changed. It reads as the post's foot, like the pale one at the middle pier. It is 0.56 m wide and 0.29 m deep, clear of the arch's opening.

Pictures at 15:00 on Low, all looked at. Not done: High, the content check, the walks. Lane A chooses the seed. Left as they are: the red band inside the wing's room, which belongs to the hall's west wall, and the pale foot at the wing's other piers.
