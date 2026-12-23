# MODE-04: Co-op, Zombies, Roulette and Disc Arena

- **Status: Complete** · 2026-12-23 01:12 UTC · report `docs/reviews/mode-04.md` on `claude/focused-knuth-rg0a9a`
- **Asked for in:** [MASTER.md at `0097077e3`](https://github.com/Dsoto1/splitters/blob/0097077e3bfadabed83544bc0e3d50d93e692e0d/docs/audits/gpt/MASTER.md), "Game mode polish" and "Mode worker briefs" (the owner's decision of 00:49 UTC 23 Dec).
- **Base:** main [`0405fcfc8`](https://github.com/Dsoto1/splitters/commit/0405fcfc89a9b94b91d0a89c85c539079dafe481). Every source link below is pinned to it.
- **Also read:** lane B's notes `e378a6f5a`, lane A's notes `8629179c7`, and the claims on `wip/review-mode-01`, `wip/review-mode-02` and the three other `claude/*` review branches.
- **Kind of work:** source, existing results and docs. Nothing was built, played, measured, checked, merged or landed, and no shared notes were touched. Three read-only helper passes gathered references; I re-read the source behind every fault in the tables below, and anything taken from a helper alone is labelled *by code*.
- **Labels:** *Demonstrated* = read at the pinned commit, or measured in an existing report. *By code* = follows from the source but not seen running. *Idea* = a design proposal with no fault behind it.

## Summary

All four modes work as designed in the main path. The faults found are at the edges: a Zombies wave that can't end, unlocks nobody can earn, a Disc Arena match that is over in two minutes, bonus points a Roulette player can't see, and a co-op loss that arrives without warning.

**One improvement per mode, ranked by what a player gains for the effort.** Details and acceptance cases are in each mode's section.

| Rank | Mode | Improvement | Evidence | Effort | Likely lead |
|---|---|---|---|---|---|
| 1 | Zombies | **Z1** A wave always ends: a zombie with no route to anyone is brought in or counted done | Demonstrated 12 Dec, same code today | S | B (rules and bots) |
| 2 | Disc Arena | **D1** The knock-off limit follows the player count, and the mode says "knock-offs", not "kills" | Demonstrated 12 Dec, same code today | XS | B |
| 3 | Roulette | **R1** A kill's bonus points show as one line that adds up, and the goal reads "points" | By code | XS–S | B (client HUD) |
| 4 | Co-op | **C1** The squad's shared lives are on the HUD, with what costs one | Demonstrated in the map data and HUD code | S–M | A (map format and scenario), then HUD |

**Faults, as opposed to ideas.** These are the items I would act on first whatever the design direction is.

| ID | Fault | Label |
|---|---|---|
| Z1 | A wave with an unreachable zombie never ends | Demonstrated |
| Z2 | "Win 5 / 25 Zombies matches" can't be earned: Zombies only ends in defeat | Demonstrated |
| Z3 | The rules page gives the old wave numbers | Demonstrated |
| Z4 | A host handoff restarts Zombies at wave 0 | By code |
| Z5 | A fallen player can come back mid-wave through Spectate and Join | By code |
| X1 | A mission map's logic runs in every mode: Zombies on Mercy Ward can end as "Mission complete", and a team match on Primeval Park can end as "Mission failed" | By code |
| D2 | The rules page says a fall on your own costs a point; it doesn't | Demonstrated |
| D1 | Ten knock-offs for any number of players ends a match in about two minutes | Demonstrated |
| C2 | The only co-op playlist (Night Shift) is made of retired maps, so the menu never offers it; the docs still do | Demonstrated |
| C3 | After a lost mission, the vote's default is the other map, not a retry | By code |

**Kept as they are, throughout:** the level 2 lock on Roulette and the level 5 locks on Disc Arena and Sushi Belt Sumo; Freeze Ray on "Down 50 in Zombies"; Horde hidden; Holdout and Turned as the queued consolidation; Disc Arena's access separate from the future Ricochet and Void Decks reward; Classes as a setting; the full final tick; solo Story and online couch play out of co-op's scope. Nothing here proposes a new default, a new mode or a change of access.

**Evidence limits.** None of the four modes has a row in the 22 Dec bot scorecard (it holds seven other modes: [summary.md:1-13](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/core-feel/2026-12-22-bot-own-eye/scorecard/summary.md#L1-L13)). The only measurements are lane B's 12 Dec mode review. Its three co-op maps are all retired now, and so is one of its two Zombies maps (Cedar Lane). Bots only; no person has been measured in any of the four modes.

## Reviewed revisions

| What | Revision |
|---|---|
| main (all source links) | [`0405fcfc8`](https://github.com/Dsoto1/splitters/commit/0405fcfc89a9b94b91d0a89c85c539079dafe481) |
| GPT's master list | [`0097077e3`](https://github.com/Dsoto1/splitters/commit/0097077e3bfadabed83544bc0e3d50d93e692e0d) |
| Lane B's notes (`wip/notes-b`) | [`e378a6f5a`](https://github.com/Dsoto1/splitters/commit/e378a6f5a) |
| Lane A's notes (`wip/notes-lead`) | [`8629179c7`](https://github.com/Dsoto1/splitters/commit/8629179c7) |
| Mode review, 12 Dec | [mode-review.md:1-24](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/bots/2026-12-12-mode-review.md#L1-L24) |

Where the four modes are offered today (served maps, retired and training maps left out):

| Mode | Maps | Quick Play | Lock |
|---|---|---|---|
| Co-op | Mercy Ward, Primeval Park (four more are retired: [retired.ts:6-30](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/map/retired.ts#L6-L30)) | No | None |
| Zombies | Every map but the three own-mode ones ([rules.ts:578-579](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/rules.ts#L578-L579)) | No | None |
| Roulette | Wherever Deathmatch or Team Deathmatch plays ([rules.ts:576-577](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/rules.ts#L576-L577)) | No | Level 2 ([unlocks.ts:136](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/net/unlocks.ts#L136)) |
| Disc Arena | Grid Rings, Sushi Belt Sumo, Erosion | No | Level 5; Sushi Belt Sumo level 5 ([unlocks.ts:141-142](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/net/unlocks.ts#L141-L142)) |

Quick Play offers Team Deathmatch, Deathmatch and Capture the Flag only ([quickPlay.ts:10-11](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/client/src/frontend/quickPlay.ts#L10-L11)).

---

## Zombies

**The first minute, in one explanation (proposed wording for the countdown line and menu tip).**
"Survive the waves with your squad. Zombies only claw, so keep moving and stay together. If you fall, you're back when the wave is beaten. It's over when everyone is down at once. Your score is the wave you reach."

Today the countdown says only "Survive the waves" ([matchGoal.ts:34-35](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/client/src/game/matchGoal.ts#L34-L35)). The line under the mode name then reads "Zombies · first wave in 8s", later "Zombies · wave 3 · 14 left" ([session.ts:4695-4703](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/client/src/game/session.ts#L4695-L4703)).

**One reason to replay.** A best wave to beat on each map. Today the best wave is kept only inside the running match ([zombies.ts:100-101](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/zombies.ts#L100-L101)) and shows only while it's higher than the current wave. Nothing saves it, so a second session starts from nothing.

### Current behavior

**Rules** ([zombies.ts:36-96](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/zombies.ts#L36-L96), [rules.ts:349-357](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/rules.ts#L349-L357))
- 8 s, then wave 1. A 12 s break after each wave.
- Zombies in wave *n*: (6 + 4*n*) × (1 + 0.5 per extra player). A person counts 1, a Player Bot a half.
- Up at once: 10 + 3*n* + 3 per extra player, 64 at most.
- Each wave: +15 % health, +4 % speed (to +25 %). Claw damage doesn't grow.
- Start: knife, pistol, rifle, two grenades. No score or time limit.
- The fallen wait with no respawn timer ([match.ts:8368-8369](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L8368-L8369)) and return when the next wave starts ([zombies.ts:175-184](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/zombies.ts#L175-L184)), so they also sit out the 12 s break.
- Everyone down at once ends the game: "Overrun on wave N" ([zombies.ts:140-145](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/zombies.ts#L140-L145)). The banner then reads "Mission failed" ([hud.ts:1166](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/client/src/game/hud.ts#L1166)).

**The zombie** ([npcs.json:157-175](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/content/npcs.json#L157-L175))
- Health 90, speed 0.68 of a player's, a knife swing as its claw. Always knows where the living are ([match.ts:3140-3141](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L3140-L3141)) and walks at the nearest one ([match.ts:3448](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L3448)).
- No ranged attack and no answer to a player it can't reach.

**Economy**
- Nothing is given between waves. Horde's director refills health and ammo on a cleared wave ([match.ts:1625-1638](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L1625-L1638)); Zombies passes no such hook ([match.ts:1560-1588](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L1560-L1588)).
- Map pickups work as usual. Zombies drop nothing.
- A returning player spawns fresh, so the fallen come back better supplied than the survivors. (By code.)

**Scoring and records**
- The board is one squad list by kills. Waves survived appear on the post-match card and pay 30 points each. The career keeps matches, wins, kills and deaths per mode, but no wave.
- Unlocks: "Down 50 in Zombies" gives the Freeze Ray ([unlocks.ts:88](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/net/unlocks.ts#L88), [unlocks.ts:154](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/net/unlocks.ts#L154)). "Win 5" and "Win 25 Zombies matches" each hold a character ([unlocks.ts:105-118](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/net/unlocks.ts#L105-L118)).

**Bots**
- Squadmates stay within 5 m of the nearest living person; with no person they hunt ([match.ts:3753-3757](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L3753-L3757)). "Follow me" and "Hold here" work as in co-op.
- Measured 12 Dec, six bots: Maple Court reached waves 11, 9 and 6 over 7 to 18 minutes; Cedar Lane never left wave 1 ([mode-review.md:138-142](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/bots/2026-12-12-mode-review.md#L138-L142)).

**HUD**
- Wave, count left, countdown to the next wave, and the best wave when it's higher. A "Wave N" message with an alarm, "Wave N cleared" with a chime.
- Down: "Down: back at the next wave" ([session.ts:3150](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/client/src/game/session.ts#L3150)), then a camera on a squadmate.
- No marker for where the last zombies are, and none for where a wave is coming from.

### Existing plans to respect

- **Holdout** replaces Zombies and Horde with one wave mode and two settings, after the catch-up ([QUEUE.md:838](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/QUEUE.md#L838)). It already includes "Horde's breather resupply for all kinds". **Turned** is its "When you fall" setting ([QUEUE.md:769](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/QUEUE.md#L769)).
- **Horde** stays hidden until bots, skins and spawns pass ([QUEUE.md:39](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/QUEUE.md#L39)).
- The zombie's clips are Quaternius' and are named in the removal item ([QUEUE.md:852-853](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/QUEUE.md#L852-L853)); the shared rig and base clips stay for now. Nothing below builds on them.
- Everything proposed here lives in the shared wave director (`ZombieSurvival`), which Horde already uses. It carries into Holdout unchanged.

### Z1 · A wave always ends (rank 1 overall)

- **Fault (demonstrated 12 Dec; same code today).** A wave ends only when every zombie in it is down ([zombies.ts:151-159](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/zombies.ts#L151-L159)). Zombies rise at any spawn point, NPC spawner or patch of open floor ([match.ts:1565-1570](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L1565-L1570)). One that rises where no route reaches a player stands there for good, and the fallen never return. The review saw this on Cedar Lane in 3 of 3 matches, 20 minutes each, and asked for a guard ([mode-review.md:192-193](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/bots/2026-12-12-mode-review.md#L192-L193)). None was built.
- **Why it ranks first.** It is the only fault here that ends a session: the living can't finish the wave and the fallen can't come back.
- **Smallest change.** In `ZombieSurvival.step`, when the count left is small (say 3 or fewer, none still to spawn) and no zombie has been hurt or has hurt anyone for 45 s, re-place those zombies through the director's own `pickSpot` near the players. If the same zombie is re-placed twice, count it done. The host needs one new call (move an NPC). No map change, no protocol change.
- **Likely lead.** B (owns the mode review and bot work). Files: `sim/zombies.ts`, the director's host in `sim/match.ts`, `test/zombies.test.ts`.
- **Conflicts.** None with a live claim that I found. Holdout will reuse the director, so build it there, not in match-specific code.
- **Acceptance.**
  1. A unit case with a fake host where one zombie never moves or dies: the wave is cleared within 90 s of the last kill.
  2. The review's tool on any map with an enclosed spawn spot (Cedar Lane still loads for tests): wave 1 ends on all three seeds.
  3. A normal wave is unchanged: no zombie is re-placed while a fight is going on.
- **Would disprove it.** The three Cedar Lane seeds finishing wave 1 on current main with nothing changed. Navigation has moved since 12 Dec, so that's possible; the guard is still cheap insurance for player-made maps.

### Other Zombies findings

**Z2 · Two characters sit behind a win that can't happen (demonstrated).**
- The wave director's only ending is defeat ([match.ts:1586](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L1586)), and a defeat is a career loss ([careerTally.ts:12-13](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/client/src/game/careerTally.ts#L12-L13)).
- The only wins a Zombies career can record are side doors: a host's End match while top of the board, or X1 below.
- *Smallest change:* point those two tiers at something Zombies has, such as waves survived in total or a best wave. That is a progression decision for the owner; the challenge list is generated, so the change is one row. Horde has the same two tiers and "Play 3 Horde matches" while hidden.

**Z3 · The rules page is out of date (demonstrated).** [GAME_MODES.md:421-425](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/GAME_MODES.md#L421-L425) gives 4 + 3 × wave, bots a third and a cap of 6 + 2 × wave. The code has had the owner's bigger horde since 11 Nov ([zombies.ts:46-65](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/zombies.ts#L46-L65)). The tests call the functions and hold no numbers, so they wouldn't catch drift. The menu also says "Until the last wave" for a mode with endless waves ([frontEnd.ts:2472](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/client/src/frontend/frontEnd.ts#L2472)).

**Z4 · A host handoff restarts the waves (by code).** A successor host resets the director to wave 0 ([match.ts:9284-9286](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L9284-L9286)); Breakthrough's state is carried, Zombies' isn't. A squad on wave 9 drops to the first break when the host leaves. *Smallest change:* carry the wave and best wave in the checkpoint. Lead A (continuity). One case in the existing handoff tests.

**Z5 · Spectate, then Join, brings a fallen player back mid-wave (by code).** Joining from the spectators spawns at once ([match.ts:2642-2656](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L2642-L2656), [match.ts:9063-9066](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L9063-L9066)) with no Zombies check. Late joiners spawn at once too, which seems right; a fallen player using the same door is a way round the mode's one rule. Low priority.

**Z6 · The fallen sit out the break (idea, small).** The menu says "the fallen come back when it is beaten" ([frontEnd.ts:455](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/client/src/frontend/frontEnd.ts#L455)), but they return when the next wave starts, 12 s later. Bringing them back at "Wave N cleared" matches the text and gives them the break to regroup. One line in the director; Holdout's resupply would land on the same beat.

**Z7 · Warning, recovery and resupply beats (idea; mostly Holdout's).**
- *Warning:* the countdown is text only. A three-second tick before a wave, and "5 left" turning into a marker on the last few zombies, would give the beats MASTER asks for. The marker also makes Z1's stragglers findable.
- *Recovery:* long waves are a long wait. At wave 10 with four people there are 115 zombies; a player who falls early watches all of it. A cap on the wait (back after 60 s, or at half the wave) is a design call that belongs with Holdout's "When you fall" setting.
- *Resupply:* already written into Holdout. I would not build a Zombies-only version.

### Zombies edge cases

| Case | Today | Label |
|---|---|---|
| Player on a roof zombies can't reach | Zombies wait below; the wave lasts until the player comes down or shoots them all | By code |
| All fall in the same tick as the last zombie | Defeat is checked first, so it's a loss ([zombies.ts:140-146](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/zombies.ts#L140-L146)) | By code |
| Joiner during a wave | Spawns at once; the wave's size was fixed at its start, the cap follows the live head count | By code |
| Solo, no bots | 10 zombies in wave 1, 13 up at most; a fall ends the game | Demonstrated in the formula |
| Zombies on a map with its own NPC encounters | Both run; they share the 64-NPC budget | By code |
| Mission map (Mercy Ward, Primeval Park) | See X1 | By code |

---

## Disc Arena

**The first minute, in one explanation.**
"Discs don't hurt: they shove. Knock someone off the deck and it's your point, for six seconds after your hit. You hold three discs; a thrown one drops where it stops, and anyone short of three can pick it up."

Today the countdown says "First to 10 kills" ([matchGoal.ts:12-15](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/client/src/game/matchGoal.ts#L12-L15)), and nothing on the HUD explains the six seconds or the pickup.

**One reason to replay.** The lead changes hands more than in any other free-for-all: seven times in a two-minute match, median ([mode-review.md:284-292](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/bots/2026-12-12-mode-review.md#L284-L292)). A match long enough for that to matter (D1) is the reason to queue another.

### Current behavior

**Rules** ([discs.ts:26-35](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/discs.ts#L26-L35), [arena_disc.json:1-30](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/content/weapons/arena_disc.json#L1-L30), [rules.ts:495-505](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/rules.ts#L495-L505))
- Everyone holds the Arena Disc: three discs, no reserve. A disc flies straight for 2.4 s and bounces up to six times.
- At the end of its flight, or on a hit, it drops where it is. Anyone with fewer than three picks it up by walking over it. Over the void it returns to the thrower at once; lying for 15 s it returns too ([match.ts:6197-6207](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L6197-L6207)).
- A hit does no damage. It shoves the target along the disc's path and lifts them ([match.ts:4978-4989](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L4978-L4989)).
- A fall within 6 s of an enemy's hit is that enemy's point; any other fall is nobody's ([match.ts:4991-4999](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L4991-L4999)).
- Discs glance off anyone who spawned in the last 2 s.
- Power discs last three throws: fast, triple, splitting, freeze ([discs.ts:42-57](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/discs.ts#L42-L57)).
- 10 knock-offs or 8 minutes; respawn 2 s; no grenades or kill streaks.

**Scoring**
- A credited fall is a kill for the shover. It shows in the feed as an ordinary kill with the disc icon.
- An uncredited fall adds a death and nothing else ([match.ts:8370-8371](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L8370-L8371)).
- The final tick counts whole: two players knocked off in the same tick at 9 each end 10–10, a draw ([GAME_MODES.md:27-37](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/GAME_MODES.md#L27-L37)).

**Bots** ([discs.ts:87-155](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/discs.ts#L87-L155), [match.ts:3781-3787](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L3781-L3787))
- They lead throws, sidestep or hop a disc within 0.7 s of hitting them, stop at edges and steer back when shoved over the void.
- Measured 12 Dec: 22.5 knock-offs a minute among six, median life 9.7 s.

**HUD**
- Discs in hand show as ammo. A power disc shows as "FAST DISCS ×3" ([session.ts:4717-4721](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/client/src/game/session.ts#L4717-L4721)).
- The thrower gets a hit marker; the victim gets a thud. There is no "knocked off by" line, and no marker for dropped or incoming discs.

### Existing plans to respect

- Disc Arena's lock stays at level 5, and Sushi Belt Sumo's with it.
- The future Ricochet mode and Void Decks are one paired reward from the Return to Sender Echo, separate from `core.discs` ([MASTER, "Beyond the Stars"](https://github.com/Dsoto1/splitters/blob/0097077e3bfadabed83544bc0e3d50d93e692e0d/docs/audits/gpt/MASTER.md#beyond-the-stars)). Nothing below touches access, and nothing below should be built as "Ricochet".
- CQ01-PROJ-SHOT already covers the Arena Disc's early return in `fireNow` ([match.ts:4849-4852](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L4849-L4852)); that is about the shot event, not scoring.
- Disc credit for a thrower who left is fixed and tested (BT04-P, `bt04pDiscs.test.ts`).

### D1 · The limit follows the players, and the words say knock-offs (rank 2 overall)

- **Fault (demonstrated 12 Dec; same code today).** Nine bot matches of six all ended on score at a median of two minutes ([mode-review.md:133-136](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/bots/2026-12-12-mode-review.md#L133-L136)). The limit is a flat 10 for 2 or 10 players, because Disc Arena is left out of the size-based suggestion ([matchSetup.ts:645-646](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/matchSetup.ts#L645-L646), [matchSetup.ts:750-751](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/matchSetup.ts#L750-L751)). The review suggested 20 to 25 ([mode-review.md:197](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/bots/2026-12-12-mode-review.md#L197)).
- **Also.** The countdown and loading line call them kills ([matchGoal.ts:12-15](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/client/src/game/matchGoal.ts#L12-L15)); Match setup already says "Knock-offs".
- **Smallest change.** Add `core.discs` to `limitsScale` and give `suggestedLimits` a case for it: about 8 × √players, rounded (4 players 16, 6 players 20, 10 players 25), 10 minutes. The mode's own standard of 10 can stay for dedicated servers, as Bomb's 7 did in mode fix 1. Change the goal line to "First to N knock-offs".
- **Likely lead.** B. Files: `sim/matchSetup.ts`, `game/matchGoal.ts`, their tests.
- **Conflicts.** A saved setup on the old 10 follows the suggestion only if its score was on auto; mode fix 1 handled the same case.
- **Acceptance.**
  1. Match setup shows "Suggested for 6: 20 knock-offs, 10 min" on Grid Rings.
  2. The review's tool on the three disc maps, six bots, seeds 1 to 3: median length between 4 and 7 minutes, most matches still ending on score.
  3. The countdown line reads "First to 20 knock-offs".
- **Would disprove it.** People score far slower than bots do. Bots throw on sight; if a first private playtest shows people at under 5 knock-offs a minute among six, 10 is already right for them and only the wording should change.

### Other Disc Arena findings

**D2 · The rules page promises a penalty the game doesn't apply (demonstrated).** [GAME_MODES.md:533-534](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/GAME_MODES.md#L533-L534) says "fall on your own and you lose one". The test is named "jumping off on your own is a death, never a lost kill" ([discs.test.ts:203](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/test/discs.test.ts#L203)). Correct the page. Whether a fall should cost a point is an idea, not a fault: with a 2 s respawn a deliberate jump looks like the fastest way back to three discs (by code), which a penalty would stop.

**D3 · Knock-off credit is invisible to both players (by code).**
- The victim sees "Killed by X" and a recap headed "Downed by X with the Arena Disc" over "No damage recorded in your last seconds" ([deathRecap.ts:57](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/client/src/game/deathRecap.ts#L57), [deathRecap.ts:74](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/client/src/game/deathRecap.ts#L74)).
- Nothing tells a player they are "marked" for six seconds, or by whom.
- *Smallest change:* in disc matches the recap's foot reads "Knocked off by X" (or "You fell" with no credit), and the damage line is left out. Client only.
- *Idea, one step further:* a small "X has you" tag for the six seconds after a hit. It teaches the rule without a tutorial.

**D4 · Disc recovery has no cue (by code).** A player at zero discs sees an empty ammo count and no hint where discs lie. Every disc looks the same whoever threw it. *Smallest change:* when you hold fewer than three, the nearest lying disc gets the same marker the low-health hint uses for the nearest health pickup. Client only.

**D5 · Shove direction (idea).** The shove follows the disc's flight, so a bounced disc pushes along its last leg, not away from the thrower. That is the mode's skill, and it's right. The victim has no cue for it beyond the thud. A short directional streak on the hit, toward where they are being pushed, would make it readable. It must pass the flicker check as a new bright moment.

**D6 · The announcer is silent on the score (by code).** Limit-based calls are passed only for Deathmatch, Team Deathmatch and Roulette ([session.ts:931-932](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/client/src/game/session.ts#L931-L932)). Adding Disc Arena gives it the "one to go" style calls the other free-for-alls have.

### Disc Arena edge cases

| Case | Today | Label |
|---|---|---|
| Hit by A, then by B, then a fall | B's point: the credit is one slot and the last hit wins ([match.ts:4986](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L4986)) | By code |
| Hit, land safely, walk off within 6 s | Still the hitter's point; the credit clears only on a fall or a spawn | By code |
| Fall takes longer than 6 s to reach the kill height | Nobody's point; the 6 s is checked at the kill height, not at the deck's edge ([match.ts:4537](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L4537), [match.ts:4995](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L4995)) | By code |
| Thrower is dead when the victim falls | Still the thrower's point | By code |
| Thrower left the match | Nobody's point; an earlier hitter keeps theirs if still inside 6 s | Demonstrated by test |
| Hit while frozen by a freeze disc | Credited as usual | By code |
| Hit in the first 2 s after spawning | No shove, no credit; the disc still drops there | By code |
| Mutual last point in one tick | 10–10, a draw; the banner says "Round over" | By code |
| Mutual last point a tick apart | The first across wins; the second fall doesn't count | By code |
| "Discs only" in Team Deathmatch with friendly fire on | A teammate's shove replaces an enemy's credit, and the fall is nobody's | By code |
| Erosion's acid | Players fall through it to the kill height, so credit holds | By code |

The mutual last point is worth one unit case when D1 is built; the other rows match the rules as written. The fall-time row matters only on a map whose kill height is far below its decks; I did not measure the three maps.

---

## Roulette

**The first minute, in one explanation.**
"A new character every life. The card tells you who you are, how big, and what you're holding. A kill is a point. A small character downing a large one is a bonus point. Three kills in one life and you choose your next character."

Today the spawn card says "You are Big Bab · Large: tougher, slower" and the weapon for 2 s ([rouletteHud.ts:91-96](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/client/src/game/rouletteHud.ts#L91-L96)). The countdown says "First to 20 kills", though the score counts bonus points too.

**One reason to replay.** You haven't played everyone yet. The roster is about a hundred characters and a match shows a player ten to twenty of them. A career count of characters you have scored as ("41 of 103") turns the end-of-match Shapeshifter award into something that lasts. Today nothing about Roulette is kept between matches except wins.

### Current behavior

**Rules** ([roulette.ts:28-56](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/roulette.ts#L28-L56), [rules.ts:318-327](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/rules.ts#L318-L327), [GAME_MODES.md:581-632](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/GAME_MODES.md#L581-L632))
- Each player draws from their own shuffled deck of the roster. No card repeats within six deals.
- Character stats are on: size, hitbox, health, speed.
- Signature weapon per character. A jackpot roll 1 life in 20 (better weapon, 50 armour, a steady gold glow); a tiny roll 1 in 25.
- 2 s of spawn protection, ended by attacking.
- Three kills in one life earn a streak pick: three cards on the death screen, up to 6 s to choose.
- Variants, off by default: earned rerolls, swap on kill, variety bonus, Teams, Lunar.
- 20 points by the mode's standard; Match setup suggests Deathmatch's limit × 1.2.

**Scoring**
- Bonus points are added straight into the player's kills ([match.ts:8375-8383](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L8375-L8383)), and into the team's score in the Teams variant by the same amount.
- Bonuses: Giant Slayer +1 (small downs large), air kill +1 (Lunar), variety +1 per three characters scored as (variant).
- The board's column is "K", "Kills" ([scoreBoard.ts:413](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/client/src/game/scoreBoard.ts#L413)). The director counts each player's bonus but only the bot report reads it ([roulette.ts:541-544](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/roulette.ts#L541-L544)).

**Bots**
- They take the jackpot card, else the body they play best; small bodies flank, large ones push.
- Measured 12 Dec, six bots: 6.9 minutes median, the closest finishes of any mode (6 % margin, 9 lead changes), 15 % of deaths within 5 s of spawning ([mode-review.md:57-62](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/bots/2026-12-12-mode-review.md#L57-L62)).

**HUD** ([rouletteHud.ts:105-138](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/client/src/game/rouletteHud.ts#L105-L138))
- Each bonus is its own two-second message: "Giant Slayer! +1", "Air kill! +1", "Variety bonus +1 (6 characters)".
- The message area holds one line; a new one replaces the old ([hud.ts:1323-1328](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/client/src/game/hud.ts#L1323-L1328)).
- End of match: four awards on the board. No line splits a score into kills and bonus.

### Existing plans to respect

- **One of each character at a time** (owner, 30 Nov; lane A, small batch): the deal becomes match-wide ([QUEUE.md:774](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/QUEUE.md#L774)).
- **Roulette's options in other modes** ([QUEUE.md:828](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/QUEUE.md#L828)).
- Open for the owner since the mode was built: the balance numbers, and spawn protection or spacing in big free-for-alls ([ROULETTE_MODE_PLAN.md:3-5](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/ROULETTE_MODE_PLAN.md#L3-L5)). MODE-01 has spawns; I leave them there.
- Not done, by the plan's own note: a host handoff deals fresh decks and drops tokens ([ROULETTE_MODE_PLAN.md:128-130](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/ROULETTE_MODE_PLAN.md#L128-L130)).

### R1 · Bonus points a player can read (rank 3 overall)

- **Fault (by code).** One kill can earn three bonuses at once, and each is sent as its own message to a one-line slot ([roulette.ts:359-378](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/roulette.ts#L359-L378)). Only the last shows. So a player's score can jump by 3 or 4 with one visible reason. (Whether other callouts share the slot, I did not trace.) The scoreboard then shows the total under "Kills".
- **Smallest change.**
  1. The Roulette HUD gathers the bonuses of one tick and shows one line: "Giant Slayer +1 · Air kill +1".
  2. The goal line reads "First to N points" for Roulette.
  3. The board's column reads "Pts" in Roulette, with the hover text "Kills and bonus points".
- **A step further, if wanted.** Send each player's bonus total in the snapshot (the director already has it) and show "17 (+3)". That is a protocol field, so it's a size S change, not XS.
- **Likely lead.** B, as a client HUD item kept apart from rules and bot fixes. Files: `game/rouletteHud.ts`, `game/matchGoal.ts`, `game/scoreBoard.ts`.
- **Conflicts.** None found. The uniqueness request touches `sim/roulette.ts`, not these files.
- **Acceptance.**
  1. A unit case feeding `giant`, `air` and `variety` events for one slot in one tick: one message with three parts.
  2. The existing `roulette` e2e flow still passes; its Lunar preset can assert the combined line.
  3. The loading line reads "First to N points".
- **Would disprove it.** A screen recording of a triple bonus showing all three lines readably. I read the code, not the screen.

### Other Roulette findings

**R2 · The uniqueness request needs one rule decided before it's built (by code; for the request's builder).**
- The death screen shows "Next up" from a card dealt ahead ([roulette.ts:280-298](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/roulette.ts#L280-L298)), and each spawn event names the next three cards so the client can load them.
- With a match-wide deal, a card shown as "Next up" can be taken by someone else before you spawn.
- Reserving shown cards doesn't scale: 64 players with one living, one next and three pick cards each is far more than the roster.
- *Recommendation:* check uniqueness at the moment of the spawn only. "Next up" becomes "Next up, if free", and the card swaps to the next free one. The pick's three cards are re-checked when chosen. The request's own wording ("a spawn skips any character someone alive already is") already reads this way.
- Variants are already out of the deck (the pool holds base looks only), so "variants count as one" needs a check only for Swap on kill.

**R3 · Team scoring matches player scoring (checked, no fault).** Kills and bonuses credit the player and the team by the same amount, and the limit is checked after the bonus ([match.ts:8375-8386](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L8375-L8386)). The sums can differ only through the existing team-switch rule. The Teams test checks setup and factions; a case that asserts the team score after a Giant Slayer kill would close the gap.

**R4 · A tiny roll doesn't count as small for Giant Slayer (by code; a design question).** The bonus reads the character's own size class ([roulette.ts:359-364](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/roulette.ts#L359-L364)). A standard character on a tiny roll, at 0.65 of its size, downs a large one and gets nothing, although its card said "Tiny: hard to hit, quick, fragile". Either count a tiny roll as small, or leave it and say so on the card. One line either way; the owner's balance numbers are open anyway.

**R5 · Reading the kit (idea).** The card names the weapon but not what is different about it. Two seconds is short for a new body and a new gun at once, and 15 % of deaths come within five seconds. *Idea:* keep the name and weapon as a small tag by the ammo count for the whole life. No new timing, nothing that flashes.

**R6 · A streak pick slows your respawn if you ignore it (by code).** A person's respawn waits up to 6 s for the choice ([roulette.ts:392-400](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/roulette.ts#L392-L400)). Choosing returns it to the normal time. A new player who doesn't understand the panel waits longer than someone with no reward. The panel does say "The first if you don't choose". Low priority; a visible countdown on the panel would cover it.

### Roulette edge cases

| Case | Today | Label |
|---|---|---|
| Two players as the same character | Possible; decks are per player | Demonstrated, the open request |
| A new player takes a leaver's slot | Gets the same deck from its start | By code |
| Pick earned, then death by a fall | The pick is still offered | By code |
| Pick on offer, natural jackpot rolled for that life | The natural jackpot is dropped unless the chosen card is a jackpot ([roulette.ts:285-291](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/roulette.ts#L285-L291)) | By code |
| Team kill | Ends the killer's kills this life; a pick already earned stays | Demonstrated by test |
| Swap on kill, then the victim's next life | The victim deals a new card; the killer keeps the victim's look | By code |
| Bonus takes a player past the limit | Counts; the round ends at the end of that tick | By code |
| Host handoff | Fresh decks, tokens lost | Demonstrated, the plan's own note |

---

## Co-op

**The first minute, in one explanation.**
"Follow the diamond and finish each task in the list, top left. You're back three seconds after you fall. Some missions give the squad a number of lives to share: when they run out, the mission is lost."

Today the label is "Co-op Mission" and the countdown says "Complete the mission together" on every map ([matchGoal.ts:32-33](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/client/src/game/matchGoal.ts#L32-L33)). The first objective and its marker appear when play starts.

**One reason to replay.** A record for each mission: fastest clear, and fewest lives lost where a map counts them. Today the end of a mission shows "Mission complete" and a squad list by kills. No time, no lives, no objectives, and nothing kept. The career records only a win or a loss.

### Current behavior

**Where it plays**
- Mercy Ward: raise the alarm at reception, then clear the wards, intensive care and the theatre. Its fourth listed mode.
- Primeval Park: radio for the chopper, hold through three waves for 210 s, then get everyone to the helipad. Its first listed mode.
- Outpost Siege, Creature Lab, Blackout and Dead Reel are retired ([retired.ts:6-30](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/map/retired.ts#L6-L30)).

**Rules** ([rules.ts:334-343](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/rules.ts#L334-L343))
- Players and Player Bots on one side; no friendly fire; no score or time limit; respawn 3 s.
- The map's logic ends the match: "players win", "players lose" or "Next map" ([scenario.ts:1243-1251](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/scenario.ts#L1243-L1251)).
- **There is no failure rule in code.** A squad wipe is not a loss; everyone respawns. A mission can be lost only if its map says so.

**Failure, per map**
- Mercy Ward has no lose rule. It can't be failed.
- Primeval Park has 15 shared lives, counted once the radio is used. One message, "Only 5 lives left!", then "Nobody is leaving the island tonight." ([primeval_park.json:17114-17207](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/maps/primeval_park.json#L17114-L17207)).
- Every squad death costs a life, Player Bots' included ([match.ts:8372](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L8372)). The count doesn't scale with the squad, and the suggested squad on both maps works out at 12, so 11 bots (by code).

**Objectives and HUD** ([session.ts:4772-4814](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/client/src/game/session.ts#L4772-L4814))
- Active objectives are listed; finished ones fade after 5 s.
- One diamond marker with distance, for the first active objective that has one.
- Visible timers show ("Chopper inbound 3:30"). **Variables don't**, so lives are never on screen.
- Messages share one line with every other message.
- Primeval Park's "Hold out until the chopper arrives" has no marker.

**Scoring**
- One list, "Squad", by kills, with assists and deaths. NPC kills count and feed kill streaks.
- Of the match awards, only Most Accurate can be earned against NPCs (by code).
- Enemies scale with the squad through each encounter's per-player reinforcements, counted when it starts ([encounters.ts:90-98](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/encounters.ts#L90-L98)). Bots count as players there (AS-B3's K6 note).
- Match setup's skill sets the squadmates, not the enemies; enemy difficulty is the encounter's own.

**Bots** ([match.ts:3759-3773](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L3759-L3773))
- Go to the nearest enemy, wherever it is; with none, to the first living person.
- They don't use buttons, radios or zones. A person does every objective step.
- "Follow me" reaches bots within 30 m for 40 s.

**After the match**
- "Mission complete" or "Mission failed", the board, then the card: Play again, Next map or Vote, Edit a copy, Menu. The card is the same for a win and a loss.

### Existing plans to respect

- Solo Story is a separate path (the campaign's stages are Team Deathmatch and Deathmatch, not co-op), and online couch play is deferred to the multiplayer expansion. Neither is touched here.
- STORY-VOTE is lane B's and is about Story, not co-op ([QUEUE.md:500](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/QUEUE.md#L500)). C3 below is the same shape of problem in co-op; one fix could serve both, so the builder should read both.
- `sim/scenario.ts` is under lane A's E02 claim. VEHICLE-DOOR already waits on it.
- BT05 (co-op carry by key) has landed; [QUEUE.md:663](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/QUEUE.md#L663) still lists it as waiting.
- Mercy Ward's refresh is queued ([QUEUE.md:489](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/QUEUE.md#L489)). Map-specific proposals below go to that rework and to Primeval Park's, through MapMaker.

### C1 · The squad's lives on the HUD (rank 4 overall)

- **Fault (demonstrated in the map data and the HUD code).** On the one public mission that can be lost, the loss condition is a number the player never sees. It drops when a bot squadmate dies. Its one warning shares a message line with everything else. The defeat reads as arbitrary.
- **Smallest change.**
  1. A logic variable gets a "Show on HUD" tick in MapMaker, as timers have `visible`. This is a map format number, so it needs a claim.
  2. The scenario state the client already receives carries visible variables.
  3. The HUD shows it beside the timers: "Lives 12".
  4. Primeval Park's `lives` is ticked in MapMaker. No map script.
- **Cheaper first step, no format change.** In MapMaker, give Primeval Park a message at 10 lives and at 3 as well as at 5. That is map data only and goes to the map's rework.
- **Likely lead.** A (map format, MapMaker's logic panel, `scenario.ts` under E02), with the HUD line following in whichever lane has the slot.
- **Conflicts.** A's E02 claim on `scenario.ts`; a map format number; M01f's work on the mode status line if the line sits there.
- **Acceptance.**
  1. A map with a visible variable shows "<name> <value>" within one snapshot of a change, in single view and in split screen.
  2. Primeval Park co-op: the counter appears when the radio is used and falls with each squad death.
  3. A map with no visible variable shows nothing new.
- **Would disprove it.** A private playtest where people losing Primeval Park already say they understood why.

### Other co-op findings

**C2 · Night Shift is advertised and can't be played (demonstrated).** All four of its maps are retired. The client drops any playlist with a map outside the live suite ([playlists.ts:3-14](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/client/src/playlists.ts#L3-L14)), so the Playlist row never appears. [GAME_MODES.md:886-897](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/GAME_MODES.md#L886-L897) still presents it. The playlist test passes because its suite includes retired maps. *Smallest change:* correct the docs now; a new chain of live maps is content work for later. This also means chains, carry and "Next map" have no public path today, though the code and server tests are sound.

**C3 · After a lost mission the default is a different map (by code).** With the vote on, a defeat opens the same vote as a win ([session.ts:3845-3850](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/client/src/game/session.ts#L3845-L3850)). Only two maps play co-op, so the ballot is the other map first and the one just lost second ([mapVote.ts:79-90](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/mapVote.ts#L79-L90)); no votes means the first option. *Smallest change:* after a co-op defeat the card's first button reads "Retry mission" and the vote lists the current map first. Client only. Lead B, alongside STORY-VOTE.

**C4 · The countdown could name the task (idea, XS).** Replace the generic "Complete the mission together" with the map's first active objective: "Mission: Raise the code-black alarm at reception". The text is already in the map and limited to 80 characters.

**C5 · Bots and "everyone" (by code; check before acting).** Primeval Park's helipad zone wants every living squad member inside, bots too ([scenario.ts:681-700](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/scenario.ts#L681-L700)). Bots go to the nearest enemy, not the helipad. The mission still ends once the enemies run out and the bots return to a person, but "Get everyone to the helipad" doesn't tell the player that "Follow me" is how. *Smallest change, bots:* in co-op, when the active objective's marker is a zone, bots with nothing in sight head there. *Check first:* one headless case with a stand-in player on the helipad after the timer.

**C6 · Should a bot's death cost a shared life? (design question.)** With 11 bots by default, most of the 15 lives are spent by squadmates. Either count people only when a person is present, or scale the lives with the squad in the map's logic. Owner's call with the map's rework; it changes how hard the mission is.

**C7 · A mission record (idea, the replay reason).** Keep per map: best clear time and lives left. Show both on the end board with "New best". The career already stores a per-match summary; this adds two numbers per co-op map. Size S, and it gives the "Win 5 / 25 Co-op matches" challenges some company.

**C8 · No test plays either public mission (evidence gap).** The sim tests play Outpost Siege, Blackout and Dead Reel through to victory. Nothing plays Mercy Ward or Primeval Park as co-op, and nothing asserts a co-op defeat. The same test pattern on Primeval Park would cover C1, C5 and X1 in one file.

### Co-op edge cases

| Case | Today | Label |
|---|---|---|
| Whole squad down at once | Everyone respawns in 3 s; not a loss | By code |
| Joiner mid-mission | Sees the current objectives; not the intro message; enemies don't grow for them | By code |
| Player dead when the helipad fills | Not counted; the mission ends without them | By code |
| Kill streak rewards against NPCs | On, as in any mode | By code |
| Hard bots in Match setup | Makes squadmates better, so the mission easier | By code |
| Message during another message | The newer one replaces it | By code |
| Dedicated server, lost playlist map | Goes to a vote when two maps qualify, where the docs say it restarts | By code |
| Host handoff mid-mission | Players' state is restored; I did not trace the objectives | Not checked |

---

## X1 · Mission logic runs in every mode (cross-mode, by code)

This touches Zombies here and Team Deathmatch, Capture the Flag and King of the Hill in MODE-01 and MODE-02.

- A map's scenario and encounters step in every mode. The `end_round` action has no mode check ([scenario.ts:1243-1246](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/scenario.ts#L1243-L1246)), and the HUD lists objectives whenever the map has them ([session.ts:4772-4786](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/client/src/game/session.ts#L4772-L4786)).
- **Mercy Ward** lists Zombies. A Zombies game there opens with "Raise the code-black alarm at reception". If the squad does the mission, the rule "All clear" ends the Zombies game as "Mission complete", which is a win on the career.
- **Primeval Park** says in its own description that team modes play "with the residents loose as a hazard". That part is intended. But its radio, its lives and its "players lose" rule are live too: in a team match, someone using the radio starts the count, and fifteen deaths later the match ends as "Mission failed" for both teams.
- **Not seen running.** One headless case settles it: Primeval Park in Team Deathmatch, press the radio, kill fifteen players, read the round's end.
- **Smallest change, if confirmed.** Outside co-op, ignore "players win" and "players lose" and hide the objective list. Doors, buttons, traps and encounters keep working. That's a few lines in the match's scenario host and the client, not in `scenario.ts`. A fuller answer is a per-rule "co-op only" tick in MapMaker, which is a format change.
- **Likely lead.** B to confirm (it has the tool); A if the fix reaches the scenario or the format.

## Docs that need correcting

No design decision is needed for any of these.

| Page | Says | Is |
|---|---|---|
| [GAME_MODES.md:421-425](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/GAME_MODES.md#L421-L425) | 4 + 3 × wave, bots a third, cap 6 + 2 × wave | (6 + 4 × wave), bots a half, cap 10 + 3 × wave + 3 per extra player, 64 at most |
| [GAME_MODES.md:533-534](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/GAME_MODES.md#L533-L534) | A fall on your own loses a point | A death only |
| [GAME_MODES.md:886-897](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/GAME_MODES.md#L886-L897) | Night Shift plays from Arcade | Not offered: its maps are retired |
| [GAME_MODES.md:434-437](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/GAME_MODES.md#L434-L437) | Quaternius' zombie clips, as a plain fact | Now named in the removal item |
| [QUEUE.md:663](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/QUEUE.md#L663) | BT05 waits for a slot | Landed |
| Menu, [frontEnd.ts:2472](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/client/src/frontend/frontEnd.ts#L2472) | "Until the last wave" | Waves are endless |

## What this review couldn't cover

- **People.** Every number is bots'. The first-minute wording and the HUD ideas are untested on a player.
- **Current maps.** No measurement exists for Zombies on a live map other than Maple Court, or for co-op on Mercy Ward or Primeval Park.
- **Pictures.** I looked at no screenshots of these modes; HUD findings are from the code and strings.
- **Erosion.** It lists Disc Arena third, after Deathmatch and Elimination, with crumbling tiles. I did not trace how the tiles interact with knock-off credit.
- **Handoff of mission state** in co-op, and the per-map kill heights for Disc Arena's six-second window.
- **Which characters** sit on the two Zombies win tiers.

## For the leads

- Each finding has an ID local to this report (Z, D, R, C, X). Where an existing ID or queue entry covers it, that one is named and should be used: mode review items 8 and 10, the Roulette uniqueness request, Holdout, STORY-VOTE, BT05, AS-B3-SCORE K6, CQ01-PROJ-SHOT.
- Rules and bot fixes (Z1, D1, Z6) are separate from HUD items (R1, D3, D4, C3, C4), unlock decisions (Z2) and map proposals (C1's cheaper step, C6).
- Owner decisions wanted, each with my recommendation: Z2 (count waves, not wins), D2's penalty (leave it out; fix the page), R4 (count a tiny roll as small), C6 (people only, when a person is present).
