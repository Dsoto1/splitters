# Mode fix 3, 2026-12-12: Capture the Flag run groups

Lane B. The owner (2026-12-12): "start the CTF flag attack fix next", fix 3 of the mode review
(docs/bots/2026-12-12-mode-review.md). Branch `wip/mode-fixes-2-ctf`, on `wip/mode-fixes-1`. Measured with the
review's tool, unchanged (`tools/bots/modes.ts`, tables by `tools/bots/modeTables.mjs`), on the review's CTF maps
(Cinder Foundry 6v6, Maple Court 8v8, Twin Spires 8v8, Norman Shores 12v12, Capitol Mall 16v16), seeds 1–3, as Match
Setup starts a match. "Before" is this branch without the change. Its 15 matches came out byte for byte the review's
appendix (and main's merged editor changes leave a CTF match unchanged: checked on Capitol Mall, seed 1).

## What was wrong

Attackers already kept to their way (`push`), but fought every fight on it, so the midfield fight held them (3 % of
bot time by the enemy flag). Where run members died, measured on the way to this fix: at close range (median about
8 m), mostly by the enemy's attackers coming the other way down the same straight way, and on the small maps by
fresh respawns at the enemy's base.

## What changed (`sim/modes/ctfBots.ts`, `bots/playbooks.ts`, `bots/brain.ts`)

- **A run group per side** (`CtfBotPlan.runs`): 3 attackers (4 on a team of 12 or more) go for the enemy flag, the
  ones nearest it, campers and snipers last. A member leaves the group when it dies; the group ends when the side
  takes the flag (its members then escort as any attacker does).
- **A fresh group after a minute without the flag** (`run.resend`, 60 s): counted from when the last group went or
  the last carry ended, whichever is later. A group also goes at the match's start.
- **The run** (`ctfBotGoal`): as a carrier runs home (`OrderGoal.run`: sprinting, no cover, retreat or pickups,
  shooting what is close on the move), noticing only enemies within 20 m (`ctfBotAwareness`), by **a lane of the
  group's own** (`OrderGoal.lane`, new: left or right of the straight way, alternating from group to group, so it
  doesn't meet the enemy's attack head-on). A member more than 12 m ahead of the group's rearmost drops back to it
  (within 6 m), unless within 25 m of the flag. A side with no more attackers than a group (a 4v4's two) has none:
  they attack as before.
- **On a long trip** (the flags 180 m or more apart: Capitol Mall here) the group fights its way there instead:
  `push` (fighting on the move) by the straight way, noticing enemies within 35 m, no dropping back. Running it was shot
  down mid-way: with the run, Capitol Mall had 0.3 takes a match and no first take; fighting its way, 5 and 186 s.
- `bots/brain.ts`: only `OrderGoal.lane` (read in `orderTarget`, where a bot picks its lane to a far goal). Other
  modes don't set it: a Team Deathmatch match (Maple Court) and a King of the Hill match (Cedar Lane) came out byte
  for byte the same before and after.

Defenders, escorts, responders and carriers are as before.

## Before and after (5 maps × 3 seeds)

| Capture the Flag | Before | After |
|---|---|---|
| Ended by | time 12, score 3 | time 11, score 4 |
| Draws | 6 | 5 |
| Flag takes a match | 9.2 | **13.9** |
| Captures a match | 1.9 | 2.0 |
| First take (median) | 170 s | **79 s** |
| Carries that got home | 20 % | 14 % |
| A teammate within 15 m of the carrier | 74 % | 79 % |
| Bots by the enemy flag / their own / between | 3 / 27 / 69 % | 3 / 27 / 70 % |
| Kills a minute | 32.8 | 32.4 |

By map (takes, captures, first take, draws):

| Map | Takes | Captures | First take | Draws | Ended by |
|---|---|---|---|---|---|
| Cinder Foundry 6v6 | 4.7 → 7 | 1.3 → 1.7 | 89 → 26 s | 2 → 2 | time 3 → time 3 |
| Maple Court 8v8 | 20.3 → 31.7 | 5 → 4.3 | 68 → 21 s | 0 → 0 | score 3 → score 3 |
| Twin Spires 8v8 | 4.7 → 8.3 | 1.3 → 2.3 | 185 → 62 s | 3 → 0 | time 3 → time 2, score 1 |
| Norman Shores 12v12 | 13.3 → 17.3 | 1 → 1.3 | 192 → 129 s | 0 → 1 | time 3 → time 3 |
| Capitol Mall 16v16 | 3 → 5 | 0.7 → 0.3 | 650 → 186 s | 1 → 2 | time 3 → time 3 |

**What it does:** flags are taken half as often again and much sooner (first take in under 30 s on Cinder Foundry and
Maple Court, a minute on Twin Spires; Capitol Mall's at 3 minutes instead of 11).
**What it doesn't:** captures barely move (1.9 to 2.0 a match) and 11 of 15 matches still end on the clock: the attack
now gets to the flag, but only 14 % of carries get home (Norman Shores 8 %, Capitol Mall 7 %). Getting the flag home is the
next limit: the carrier's way home through the midfield and the enemy's respawns, and the review's fix 4 (overtime:
the next capture wins) for the draws. Per map, 3 seeds are a sign, not a measurement; the totals are steadier.

**Tried and dropped** (same maps and seeds): a run fighting its way everywhere (push, by the straight way: 9.4 takes,
1.5 captures, first take 186 s); groups picked from fresh spawns at home (8.2 takes, 1.5 captures); bigger groups on
big teams (half the attackers: 11 takes, 1.7 captures; Norman Shores fewer takes); carriers home by a lane too (8.3
takes, 1.5 captures); a member too far ahead waiting where it stood rather than dropping back (12.5 takes, 1.9 captures,
first take 106 s, and it stood about: Diamond Park's idle bar in botCtf.test.ts went over).

## Tests

`packages/shared/test/ctfRunGroup.test.ts` (new): group size by team, who goes (nearest the flag, campers and snipers
last, no defenders), a member's goal and awareness, leaving the group on death, the fresh group after a minute, the
group ending on a take and the minute counted from the end of the carry, the lanes alternating, dropping back to the
rest (not near the flag), the long-trip rule, and no group on a side with no more attackers than one. The CTF bot
tests (botCtf.test.ts: Diamond Park's capture and idle bars, the Capitol Mall pool) and smoke.test.ts's bounding test
(both lone-bot setups, which now have no group) pass.
