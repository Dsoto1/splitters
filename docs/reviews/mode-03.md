# MODE-03: Bomb, Hostage Rescue and Breakthrough

**Status: in progress. Priority findings first (early publish); the full review of each mode follows in this file.**

- **Base:** main `0405fcfc89a9b94b91d0a89c85c539079dafe481`. Brief: GPT's MASTER `0097077e3`, "Mode worker briefs". Line numbers are main's.
- **Method:** source, tests, stored results and pictures only. Nothing was built, played, measured or run. "Demonstrated" means the source leaves no other outcome; none of it has been reproduced in a running match.

## Priority findings

| # | Mode | What a player meets | Size | Lane |
|---|---|---|---|---|
| F1 | Breakthrough | The attackers break through and the announcer says "Defenders win" | S | B (audio, HUD) |
| F2 | Bomb, Hostage (Elimination too) | The host leaves in the break after a wiped-out round: the winners are given a second round, maybe the match | S | A (continuity) |
| F3 | Bomb, Hostage | "Sides swap: you are now defending" is replaced at once by "Round 4: fight!" and is never seen; the round's own clock is shown nowhere | S + S | B (HUD), A for the field |
| F4 | Bomb | Bots almost never defuse: they aren't told to hold still, as Breakthrough's are | S | B (bots) |

**F1, demonstrated.** `sessionAudio.ts:889` asks whether the round's winner is `btAttackers`. That starts `null` (219) and is set only by a `bt` `start` event (891), which only `nextRound` sends (`breakthrough.ts:699`), so only before round 2. In a one-round match (the default) it is always `null`, and `sideWon(false)` says `defenders_win` whoever won.

**F2, demonstrated.** A round won by wiping out a side sends a checkpoint at once, because the score changed (`matchHost.ts:483`). In it the losers are dead. The successor gives them a respawn time at least 1 s ahead (`match.ts`, `restoreCombatant`), and `restoreScores` starts a live round with no break (`bomb.ts:267`). The mode's first step then counts nobody standing on that side and calls `winRound` again (`bomb.ts:149-155`, before `spawnDue`).

**F3, demonstrated.** `nextRound` emits `sides`, then `elim start`, in one tick (`bomb.ts:248-249`, `hostage.ts:205-206`). Both reach `hud.showMessage`, which overwrites (`hud.ts:1323`).

**F4, source plus stored results.** Breakthrough's `botInput` makes a bot within reach stop and crouch; its note says that without it no attacker planted in 8 v 8. `BombMode` has no `botInput`.
