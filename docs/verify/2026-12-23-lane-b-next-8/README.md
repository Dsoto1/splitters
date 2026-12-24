# LANE-B-NEXT-8 in real pages (2026-12-23)

Lane B's lead, 19:49 to 20:13 UTC. The pages are built from the candidate da660728a, the code its check on GitHub ran; hub, host and friends are
separate browsers on one machine (headless Chromium 158, software rendering, Low). No hardware numbers here.

**100 of 100 checks right, no page errors.**

| Played | Checks | What it shows |
|---|---|---|
| `start` | 9 | Breakthrough without bots: the join that begins the round finds the whole pool; a fall and a second "Join game" cost one reinforcement each (WARM-UP-ONE-SHORT) |
| `breakthrough`, **an older host** (7bae9a9d3, this morning's main) and friends with the new page | 6 | a change of host from an old page to a new one: the same round, sector, pool and clock, nobody missing, the friends' pages go on without a reload |
| `life.breakthrough` | 27 | on the last reinforcements: spectating and joining again, or loading the page again while down, brings nobody back early; the line reads "Waiting to come back" (BT-WAIT-LINE) |
| `life.left` | 16 | who left and comes back after a change of host has their own score and wait |
| `paid`, the way back after 4 s and after 15 s | 14 | the last reinforcement pays once; the line never says that somebody is out for good while their way back is paid for |
| `empty`, watched, back and held | 28 | a side with nobody left: the clock waits, the ten seconds, a place kept over a change of host for the seconds it had left (HELD-MINUTE) |

Not repeated here, because the check on GitHub plays them on the same code: `vehicles`, `splitscreen11` (three and four players, their lower
views' health, rounds and frames: GUEST-HUD), `intermissionvote` (the results card at 1280 x 720 and 844 x 390, on a page that hears of the vote
late).

**Played again:** `scripts/cases.patch` adds the cases `start`, `paid` and `party` to lane A's script (`git apply` it, then
`node docs/verify/2026-12-23-handover/scripts/handoff-modes.mjs <host's page> <friends' page> <out folder> start,paid`). It also takes the
new wording in `life.breakthrough` ("Waiting to come back"; lane A's own copy takes both).
