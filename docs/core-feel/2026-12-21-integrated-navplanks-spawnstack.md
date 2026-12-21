# NAV-PLANKS + SPAWN-STACK on integrated main 7fc1e5053 (the core-feel session, 2026-12-21)

Main **7fc1e5053** (train check/train-20261221-053805: NAV-PLANKS, SPAWN-STACK, M01f). Headless, the same tools as the fix branch.
Lane A's knock/marker train 071015 was still holding the lock; the spawn count is repeated once it lands (GPT MASTER b151c0c3b: BT04-P credit and SPAWN-STACK occupancy both live in match.ts).

| ID | What | Fix branch (8c7aec658) | Integrated main 7fc1e5053 |
|---|---|---|---|
| NAV-PLANKS | navPlanks.test.ts | pass | **pass** |
| NAV-PLANKS | AS-B1 study (docs/ancient-suns/as-b1-study.test.ts), planks standing | room A in, nobody moved through | **room A in, room B in; bots stop at x 2.6 in 20 s (3 seeds); planks 120 → 120: nobody moved through the standing planks** (before the fix: room A outside, moved through at 5.97 s) |
| SPAWN-STACK | spawnStack.test.ts | pass | **pass** |
| SPAWN-STACK | AS-B4 count (docs/ancient-suns/as-b4-stack.test.ts): respawns on a living teammate under 0.5 m, Qasr, Sunken, Crag, TDM and CTF, seeds 1-2, 180 s | 2 / 1501 | **2 / 1501 (0.13 %), none on the same tick** (Qasr TDM 1/220, Sunken TDM 1/268, the rest 0) (before: 1.0-6.1 %) |

Vitest: 3 files and 6 tests passed in 413 s; the study passed in its own run.
Unchanged: bots still never shoot a barricade (AS-B1 point 1, parked with the footing set).

## Again on the combined main 92a41eda5 (lane A's knock/marker train 071015 landed, 08:13 UTC)

| Map | Mode | Respawns | On a living teammate | Same tick |
|---|---|---|---|---|
| qasr_medina | TDM | 220 | 1 | 0 |
| qasr_medina | CTF | 254 | 0 | 0 |
| sunken_kingdom | TDM | 258 | 0 | 0 |
| sunken_kingdom | CTF | 350 | 0 | 0 |
| sunstone_crag | TDM | 113 | 0 | 0 |
| sunstone_crag | CTF | 222 | 1 | 0 |

**2 / 1417 (0.14 %), none on the same tick: SPAWN-STACK holds beside BT04-P and the knock change.**
- Fewer respawns than on 7fc1e5053 (1501): lane A's knock/marker change moves the fights, and with them the deaths.
- Same seeds and length: Qasr TDM is identical (220), the rest differ.
