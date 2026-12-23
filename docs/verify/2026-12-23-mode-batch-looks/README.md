# The mode batch looked at: rows 7, 8, 13 to 16 and 21

On `wip/lane-b-modes`, 2026-12-23, in Chromium with software drawing: rows 7, 15, 16 and 21 on the first joined commit
(a1f6f1b50), rows 8, 13 and 14 on the later ones named with them. The list of rows is
`docs/coordination/2026-12-23-mode-batch-looks.md` on `wip/notes-b`. Pictures: `sheet.jpg` (rows 7, 15, 16, 21) and
`sheet-handover.jpg` (rows 8, 13, 14). No page error anywhere.

| Row | Result | What was seen |
| --- | --- | --- |
| 7, Zombies' waves end by themselves | right | Sandgate, the setup as it comes, three bots, real shots through the page's own input. 43 zombies rose (18, then 25), all on the ground floor and 17 to 69 m from the nearest player. Wave 1 ended by itself at 61 s, wave 2 began at 74 s and ended at 143 s. None was lost and brought back, none stayed where it rose, nobody of the squad fell. |
| 8, coming back is no way back from a death | right | A friend falls, then Spectate and Join game, a reload while down, a reload while watching: never up in between, the score kept, the words say why. Somebody new plays at once, or reads that they join at the next round. Zombies (14 checks) and Elimination (6) on d06060037, Breakthrough with an empty pool (23) on 7f8e49a92. |
| 13, the host leaves | right | Zombies wave 3 with 6 left, in the wave (11) and in the break after it (11), on cf7b5f189; Breakthrough's second sector, an empty pool and two out (11), on cf7b5f189 and 7f8e49a92. The next host has the same wave, sector, pool, clock and scores, and whoever was down stays down until the wave or the sector ends. The friend's page goes on without a reload. A friend who fell, watched and closed the page comes back with the next host: down, their score, up at wave 4 (9). |
| 13, whose place is whose | right | Another account in the old host's own browser gets a new place, 0 and 0; the host, signed in again, gets their own back (14, on 7f8e49a92). Two at the host's screen: a bot plays on in the second player's place, under a name of its own, standing or down as it was (18, on d06060037). One account at the computer and on the phone: each place stays what it was, whether a third page takes over or the phone itself (21, on 95910c728). |
| 14, today's main (04b5b43ac) on one side | right | Zombies in the wave and in the break, Breakthrough, the hill, Bomb in the round and in the break, Fort Wars. Main hosts and the batch (d06060037) takes over: 50 checks. The batch (95910c728) hosts and main takes over: 44. The match goes on, people and scores the same; what the older page doesn't know starts as it does today: the waves from the first, the hill with its full minute, the first build phase. |
| 15, the card after a Story win | right | Seen in the flow `story`: the character the campaign list promised is the one on the card. |
| 16, five characters for Zombies | right | Each of the five in Collect → Characters: one short of the step it is locked and the button says how far (249/250), at the step it is open and Choose takes it. |
| 21, four flows | right | `unlocks` 87 s, `hostgame` 109 s, `handoff` 76 s, `story` 128 s: every check at the first try. |

Row 7 without a page, all places a wave may rise at on Sandgate: 123 before the batch, 23 of them in closed rooms at 4 m;
100 on the batch, none above the ground floor.

**The script's lines that read WRONG, and why none of them counts against the batch:**

- Bomb in the round, the batch hosts and main takes over (4 lines): main's own fault. Main with main gives the same four.
  The last record can be from the break before the round; main then starts the next round with the beaten side still down,
  and that side loses it at once. Where the batch takes over it is right.
- A friend who had fallen and comes back after main handed over (3): main's record says nothing of who left, so they play
  at once at 0 and 0, as today.
- Elimination's words (3): somebody who fell and joined again reads "You join at the next round", as somebody new does.
  True for both.

**Beside the rows, none of it from this batch:**

- In Zombies the own squad's streak rewards read "— enemy" in the feed, and a squad bot's Counter-UAV jams the own minimap
  (the last two pictures of `sheet.jpg`). Lane B's lead mends it.
- After a change of host a standing player has 4 grenades under the barrel instead of 2; magazines and reserves are as they
  were. The same on main; lane A has it for later (HOST-ALT-ROUNDS).
- Whoever comes in while down starts with the free camera outside the walls, though others stand: in the first frames nobody
  has been seen yet. Space brings the players.
- In a window of 640 × 360 the words for the fallen lie over Breakthrough's objective lines, and Fort Wars' build list over
  the flag lines. Larger windows weren't looked at for this.

## How to look again

- Row 7: `BASE=<served build> node scripts/zombies-waves.mjs` plays until two waves have ended (about 3 minutes; `WAVES=1`
  half of that) and says for every zombie where it rose, how far it walked and how it ended.
- Rows 8, 13 and 14: lane A's `docs/verify/2026-12-23-handover/scripts/handoff-modes.mjs` (`wip/fix-handover-state`) in a
  built checkout: `node handoff-modes.mjs <the host's page> <the friends' page> <folder> [case,case…]`, two addresses of
  served builds; two different builds make a mixed pair. `git apply scripts/more-cases.patch` adds the cases of "whose place
  is whose" to it (made for the script at b81b9ce80): `own.signedin`, `own.screen`, `own.screendown`, `own.third`,
  `own.phone`, 2 to 3 minutes each. The sign-in they use is made on the spot by
  `docs/verify/2026-12-23-zombies-rewards/scripts/key.mjs`; no real account is needed.
- Row 16: `docs/verify/2026-12-23-zombies-rewards/scripts/guest.mjs` on the batch.
- Rows 15 and 21: `CI=1 E2E_ONLY=story,unlocks,hostgame,handoff node e2e/run.mjs --trace off` in a built checkout.
