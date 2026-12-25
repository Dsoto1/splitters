# The outdoor lists on the chain that lands

25 December 2026, Architecture session, for lane B's lead. The ground is the last stage of the campus session's chain (chapel with court, first
buildings, Harlan Pryce: content `06765305f049`), made with its `landing.sh` in a scratch checkout; both numbers came out as named.
**Nothing is on the map, and the owner has not said yes to placing any of it.**

**Every list applies without a refusal, in any choice of them, one command lands them, and no test has to change.** All together cost 45 solid blocks
and 2 props, no kind and no light; the draw estimate goes from 131 to 134 of the 136 it may be.

## List by list

In the order I would land them. Each row is the map with everything above it on.

| Landing | Lists and seeds | Steps | Solid blocks | Props | Kinds | Lights | Estimate | Content after |
|---|---|---|---|---|---|---|---|---|
| *before* | | | 2,782 | 1,444 | 120 | 221 | 131 | `06765305f049` |
| `walks` | walks 141, walk-gym 142, oak 146 | 32 | 2,782 | 1,444 | 120 | 221 | 131 | `c6ba8f6ef8fa` |
| `beds` | beds-mulch 143, beds-mulch-2 149, beds-plants 144, beds-flowers 145, cairn-flowers 147 | 597 | 2,807 | 1,444 | 120 | 221 | 133 | `71cac45f02c1` |
| `roads` | roads 201 | 11 | 2,807 | 1,444 | 120 | 221 | 133 | `80b47a06d6e2` |
| `post-office` | post-office 203, post-office-drives 206 | 95 | 2,808 | 1,446 | 120 | 221 | 133 | `e3cbefeea894` |
| `planting` | planting 204 | 168 | 2,818 | 1,446 | 120 | 221 | 133 | `af2fea3161fb` |
| `drill` | drill 205, a proposal | 51 | 2,827 | 1,446 | 120 | 221 | 134 | `81b1268385f0` |
| *it may have* | | | 3,000 | 1,500 | 120 | 256 | 136 | |

The grounds are `walks` and `beds`: two names, because the owner approved Harlan Pryce without beds and may want one and not the other. The map file grows from
823 to 1,029 KB, the solid boxes the game collides with from 16,914 to 17,000.

## The command

```bash
APPROVED="25 December 2026, 09:00 UTC" docs/verify/2026-12-24-stj-architecture/scripts/landing-outdoors.sh <checkout> walks beds roads
```

- After the checkout come any of the six names; `grounds` is walks and beds, `all` is the six. They always go on in the table's order.
- It works like `landing.sh`: it applies the lists with their seeds, writes the map, its records, the lists under the next free step numbers (from 34 today)
  and a changelog line each. All six take a minute and a half. It commits nothing.
- **The owner may say yes to some and no to others.** `scripts/landing-outdoors.tsv` holds the map's number before and after each landing for all 47 choices. Is
  the map another one, the command stops and has written nothing; `ANYWAY=1` goes on and says so.
- Changes something before them, `landing-outdoors.sh <checkout> table` works the 47 out again (6 minutes, 13 beside other work).
- Without `APPROVED` it is a rehearsal: each list then says in its first line that it may not be committed.

## What goes with them

| | |
|---|---|
| Coverage map | Nothing: no new piece, material, kind of path or kind of plant. |
| Records | One line of `paintLooks.json`, written by the command. The index of the pieces' parts stays as it is. |
| Tests that change | None. The 100 unit test files that read this map ran on it with all six on: 1,910 tests pass. |
| Changelog | One line a landing, in the command. |
| Browser flows in CI | `ipad`, `warmvariants2` and the map tour of this one map, with every unit test. |
| The menu's picture | Shows the chapel from behind, and far off a hand's breadth of the white middle road, which `roads` makes brick. I would leave it. |

**Only `planting` leans on another landing:** it needs `walks`, which gives the long house's drive the points that planting then moves.

## What the tests found in my lists

The first run was red in three files. All three were faults of mine and are mended in the lists; the sheets show the new state.

| | |
|---|---|
| **A hedge in the buggy's way** | The buggy west of the old parish church stood for eight seconds before one of the two hedges on DeVarne's east lawn. That hedge is half as long now and stands by the trees ([sheet 83](83-lawns.jpg)). |
| **Too little room under the post office's cupola** | 1.91 m over the roof where the tallest player needs 2.40. Its louvres are half a metre taller, and it looks better for it ([sheet 76](76-post-office.jpg)). |
| **Thirteen shrubs beside the roads** | Stood 2 to 5 cm off the ground, because the game levels the ground beside a road. |

The twelve steps for the post office's two drives went out of the planting list into their own, so that `planting` and `post-office` don't need each other.

## What stays out

- **`steps-gym-portal.json` (148) goes with Athletics' new gym.** Here the old street front stands, with the old washroom's open doorway. My strip of mulch ends before
  it, and beyond it a few shrubs stand in plain grass; in the picture it doesn't catch the eye.
- `steps-walk-porch.json` waits for LAWN-EDGES, `steps-devarne-court-doors.json` stays a proposal.

**The later buildings still go on top.** I tried DeVarne, the gym (with the list above) and the halls after the six, 14 lists in their order: none refuses, and the map
ends at 2,852 blocks, 1,497 props, 118 kinds, 225 lights, estimate 132. (Before the three mends; they change no count.)

**It looks the same here as on the common copy.** Of 858 things the lists place or move, only those at the gym's street front have other walls within 1.6 m that one can see.

## Tested, with all six on

| | |
|---|---|
| Walks between 165 places, there and back, walking and running | 1,280 of 1,280 arrive, in each of the three sizes. After the mends again at the 66 places they touch: 516 of 516 |
| Bots' ways | 1,888 before and after, none lost, 14 cm shorter in the mean; most 18.4 m longer (220 to 239), 38.6 m shorter |
| Vehicles, a bot at the wheel of each of the five, to 14 places | 28 of 70 arrive within 30 seconds, before and after. 28 never start, because the bot finds its way too narrow; with my lists 27 |
| Bodies let loose for 20 seconds, at five places in three sizes | 2,160, none shut in or caught; after the mends 864 more at two of them, the same |
| Map check, traps | As before; no trap. Its note of floating props counts 28 for 13: the drill field's hurdle bars and the post office's clock |
| What stood there before | Eight things stand up to 10 cm deeper or higher than before, none in the air |
| Each of the 47 choices | Loads, passes the map check, and is free of the three faults above |

## Not proven

- Walked and tested with the unit tests is the map with all six, not every choice of them.
- No draws were counted on this stage. On the common copy the lists together cost up to 6 % on High and 7 on Low at the worst place.
- Everything is from this container, no real graphics card.
