# The outdoor lists on the chain that lands

25 December 2026, Architecture session, for lane B's lead. The ground is the campus session's chain as it lands now, made with its `landing.sh` on today's
main (chapel and court are there): first buildings `962feb370edd`, Harlan Pryce `9b5f34d45962`, Athletics' gym with its flag and maples `109cb06a6b35`. All
three numbers came out as named. **Nothing is on the map, and the owner has not said yes to placing any of it.**

**Every list applies without a refusal, in any choice of them, with the new gym or without it; one command lands them, and no test has to change.** All
seven together cost 49 solid blocks and 2 props, no kind and no light; the draw estimate goes from 131 to 133 of the 136 it may be.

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

## The seventh: `places`

Seven of the ten places of [the second walk](WALK-2.md). Before and after: **[High](95-places-high.jpg)**, **[Low](96-places-low.jpg)**.

| File | On the map it does this |
|---|---|
| `steps-places.json` | **1** the cobbled loop leads past Harlan Pryce's east door to the corner of Tamarack Street · **2** a stone slab before four doors · **3** Lantern Hall's north porch in the hall's own stone · **4** the walk from Harlan Pryce's front door on over the lawn, between four maples · **6** the empty base by the flagpole under the chapel's cannon · **9** three spruces and a maple for the four jungle trees |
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
- **The owner may say yes to some and no to others.** `scripts/landing-outdoors.tsv` holds the map's number before and after each landing, for all 95 choices on
  three grounds: Harlan Pryce, the gym, and the gym without its flag (`71cccebc7599`). Is the map another one, the command stops and has written nothing;
  `ANYWAY=1` goes on and says so.
- **It sees by itself whether the gym's new street door is on the map** and then takes `steps-gym-portal.json` along with the beds. Lands the gym after
  the beds instead, `ANYWAY=1 … gym-portal` right after it is that list alone.
- `places` comes last. Goes `planting` or `drill` on after it, `ANYWAY=1` lets them, and they bring their walls' stone themselves.
- Changes something before them, `landing-outdoors.sh <checkout> table` works the 95 out again (four and a half minutes a ground).
- Without `APPROVED` it is a rehearsal: each list then says in its first line that it may not be committed.

## New in the lists since this page's first version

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

**Only `planting` leans on another landing:** it needs `walks`, which gives the long house's drive the points that planting then moves.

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
| Unit tests | Running on this map now. On the map with the first six all 100 files that read it ran: 1,910 tests pass, 5 are skipped, none fails |

**Each of the 95 choices, on Harlan Pryce's landing and on the gym's:** all 190 maps load and pass the map check. The three faults my first run had found are gone in every
one: the buggy west of the old parish church drives its 78 m, no shrub stands off its ground, and the roof under the post office's cupola has room for the tallest player.

**The order with the gym doesn't matter.** Walks and beds first, then the gym with the rest gives the same map as the gym first (`9f21379335e2`).

**The later buildings still go on top.** I put DeVarne and the halls, ten lists from the common copy, after the seven, and then `places` after them: none refuses, and either way the
same things are on the map. 2,850 blocks, 1,495 props, 118 kinds, 225 lights, estimate 131. The campus session's two drafts (5 and 8 of the walk) go on after the seven too.

## Not proven

- Walked and tested in full is the map with all seven and the gym, not every choice of them. The 95 choices on the gym without its flag are worked out and apply; I
  checked none of them further.
- No draws were counted on this stage. On the common copy the first six together cost up to 6 % on High and 7 on Low at the worst place.
- `places` is looked at in still pictures, two views a place on High and Low, and nobody has played it.
- Everything is from this container, no real graphics card.
