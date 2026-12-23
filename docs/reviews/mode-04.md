# MODE-04: Co-op, Zombies, Roulette and Disc Arena

- **Status: In progress** · first findings published 2026-12-23 01:45 UTC · the rest of this file follows on the same branch
- **Asked for in:** [MASTER.md at `0097077e3`](https://github.com/Dsoto1/splitters/blob/0097077e3bfadabed83544bc0e3d50d93e692e0d/docs/audits/gpt/MASTER.md), "Game mode polish" and "Mode worker briefs" (owner's decision of 00:49 UTC 23 Dec).
- **Base:** main [`0405fcfc8`](https://github.com/Dsoto1/splitters/commit/0405fcfc89a9b94b91d0a89c85c539079dafe481). Every source link below is pinned to it.
- **Kind of work:** source reading, existing results and docs. No code changed; no game, test, build, CI or bot match run; no shared notes touched.
- **Labels:** *Demonstrated* = read at the pinned commit, or measured in an existing report. *By code* = follows from the source but not seen running. *Idea* = a design proposal.

## First findings (Zombies and Disc Arena)

These five are the highest-value results so far. Each is small, and none needs an owner decision except where it says so.

1. **Zombies can't be won, but two characters are locked behind "Win 5 / 25 Zombies matches" (demonstrated).**
   - The wave director's only ending is defeat ([zombies.ts:140-145](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/zombies.ts#L140-L145), [match.ts:1586](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L1586)), and a defeat is a career loss ([careerTally.ts:13](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/client/src/game/careerTally.ts#L12-L16)).
   - Every mode in the challenge list gets "Win 5" and "Win 25" tiers, Zombies included ([unlocks.ts:105-118](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/net/unlocks.ts#L105-L118)), and each tier holds a character.
   - The only wins a Zombies career can record today are side doors: a host's End match while top of the board, or a co-op mission's win rule firing during Zombies on a mission map (finding 5).
   - *Smallest change:* give Zombies its own tiers that count something it has (waves survived, which the post-match card already knows), or count a game that reaches wave N as a win. Which one is a progression call for the owner; the existing locks stay as they are until then.
   - *Would disprove it:* a path in the sim that ends a plain Zombies game with `victory`.

2. **A wave has no guard against a zombie nobody can reach (demonstrated on 12 Dec, unchanged by code).**
   - Lane B's mode review measured Cedar Lane stuck on wave 1 for the full 20 minutes in 3 of 3 matches, and recommended "stragglers after 60 s come to the players or are counted done" ([mode-review.md:141-142, 192-193](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/bots/2026-12-12-mode-review.md#L138-L142)).
   - `ZombieSurvival.step` still ends a wave only when `left === 0` ([zombies.ts:151-159](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/zombies.ts#L151-L159)). Zombies rise on any spawn point, spawner or open floor ([match.ts:1565-1570](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L1565-L1570)) and nothing moves or retires one that has no route.
   - For a player this is the worst outcome the mode has: the fallen wait for a wave that never ends.
   - *Would disprove it:* the same three Cedar Lane seeds finishing wave 1 on current main (the map is a test fixture now, so any map with an enclosed spawn spot serves).

3. **Disc Arena's rules page says a fall on your own costs a point; the game doesn't take one (demonstrated).**
   - Page: "fall on your own and you lose one" ([GAME_MODES.md:533-534](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/GAME_MODES.md#L531-L535)).
   - Game: a death with no killer adds a death and a self-kill count only ([match.ts:8370-8371](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/match.ts#L8368-L8371)), and the mode's own test is named "jumping off on your own is a death, never a lost kill" ([discs.test.ts:203](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/test/discs.test.ts#L203)).
   - *Smallest change:* correct the page. Whether a fall should cost something is a design idea, covered under Disc Arena.

4. **A Disc Arena match is over in two minutes (demonstrated on 12 Dec, unchanged by code).**
   - Nine bot matches of six players all ended by score at a median of 2 minutes; the review suggested 20 to 25 knock-offs ([mode-review.md:133-136, 197](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/docs/bots/2026-12-12-mode-review.md#L133-L136)).
   - The limit is still a flat 10 for any number of players ([rules.ts:495-505](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/rules.ts#L495-L505); `suggestedLimits` falls through to the mode's own score, [matchSetup.ts:754-756](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/matchSetup.ts#L754-L756)).

5. **A mission map's logic runs in every mode, Zombies included (by code).**
   - Zombies is offered on every map but the three own-mode ones ([rules.ts:578-579](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/rules.ts#L562-L584)), so also on Blackout, Creature Lab, Dead Reel, Outpost Siege, Mercy Ward and Primeval Park.
   - The scenario's `end_round` action has no mode check ([scenario.ts:1243-1246](https://github.com/Dsoto1/splitters/blob/0405fcfc89a9b94b91d0a89c85c539079dafe481/packages/shared/src/sim/scenario.ts#L1243-L1246)), and encounters step in every mode. On those maps a Zombies game opens with the mission's briefing and objectives, and finishing the mission ends the Zombies game as "Mission complete".
   - Not seen running. It needs one headless case before anyone acts on it.

The full report (current behavior, plans, scoring, bots, HUD, replay value, edge cases and acceptance cases for all four modes) replaces this section's "in progress" status when complete.
