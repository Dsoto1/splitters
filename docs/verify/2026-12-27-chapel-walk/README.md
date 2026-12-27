# The chapel's walk, the green and Brennock Hall's north door

27 December 2026, St. Jasper's helper session (lane A), for lane A's lead. The owner's approval "Chapel walk and landscaping" (GPT's MASTER.md, "Five campus approvals"). On `wip/stj-rooms-20261226`, on top of candidate c) 22ab195b0.

**In short:**

- **The walk** goes straight from the avenue to the chapel's steps, in brick with a pale edge, stone benches, dark mulch and low shrubs. Two oaks frame it; doorway and window stay open.
- **The green** gets six mature trees; **Brennock's north door** a brick threshold and two planted beds.
- **No start moves, every way stays open.** The start by the chapel is seen from slightly fewer places than today.
- **The map's paths are nearly used up:** 63 of 64 afterwards. That's why the worn ground stays small (below).

**Nothing is on the map yet.** All of it is a copy, made with MapMaker's own steps in two lists that can be placed one without the other.

## 1. The walk (list 94)

![The walk, today and on the copy, High and Low](sheet-walk.jpg)

- The ground rises evenly, by 1 degree, from the avenue to the steps. The light brick slab before the steps gives way to the walk's own brick.
- The side path from the south stays and now ends at the square before the steps.
- The second oak and the soil rounds under both trees are new; the southern oak was there.

## 2. The green and Brennock's door (list 95)

![The green and the door](sheet-green.jpg)

- Three oaks and three maples, none on a walk, each with a low bush and tufts of longer grass at its foot.
- From the green's west end DeVarne's tower stays in full view down the brick walk. From the walk by the avenue one oak now stands before it.
- The beds end at the doorway, two laurels stand beside it, and the way in is as wide as before.

**Left out, because of the 64 paths:** soil rounds under these six trees and a trodden way across the green. Painted ground would do it without a path, but on Low it shows hard squares of 2.5 m. If you want it, old paths could be joined first; I haven't looked for which.

## What it costs

| | Today | With the walk | With both | Limit |
|---|---|---|---|---|
| Solid blocks | 2,964 | 2,971 | 2,973 | 3,000 |
| Props | 1,481 | 1,485 | 1,485 | 1,500 |
| Kinds of prop | 120 | 120 | 120 | 120 |
| Lights | 225 | 225 | 225 | 256 |
| Paths | 58 | 62 | 63 | 64 |

Draws and triangles, nobody else on the map, the same build with either map laid in: the 14 starts nearest the chapel and the green, eight ways round, 112 views, the middle of five settled frames each.

| Setting | Draws, mean today | Mean with both | Dearest view today | Dearest with both | Triangles, mean today | Mean with both |
|---|---|---|---|---|---|---|
| Low | 176.9 | 178.0 | 322 | 322 | 954,000 | 958,000 |
| Medium | 254.1 | 256.4 | 427 | 428 | 1,188,000 | 1,195,000 |
| High | 332.6 | 332.7 | 539 | 539 | 1,583,000 | 1,581,000 |

No single view rises by more than 18 draws (Medium, `spawn_2933`), and the dearest views stay where they are. Two counts of the same map already differ by that much here and there.

## Starts and routes

| Checked with both lists | Result |
|---|---|
| All 41 starts, three body sizes | all free |
| Bots' ways from every start and flag to the flags, hills, pickups and mounted guns (1,888) | all there; 0.15 m longer on average |
| Ways to the flags | at most 2.6 m longer |
| Longest single change | 12.3 m longer, 16.7 m shorter |
| Places a body can't leave | none |

From how many places outdoors within 90 m (a 2 m grid) somebody standing sees whoever stands at the start, bushes not counted as cover:

| Start | Places | Today | With both lists |
|---|---|---|---|
| `spawn_2906`, by the chapel | 5,764 | 4,207 | 4,089 |
| `spawn_2925` | 5,242 | 2,712 | 2,657 |
| `spawn_2926` | 4,873 | 642 | 618 |
| `spawn_2933` | 5,411 | 3,055 | 3,037 |

## Not tried

- Real matches on the copy, and a phone.
- Noon and dusk in pictures: these are all taken at 15:00, for the shadows. A match on the map starts at noon, and that stays.
- Medium in pictures; it is only counted.

## Files

- [draft-chapel-walk.json](../../map-briefs/st_johns/draft-chapel-walk.json), SEED=253, 49 steps.
- [draft-green-and-door.json](../../map-briefs/st_johns/draft-green-and-door.json), SEED=254, 72 steps, laid on top.
- Both laid afresh on c)'s map give the photographed copy (same content hash).
