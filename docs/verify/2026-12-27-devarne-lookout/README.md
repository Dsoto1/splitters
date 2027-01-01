# DeVarne's roof: the three-arch lookout, refined

27 December 2026, St. Jasper's helper session (lane A), for lane A's lead. The owner's approval "DeVarne rooftop and facade" (GPT's MASTER.md, "Five campus approvals"). Lane B's prototype of 24 December ([ROOF.md on `wip/stj-architecture`](https://github.com/Dsoto1/splitters/blob/4e2800583/docs/verify/2026-12-24-stj-architecture/ROOF.md)), tried on candidate c)'s finished map.

**In short:**

- **The dark recesses are light,** also at 15:00, when the whole wall lies in the tower's shade.
- **The stonework joins the tower.** Its dressed stone is the campus's own, and the slits at both ends are closed.
- **Stepped platform, crest and low battlements** are as they were.
- **Fire goes both ways.** Whoever stands up there can be hit from practically everywhere they see, from the north, the front and the south.

**Placed on 27 December 2026 as step 97,** after the lead's go. The sheet was made on the copy; the placed piece has the same shape, its sloped copings a shade greyer on the lead's wish ([on Low](placed-low.jpg)).

![Today and on the copy](sheet-lookout.jpg)

## What I changed on the prototype

| Asked for | Done |
|---|---|
| Lighten the dark recesses | A thin panel of pale dressed stone at the back of each arch, behind the forked bar |
| Blend the stonework into the tower | Frames and edges in the campus's own trim, the sloped copings in the same stone one shade calmer, instead of a grey of their own; one narrow block at each end closes the slit between the lookout and the tower's corner turret, full height, in the wall's stone |
| Keep platform, crest, battlements | Untouched: same steps, same measures, same collision |

## Cover and return fire

Four places on the lookout against somebody standing on every free metre of this roof, and on a 2 m grid on the ground and other roofs within 90 m. A line from one's eye to the other's head, chest or hip counts as a clear shot. Each cell: **both can hit / only from the lookout / only from there**, of all places on that side.

| On the lookout | Roof north (stair head) | Roof in front | Roof south | Ground and other roofs |
|---|---|---|---|---|
| North battlement, standing | 170 / 0 / 0 of 190 | 88 / 0 / 0 of 88 | 623 / 0 / 0 of 624 | 638 / 20 / 1 of 5,817 |
| North battlement, crouched | 67 / 0 / 4 of 190 | 31 / 0 / 4 of 88 | 428 / 0 / 0 of 624 | 277 / 31 / 2 of 5,817 |
| South battlement, standing | 177 / 0 / 0 of 190 | 88 / 0 / 0 of 88 | 624 / 0 / 0 of 624 | 313 / 4 / 1 of 5,817 |
| South battlement, crouched | 105 / 0 / 0 of 190 | 31 / 0 / 4 of 88 | 520 / 0 / 4 of 624 | 137 / 1 / 1 of 5,817 |
| Middle arch, standing | 149 / 3 / 0 of 190 | 86 / 0 / 0 of 88 | 441 / 38 / 0 of 624 | 171 / 1 / 1 of 5,817 |
| Middle arch, crouched | 64 / 2 / 0 of 190 | 82 / 0 / 0 of 88 | 126 / 36 / 0 of 624 | 96 / 10 / 0 of 5,817 |
| Top of the steps, standing | 176 / 0 / 0 of 190 | 88 / 0 / 0 of 88 | 624 / 0 / 0 of 624 | 352 / 13 / 4 of 5,817 |
| Top of the steps, crouched | 145 / 0 / 0 of 190 | 88 / 0 / 0 of 88 | 362 / 2 / 0 of 624 | 217 / 4 / 0 of 5,817 |

- **The battlements** hide a crouched player from two thirds of the roof in front and from part of both sides. They can't shoot from there either, so it is a place to reload, not to hold.
- **The middle arch** is the one place with an edge: 38 far spots in the south see less of whoever stands in it than it sees of them (36 crouched). It is open to the whole front.
- **Today, on the bare roof,** the same places see and are seen by all but a few of the 942 spots.
- **What it opens:** standing 60 cm higher behind the north battlement, one sees 658 places on the ground and on other roofs instead of 420.
- Lane B's table of rounds through the battlement (pistol to sniper) is of 24 December. The stone and its thickness are the same; I didn't fire them again.

Script: [duel.mts](../../map-briefs/st_johns/scripts/duel.mts).

## Routes, roofline, rooms

| Checked | Result |
|---|---|
| Three body sizes between eleven places: from the stair head, from the front, from the south, onto the platform and into the arch, walking and running (660 walks) | all arrive |
| Bodies let loose at random round the lookout for 20 s, 60 of each size | none shut in |
| Bots' ways on the whole map (1,888) | the same, to 1 cm |
| All 41 starts, places nobody can leave | free, none (on the placed map) |
| Starts in sight from the spot | twelve before, all 81 m away or more; two more now, `spawn_2908` (84 m) and `spawn_2909` (111 m). The rest of this roof sees both already, from nearer (70 m and 97 m) |
| The roof, its parapet, the rooms under it | nothing moved or taken away; the piece's own test watches it |

## What it costs

| | Today | With the lookout | Limit |
|---|---|---|---|
| Solid blocks | 2,973 | 2,976 | 3,000 |
| Tiles | 258 | 259 | |
| Props, kinds, lights, paths | 1,485, 120, 225, 63 | the same | |

Draws, nobody else on the map, one build with either map laid in, eight ways round: on the roof (in front, beside the stair head, on the platform, at the south end, 32 views) and at the four starts nearest to it (32 views).

| Setting | Roof, mean today | With the lookout | Dearest view today | With it | Starts, mean today | With the lookout | Triangles on the roof |
|---|---|---|---|---|---|---|---|
| Low | 185.3 | 185.0 | 224 | 223 | 181.9 | 182.0 | +4.0 thousand |
| Medium | 261.8 | 261.8 | 342 | 339 | 253.9 | 253.9 | -0.2 thousand |
| High | 330.5 | 334.9 | 405 | 405 | 329.1 | 329.0 | +6.9 thousand |

## What I still see

- The two small pale stones at the tower's corners are the parapet's own and stay.
- On Low at noon the copings and the steps' edges are still the lightest things on the roof, but no longer white. The draws were counted before that last change of shade.

## Not tried

- Matches on the copy, a phone, a real graphics card.
- Bots choosing the lookout: hints are the last of the five approvals.

## Files

- [steps-97-devarne-lookout.json](../../map-briefs/st_johns/steps-97-devarne-lookout.json), SEED=256: the piece, the block behind it, the two blocks at its ends.
- The piece: `content/setpieces/campus_roof.json` (`setpiece.roof_lookout`), its tile in `packTiles2.ts`, one on the coverage map ([steps-97-coverage.json](../../map-briefs/st_johns/steps-97-coverage.json), SEED=260).
