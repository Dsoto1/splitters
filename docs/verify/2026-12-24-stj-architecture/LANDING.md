# The outdoor lists on the chain that lands

25 December 2026, Architecture session, for lane B's lead. The ground is the campus session's chain as it lands now, made with its `landing.sh` on today's
main (chapel and court are there): first buildings `962feb370edd`, Harlan Pryce `9b5f34d45962`, Athletics' gym with its flag and maples `109cb06a6b35`. All
three numbers came out as named. **Nothing is on the map, and the owner has not said yes to placing any of it.**

**Every list applies without a refusal, in any choice of them, with the new gym or without it; one command lands them whatever landed before, and no test has to
change.** All seven together cost 49 solid blocks and 2 props, no kind and no light; the draw estimate goes from 131 to 133 of the 136 it may be.

## List by list

In the order I would land them. Each row is the map with everything above it on. Blocks, props and lights are those with the gym; without it there are 38
blocks and 2 lights fewer in every row, the rest is the same.

| Landing | Lists and seeds | Steps | Solid blocks | Props | Lights | Estimate | After it, on the gym's landing | After it, on Harlan Pryce's |
|---|---|---|---|---|---|---|---|---|
| *before* | | | 2,820 | 1,444 | 223 | 131 | `109cb06a6b35` | `9b5f34d45962` |
| `walks` | walks 141, walk-gym 142, oak 146 | 33 | 2,820 | 1,444 | 223 | 131 | `130d0e12ee09` | `f5d8bd8cdf96` |
| `beds` | beds-mulch 143, beds-mulch-2 149, beds-plants 144, beds-flowers 145, cairn-flowers 147; with the gym on also gym-portal 148 | 597, 609 | 2,845 | 1,444 | 223 | 133 | `9f21379335e2` | `58a95c7ed536` |
| `roads` | roads 201 | 11 | 2,845 | 1,444 | 223 | 133 | `59cd7d69caef` | `76bc09edcf74` |
| `post-office` | post-office 203, post-office-drives 206 | 95 | 2,846 | 1,446 | 223 | 133 | `edf5d6d94af8` | `c9211bc1bbc4` |
| `planting` | planting 204 | 168 | 2,856 | 1,446 | 223 | 133 | `982cfbe57a00` | `d7227b463a28` |
| `drill` | drill 205, a proposal | 51 | 2,865 | 1,446 | 223 | 134 | `bbc2467d09fa` | `3612dc99da51` |
| `places` | places 207; with planting on also places-planting 208, with drill on also places-field-walls 209 | 30, 36, 40 | 2,869 | 1,446 | 223 | 133 | `773efbf1f535` | `5a2151838391` |
| *it may have* | | | 3,000 | 1,500 | 256 | 136 | | |

The kinds of prop stay at 120 of 120. The grounds are `walks` and `beds`: two names, because the owner approved Harlan Pryce without beds and may want one and
not the other. The map file grows from 823 to 1,033 KB.

**On the ground that comes first now** (`c0c6b556726f`: Harlan Pryce, the small mends, lane A's joined paths and the lamp post as step 35) every list goes on with its number, `walks` with its new one
(below), and all seven give `f00e95bc2a0e` (15:30 UTC): 2,831 solid blocks, 1,446 props, estimate 133. The numbers in the table are those of the older paths and the older `walks`.

## The seventh: `places`

Seven of the ten places of [the second walk](WALK-2.md). Before and after: **[High](95-places-high.jpg)**, **[Low](96-places-low.jpg)**.

| File | On the map it does this |
|---|---|
| `steps-places.json` | **1** the cobbled loop leads past Harlan Pryce's east door to the corner of Tamarack Street · **2** a slab of the walls' rough stone before three doors · **3** Lantern Hall's north porch in the hall's own stone · **4** the walk from Harlan Pryce's front door on over the lawn, between four maples · **6** the empty base by the flagpole under the chapel's cannon · **9** three spruces and a maple for the four jungle trees |
| `steps-places-planting.json` | **7, first half:** the five low walls at the streets' ends in the halls' rough stone. And a buggy 1.5 m aside ([below](#two-vehicle-routes)) |
| `steps-places-field-walls.json` | **7, second half:** the drill field's four walls in the same stone |

- **The command looks what is on the map.** The second file goes along when `planting` is on, the third when the assault course is. If the owner says "everything but the
  assault course", the field stays as it is, walls and all; nothing else is needed for that.
- **Tamarack Street has no hump at 1.** It moves by 9 cm at most where one drives and 12 at its very edge, and is nowhere steeper than before; in the first draft it was 10 to 25.
  The walk now ends at the street's edge by the lamp, where the lawn runs out level with it. A few metres further west the lawn falls 40 to 50 cm over its last metres, and a
  walk down there lifts the street. So place 1 doesn't have to wait for PATH-JUNCTIONS.
- **It fits the Athletics session's higher north door of Lantern Hall (215) in either order.** If that is on the map before, the command takes a fourth file along, one step that
  gives the new lintel the porch's stone (`steps-places-lantern-door.json`, SEED=210). If 215 comes later, that step has to go on after it, or its lintel is plaster in a stone porch.

**What is weaker in the pictures:**

- At the streets' corner the new walk squeezes between an oak and a lamp that stand 4.4 m apart; the trunk is right at its edge.
- The four slabs are plain pale stone without a joint, and no walk leads to them. Wexcombe's stands 17 to 34 cm out of the slope, a real step.
- In the shade the drill field's walls are as dark in stone as they were in grey.
- The spruce before the rectory is denser than the jungle tree and hides the lamp behind it.
- The cobbles of both new walks are as large as those of all the others (PATH-BRICKS).

## Two vehicle routes

**It is only about bots at the wheel; a player drives everywhere as before.** For each of the map's five vehicles a bot gets 14 goals, 30 seconds each: 70 drives.

| | Arrive | Lost | Won |
|---|---|---|---|
| Without my lists | 28 | | |
| With the six | 28 | 2 | 2 |
| **With all seven** | **31** | **1** | **4** |

| Vehicle | Goal | Without my lists | With the six | With all seven |
|---|---|---|---|---|
| Troop buggy west of the old parish church (95, −35) | the farmhouse | 20 s | **never sets off**, stands at (94, −37) | 20 s |
| the same | the north road | no | no | 12 s |
| Speeder by the cottage (40, 140) | the long house's street | 17 s | **never sets off**, stands at (43, 139) | **never sets off** |
| the same | the post office's street | no | 28 s | 28 s |
| Troop buggy in the south-west (−98, −133) | the farmhouse | no | 30 s | 26 s |
| the same | the cairn | no | no | 24 s |

- **Yes, my list does it:** `planting` alone costs both routes; up to `post-office` nothing changes. The same start and goal end the same way with seeds 42, 1, 2, 3 and 4.
- **Why:** the bot looks for a walker's shortest way and only then whether the car fits through its first 80 m. A new bush moves that way by a metre, to the narrow side of an oak,
  and the bot gets out.
- **The buggy's is mended.** It stood 2.8 m from that oak; 1.5 m further west it sets off again and loses none of its other goals, with DeVarne and the halls on top as well. That step
  goes along with `places` when `planting` is on.
- **The speeder's stays lost.** Five pieces of the houses' hedges would have to go; six other places for it didn't help. I'd leave it, for the street it wins.

## The command

```bash
APPROVED="25 December 2026, 09:00 UTC" docs/verify/2026-12-24-stj-architecture/scripts/landing-outdoors.sh <checkout> walks beds roads
```

- After the checkout come any of the seven names; `grounds` is walks and beds, `all` is the seven. They always go on in the table's order.
- It works like `landing.sh`: it applies the lists with their seeds, writes the map, its records, the lists under the next free step numbers and a changelog
  line each. All seven take a minute and a half. It commits nothing.
- **It goes on whatever stands there by then.** It knows no whole maps any more: `scripts/landing-outdoors.tsv` holds one number for each list, made of what that list
  changes and of nothing else (`landing-outdoors.mjs`): what comes, what goes, and of what stays each thing that differs, before and after. The number is the same in every
  choice of the lists and on every ground tried ([below](#tested)). So `mends`, or another small landing before these, costs no new table.
- **It stops and has written nothing** if a list changes something else than it was checked to change, if a count would go over the map's limits or the map check finds an error,
  if MapMaker refuses a step, or if the checkout's map already differs from its last commit. `ANYWAY=1` goes on past the first two and says so.
- **What the number doesn't tell:** whether something new stands beside or in the way of these things. After a landing that builds or plants on the same ground, somebody has to look.
- **It sees by itself whether the gym's new street door is on the map** and then takes `steps-gym-portal.json` along with the beds. Lands the gym after the beds instead, `gym-portal`
  right after it is that list alone.
- `places` comes last. Go `planting` or `drill` on after it, they bring their walls' stone themselves.
- After a change to a list: take its lines out of the table, then `landing-outdoors.sh <checkout> own <map.json> <what…>` notes the new number. The checkout stays as it is.
- Without `APPROVED` it is a rehearsal: each list then says in its first line that it may not be committed.

## New in the lists since this page's first version

- **`walks` is cut for the joined paths** (the campus session's find, 25 December, 14:12 UTC). The step that set the lamp post back at the drive's corner is gone, because step 35 has moved
  that lamp onto the lawn; and Embers' flag comes up 14 cm with the walk under it, else its plate and ring would stand 13 cm deep in the paving. The list's number is `c166ef080473`. On a checkout
  that lays its paths the old way the command stops.
- **The two maples before the gym's door are out of my list 148.** They move with the gym (`MAPLES=yes`), so it has 12 steps now.
- **The two walks north of the clock tower meet.** They stopped 6 m apart on the lawn; the long one now runs into the other, its last metre under the other's end.
- **The brick walk from Lantern Hall's door runs out on the terrace before DeVarne's arch.** It had stopped a step short of it, its end 12 cm above the grass.

![Before and after: the two walks north of the clock tower, and the brick walk's end at DeVarne's terrace](94-walks-joined.jpg)

## What goes with them

| | |
|---|---|
| Coverage map | Nothing: no new piece, material, kind of path or kind of plant. |
| Records | One line of `paintLooks.json`, and with `places` nine lines in the index of the pieces' parts (Lantern Hall's painted porch). The command writes both. |
| Tests that change | None (below). |
| Changelog | One line a landing, in the command. |
| Browser flows in CI | `ipad`, `warmvariants2` and the map tour of this one map, with every unit test. |
| The menu's picture | Shows the chapel from behind, and far off a hand's breadth of the white middle road, which `roads` makes brick. I would leave it. |

### What has to be on main first

`walks` goes on with or after the joined paths, and `planting` leans on `walks`; the rest go on at any time after Harlan Pryce. Four small lists go along by themselves, once their ground is there. By the lists' seeds:

| List | Goes along | Only when this is on main | How the command sees it |
|---|---|---|---|
| walks 141 | when asked for | lane A's joined paths, with the lamp post on the lawn (step 35) | the file `packages/shared/src/map/pathJoins.ts` |
| planting 204 | when asked for | my walks 141, which give the long house's drive the points that `planting` then moves | MapMaker refuses the step otherwise, and nothing is written |
| gym-portal 148 | by itself with `beds`, or asked for alone after the gym | the campus session's gym, its list gym-ways 131 (it comes with 123 and 132): the pool's stone portal on the street | the piece `setpiece.stone_portal` |
| places-lantern-door 210 | by itself with `places` | the Athletics session's inside-lantern-hall 215: the higher north door. If 215 comes after `places`, their command takes 210 along | the block `block_10emf9as8e`, its new lintel |
| places-planting 208 | by itself with `places`, or with `planting` if that comes later | my planting 204 and places 207, in either order | `block_vqkik1n6qa`, the first low wall |
| places-field-walls 209 | by itself with `places`, or with `drill` if that comes later | my drill 205 and places 207, in either order | `block_j6ssory4no`, the first piece of the assault course |

`steps-walk-porch.json` waits for LAWN-EDGES, `steps-devarne-court-doors.json` stays a proposal.

## Tested

The map with all seven on (`773efbf1f535`), against the gym's landing without them:

| | |
|---|---|
| Walks between 215 places, there and back, walking and running | 1,680 of 1,680 arrive, in each of the three sizes. The largest player needs 2.12 m of room overhead and has at least 2.47 |
| Bots' ways | 1,888 before and after, none lost, 10 cm shorter in the mean; most 18.4 m longer (220 to 239), 38.6 m shorter |
| Vehicles, a bot at the wheel of each of the five, to 14 places | 31 of 70 arrive within 30 seconds, 28 before ([above](#two-vehicle-routes)). 24 never start, because the bot finds its way too narrow for the car; 28 before |
| Bodies let loose for 20 seconds, at twelve places in three sizes | 5,184, none shut in or caught |
| Map check, traps | As before; no trap. Its note of floating props counts 28 for 13: the drill field's hurdle bars and the post office's clock |
| Unit tests | All 100 files that read this map ran on it: 97 pass, 3 skip themselves; 1,910 tests pass, 5 are skipped, none fails |

**Each of the 95 choices, on Harlan Pryce's landing and on the gym's:** all 190 maps load and pass the map check. The three faults my first run had found are gone in every
one: the buggy west of the old parish church drives its 78 m, no shrub stands off its ground, and the roof under the post office's cupola has room for the tallest player.

**The command, on other grounds.** Each list has one and the same number on six: Harlan Pryce's landing, that with the pier's stone that comes with `mends`, the gym's, that without
its flag, the first set with DeVarne and the halls before mine, and the gym's with all thirteen of the Athletics session's lists before mine; there with all seven and without `walks`. Taken
together by landing, the numbers are also the same in all 95 choices on three of these grounds. Then the command itself, in a checkout:

| | |
|---|---|
| `walks beds roads` on Harlan Pryce's landing; `all` on the gym's; `all` after the Athletics session's thirteen; `walks places`, then `planting drill` | go on; the second gives `773efbf1f535`, the map tested above |
| `planting` without `walks`; `gym-portal` before the gym's landing; an oak of mine that somebody moved before; 170 blocks too many before; a changelog not committed | stops each time, and nothing is written |

**On lane A's joined paths** (`wip/path-junctions`, `4a4f99f53`, put under the gym's landing in a scratch checkout): `all` goes on, every list with its number, and gives `5b6f4f7a33b4`. That branch shapes the ground anew
when a map loads. I compared the ground under all 5,683 things of the map with my seven lists, old code and new: one thing of mine stands more than 6 cm otherwise, the lamp post at the drive's mouth (63.5, −12.5), 11 cm over the ground. The
campus session's one step for it is step 35 by now and comes before my lists, so `walks` leaves the lamp alone.

**The order with the gym doesn't matter.** Walks and beds first, then the gym with the rest gives the same map as the gym first (`9f21379335e2`).

**The later buildings still go on top.** I put DeVarne and the halls, ten lists from the common copy, after the seven, and then `places` after them: none refuses, and either way the
same things are on the map. 2,850 blocks, 1,495 props, 118 kinds, 225 lights, estimate 131. The campus session's two drafts (5 and 8 of the walk) go on after the seven too.

## Not proven

- Walked and tested in full is the map with all seven and the gym, not every choice of them. The 95 choices on the gym without its flag are worked out and apply; I
  checked none of them further.
- No draws were counted on this stage. On the common copy the first six together cost up to 6 % on High and 7 on Low at the worst place.
- `places` is looked at in still pictures, two views a place on High and Low, and nobody has played it.
- Everything is from this container, no real graphics card.
