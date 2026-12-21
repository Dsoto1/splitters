# Mode fix 5, 2026-12-13: Bomb and Hostage sides swap at half

Lane B. The owner (2026-12-13): "Bomb and Hostage: sides swap at half." Branch `wip/mode-fixes-5-swap`. Until now the
attacking (Bomb) and rescuing (Hostage) role was the first team's for the whole match; the mode fixes 1 note left the
swap for the owner to queue (docs/bots/2026-12-12-mode-fixes1.md, "Not done").

## What changed

- **When: after round N - 1 of first to N** (sim/modes/sides.ts `sidesSwapAfter`; owner, 2026-12-13, after the
  first measurement below: "swap one round earlier so every hostage match plays both sides"). Every round has a
  winner, so first to N takes at most 2N - 1 rounds; nobody can reach N in N - 1, so every match plays both sides, a
  3-0 included. First to 4 (Match Setup's suggestion since fix 1): after round 3 of a possible 7. The modes' own
  standard, first to 7: after round 6 of 13. First to 1: no swap. No score limit: no half to find, no swap. Bomb
  and Hostage alike.
  - The first build swapped after round N (ceil((2N - 1) / 2), the owner's first example: after round 4 of 7); a
    4-0 then ended the match before the half (21 of 50 Hostage matches, 7 of 50 Bomb). The measurement of that build
    is kept below ("Measured: swap after round N"), then the re-measure of the final rule.
- **The roles** (`attackers` / `defenders`, `rescuers` / `guards`) are by round: the first team's in the first half,
  the second's after. The bomb is handed to the new attackers; only they plant, pick it up and the defenders defuse;
  the round's win conditions read the living by side (the team order no longer stands for the sides).
- **Spawns follow the role** (`ModeLogic.spawnTeam`, read by the match wherever a team's own spawn points are used:
  the spawn choice, made-up spawns' home, bots' roam ends, the director's "towards"): after the swap each team spawns
  at the other's points, so the attackers always start where the map puts its attackers. No map changes.
- **Bots follow the role:** their goals (carrier to a site, escort, fetch the dropped bomb, guard a site, defuse;
  fetch and lead hostages, guard and chase) are by side already; the trips their team brain spreads them over are
  worked out again from the new ends at the swap (`ModeHost.retrip`: the match drops its trips and their corridors
  are found again, once). The playbook (STRAIGHT) is the same for both sides.
- **Scores stay with the teams** (rounds won by team; the scoreboard is unchanged).
- **Players are told:** a `sides` event at the start of the first round after the swap; the HUD shows "Sides swap:
  you are now attacking" / "defending" (Hostage: "rescuing the hostages" / "guarding the hostages") for 4 s, the
  same kind of line as the mode's others (no sound of its own, no flash: reduce-flashing has nothing to calm). The
  round line now says your side ("Round 4 · Attack · 3 v 4 standing"; Hostage: Rescue / Guard). The bomb and hostage
  markers, lines and the announcer's "attackers / defenders win" follow the side from the snapshot's `sd`.
- **Wire:** `ModeSnapshot.sd` (1 once swapped; absent before) and the `sides` event; `PROTOCOL_VERSION` stays 5
  (docs/MULTIPLAYER_PROTOCOL.md, section 36).
- **Host handoff:** the checkpoint carries the team scores; since every round has a winner the round is the rounds
  won plus one, so the new host works out the round and the side from the scores and carries on with the right team
  attacking (and its trips). Gaps, as before the swap: the round in play at the handoff starts afresh (bomb back to a
  carrier, hostages home) with everyone where they stood; and an older client on a new host keeps the first team as
  the attackers in its markers and lines for the second half (the host decides the rules, so play is right).
- **Measuring:** `tools/bots/modes.ts` read the attackers as `teams[0]` for its near-the-objective counts; it now reads
  `sd`. Nothing else in it changed.

## Measured: swap after round N (the first build)

`tools/bots/modes.ts` on the review's maps, seeds 1–10, set up as Match Setup starts a match (first to 4, the time by
size): Bomb on Crossroads, Sandgate (8v8), Diamond Park, Iron Tide, Shingle Point (12v12); Hostage on Crossroads,
Dockside Depot (8v8), Runway Nine (10v10), Glasswork Office, Iron Tide (12v12). 50 matches per mode before (main)
and 50 after. The first four rounds of a match are the same before and after (same seed, nothing differs until the
swap), so every difference is in rounds 5–7. "Attack" is the side planting or rescuing in that round.

### Bomb

| | Before | After |
|---|---|---|
| Matches, ended by score | 50 | 50 |
| Length (median, p10–p90) | 8.5 min (4.9–12.3) | 8.4 min (4.9–11.8) |
| Rounds a match | 5.7 | 5.7 |
| Matches that reached the swap | (43 went past round 4) | 43 swapped, 7 ended 4-0 |
| Attack won, rounds 1–4 | 48 % (95 % interval 41–54) | same rounds |
| Attack won, rounds 5–7 | 45 % of 83 (34–55) | 52 % of 85 (41–62) |
| Match wins, team 1 – team 2 | 21–29 | 24–26 |

| Bomb by map | Attack, rounds 1–4 | Rounds 5–7, before / after | Team 1–2 wins, before / after | 4-0 |
|---|---|---|---|---|
| Crossroads | 48 % | 41 % / 47 % | 4–6 / 5–5 | 2 |
| Diamond Park | 63 % | 45 % / 41 % | 6–4 / 7–3 | 0 |
| Iron Tide | 53 % | 57 % / 38 % | 6–4 / 7–3 | 0 |
| Sandgate | 55 % | 47 % / 76 % | 5–5 / 4–6 | 1 |
| Shingle Point | 20 % | 20 % / 70 % | 0–10 / 1–9 | 4 |

### Hostage Rescue

| | Before | After |
|---|---|---|
| Matches, ended by | score 49, time 1 | score 47, time 3 |
| Length (median, p10–p90) | 8.2 min (4.3–12.7) | 9.3 min (4.1–11.7) |
| Rounds a match | 5.1 | 5.2 |
| Matches that reached the swap | (29 went past round 4) | 29 swapped, 21 ended 4-0 |
| Rescue won, rounds 1–4 | 52 % (45–58) | same rounds |
| Rescue won, rounds 5–7 | 55 % of 56 (42–68) | 34 % of 61 (24–47) |
| Match wins, team 1 – team 2 | 27–22 (1 draw) | 30–17 (3 draws) |

| Hostage by map | Rescue, rounds 1–4 | Rounds 5–7, before / after | Team 1–2 wins, before / after | 4-0 |
|---|---|---|---|---|
| Crossroads | 65 % | 69 % / 39 % | 9–1 / 9–1 | 1 |
| Dockside Depot | 43 % | 31 % / 21 % | 3–7 / 7–3 | 1 |
| Glasswork Office | 43 % | 67 % / 47 % | 5–5 / 4–6 | 3 |
| Iron Tide | 10 % | 40 % / 17 % (5, 6 rounds) | 0–9 / 0–7 | 7 |
| Runway Nine | 98 % | 100 % / 67 % (1, 3 rounds) | 10–0 / 10–0 | 9 |

### What it shows

- **Overall the swap changes little that can be told from chance at 50 matches a mode.** Match length, rounds a match
  and how matches end are the same. Wins by team move toward even in Bomb (21–29 → 24–26) and away in Hostage
  (27–22 → 30–17); both are inside what 50 matches can throw up either way (team 1's share 95 % interval: Bomb
  35–61 %, Hostage 50–76 % after).
- **It works where the side matters and the match goes long:** a side that won its first half on its strong side now
  has to win on the other one. On Shingle Point (defenders win 80 % of rounds) the second team still wins 9 of 10, but
  now as attackers after leading 3-1 or 4-0 as defenders: the swap can't undo a first half that nearly decides.
- **On the most one-sided maps it rarely happens:** Runway Nine (rescuers 98 %) and Iron Tide Hostage (guards 90 %)
  end 4-0 in 16 of 20 matches, before the half. Those are the maps', not the swap's (map notes below).
- **Hostage, rounds 5–7: rescuers won 34 % after against 55 % before.** Checked whether the swap itself makes the new
  rescuers worse (state from the first half, trips): the same three maps (Crossroads, Dockside, Glasswork) with the
  second team rescuing from round 1 (an experiment build, not committed), 10 seeds: it rescued 43 % of rounds 1–4
  and 46 % of rounds 5–7, against the first team's 50 % in rounds 1–4. So the second team's bots rescue somewhat
  less on these maps whoever they play (Crossroads 45 % against 65 %: the dealt bot profiles differ by team), and
  after a swap they won 35 % (18 of 52) on those maps against 43–46 % from the start: a gap of about 10 points on 52
  rounds, which chance covers (z ≈ 1.3). No sign of a swap defect; a longer run (200+ second-half rounds) would tell.
- **Draws:** Hostage ended on the clock, 3-3, in 3 matches after (1 before), all on Iron Tide (rounds run to its 150 s
  clock): with the swap its matches go longer once the guards' lead is cut; the fix 1 note already names Iron Tide's
  hostage leaders.

## Measured: swap after round N - 1 (the final rule)

A brief re-measure, as the lead asked: the same maps, seeds 1-4, 20 matches a mode, against the same 20 matches on
main (before). Rounds 1-3 are again the same before and after; "later" is rounds 4-7. Small samples: every difference
here is within chance unless said.

| | Bomb before | Bomb after | Hostage before | Hostage after |
|---|---|---|---|---|
| Ended by | score 20 | score 20 | score 20 | score 17, **time 3** (Iron Tide) |
| Length (median, p10-p90) | 7.9 min (4.3-11.8) | 7.3 min (4.5-13.1) | 8.5 min (5.3-12.3) | 10.9 min (5.5-15.0) |
| Rounds a match | 5.5 | 5.5 | 5.1 | 5.8 |
| Matches that swapped | - | 20 of 20 | - | 20 of 20 |
| Ended 4-0 | 5 | 6 (3-0, then a win on the other side) | 8 | 3 |
| Attack won, rounds 1-3 | 43 % | same rounds | 47 % | same rounds |
| Attack won, rounds 4-7 | 49 % of 49 (36-63) | 44 % of 50 (31-58) | 52 % of 42 (38-67) | 40 % of 57 (29-53) |
| Match wins, team 1 - team 2 | 9-11 | 12-8 | 10-10 | 10-9 (1 draw) |

- **Every match now plays both sides** (40 of 40). Hostage 4-0s fall from 8 to 3: Runway Nine, where the first
  team swept 3 of 4 as rescuers, now has its guards win rounds 4-7 too (rescue 60 % in rounds 4-7, against 92 % in
  rounds 1-3), and its matches run 5.2 -> 7.4 min.
- **Iron Tide (Hostage) now runs to the 15-minute clock in 3 of 4 matches** (3-3, 2-3, 2-3): once the guards' side
  changes hands, each team wins its guard rounds, and its 150 s rounds (most to the clock) don't fit 7 in 15 minutes.
  That is the map (map notes): the swap evens it, so its matches no longer end, they run out. Hostage's median length
  goes 8.5 -> 10.9 min for that reason mostly.
- Bomb: lengths, endings and the attack share don't change beyond chance. Shingle Point's first team (always
  attacking before) still loses 4 of 4: its defenders win its first three rounds and need one more as attackers.

## Map notes (no maps edited; for when these maps are reworked)

- **Shingle Point (Bomb):** attackers win 20 % of rounds (0 or 1 of 10 matches to the first attacking team). Worth a
  look in MapMaker at the assault side's ways to the sites (not measured here: why).
- **Runway Nine (Hostage):** rescuers win 95–98 % of rounds; nearly every match ends 4-0 before the swap. Worth
  a look at where its hostages, rescue zone and guards' spawns sit (not measured here: why).
- **Iron Tide (Hostage):** guards win about 90 %. The cause is the map's layout, not the leaders (see "Hostage
  leaders" below): its four hostages stand 3-27 m from the guards' spawns (z 45; hostages at x 17.5, z 48-72), while
  the rescuers spawn on the rescue zone, about 155 m away (z -106). Every leader in the sample was shot within 7 s of
  taking a hostage, 3 % of the way home. Worth moving the hostages (or the guards' spawns) apart in MapMaker, or a
  rescue zone nearer; with the swap, more of its matches run long and three hit the clock.
- **Spawn counts by side:** a map whose two teams have different spawn counts (Ironhold Prison: 12 inmates, 10 guards)
  gives each team the other's after the swap; Match Setup's team sizes match the map's, so no team is short, but a
  host setting uneven teams by hand on such a map swaps into the other side's count (the made-up spawns cover a
  shortfall).

## Hostage leaders (the lead's rec, 2026-12-13: fix the leader problem behind Iron Tide if it is generic)

Mode fix 1 put Iron Tide's rescues down to the leader not keeping to its goal ("left behind a round 0.7: the leader
stopped to fight or died"). Measured how each lead ends (new `tools/bots/hostageLeads.ts`: Match Setup's match, 8
minutes, seeds 1-2, every hostage a rescuer starts leading followed to the end):

| Map | Leads | Rescued | Leader shot | Left behind, leader alive | Lead (median) | Way home covered (median) |
|---|---|---|---|---|---|---|
| Iron Tide | 10 | 0 | 10 | 0 | 7 s | 3 % |
| Dockside Depot | 14 | 4 | 5 | 0 | 13 s | 26 % |
| Crossroads | 18 | 8 | 5 | 0 | 17 s | 92 % |

(Leads still running when a round ended are not counted in the last four columns.) **No leader left its hostage
behind alive**: a lead ends when the leader is shot. So "keep to the goal" (a leader's goal with `push`) has nothing
to fix. On Iron Tide the leader is shot beside the guards' spawn, where the hostages stand: that is the map (map
notes above). **Not built**, as more than a small fix and of unmeasured value: escorts. Today a rescuer with no
waiting hostage left goes back to roaming, so nobody covers a leader; an escort rule (the rest of the rescuers go with
the nearest led hostage, as CTF's escorts go with a carrier: `ctfBots.ts`) would be a goal change in hostage.ts's
`botGoal` plus a share of escorts in the playbook, then 30+ matches a map to see whether leaders live longer, on
Dockside and Crossroads where leads get going; on Iron Tide it would not reach far while the hostages stand at the
guards' spawn.

## Tests

`packages/shared/test/sidesSwap.test.ts` (new, 9 tests): the swap point (first to 2, 4 and 7: after round 1, 3, 6;
none for first to 1 or without a limit); for Bomb and for Hostage, on a three-room map with each team's spawns at its
end: no swap in rounds 1-3, then in round 4 the `sides` event naming the second team, its players at the attackers'
end and the first team's at the defenders', `sd` 1, the scores unchanged, the attack trips the second team's from the
attackers' end, the bomb in the second team's hands, and a round won by the new attackers counted for them; a 3-0
still swaps and the leader wins its fourth on the other side; first to 1 never swaps; a handoff checkpoint of 3-2
resumes in round 6 with the second team attacking, and 2-0 in round 3 with the first. The Bomb, Hostage, modes and
handoff tests pass unchanged.
