# Mode fixes 4, 2026-12-13: CTF overtime, spawns off the flag, the carrier's speed

Lane B. The owner (2026-12-13, "recs"): the three CTF changes of docs/bots/2026-12-12-mode-fixes3-carrier.md, "For
the owner", in this order, each measured. Branch `wip/mode-fixes-4-ctf`, on `wip/mode-fixes-3-carrier`. Two shipped,
one measured and left out:

1. **Overtime: the next capture wins** (shipped).
2. **No own-team spawn within 20 m of its own flag**, with a MapMaker warning (shipped).
3. **The carrier at full speed** (tried, measured no different, reverted: the carrier stays at 85 %).

## How it was measured

`tools/bots/modes.ts` (as in the review; it now also notes when overtime starts, calls such a match "ended by
overtime", and its default cap leaves room for overtime) on the review's CTF maps: Cinder Foundry 6v6, Maple Court
8v8, Twin Spires 8v8, Norman Shores 12v12, Capitol Mall 16v16, **seeds 1–12: 60 matches a step**, as Match Setup starts
a match. Each step is measured on its own commit, so a step's "before" is the step ahead of it. Significance: a
permutation test within each map (labels shuffled between the two sets of a map's 12 matches, 20 000 shuffles),
two-sided; below p 0.05 is called a change, above it "not distinguishable from chance".

Matches are almost repeatable: with overtime only (which changes nothing until the clock runs out) 54 of the 60
matches played their normal time kill for kill the same as before; 6 drifted (the bots' timing under load on a shared
machine), so two runs of the same code differ a little.

| Capture the Flag, 60 matches | Before (mode fix 3b) | + Overtime | + Spawns off the flag | + Carrier at full speed (dropped) |
|---|---|---|---|---|
| Captures a match | 1.9 | 1.9 | **2.4** | 2.3 |
| Flag takes a match | 11.0 | 11.3 | **16.0** | 15.4 |
| Carries that got home | 17 % (113/653) | 17 % | 15 % (141/958) | 15 % |
| Draws | **17** | 6 | **0** | 0 |
| Ended by score / time / overtime | 18 / 42 / – | 17 / 25 / 18 | 21 / 27 / 12 | 19 / 26 / 15 |
| Overtime decided by capture / flag away less / still drawn | – | 5 / 7 / 6 | 2 / 10 / 0 | 5 / 10 / 0 |
| First take (median) | 76 s | 76 s | 92 s | 92 s |
| Kills a minute | 35.1 | 35.7 | 34.3 | 34.7 |

Significance of each step against the one before (permutation within maps):

| Step | Captures | Takes | Carries home (share a match) | Draws | Ended on the clock (time or overtime) |
|---|---|---|---|---|---|
| Overtime | +0.05, p 0.84 | +0.3, p 0.79 | +1 pt, p 0.75 | −11, p 0.004 | same matches |
| Spawns off the flag | **+0.42, p 0.035** | **+4.7, p < 0.001** | −3 pts, p 0.26 | −6, p 0.011 | 43 → 39, p 0.36 |
| Carrier at full speed | −0.07, p 0.80 | −0.6, p 0.57 | +1 pt, p 0.65 | 0 | 39 → 41, p 0.77 |

By map (captures, takes, carries home, first take; each step's 12 matches):

| Map | Before | + Overtime | + Spawns off the flag | + Full speed (dropped) |
|---|---|---|---|---|
| Cinder Foundry 6v6 | 1.6, 6.1, 28 %, 23 s | 1.8, 6.8, 28 %, 23 s | 0.8, 6.9, 12 %, 69 s | 1.8, 7.5, 24 %, 69 s |
| Maple Court 8v8 | 4.3, 22, 20 %, 21 s | 4.3, 21.6, 20 %, 21 s | 3.9, 20.6, 19 %, 22 s | 4.3, 20.7, 21 %, 22 s |
| Twin Spires 8v8 | 1.6, 5.9, 27 %, 82 s | 1.8, 6.1, 30 %, 82 s | **2.8, 9.2**, 31 %, 80 s | 2.8, 8.9, 32 %, 80 s |
| Norman Shores 12v12 | 1.6, 18.5, 9 %, 131 s | 1.5, 19.5, 8 %, 131 s | **3.1, 30.9**, 10 %, 126 s | 1.8, 29.3, 6 %, 126 s |
| Capitol Mall 16v16 | 0.3, 2.3, 14 %, 841 s | 0.3, 2.3, 14 %, 931 s | **1.1, 12.4**, 9 %, **186 s** | 0.8, 10.5, 8 %, 186 s |

(First take: a match with no take counts its length. Draws by map, before: Capitol Mall 8, Twin Spires 6, Norman Shores
2, Cinder Foundry 1.)

## 1. Overtime: the next capture wins

**Rule** (`sim/modes/ctf.ts`): when the match clock runs out with the captures level, the match plays on and the next
capture wins at once. Overtime lasts a fifth of the match's time, between 2 and 3 minutes (`ctfOvertimeSeconds`: 3 min
for the suggested 15). If nobody captures, the side whose flag spent less of the match away from its base (carried or
lying out; counted every tick from the start) wins; a draw only if both were away exactly as long, which in practice
means neither flag ever left its base. A side ahead when the clock runs out wins as before.

**How players see it:** the match clock counts overtime down; at its start everyone gets "Overtime! The next capture
wins" (the existing `msg` event: the HUD's message line and its message sound), and if it runs out, "Overtime over: X
win, their flag was away less" (or "a draw"). No new sounds, assets or protocol fields. The match learns of it through
a new optional `ModeLogic.overtime()` hook, asked when the clock runs out; no other mode has it, and Fort Wars (which
runs a CtfMode inside) doesn't pass it on, so it has no overtime.

**Measured:** draws 17 → 6 of 60 (p 0.004). Of 18 overtimes, 5 ended on a capture, 7 on the flag away less, and **6
stayed drawn: all on Capitol Mall**, where neither flag was ever taken in 15 minutes plus 3 of overtime. Captures and
everything before the clock are unchanged (as they should be). With spawns off the flag (below) the takes come on
Capitol Mall too, and no match of the next 120 was drawn.

## 2. No own-team spawn within 20 m of its own flag

**Rule** (`CTF_SPAWN_CLEAR` = 20 in `sim/constants.ts`; `CtfMode.spawnSpots` and `spawnBeside`): in CTF a team
spawns only at its own spawn points at least 20 m (flat) from its own flag base, and never beside a teammate (squad
spawn, a fireteam's leader) who stands within 20 m of it. A team whose spawn points are all that close uses the farther
half of them. Made-up spawn points in big matches follow the same rule. Every CTF map, no map edits; a team with no
spawn points of its own keeps the usual choice.

**MapMaker** (`map/validateCtf.ts` `ctfSpawnIssues`, in MapMaker's checks list, `editor/mapChecks.ts`, next to the set pieces' port warnings; not one of `validateMap`'s, so maps that have such spawns still load and validate clean, as the suite's map tests require): on a map that offers CTF,
one warning per team with spawns that close, `ctf.spawn_near_flag`, naming each and its distance, and saying whether
they are left out or (all of the team's spawns being that close) the farther half is used. It selects the nearest
one. 35 of the suite's maps get it; on four, every spawn of a team is within 20 m (Cinder Foundry, Twin Spires, Neon
Galleria, Rail Stockyard), so there the rule can only use the farther half (Cinder Foundry's 10–18 m, Twin Spires'
10–14 m).

**Measured:** flag takes 11.3 → 16 a match (p < 0.001), captures 1.9 → 2.4 (p 0.035), draws 6 → 0 (p 0.011).
The big maps gain most: Capitol Mall's first take from 15 minutes (most matches had none) to 3 minutes, takes 2.3 →
12.4 and captures 0.3 → 1.1; Norman Shores captures 1.5 → 3.1, Twin Spires 1.8 → 2.8. **Carries home don't improve**
(17 → 15 %, not distinguishable): more flags are taken, about as large a share gets home. **Cinder Foundry went the
other way** (captures 1.8 → 0.8, carries home 28 → 12 %, first take 23 → 69 s; p 0.09, so not certain): its spawns
are all near the flags, and the farther half it now uses (10–18 m) sit toward the middle, where the other side's
carriers run home. 7 of its 12 matches went to overtime. A MapMaker look at Cinder Foundry's spawns is the fix there,
not a rule change.

## 3. The carrier at full speed (dropped)

Built (`FLAG_CARRIER_SPEED` 1, Fort Wars kept 0.85) and measured on top of step 2: captures 2.4 → 2.3 (p 0.80), carries
home 15 → 15 % (p 0.65), takes 16 → 15.4. Not distinguishable from chance, and by map it pulls both ways (Norman Shores
captures 3.1 → 1.8, p 0.003; Cinder Foundry 0.8 → 1.8, p 0.11). Per the owner's instruction it is **left out**: the
commit is reverted on the branch, the carrier stays at 85 %. What kills carries (docs/bots/2026-12-12-mode-fixes3-carrier.md)
is fire at under 10 m at the flag and head-on traffic on the way home; 15 % more speed doesn't change either.

## Tests

- `packages/shared/test/ctfOvertime.test.ts` (new): overtime's length; the clock running out with the captures level
  starts overtime (no end, the message once, overtime on the clock); the next capture ends it; a side ahead wins as
  before with no overtime; nobody capturing, the side whose flag was away less wins; neither flag ever away, a draw.
  Without the match's hook the first three fail.
- `packages/shared/test/ctfSpawns.test.ts` (new): which spawn points a team may use (clear of the flag, else the
  farther half, flat distance); a team never respawns within 20 m of its flag, at a spawn point or beside a teammate
  guarding it (fails without `spawnSpots`, and without `spawnBeside` alone); a team with all spawns near its flag
  uses the farther ones; the MapMaker warning (per team, naming the spawns; none on a clear map or a map without CTF; `validateMap` stays clean).
- `botCtf.test.ts`: the defender's watch at its flag is counted over 55 s instead of 40 (it now walks 20 m+ from its
  spawn first; the bars are unchanged).
- Other modes: modes.test.ts (CTF, King of the Hill, Elimination), tdm, bomb, hostage, breakthrough, forts, spawns,
  matchLimits and the CTF bot tests pass; Fort Wars has neither change.

## For the owner

- **Capitol Mall's draws:** with overtime alone 6 matches stayed drawn because neither flag ever left its base. With
  spawns off the flag none was drawn in 120 matches, but the rule as approved still allows a draw when neither flag
  ever left. A last tie-break (e.g. kills) would make draws impossible; not built without your say.
- **Cinder Foundry** (and Twin Spires, Neon Galleria, Rail Stockyard): every spawn of a team is within 20 m of its
  flag, so the rule uses the farther half. Cinder Foundry measured worse with it (not certain at 12 matches); moving
  its spawns back in MapMaker is the fix, and the new warning names them.
- **Host handoff in overtime:** a new host doesn't carry overtime over (the checkpoint has no field for it); it
  resumes with overtime's seconds left on an ordinary clock and, still level when that runs out, starts a fresh
  overtime. Rare and harmless; left as it is.
- **The carrier's speed:** left at 85 % (no measurable effect). Armour on taking the flag, the other half of that
  idea, wasn't in this batch.
