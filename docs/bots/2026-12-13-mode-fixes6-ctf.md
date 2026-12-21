# Mode fixes 6, 2026-12-13: CTF's tie-break after overtime, the carrier's armour

Lane B. The owner (2026-12-13) decided two CTF rules. Rules only, no map edits. Branch `wip/mode-fixes-6-ctf`, cut from
origin/main (with mode fixes 4 already in: overtime, spawns off the flag).

1. **Tie-break:** CTF still level after overtime goes to the side that carried the enemy flag longest, then to the side
   with more kills. A draw only if all three are level. The result shows which decided it.
2. **Carrier armour** ("i like carrier armour (25-50% armour?)"): the flag carrier takes less damage while carrying.
   The value was picked by bot matches: **50 %** (`FLAG_CARRIER_ARMOUR` = 0.5).

## How it was measured

This is the method of docs/bots/2026-12-13-mode-fixes4-ctf.md. `tools/bots/modes.ts` plays whole headless Player Bot
matches as Match Setup starts them. It ran on the review's five CTF maps: Cinder Foundry 6v6, Maple Court 8v8, Twin
Spires 8v8, Norman Shores 12v12 and Capitol Mall 16v16. Significance is a permutation test within each map (labels
shuffled between the two sets' matches of a map, 20 000 shuffles), two-sided. Below p 0.05 counts as a change; above
it, the result is "not distinguishable from chance".

What's new for this batch:
- All four sets ran on **one commit**, the only difference being `--carrier-armour=` (0, 0.25, 0.35, 0.5). That makes
  the no-armour set a true "before" for the same code. The tie-break doesn't change play until overtime runs out.
- The tool records each match's tie-break reason (`end.why`, and the "Overtime over" message) and the carry ticks.
  `modeTables.mjs` prints a carriers line: carry length, how long a carrier lives, and the share of carries that end
  with the carrier killed. It also prints an overtime line: decided by capture, flag time, kills, or a draw.

**Seeds 1–6: 30 matches per armour value, 120 in all.** The ask was about 40. The machine was shared with four
queued prepushes, so the lead capped this at 2 workers, and the run stopped at 30 per value to stay near 3 hours. At
30 matches, a difference has to be fairly large to clear p 0.05. A carry is one take that ends in a capture, a drop
(the carrier killed) or the match's end.

| Capture the Flag, 30 matches each | No armour | 25 % | 35 % | **50 %** |
|---|---|---|---|---|
| Captures a match | 2.4 | 2.4 | 2.3 | **2.6** |
| Flag takes a match | 17.3 | 14.3 | 13.2 | 13.1 |
| Carries that got home | 14 % (71/519) | 17 % (71/427) | 18 % (70/394) | **20 % (78/390)** |
| Carries ending with the carrier killed | 85 % | 82 % | 79 % | 76 % |
| A killed carrier lived (median, p75) | 6.8 s, 16.3 s | 7.2 s, 15.8 s | 7.5 s, 17.2 s | 9.8 s, 17.6 s |
| A carry that got home took (median) | 18.4 s | 21.1 s | 20 s | 20 s |
| Ended by score / time / overtime | 11 / 13 / 6 | 11 / 13 / 6 | 6 / 16 / 8 | 12 / 13 / 5 |
| Overtime decided by capture / flag time / kills / draw | 1 / 5 / 0 / 0 | 4 / 2 / 0 / 0 | 3 / 5 / 0 / 0 | 1 / 4 / 0 / 0 |
| Draws | 0 | 0 | 0 | 0 |
| Kills a minute | 32.8 | 32.6 | 32.6 | 32.3 |

Against no armour (difference, p; permutation within maps):

| | 25 % | 35 % | 50 % |
|---|---|---|---|
| Captures a match | 0, p 1.00 | 0, p 1.00 | +0.2, p 0.48 |
| Flag takes a match | −3.0, p 0.07 | **−4.2, p 0.01** | **−4.3, p 0.01** |
| Carries home (points of share) | +2.4, p 0.39 | +3.3, p 0.22 | **+8.4, p 0.01** |
| A killed carrier's life (median a match) | +1.6 s, p 0.16 | +1.5 s, p 0.14 | **+4.0 s, p 0.02** |
| Went to overtime (a match) | 0, p 1.00 | +0.07, p 0.74 | 0, p 1.00 |
| Ended on score (a match) | 0, p 1.00 | −0.17, p 0.07 | 0, p 1.00 |
| Kills a minute | −0.2, p 0.73 | −0.2, p 0.68 | −0.5, p 0.34 |

By map (captures, takes, carries home, a killed carrier's median life; 6 matches each):

| Map | No armour | 25 % | 35 % | 50 % |
|---|---|---|---|---|
| Cinder Foundry 6v6 | 1, 7.3, 14 %, 5 s | 0.8, 4.8, 19 %, 2.4 s | 1.8, 7.2, 26 %, 4.9 s | 1.8, 6.8, 28 %, 5.7 s |
| Maple Court 8v8 | 3.8, 21.5, 18 %, 6.8 s | 3.8, 18.5, 21 %, 7.9 s | 4.2, 17.8, 23 %, 8 s | 4, 20.5, 20 %, 8.6 s |
| Twin Spires 8v8 | 3.2, 10.8, 29 %, 1.5 s | 3, 11.2, 27 %, 1 s | 2.5, 9.3, 27 %, 1.3 s | 3.7, 7.5, 49 %, 2.6 s |
| Norman Shores 12v12 | 2.8, 34.3, 8 %, 10.5 s | 2.7, 27.2, 10 %, 12.7 s | 1.8, 23.2, 8 %, 13.4 s | 2, 22.7, 9 %, 16.7 s |
| Capitol Mall 16v16 | 1, 12.7, 8 %, 4.6 s | 1.5, 9.8, 15 %, 10.5 s | 1.3, 8.3, 16 %, 8.7 s | 1.5, 7.8, 19 %, 9.8 s |

## 2. The carrier's armour: 50 %

**Rule** (`FLAG_CARRIER_ARMOUR` = 0.5 in `sim/modes/ctf.ts`; `CtfMode.damageTaken`, a new optional
`ModeLogic.damageTaken` hook): while carrying the enemy flag, the carrier takes half of what others deal them. It
applies after the character armour stat and before the armour pool. Their own blasts, falls and hazards (no attacker,
or themselves) are not cut. Fort Wars runs a CtfMode inside it but doesn't pass the hook on, so its flag phase has no
carrier armour. It stops the moment the flag leaves them (capture, drop, death).

**Why 50 %:** it is the only value that moved anything the owner asked about, and it still leaves the carrier
killable:
- **Carries that get home** rose from 14 to 20 % (p 0.01). Twin Spires went from 29 to 49 % and Capitol Mall from 8 to
  19 %. 25 % and 35 % moved the same way but less, and not clearly (+2 and +3 points, p 0.39 and 0.22).
- **Carriers are not unkillable:** 76 % of carries still end with the carrier killed (85 % with no armour). A killed
  carrier lived a median 9.8 s instead of 6.8 s, but the p75 barely moved (16.3 → 17.6 s). Armour saves the carrier
  from the first burst, not from a team that commits to them.
- **Captures:** no value raised them measurably. 50 % had the most (2.4 → 2.6 a match, p 0.48). Each carry gets
  further, but there are fewer of them: takes fell 17.3 → 13.1 (p 0.01). With fewer carriers dropping the flag
  mid-field, there are fewer re-takes of a dropped flag (drops 14.6 → 9.9 a match).
- **Stalemates:** unchanged. 5–8 of 30 matches went to overtime with every value (p ≥ 0.74), and none was drawn. 50 %
  had the fewest (5), but that's noise.
- **Kills a minute** are unchanged (32.8 → 32.3, p 0.34). The fighting around the carrier is the same.

**How players see it:** a shot or blade on the carrier counts as an armour hit for the shooter. That brings up the
existing armour hit marker (the pale gold ring) and the armour clank, as on an armoured player (the shot's `ar`,
`Match.armouredFor`). Damage numbers mark it armoured. It is a still marker: no tint, nothing that flashes or blinks,
no new effect for Reduce flashing to calm. There is no armour-break moment (the carrier's armour can't break). No
model tint on the carrier was added: the game has no per-player shield tint to reuse, and a new one would be a new
effect. GAME_MODES.md tells players the rule.

## 1. The tie-break after overtime

**Rule** (`ctfTieBreak`, `CtfMode.stepOvertime`): when overtime runs out with the captures still level:
1. The side whose players carried the enemy flag longest over the whole match wins. `CtfMode.carryTicks` counts every
   tick a living carrier holds the flag, for the carrier's team. A flag lying out counts for nobody.
2. Then the side with more kills (the sum of its players' kills, as on the scoreboard).
3. Otherwise it's a draw.

This replaces the earlier "flag away less" rule of mode fix 4. A capture in overtime still wins at once.

**How players see it:** the message line says "Overtime over: Red win on flag time (83 s to 58 s)". When the whole
seconds would look level, it shows tenths: "(27.4 s to 27.0 s)". The kills version reads "…win on kills (12 to 11;
flag time level)", and a full tie reads "a draw (captures, flag time and kills all level)". The intermission banner,
the existing result line, reads "Red wins the round on flag time" or "…on kills". For this, `round_end` gained an
optional `why` (`'flag' | 'kills'`). Older clients ignore it, so there's no protocol version bump. Split screen's
second view shows it too.

**Host handoff:** the checkpoint gained an optional `carry` (each team's carry seconds; `CtfMode.carryTimes` and
`restoreCarryTimes`, `Match.resume`'s new argument). A new host keeps the flag-time totals. Kills already travel with
the players. As before (mode fix 4), overtime itself isn't carried over.

**Outcomes seen** (the 120 matches): 25 went to overtime. 9 were decided by a capture in overtime, **16 on flag time**,
**none on kills**, and **none drawn**. Flag time always differed. Several margins were tiny: 92 s to 91 s, 565 s to
564 s, 12 s to 11 s, 27.4 s to 27.0 s. On Cinder Foundry (seed 6, no armour) both sides held the other's flag for over
9 minutes: a standoff of two carriers, each waiting for its own flag to come home.

## Tests

- `packages/shared/test/ctfTieBreak.test.ts` (new):
  - The order (flag time beats kills, kills next, all level is a draw) and the messages.
  - Carry time counts the carrier's side only (not the time a flag lies out).
  - Integration: flag time wins even with fewer kills; flag time level, kills decide; all level, a draw with no `why`;
    a capture in overtime still wins outright.
  - The checkpoint keeps the carry times (made, parsed with bad entries dropped, resumed).
- `packages/shared/test/ctfArmour.test.ts` (new):
  - The value is in the owner's range.
  - The carrier takes `1 − FLAG_CARRIER_ARMOUR` of an enemy's hit, and the value scales.
  - Full damage again once they let go.
  - Nobody else is armoured; the carrier's own falls and hazards aren't cut.
  - The shooter's hits on the carrier are armour hits.
- `ctfOvertime.test.ts`: the "nobody captures" case now expects a win on flag time (`why: 'flag'`, the new message).
  The draw case expects no `why`.
- Ran: `pnpm typecheck`, and vitest on botCtf, ctfArmour, ctfOvertime, ctfRunGroup, ctfSpawns, ctfTieBreak, forts,
  handoff, match, matchLimits, modes: 100 tests pass.

## For the owner

- **50 % is the top of your range.** Bots are worse than people at focusing fire on one target. With people, a
  carrier with double the effective health may feel tougher than these numbers suggest. 35 % is the safer value for
  human play: it measured the same direction, but too small to tell from chance at 30 matches. It is one constant
  (`FLAG_CARRIER_ARMOUR`), if a playtest says so.
- **Captures didn't rise with any value:** carries get further, but fewer flags change hands. If more captures is the
  goal, armour alone doesn't do it.
- **Flag-time margins are often a second or less.** That's a fair "longest" by the rule as you set it, but it may feel
  arbitrary. A minimum margin (say 5 s, else kills decide) would make kills the deciding step more often. Not built
  without your say.
- **Maps:**
  - Cinder Foundry had two carriers sitting on each other's flags for 9+ minutes (seed 6). Its spawns all sit within
    20 m of the flags (mode fix 4's note), and its bases are short runs apart. A MapMaker look at its spawns and the
    run home is still the fix there.
  - Norman Shores' carries home stay at 8–10 % with any armour (the long open run home).
  - These are notes for the maps' QUEUE lines.
