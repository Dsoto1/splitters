# Gardens, street ends and lawns

25 December 2026, Architecture session, for lane B's lead. Numbers 6 to 10 of [the walk](WALK.md) as one step list; it goes on after
[roads, court and post office](THREE.md). **Nothing here is on the map.**

**[Plan](80-planting-plan.jpg)** · **[gardens](81-gardens.jpg)** · **[street ends and drives](82-ends-and-drives.jpg)** · **[lawns](83-lawns.jpg)** ·
**[running past the doors](84-past-the-doors.jpg)**

`steps-planting.json`: 168 steps, seed 204, +10 blocks, no prop. All four lists together: 2,837 solid blocks (+14), 1,494 props (+2),
118 kinds, 225 lights, 258 tiles, estimate 131; the file grows from 975 to 1,028 KB. Content `ad96fbd44ff7` in Capacity's check.
Of my 17 blocks 3 are left. The 132 plants (32 trees, 57 shrubs, 43 hedges) are of kinds the map has already and count neither as blocks nor as props.

*Changed on 25 December, after the unit tests had run on the [map as it lands](LANDING.md). The sheets show the new state; the checks below are from before.*

- **One hedge on DeVarne's east lawn is half as long and stands nearer to the trees** (79, −47.6). In its old place the buggy that starts west of the old parish
  church stood before it for eight seconds. The other hedge there stays as it was.
- Thirteen shrubs beside a road stand 2 to 5 cm higher or lower, on the ground as the game levels it beside a road.
- The twelve steps for the post office's two drives are a list of their own, `steps-post-office-drives.json` (seed 206), and go with the post office.

## What it does

| Place | What is new |
|---|---|
| 6 Six houses | Low hedges before the front gardens, 0.84 m high, open where the door is; shrubs along the walls and porches |
| 7 Drives | They end somewhere now: the farmhouse's beside its porch, the long house's at its garage (it came from the border to the back wall), the one between the hall and the health centre at two shrubs, the walk beside it at the side door, the post office's west drive at its gate. The south-east loop closes, and the loop before the post office is one path from street to street |
| 7 Streets | The five that stopped in the grass end at a stone wall, 10 m long and a metre high, with a shrub on either side. The walls get the halls' rough stone with [the seventh list](LANDING.md#the-seventh-places) |
| 8 North-west lawn | An orchard: twenty small maples in rows |
| 9 DeVarne's east lawn | Six maples in two rows that lead to the old parish church's bell porch; two hedges of 1.5 m on the open side, 12 and 6 m long |
| 10 The gym's north lawn | Six maples and seven shrubs, clear of both starts; no track |

## What differs from the order

- **The end walls have no bar over them.** At the north-east gate it lies on piers 6.4 m high. Here it would take a block for each street,
  five in all, and the walls look finished without it.
- **No flowers.** I had 29 along the porches. They showed as a few red and white dots and took more than half of the list's draws on Low.
- **The walks to the houses' doors** wait for lane A's step that draws a path, as you said.

## Can one still find the doors, and is a start hidden?

Your two questions, worked out from the plants' own measures and looked at on [this sheet](84-past-the-doors.jpg).

- **Front doors.** From a line 10 m before the house, 31 points over 30 m, one always sees where the door is. At the brick house, the gable house and the rectory
  nothing new covers any of it. At the farmhouse, the cottage and the long house a shrub or a hedge covers the foot of the door from a slant: at least 60 % of it shows
  from every point, and all of it from 24, 14 and 21 of the 31. The openings in the low hedges are 3.2 to 3.4 m wide with the door in the middle; the cottage has no hedge before
  its door. Straight out of all six 8 m are free. Counted for the new plants alone: from some points an old tree stands before the long house's and the rectory's door, as it did.
- **The other 34 doors with something new within 30 m:** three lose a part to a hedge or a trunk. The cottage's porch and the long house's garage lose at most
  their lowest third; the old parish church's bell porch goes behind a trunk at 2 of the 31 points.
- **Starts.** Thirteen have something new within 25 m. Seen from 10 and 20 m all round, twelve show 98 to 100 % of whoever stands there and the one behind the health
  centre 93 %. Straight ahead of a start the nearest new thing is 7.2 m away, a low hedge one can jump.

## What I see in the pictures

All 61 views looked at on High and on Low, nearly all beside the one from before.

- **Good:** the brick house, the long house with its car before the garage, the gable house and the rectory look lived in. The five street ends look meant. The orchard
  gives the north-west lawn a middle distance without closing it, and the six maples point at the belfry.
- **Weaker:** the hedges in the shade are very dark, nearly black before the farmhouse at 15:00; it is the same shade as on the halls' walls. On Low the hedges and shrubs
  look a little chunkier than on High. The mist hides much of the rectory's and the post office's planting beyond 40 m on High.
- **From above**, on the [plan](80-planting-plan.jpg), the orchard's rows are plainly rows. That is meant.

## Checked

Capacity's `check.sh` on c4882fb5f, nothing failed:

- **Walks, both ways, small, usual and large body:** 300 of 300 between 46 places in each size: gardens, porches, drives, the orchard, the lawns, the street ends.
- **Loose bodies,** 144 small and 144 large, 20 s at random: none shut in, none caught. Least headroom 2.60 m.
- **Bots' ways,** all four lists against the common copy: 1,888, all found, 3 cm shorter in the mean. 45 are more than 5 m longer (at most 15.9 m, 231 to 247 m), 40 more
  than 5 m shorter (at most 38.6 m). By the planting alone it is 5 cm longer in the mean, 43 longer and 24 shorter: with the maples on DeVarne's lawn some bots
  walk through the old parish church and no longer past it. I tried six other spacings; none does better.
- **Draws on Low,** worked out with `plant-draws.py` at 59 places, not measured: 5 more in the mean, 9 at the worst. The first version had 14 and 35.
- Traps 0. Map check passes with the same four notes. No piece of the two old packs added. 93 of 96 partitions, as asked. Pickups and starts stand where they stood.

## Not proven

No real graphics card: every picture and time is this container's software. No matches played with it, no night pictures of the planting, and no draws or frame
times measured.
