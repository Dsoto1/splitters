# Every waiting list on the combined campus map, one after the other

26 December 2026. Checkout of `wip/campus-pieces-3` at 1e66081feb (map `eb8097f434b6`), each landing with its command from the handover page, a commit after each. A rehearsal on a scratch copy: nothing here is on the map, and each still waits for the owner's yes.

**Laid again the same day from `aldergrove` on, on `wip/stj-halls` at 071267fc8f:** the study there is a bedroom for four cadets now. The table shows that row.

**In short: every step of every list finds its piece, nothing goes over a limit, the map check says the same at every stage. Two numbers were out of date, and one list clashed with another; both are settled below.**

| # | Landing | Changes what it was checked to change | Map after | Blocks of 3,000 | Props of 1,500 | Kinds of 120 | Lights of 256 | Draws of 136 |
|---|---|---|---|---|---|---|---|---|
| 0 | the combined map | | `eb8097f434b6` | 2,857 | 1,447 | 120 | 220 | 132 |
| 1 | `devarne` | yes | `a3c91d2d875c` | 2,819 | 1,494 | 117 | 222 | 129 |
| 2 | `brennock` | yes | `05719d5fb45d` | 2,819 | 1,477 | 118 | 222 | 130 |
| 3 | `aldergrove` | **new number** `da8933f03e06`, below | `b7b0c82ecc02` | 2,832 | 1,488 | 118 | 222 | 130 |
| 4 | `wexcombe` | yes | `9919e2d4d0fa` | 2,838 | 1,493 | 118 | 222 | 130 |
| 5 | `lantern` | yes | `aca51d3b3b8c` | 2,840 | 1,493 | 118 | 222 | 130 |
| 6 | `gym`, `FLAG=yes MAPLES=yes` | yes | `bf6c8f4216bd` | 2,878 | 1,493 | 118 | 224 | 130 |
| 7 | `yard`, `GATE=yes` | **new number**, below | `cce944bdb5d0` | 2,882 | 1,492 | 118 | 224 | 130 |
| 8 | outdoors: `walks` | yes | `2c577e22e076` | 2,882 | 1,492 | 118 | 224 | 130 |
| 9 | outdoors: `beds` (with the gym's portal) | yes | `721240fcf941` | 2,907 | 1,492 | 118 | 224 | 132 |
| 10 | outdoors: `roads` | yes | `f81df492a730` | 2,907 | 1,492 | 118 | 224 | 132 |
| 11 | outdoors: `post-office` | yes | `e956da2d0b95` | 2,908 | 1,494 | 118 | 224 | 132 |
| 12 | outdoors: `planting` | yes | `25961a14d250` | 2,918 | 1,494 | 118 | 224 | 132 |
| 13 | outdoors: `places` (with the low walls' stone) | **new number**, below | `4b27e17bf9cc` | 2,922 | 1,494 | 118 | 224 | 131 |
| 14 | `starts` | yes, **without the fourth start**, below | `d0c40a811890` | 2,922 | 1,494 | 118 | 224 | 131 |

`drill` of the outdoor lists is on the map already (step 41).

**The finished map:** 1,888 of 1,888 ways, 0 traps, 790 m² of floor without a way to the flag, as on the combined map. All 41 starts: a body of each size stands free and walks off. None hangs more than 0.37 m over the ground (1.17 m on the combined map).

## What was out of date

1. **`yard`:** one row of headstones (`prop_97n8ur02p6`, at 135.2, -56.3) stands 1 cm higher. The cause is MapMaker's own rule that things bed on the ground as play shows it (63c450044a): with that commit taken back the old number returns. The new numbers stand beside the old ones in `landing-own.tsv`: `a21b30777290`, with the gate `58ae9c77d453`.
2. **`places`** makes 29 changes, not 30: the walk before Harlan Pryce (`path_sguy17mghr`) has had its cobbles since step 38, so there is nothing left to change there. With flagstone put back on a copy, the old number returns. The table lies on `wip/stj-architecture`, so it isn't changed here. It needs one line more, and until then the script stops:

   `places` · `0cce6254cc0f` · `29` · `3d4e12df6b94` (tabs between, in `scripts/landing-outdoors.tsv`)

## The clash: the fourth start and the gym's flag

The gym's landing with `FLAG=yes` moves `spawn_2911` to the gym's west door, on the ground. The starts' list set the same start to the height of its old place, which would have lifted it 0.32 m. The fourth start is a small list of its own now, `draft-starts-down-east.json` (seed 156). `landing.sh … starts` lays it only while the start is at its old place, and says which. Before the gym it moves four starts and the pickup (`73b7a74247a4`), after the gym with the flag three and the pickup (`3d0c296c411f`). The start stands on the ground either way.

`spawn_2914` beside the pool's new street door was tried again as promised: on the ground, free in every body size.

## Settled since

- **The study upstairs in Aldergrove is a bedroom for four cadets,** as the owner asked for study spaces on dorm floors on 25 December. The look is lane A's (`cadets_four` of the closed Dorm Bay); in the list one word changes, `study` to `cadets_four`, and lane A carries it. The list's own number is `da8933f03e06` then. The first form of the room took the map to 121 kinds of prop, one over the limit; the second (071267fc8f) brings no new kind.
- **Six props are left** with everything laid. `washstand-pairs` gives 50 back: tried on this very map, see [finished-campus.md](finished-campus.md).

## What this doesn't show

No pictures and no browser on the finished map (its matches: [finished-campus.md](finished-campus.md)), and the map's own test files were not run on it. Draws are the map check's estimate.

Scripts: `seat.mts` (every start, how it stands), `what-differs.mjs` (two landings compared thing by thing).
