# Mode fix 3b, 2026-12-12: the CTF carrier's way home (diagnosis; no change shipped)

Lane B. The owner (2026-12-12, QUEUE "CTF: the carrier's way home"): after the run groups
(docs/bots/2026-12-12-mode-fixes2-ctf.md) bots take the enemy flag often and early, but few carries get home. Branch
`wip/mode-fixes-3-carrier`, on `wip/mode-fixes-2-ctf`. Measured on the review's CTF maps (Cinder Foundry 6v6, Maple
Court 8v8, Twin Spires 8v8, Norman Shores 12v12, Capitol Mall 16v16), seeds 1–3, as Match Setup starts a match, with
`tools/bots/modes.ts` (unchanged) and a new read-only tool that follows every carry:

    packages/server/node_modules/.bin/tsx tools/bots/ctfCarries.ts <map id…> [--seeds=1,2,3] [--out=dir]
    packages/server/node_modules/.bin/tsx tools/bots/ctfCarries.ts --table <dir>

It records, per carry, how far home it got, every hit on the carrier and the kill (the shooter's CTF role, how long it
had been alive, how far, ahead of the carrier, beside or behind, near its own flag's base), and the carrier's teammates
round it once a second. It reads the match after each tick and changes nothing (checked on Cinder Foundry: the same takes and carries as modes.ts's).

## The baseline

`wip/mode-fixes-2-ctf` as it is now (origin/main merged in after that branch's own measurement, so its numbers moved a
little): 15 matches, 11 takes and 1.8 captures a match, first take at 62 s (median), **16 % of carries home**, ended by
time 12, by score 3, draws 5.

## Why carries die (164 carries, 132 drops with a killer)

- **At the flag.** 47 % of drops come before the carrier has gone 15 % of the way home, and 55 % of those within 3 s
  of the take. Then a third in the first third of the way, 18 % midfield, 11 % in the last third.
- **Hurt before the take.** The run gets there through fights: the taker has 71 health and armour (median); 27 % of
  takes under 50, 22 % at full. Nothing heals on the way (no regeneration; carriers and runners skip pickups).
- **Who kills them at the flag:** the flag's defenders 55 %, the enemy's attackers 39 %, and 35 % of the killers had
  been alive under 15 s: fresh respawns. Every map in the set has spawns 2–15 m from each flag (Twin Spires 2 m, Cinder
  Foundry 3, Norman Shores 4, Capitol Mall 4 and 9, Maple Court 6 and 15), so the flag's defence is its defenders plus
  the side's respawns. 58 % of these kills are within 10 m.
- **On the way home:** the enemy's attackers coming the other way 40 % (70 % of these killers ahead of the carrier),
  defenders chasing 29 %, and the enemy's own carrier and escorts 31 % (both flags out, crossing in the middle).
- **Escorts.** A teammate is within 15 m 75 % of carry time, but at the drop 37 % of carriers had none and only 18 %
  had one ahead, while 58 % of killers stood ahead. Traced carries show why: escorts spend the carry fighting
  (engage, chase, investigate), 10–20 m behind, watching back toward the enemy base.
- **Norman Shores** (7 % home): the way home from each flag first leads away from home (the carrier is 10–50 % further
  from home than at the take when it dies), so the carrier spends 10–15 s among the enemy's base and respawns.

## What was tried (none kept)

Each a change in `sim/modes/ctfBots.ts` only. Captures and carries home over the same matches; "1–3" is the review's
15 matches, "4–6" Cinder Foundry, Twin Spires and Norman Shores on seeds 4–6 (9 matches).

| Change | Seeds 1–3: carries, home, captures | Seeds 4–6: carries, home |
|---|---|---|
| Baseline | 164, 16 %, 27 | 93, 18 % (17) |
| Escorts screen ahead: 9 m ahead of the carrier on its route (its path), watching further along it | 146, 16 %, 24 | |
| The run clears the flag's guards first (a member within 25 m goes for the nearest enemy within 15 m of the flag) | 136, 18 %, 24 | |
| Both | 117, 20 %, 23 | |
| Escorts keep to the carrier (no detours, notice only enemies within 20 m) | 132, 18 %, 24 | |
| Keep + screen | 173, 14 %, 25 | |
| Keep + screen + clear | 128, 20 %, 26 | 92, 11 % (10) |
| The carrier notices enemies within 30 m, not 15 | 175, 18 %, 31 | |
| The carrier fights its way home (push, not run) | 219, 16 %, 34 | 109, 6 % (6) |
| Fights + notices 30 m | 170, 14 %, 23 | |
| Fights + the healthiest run member takes (the others cover from 7 m) | 3 maps: 100, 14 % | 75, 13 % (10) |
| The run gathers within 15 m of the flag before taking (up to 8 s) | 3 maps, seeds 1–6: 146, 21 % (30), against 156, 18 % (28) | |
| Gather + clear | 3 maps, seeds 1–6: 153, 15 % (23) | |

Some looked better on seeds 1–3 (fighting home: 34 captures against 27; clearing: 20 % home against 16 %) and fell
below the baseline on seeds 4–6 (fighting home 6 captures against 17). On these maps one seed's match can carry 1 or
3 captures with the same code: **3 seeds × 5 maps can't tell a change of 20 % in captures from chance**. The best
over 18 matches, gathering before the take, is 30 captures against 28. None is a fix worth shipping, so the branch
ships the tool and this report, and no change to the bots.

## For the owner

The carriers die where the enemy is thickest: at its flag (defenders plus respawns a few metres off), hurt from the
way in, at under 10 m. Bot-side tweaks to the escort, the route and the take don't move that. What could:

1. **Spawns away from the flag in CTF** (a mode rule, e.g. no own-team spawn within 20–25 m of the own flag, or a
   MapMaker check for CTF maps): respawns would stop being half the flag's defence. A rule or map decision, not bots.
2. **The carrier's rules** (now 85 % speed, no jetpack): e.g. full speed, or some armour on taking the flag. Gameplay,
   the owner's call (docs/GUNPLAY_DIRECTION.md: fun over simulation).
3. **Overtime** (QUEUE: "CTF overtime: the next capture wins", the review's fix 4): independent of the carries, it
   ends the 5 draws in 15.
4. **Measuring:** a change to captures needs 40 or more matches (or a match-free test of the carry itself) to be seen.
