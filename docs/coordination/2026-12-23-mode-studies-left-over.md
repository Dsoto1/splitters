# MODE-03 and MODE-04: what lane A's two stopped studies found beyond the owner's reports

23 December 2026, lane A. The owner's own sessions hold all four mode studies (GPT's MASTER 8cb62761d, "Owner's
session split"). Lane A's two helpers had started on MODE-03 and MODE-04 before those claims were seen; they were
stopped at 01:14 UTC and wrote down only what the two reports don't say, or say differently. Compared with
`claude/youthful-galileo-x04ssj` b0ca912fb (MODE-03) and `claude/focused-knuth-rg0a9a` 5d18d2228 (MODE-04; that
report has been completed since, 097fff835, so some of the points below may stand in it by now).

**Read in the source only (main 0405fcfc8); nobody has seen any of it happen in a match.** The lead has checked the
first point of each list in the code. For lane B's lead, who takes the four reports in. Nothing is built from a study
alone. `sim/` = packages/shared/src/sim, `game/` = packages/client/src/game.

## MODE-03 (Bomb, Hostage Rescue, Breakthrough)

**Not in the report:**

1. **Breakthrough: attackers who are out stay out after their team takes the sector, although the pool is refilled.**
   Dying on an empty pool sets `respawnTick = Infinity` (sim/modes/breakthrough.ts:710–712); `sectorFalls` adds to the
   pool (652) and leaves them so. Only the warm-up (538) and round 2 (698) bring them back. The player sees the pool go
   from 0 to 24, say, and reads "Respawning…" (game/modeHud.ts:415) until the round ends. No test covers it. On Iron
   Coast the bot matches of 12 December never ran low enough to warn, so it is probably rare with bots. **It needs a
   decision first:** the rules say "topped up" and "the fallen stay down". The helper would bring them back at one
   reinforcement each; the lead agrees.
2. **Breakthrough: a change of host gives everyone who is out one free life.** Restoring gives every dead player a finite
   wait (sim/match.ts:9247–9248), and `restoreBtState` leaves it (breakthrough.ts:780–800).
3. **Breakthrough: the attacker whose death spends the last reinforcement reads "Out of reinforcements", then comes
   back.** Coming back is by design (breakthrough.test.ts:279–281); the words look only at the pool.
4. **Bomb and Hostage Rescue: no word after a change of host.** The round starts afresh and nothing says so
   (bomb.ts:262–270, hostage.ts:216–224): a burning bomb is simply gone. The report's F2 should say the round and your
   side as well. A trap for F2: `resume` calls `restoreScores` between matches too (match.ts:9289–9295).
5. **"Most Bomb and Hostage matches end by the clock" is mended.** 12 December: 14 of 15 and 12 of 15 by time. First to
   4: 15 of 15 and 14 of 15 by score. With the final swap rule 20 of 20 and 17 of 20, the other three all on Iron Tide.
   All with the bots of before 22 December.
6. **No defuse in 17 plants proves no change.** On 12 December about one plant in ten was defused; at that rate none in
   17 happens by chance about one time in six.
7. **No browser flow plays Bomb or Hostage Rescue,** and Breakthrough's has no empty pool, no round 2 and no announcer:
   CI can't see F1, F3 or point 1.
8. HC04's Breakthrough commit (953792f56) changes the client's host, a test and the changelog, nothing under
   `packages/server`. It waits on `wip/fixes-20261217`, which is held for other work in it. A question to GPT (QUEUE,
   "GPT review requests"); until it is answered the hold stands for the whole branch.
9. With F3, docs/GAME_MODES.md:407–409 wants correcting: it says everyone is told of the swap.

**Read differently:**

- **F3 "in `modeHud.ts` only"** isn't enough for a round won on the clock: `elim win` carries no reason (bomb.ts:155,
  235; hostage.ts:192). An explosion, a defuse and a rescue have their own event beside it.
- **F2's "the round is one higher"** can't hold for Elimination: only the wins come back (elim.ts:109–111), rounds can be
  drawn, and the number starts at 1 again. It needs a field, or that check left out.
- **F4 "nothing makes them stand still":** a bot with nobody in sight does stand within half a metre of the bomb
  (bots/brain.ts:3469–3477, 4567, 4607); a fight takes it off. So "a bot alone with 6 s of fuse left defuses" may pass
  on main already.
- **Hostage Rescue by side** quotes the first build of mode fix 5. Under the final rule the attack won 47 % of rounds 1
  to 3 and 40 % of rounds 4 to 7 (Bomb 43 % and 44 %; 20 matches each).

**The same by the helper's own reading:** F1, F2 (in all three modes and with the bomb planted), F3, F6 with its
`clock()` trap, F7, F4 in part. F5 wasn't read.

## MODE-04 (Co-op, Zombies, Roulette, Disc Arena)

**Not in the report:**

1. **Zombies, the likely cause of the wave that never ends, and a small cure.** The places a zombie may rise from take
   every walkable spot of the map (sim/match.ts:1569, `nav.places()`), also patches with no way out. The match has the
   right question already, `inPlay(p)` (match.ts:9705), and asks it of players and bots only. Filter the places with it,
   and keep the report's 60-second guard as well. Not traced: which live maps have such patches, and what the filter
   costs the first time. The player sees "1 left" for good while the fallen stay down.
2. **Co-op: no way to fail on one of the two live maps.** `mercy_ward` has no rule for "players lose"; a death costs 3 s
   (sim/rules.ts:334–342). `primeval_park` has one, on a count of deaths that takes in Player Bots (match.ts:8372), and
   nobody is shown how many are left. The logic has no event for "everybody is down".
3. **Zombies says two wrong things:** the tip at the first death says "You respawn in a moment", but you wait for the
   next wave (game/tips.ts:26); the end says "Mission failed" (game/hud.ts:1166).
4. **Roulette: a promised pick that never comes.** A third kill that lands after your own death shows "Streak pick!
   Choose your next character when you respawn" (sim/roulette.ts:349–351), but offers are made only at a death (387)
   and the next deal clears it (296).
5. **The goal line names the wrong thing:** "First to N kills" in Roulette and Disc Arena (game/matchGoal.ts:12–15);
   the setup says points and knock-offs.
6. **Disc Arena:** when both make the last point in one tick it is a draw and stays one, but the banner says only "Round
   over" (hud.ts:1166). A disc on someone who spawned less than 2 s ago does nothing and says nothing (match.ts:4982).
   Only the last shover is remembered (4986).
7. **Zombies, the wait after a death:** about 73 to 98 s if you fall early in a wave; an estimate from 12 December.
8. **Rematch online:** the map just played is on the ballot only when fewer than two others fit (sim/mapVote.ts:79, 89).

**Read differently:**

- **Their finding 2, "nothing moves one that has no route":** a zombie gets down by itself from many places (drops up to
  about 8.3 m, hops up to 8 m across; sim/mapNav.ts:24, 50, nav/index.ts:1766). A test on a low roof would pass and
  wrongly clear it: it needs a closed-off room or yard.
- **Their finding 5:** four of its six maps are retired. It isn't only Zombies: in Deathmatch and the team modes the
  mission ends the match for both sides (match.ts:1283, 2869, 9098). "Not co-op" alone is too wide a test for the
  repair: the retired test map `m3_vault` uses objectives in Deathmatch.
- **Their finding 4, "unchanged by code":** true of the limit; the two minutes are the bots of 12 December, which
  changed on 22 and 23 December.

**The same by the helper's own reading:** findings 1 to 5 in the parts it reached.
