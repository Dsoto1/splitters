# The outdoor lists on the chain that lands

25 December 2026, Architecture session, for lane B's lead. The ground is the campus session's chain as it lands now, made with its `landing.sh` on today's
main (chapel and court are there): first buildings `962feb370edd`, Harlan Pryce `9b5f34d45962`, Athletics' gym with its flag and maples `109cb06a6b35`. All
three numbers came out as named. **Nothing is on the map, and the owner has not said yes to placing any of it.**

**Every list applies without a refusal, in any choice of them, with the new gym or without it; one command lands them, and no test has to change.** All
together cost 45 solid blocks and 2 props, no kind and no light; the draw estimate goes from 131 to 134 of the 136 it may be.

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
| *it may have* | | | 3,000 | 1,500 | 256 | 136 | | |

The kinds of prop stay at 120 of 120. The grounds are `walks` and `beds`: two names, because the owner approved Harlan Pryce without beds and may want one and
not the other. The map file grows from 823 to 1,029 KB.

## The command

```bash
APPROVED="25 December 2026, 09:00 UTC" docs/verify/2026-12-24-stj-architecture/scripts/landing-outdoors.sh <checkout> walks beds roads
```

- After the checkout come any of the six names; `grounds` is walks and beds, `all` is the six. They always go on in the table's order.
- It works like `landing.sh`: it applies the lists with their seeds, writes the map, its records, the lists under the next free step numbers and a changelog
  line each. All six take a minute and a half. It commits nothing.
- **The owner may say yes to some and no to others.** `scripts/landing-outdoors.tsv` holds the map's number before and after each landing, for all 47 choices on
  three grounds: Harlan Pryce, the gym, and the gym without its flag (`71cccebc7599`). Is the map another one, the command stops and has written nothing;
  `ANYWAY=1` goes on and says so.
- **It sees by itself whether the gym's new street door is on the map** and then takes `steps-gym-portal.json` along with the beds. Lands the gym after
  the beds instead, `ANYWAY=1 … gym-portal` right after it is that list alone.
- Changes something before them, `landing-outdoors.sh <checkout> table` works the 47 out again (7 minutes).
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
| Records | One line of `paintLooks.json`, written by the command. The index of the pieces' parts stays as it is. |
| Tests that change | None (below). |
| Changelog | One line a landing, in the command. |
| Browser flows in CI | `ipad`, `warmvariants2` and the map tour of this one map, with every unit test. |
| The menu's picture | Shows the chapel from behind, and far off a hand's breadth of the white middle road, which `roads` makes brick. I would leave it. |

**Only `planting` leans on another landing:** it needs `walks`, which gives the long house's drive the points that planting then moves.

`steps-walk-porch.json` waits for LAWN-EDGES, `steps-devarne-court-doors.json` stays a proposal.

## Tested

The map with all six on, against the gym's landing without them:

| | |
|---|---|
| Walks between 174 places, there and back, walking and running | 1,280 of 1,280 arrive, in each of the three sizes. The largest player needs 2.12 m of room overhead and has at least 2.47 |
| Bots' ways | 1,888 before and after, none lost, 13 cm shorter in the mean; most 18.4 m longer (220 to 239), 38.6 m shorter |
| Vehicles, a bot at the wheel of each of the five, to 14 places | 28 of 70 arrive within 30 seconds, before and after; two others arrive now and two no longer do. 28 never start, because the bot finds its way too narrow for the car; with my lists 26 |
| Bodies let loose for 20 seconds, at six places in three sizes | 2,592, none shut in or caught |
| Map check, traps | As before; no trap. Its note of floating props counts 28 for 13: the drill field's hurdle bars and the post office's clock |
| Unit tests | The 100 files that read this map are running on it as I write. On the version before, the same lists but for the ends of two walks, all passed but one, which ran into its time limit beside other work |

**Each of the 47 choices, on Harlan Pryce's landing and on the gym's:** all 94 maps load and pass the map check. The three faults my first run had found are gone in every
one: the buggy west of the old parish church drives its 78 m, no shrub stands off its ground, and the roof under the post office's cupola has room for the tallest player.

**The order with the gym doesn't matter.** Walks and beds first, then the gym with the rest gives the same map as the gym first (`9f21379335e2`).

**The later buildings still go on top.** On the older stage I put DeVarne, the gym and the halls after the six, 14 lists in their order: none refused, and the map ended at
2,852 blocks, 1,497 props, 118 kinds and 225 lights, estimate 132. Not repeated on this one.

## Not proven

- Walked and tested in full is the map with all six and the gym, not every choice of them. The 47 choices on the gym without its flag are worked out and apply; I
  checked none of them further.
- No draws were counted on this stage. On the common copy the lists together cost up to 6 % on High and 7 on Low at the worst place.
- Everything is from this container, no real graphics card.
