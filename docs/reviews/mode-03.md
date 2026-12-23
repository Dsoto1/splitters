# MODE-03: Bomb, Hostage Rescue and Breakthrough

**Status: Complete, 2026-12-23 UTC.** Replaces the early version (`fd319ef72`), whose F4 was too weak: see F4.

- **Base:** main `0405fcfc89a9b94b91d0a89c85c539079dafe481`; every line number is that commit's. Brief: GPT's MASTER `0097077e3`, "Mode worker briefs".
- **Method:** source, tests, stored results and docs, read only. No build, game, test, measurement or picture was made for this. **"Demonstrated" means the code path is complete in source; none of it has been reproduced in a running match.** Each fix should start with the failing test named in its acceptance case.
- **Kept as decided:** the swap after round N − 1, rounds won staying with the team, no respawns within a round, Classes as a setting, unlocks, the full final tick, the round timers. Added 2026-12-23: the last round finishes (D1).

## Ranked findings

| Rank | ID | Mode | What a player meets | Kind | Size | Likely lead |
|---|---|---|---|---|---|---|
| 1 | F4 | Bomb | With a bot teammate at the bomb, your press to defuse is nearly always ignored, and the bot seldom finishes either | Demonstrated | S | B, bots; A reviews the rule |
| 2 | F2 | Bomb, Hostage, Elimination | The host leaves in the break after a wiped-out round: the winners get that round twice | Demonstrated | S | A, continuity |
| 3 | F5 | Bomb, Hostage, Elimination; Breakthrough's last stand | Dead? Spectate, then Join game: you are alive again in the same round | Demonstrated | S to M | A, shared rules |
| 4 | F1 | Breakthrough | The attackers break through and the announcer says "Defenders win" | Demonstrated | S | B, audio |
| 5 | F3 | Bomb, Hostage | "Sides swap: you are now defending" is overwritten at once by "Round 4: fight!" | Demonstrated | S | B, HUD |
| 6 | F6 | Bomb, Hostage | The clock that decides the round is shown nowhere | Design gap | S | B, HUD; A for the field |
| 7 | F7 | Hostage | Rescuers can't see who is leading a hostage, or why one stopped | Design gap | S | B, HUD |

**One improvement per mode:** Bomb F4, Hostage Rescue F7 (with F6's clock), Breakthrough F1. F2 and F5 are shared and matter more than F7.

No live claim or planned fix for these turned up in QUEUE, HANDOFF, either lane's notes or MASTER. F2 belongs with HC03/HC04 (host continuity) and F5 with HU08 (coming back keeps your side); neither covers the case here.

## The findings in full

### F4 · Bomb · a bot at the bomb locks a person out of the defuse

- **Path.** Bomb has one action slot. While it is taken, nobody else's press is looked at (`bomb.ts`, `runAction`).
  - A person takes it with a press of Use, which counts for one tick (`match.ts:4326`; holding sends a different button).
  - A bot takes it whenever `move.vx` is 0 (`bomb.ts:215`). That field is push velocity, from knockback or a slide, not running speed (`movement.ts:22-27`). So a bot running past within 1.6 m takes the slot too.
  - The attempt is dropped once the bot has moved 0.6 m, and it can start another on the next tick.
- **Why bots seldom finish.** All living bot defenders rush the planted bomb (`botGoal`), and nothing makes them stand still for 5 s. Breakthrough has that hold (`botInput`, `breakthrough.ts:954`); its note records no plants in 8 v 8 without it.
- **Evidence.** The 12-12 review: planted in 31 % of rounds, blew in 27 %, defused in 3 %. Breakthrough, with the hold: 21 plants and 8 defuses in 6 matches.
- **MASTER's "15 plants and no defuse" matches neither stored scorecard.** `bot-own-eye` has 17 plants, 10 explosions, 0 defuses; `npc-cover` has 15, 9 and 2 (22 matches of 180 s each). The tool reads the mode's own `defuse` event, so this isn't a counting fault.
- **Smallest change.** (1) A person's press takes the slot from a bot. (2) A Bomb `botInput` like Breakthrough's: the carrier at a site, and one defender at the bomb, stop and crouch, still shooting. One defender only, so the rest keep covering. No timer changes.
- **With it, on the HUD:** `bm` already carries the progress and who is acting, but only the actor sees them. Show the defenders "Kim is defusing · 40 %", and show a person in reach "F: defuse, then hold still", as Breakthrough does.
- **Conflicts.** `bomb.ts` was last changed by the swap and ROUND-START-SPAWNS, both landed. Bots' fighting at the bomb changes, so compare plants, defuses and attack wins before and after.
- **Accept when:** a bot defender jogs within 1.6 m of the bomb, a person presses Use once and holds still, and the defuse finishes 5 s later; a person's press never cancels another person's attempt; two bots at the bomb, one holds and the other covers; a bot alone with 6 s of fuse left defuses.
- **Disproved if:** that first case already passes on main.

### F2 · Bomb, Hostage Rescue, Elimination · one round won twice after a host handoff

- **Path.**
  1. A side is wiped out. The score changes, so a checkpoint goes to the successor at once (`matchHost.ts`, `standing`), with the losers recorded dead.
  2. The host is lost during the 4 s break.
  3. The successor restores the losers dead, with a respawn at least 1 s away (`match.ts:9248`).
  4. `restoreScores` starts a live round with no break and respawns nobody (`bomb.ts:262`, `hostage.ts:216`, `elim.ts:109`).
  5. The mode's first step runs before anyone respawns, counts nobody standing on that side and awards the round again.
- **Effect.** One extra round won, and the round number and side move on with it. At 3 wins in a first-to-4 match, it ends the match.
- **Related.** Attackers all dead with the bomb planted: the successor puts the bomb back in hand, sees no attackers and gives the defenders the round.
- **Window.** The break, plus up to 3 s of the next round until a newer checkpoint. A round won by the clock, a defuse or a rescue with both sides standing isn't affected.
- **Smallest change.** On resume, a round mode calls `respawnEveryone` before its fresh round. GAME_MODES already says the round in play starts afresh. This also ends the "everyone where they stood" gap that mode fix 5 noted.
- **Conflicts.** Lane A's held `wip/fixes-20261217` changes `standing()` and checkpoint fields, not these functions. `sidesSwap.test.ts` tests a handoff only with both sides alive.
- **Accept when,** for each of the three modes: wipe a side, take the checkpoint in the break, resume and step 10 s. The scores are unchanged, the round is one higher, the right side attacks and everyone stands at their own spawn. Again at 3 wins of 4, over the swap, and with the bomb planted and the attackers down.
- **Disproved if:** the resumed match shows the same scores after its first second on main.

### F5 · Round modes · Spectate and Join game bring you back in the same round

- **Path.** Spectating removes the player and fills the place with a new bot, which spawns alive (or in the next spawn wave, from 12 players). Joining again adds a new combatant, and `addCombatant` spawns people at once (`match.ts:2356`, `9063`). Neither host nor the pause menu's button checks the mode or whether you were out (`matchHost.ts`, `friendSpectates`; `server.ts:763`; `session.ts:2051`).
- **Effect.** It breaks "no respawns within a round" (GAME_MODES), as often as you like. Spectating alone gives your team a fresh living bot. In Breakthrough it also undoes "Out of reinforcements: last stand!". A new player who replaces a dead bot also arrives alive.
- **Smallest change.** Whoever was out this round stays out until the next, and so does a bot filling their place. `respawnEveryone` then brings them back as usual.
- **Trap.** Don't simply make every joiner wait. If a side has nobody and its first player joins as out, the other side wins on the spot. A side's first player must spawn alive.
- **For the lead to settle:** a new player who never died this round. Suggested: they take over the life of the bot they replace, alive or out.
- **Accept when:** die, spectate, join: still out, and back next round; the fill bot is out too; the last living player's death still ends the round; two people joining an empty match both start alive; Deathmatch and the other respawn modes are unchanged.
- **Disproved if:** a rejoined player in a live Bomb round has `alive` false on main. `spectate.test.ts` has no round-mode case.

### F1 · Breakthrough · "Defenders win" when the attackers win

- **Path.** The voice compares the round's winner with `btAttackers` (`sessionAudio.ts:889`). That starts as null (219) and is set only by the `bt` `start` event (891), which is sent only before round 2 (`breakthrough.ts:699`). In a one-round match, the default, it is null, so the answer is always `defenders_win`.
- **Also wrong:** for someone who joins during round 2; and in the match after a two-round one, because `resetAnnouncers` leaves the old value. There, a hold by the second team says "Attackers win".
- **How often.** Attackers won 5 of the 6 reviewed matches. The text ("We broke through!"), the banner, the win or lose sound and the career are all right.
- **Smallest change.** Read the attackers from the snapshot (`md.bt[2]`), as Bomb already does through `bombAttackers`. Drop `btAttackers`.
- **Conflicts.** `session.ts` and `sessionAudio.ts` have other writers (split screen, BT04): claim both.
- **Accept when:** the right line plays for a win and a hold in round 1, both again in round 2, for a player who joined in round 2, and in round 1 of the next match.
- **Disproved if:** anything else sets `btAttackers`. The name appears on those three lines only.

### F3 · Bomb, Hostage Rescue · the swap message is never seen

- **Path.** `nextRound` sends `sides` and then `elim start` in one tick (`bomb.ts:248-249`, `hostage.ts:205-206`). Both call `showMessage`, which replaces the text (`hud.ts:1323`).
- **The same overwrite hides why a round ended.** "Bomb defused!", "The bomb exploded!" and the deciding "Hostage rescued!" give way to "Your team wins round 3!". In Breakthrough, "Zone A2 captured!" gives way to the sector's line.
- **What still tells you:** the status line's "Round 4 · Attack".
- **Smallest change,** in `modeHud.ts` only: one combined line, such as "Round 4 · Sides swap: you attack" for 4 s, and the reason in the win line, such as "Bomb defused: your team wins round 3". No new sound or flash.
- **Accept when:** the last message after a swap names your new side, in both modes and for both teams; ordinary rounds still say "Round 2: fight!"; each way a round can end shows its reason. The test belongs beside `modeHudUseKey.test.ts`. `sidesSwap.test.ts` checks the event, not what is shown.
- **Disproved if:** `showMessage` queues. It doesn't.

### F6 · Bomb, Hostage Rescue · show the round's clock

- **Now.** Defenders win at 115 s and guards at 150 s, but the HUD's timer is the match's and `el` carries no round time. In the 12-12 review 24 % of Bomb rounds ran to that clock.
- **Smallest change.** An optional snapshot field with the round's seconds left, added as `sd` was, and shown in the status line: "Round 2 · Attack · 0:48". Hide it once the bomb is planted, when the fuse takes over.
- **Trap.** Don't use the mode's `clock()` hook. The checkpoint sends `timeLeftSeconds()` as the match's time left, so a handoff would end the match on the round's clock.
- **Accept when:** it reaches 0 on the tick the round ends; it disappears at the plant; an older client ignores the field; the match time left after a handoff is unchanged.

### F7 · Hostage Rescue · make the escort legible

- **Now.** A rescuer sees markers for waiting hostages, and "2 following you" for their own. A hostage following a teammate has no marker or name on it. When one stops, the event doesn't say whether the leader died or got more than 25 m away.
- **Why it matters.** `bot-own-eye` logged 38 follows, 17 stops and 15 rescues; `npc-cover` 39, 19 and 17 (10 matches each). Mode fix 5 found that leaders are shot rather than walking off, so teammates need to know whom to cover.
- **Smallest change.** Rescuers get a marker on each led hostage, "Following Kim", from what `hg` already carries. The leader gets "Hostage falling behind" from about 18 m.
- **Next.** A reason on the `stop` event: "Kim is down: the hostage is waiting" or "You left a hostage behind".
- **Conflicts.** QUEUE already lists overlapping hostage labels: use the marker layout, and one label for hostages with the same leader.
- **Accept when:** a teammate sees who leads; two hostages with one leader make one label; the marker goes at the rescue; guards see what they see now.

## Mode by mode

### Bomb

- **Plays as:** plant 3 s, defuse 5 s, fuse 40 s, round 115 s, break 4 s. The defenders win by the clock, a defuse, or downing every attacker before a plant. After a plant the attackers can all be dead and still win.
- **Scoring:** one point a round. The board, banner and career agree, and a level score at time is a draw. Plants and defuses are credited to the player.
- **Bots:** all attackers go for one site a round and take turns by round number, so the choice is predictable. Defenders split by slot. The bomb goes to the first person on the attacking side, so with one person among bots it is always them.
- **HUD:** the live fuse is there ("Planted at A · 32s"). Missing: the round clock (F6), who is defusing and a Use hint (F4).
- **Edge cases:** the match clock can end the match with a bomb burning. The existing `overtime()` hook could let that round finish, and the owner has approved that (D1).
- **Planned:** nothing queued on defusing. Shingle Point (attackers won 20 % of the first four rounds) waits for its map rework.

### Hostage Rescue

- **Plays as:** round 150 s; half the hostages, at least one, wins it. A hostage follows at 5 to 8 m/s and stops if its leader dies or is over 25 m away. A person takes one per press, a bot all in reach.
- **Scoring:** as Bomb. Rescues are credited to the leader.
- **Bots:** with no hostage waiting, the other rescuers have no goal and roam, so nobody escorts. Mode fix 5 described an escort rule and left it unbuilt, needing 30+ matches a map. That is the next bot step after F7.
- **By side:** rescuers won 52 % of rounds 1 to 4 and 34 % of rounds 5 to 7 (mode fix 5's first build). It found no swap defect, and chance covers the gap. The stored scorecard rows I read don't split rescues or lost escorts by side, so MASTER's comparison is still open.
- **Edge cases:** a hostage dropped inside the rescue zone isn't rescued until someone leads it again. With one hostage (Serene City) a single rescue wins.
- **Planned, map reworks only:** Runway Nine (rescuers 98 % of the first four rounds) made 10 of the 15 and 10 of the 17 stored rescues. Iron Tide (rescuers 10 %) has hostages 2 to 8 m from the nearest guards' spawn. Ironhold Prison made none.

### Breakthrough

- **Plays as:** sectors in order, a pool of reinforcements, a clock per sector whose unused time carries over, and one round unless a second is chosen.
- **Scoring:** sectors taken. **The board can contradict the banner:** in a one-round hold it shows the losing attackers ahead, say 2 to 0, highlighted as leading. After two rounds level on sectors it shows a tie, though time left decided it. The banner and career are right. Smallest change: the reason in the banner ("held the line", "1:12 faster").
- **Bots:** the most complete playbook of the three. It covers holding still, guarding the charge, falling back and smoke. No change suggested.
- **HUD:** the objective, sector, pool and fall-back warning are all clear in source. Silent: the half-pool top-up when a sector falls, and in round 2 the result to beat.
- **Edge cases:** after a handoff a charge's planter is unknown, and a defender behind the line gets a fresh 10 s.
- **Planned:** HC04's Breakthrough part (`953792f56`, round and outcome in `standing()`) is in held `wip/fixes-20261217`, **not on main**. Don't write it again.

## A side or sector change, from rules to handoff

| Step | Bomb and Hostage: swap after round N − 1 | Breakthrough: a sector falls | Breakthrough: round 2 |
|---|---|---|---|
| Rules | Role, spawns and bot trips change; everyone respawns | Next objectives, spawns, pool and clock | Sides change; everyone respawns |
| Told | Overwritten at once (**F3**) | Sector line, strip and markers; top-up silent | "Round 2: sides swapped. You attack!" |
| Voice | Right (reads `sd`) | A cue by side | Right in round 2 only (**F1**) |
| Score | Rounds stay with the team | +1 sector | Each team keeps its sectors and time left |
| Handoff | Side worked out from the rounds won: right, unless the break is hit (**F2**) | Sent at once; sector, pool, fuse and clock carry on | Round, sides and first attack carry on; a hold waits up to 3 s until HC04's part lands |

A successor that is an older build restarts Breakthrough from sector A, as designed (`docs/core-feel/2026-12-21-mixed-versions.md`).

## Approved by the owner: D1, the last round finishes

**Owner, 2026-12-23: "let the last Bomb or Hostage round finish", then "Build it here".** Built on this branch as LAST-ROUND (`overtime()` in `bomb.ts` and `hostage.ts`; `lastRound.test.ts`), not landed. The round clock it asks for is lane B's MODE-SCREEN, item 4.

- **Rule.** When the match clock runs out during a Bomb or Hostage Rescue round, that round plays to its normal end, and then the match ends on the rounds won. This holds whatever the score. No new round starts. If time runs out in the break between rounds, the match ends then, as now. A level score is still a draw. Elimination is unchanged.
- **How long.** The round's own clock still applies: at most 115 s more in Bomb, or about 155 s with a late plant, and 150 s in Hostage Rescue.
- **Smallest change.** Both modes get the existing `overtime()` hook (`modes/types.ts:168`, asked every tick at `match.ts:2888`). It returns true while a round is live and both sides have someone. Winning the round starts the break, so the hook turns false and the match ends in the same tick.
- **Tell players once:** "Time's up: last round", a `msg` event like CTF's overtime line. The HUD's timer is blank at 0 (`hud.ts:1151`), so F6's round clock should land with this, or the last round has no clock at all.
- **Traps.**
  - Return false when a side is empty. The warm-up branch keeps restarting the round's clock, so the match would never end.
  - Don't add `clock()` or `inOvertime()`. The checkpoint then carries 0 s left, and a successor reaches the last round again by itself 1 s later. With `clock()` alone it would take the round's seconds as match time.
- **Handoff.** In the last round it starts that round afresh, as any handoff does today, and players may see the message twice. No checkpoint or wire change.
- **Accept when,** in both modes: time runs out mid-round and the round plays on, then the match ends on the tick it is won, with that round counted; a bomb burning at time up can still blow or be defused; time up in the break ends the match at once; 3-2 can become a 3-3 draw; a side leaving in the last round ends the match; a handoff in the last round plays one more round and no further; no time limit and Elimination play as before.
- **Docs in the same commit:** GAME_MODES, "Bomb and Hostage Rescue", and a CHANGELOG line.

## Design ideas for the owner (not faults, not decided)

- **D2. Two rounds by default in Breakthrough,** so both teams attack. The 12-12 review suggested it. Cost: a match about twice as long. Alternative: keep one round and offer the swap as a rematch.
- **D3. End Breakthrough's round 2** once the second team has taken more sectors than the first. Cost: the finish at the fort is sometimes skipped.
- **D4. Vary Bomb:** the attacking bots pick a site at random from the match's seed, and the bomb goes to a different player each round.

## Suggested order

Cheapest first; F4 ranks highest for players but needs bot matches to compare.

1. **F1 and F3:** client only, no wire or rule change, one menu/HUD fix batch.
2. **F4:** with before and after bot matches on two maps.
3. **F2, then F5:** lane A, separate commits. Both touch how people come back into a round.
4. **D1 with F6:** the approved last round, and the clock it needs.
5. **F7.**

F2 and F5 also apply to Elimination, which is MODE-01's; one fix should cover all three modes.

## Not established

- Nothing here was seen in play. How often F2's window is hit, or how long F4 blocks a press, isn't measured.
- Fuse and marker legibility were judged from source, not from pictures.
- `net/handoff.ts` wasn't checked for unlanded changes on other branches. Check it when claiming F2.
