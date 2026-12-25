# The drill field: an assault course

25 December 2026, Architecture session, for lane B's lead. Number 5 of [the walk](WALK.md), last and alone. **A proposal: it changes how the field plays,
so Capacity plays matches with it before the owner sees it. Nothing here is on the map.**

**[Plan](85-drill-plan.jpg)** · **[before and after](86-drill-before-after.jpg)** · **[the obstacles](87-drill-obstacles.jpg)**

`steps-drill.json`: 51 steps, seed 205, **+9 blocks of the 13, no prop.** It goes on after the four lists before it, and just as well on the common copy alone:
it needs only the three oaks. The other four blocks go back to you.

## What it does

- **The three oaks leave the field.** They stand in one row with a maple behind the north wall.
- **A track of mulch** runs along the west line, 5 m wide, 29 and 30 m long: the same material and colour as in the beds. The middle stays open, 14 m wide, where
  one comes in from the street.
- **South half:** log hurdle, hedge, two balancing logs, climbing wall, log hurdle. **North half:** log hurdle, ramp, two balancing logs, log wall, hedge.
- **The other 27 of the field's 32 m stay a parade ground:** lawn and white lines, nothing on it. Starts, pickups, lines and walls stand where they stood.

The hurdles, the balancing logs and the log wall are 30 of the game's own fallen logs. They are plants to the map, so they cost neither a block nor a prop.

## How it plays, as far as numbers go

**Getting over.** Bodies of three sizes, sprinting and running, both ways, eleven lines over each obstacle: 1,571 of 1,584 get over. The other 13 ran square into a post or the end
of a log. The whole course takes 9 to 16 seconds. The climbing wall had to be 40 cm deep: large bodies found no hold on a thinner one.

**Cover.** Eight guns in a real match, 8 m before the obstacle, somebody right behind it; hits of 32:

| | Crouched, chest | Crouched, head | Standing, chest | Standing, head |
|---|---|---|---|---|
| Open field | 28 | 28 | 28 | 28 |
| Log hurdles, 1.1 m | 3 to 4 | 5 to 7 | 26 to 28 | 26 to 28 |
| Log wall, 1.6 m | 3 | 7 | 5 | 24 |
| Hedges, 1.1 m | 0 to 1 | 3 to 5 | 16 to 28 | 26 to 28 |
| Climbing wall, 2 m | 24 | 24 | 24 | 24 |
| Ramp, 1.4 m | 20 | 1 | 20 | 28 |

So logs and hedges are cover for whoever crouches. **The climbing wall and the ramp only hide:** rounds go through sawn boards everywhere in the game.

**How open the starts are.** Share of the places within 80 m that see somebody's chest there:

| Start | Now | With the course |
|---|---|---|
| in the north of the course (−175, 21) | 70 % | 58 % |
| in the south of the course (−176, −23) | 73 % | 63 % |
| in the middle of the field (−156, −3) | 85 % | 84 % |
| the three by the flagpole's walk | 76, 84, 94 % | the same |

I had feared that the start in the middle would stand bare without the oaks. It stands as bare as before: their trunks covered next to nothing.

## What I see in the pictures

31 views on High and on Low, eleven of them beside the field as it was.

- **Good:** the course reads as one at first sight, from the street's gate and along the track. Logs, boards and mulch belong together, High and Low look alike. With the oaks
  gone the halls and the chapel stand free behind the field.
- **Weaker:** from the flagpole the course is a thin line, and the field looks emptier than before, because the oaks gave it height. In the sun the mulch is redder
  than in the beds, almost like a running track. The stone wall behind the course is very dark at 15:00, as before.

## Checked

Capacity's `check.sh` on f50ecd4c7, all five lists on the common copy (content `deee4ffdfecb`). **Everything passes but one point, the head room at the ramp, and there the test is
wrong, not the ramp:**

- **Head room.** Between two points of a way the test draws a straight line. Over a ramp that goes up and down again it lands on the ground beneath the boards and measures 0.60 m. Bodies of all
  three sizes walk up and over it both ways without a jump. With the height taken from the bots' floor nothing but sky lies over all 70 ways. For Capacity's `headroom.mts`, in the loop of
  `least`: `const q = nav.closestPoint({ x, y: y + 1.2, z })`, and `q.y` in place of `y` where `q` lies within 0.2 m.
- **Walks, both ways, small, usual and large body:** 140 of 140 between 24 places in each size: along the track, across it, to the gate, the walls and the flagpole.
- **Loose bodies,** 144 small and 144 large round the course, 20 s at random: none shut in, none caught.
- **Bots' ways:** 1,888, all found. By this list alone 4 cm shorter in the mean; 15 are more than 5 m longer (at most 14.1 m, 152 to 166 m, from the start in the south of the course), 21 more than
  5 m shorter (at most 13.5 m).
- **Counts:** 2,846 solid blocks, 1,494 props, 118 kinds, 225 lights, 258 tiles, estimate 132 (131 before), 1,040 KB (1,028 before). 93 of 96 partitions, as asked. Traps 0; the map check passes with the
  same four notes; no piece of the two old packs added.
- **Plant draws on Low,** worked out at 29 places round the field, not measured: 4 more in the mean, 9 at the worst; the logs make nearly all of it.

## Not proven

**Nobody has played it, and no bots' match either.** The runs, shots and lines of sight are the game's own code without players. Pictures are this container's software; no
night pictures, no measured draws or frame times.
