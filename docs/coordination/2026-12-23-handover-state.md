# A change of host: what each mode loses, and what the record should carry

23 December 2026, lane A. For lane B's lead to agree before either lane edits the shared files (GPT's MASTER: "Agree on
the restore case before either edits shared code"; the owner, 01:50 UTC: "A host change alone grants no lives").
Read in main 0c05cf848; the first row is also covered by a test that fails on main. Nothing here is built except
HC04-ALONE (`wip/fix-hc04-alone`).

When the host leaves, the friend it named starts the match again from the last record it was sent (`MatchCheckpoint`,
packages/shared/src/net/handoff.ts): every 3 s, and at once when the match's standing changes (`MatchHost.standing`).
`Match.resume` (sim/match.ts 9273) first resets the mode, then puts back what the record holds.

| Mode | Lost today | Source | What the record needs |
|---|---|---|---|
| Breakthrough, the round | up to 3 s of it: a hold or round 2's start isn't sent at once | matchHost.ts 1179 | nothing new: `standing()` asks for the round and its outcome (HC04-ALONE, built) |
| Breakthrough, the fallen | everyone who is out gets one free life | match.ts 9248, breakthrough.ts 780 | who is out, in the order they fell |
| Zombies (and Horde) | the wave: back to wave 0 and the first break; the best wave too | match.ts 9286, zombies.ts 119 | wave, best wave, zombies left, seconds of the break |
| King of the Hill | which hill it is and how long it stays: the first hill, a full minute | koth.ts 54, 93 | the hill's place in the map's list, seconds left |
| Fort Wars | everything but the captures: both forts, the phase, the cycle | forts.ts 117, 350 | phase, cycle, seconds left, the pieces (MODE-02's X1) |
| Bomb, Hostage Rescue, Elimination | the round in play starts afresh; a round won in the break can be won twice (F2) | bomb.ts 262, hostage.ts 216, elim.ts 109 | Elimination: the round's number; the rest is lane B's F2. The last round played out after the clock (LAST-ROUND) needs nothing: the new host comes back to it by itself |

## Breakthrough's fallen (with lane B's rule: back in the order they fell, one reinforcement each)

- **Lane B's part:** the mode keeps the attackers who fell on an empty pool in a list, in that order ("one plain list in
  `breakthrough.ts`", lane B, 02:03 UTC; its shape comes to us before we give it a field); a sector's refill
  takes them from the front, one reinforcement each, until the pool is empty. Someone who fell while there was still a
  reinforcement has paid for their return already: they are not on the list and aren't charged again.
- **The record (`bt.f`, ours):** the list as places in the record's `players` (as the vote and the squads name people),
  left out while nobody is out.
- **The new host:** `BotFiller.restore` knows which place became which player and hands the mode their new slots;
  `restoreBtState` puts them on the list and leaves them waiting (`respawnTick = Infinity`). Everyone else who was down
  comes back after a moment, as today, and isn't charged.
- **Sent at once:** the number of people who are out joins the round and the outcome in `standing()`. Without it someone
  who falls in the last 3 s stands again on the new host.
- **Not the same on both ends:** an older friend's page ignores `f` and does what it does today; an older host sends none,
  and the new host does what it does today. `CHECKPOINT_READS` goes from 4 to 5, so a friend who reads it is picked first.

Tests, each failing before: one out and one who has paid, handed over: the first stays out, the second comes back and
the pool is unchanged; two out, then the sector falls with one reinforcement: the first to fall comes back; two
handovers in a row say the same; someone on the list whose friend hasn't reconnected (a bot keeps the place) stays out;
someone on the list who left is skipped; a record without `f`; a malformed `f`.

## Zombies' wave (Z4)

- **The record (`zo`, ours):** wave, best wave, zombies left (up and still to come), seconds of the break (0 in a wave).
- **The new host:** in a break, the break goes on (less the record's age, at least a second). In a wave, the same wave
  goes on with the number that was left; they rise anew, the first after 5 s, so people have time to reconnect. Who was
  down stays down until the next wave, as today. Between matches only the best wave comes back.
- **No award twice:** the wave's number and whether it is a break join `standing()`, so the record goes out in the tick a
  wave starts or is cleared; the new host doesn't say "cleared" for a break it was handed.
- Horde has the same director: the same field.

Tests: wave 9 with 7 left; a break with 4 s left and one with none; nobody revived by the handover itself; one resupply
(Horde) for one cleared wave; everyone down in the record: the match ends, once.

## King of the Hill and Fort Wars (MODE-02, X1)

- Hill: `[place in the list, seconds left]`; a map with another number of hills ignores it. In this mode the score
  changes every held second, so the record goes out about once a second: measure its size before Fort Wars' pieces join.
- Fort Wars: phase, cycle, seconds left, and each piece's kind, side, place, turn and health (the snapshot's `fp` has the
  list). The barrier and the bots' ways are made again from them. Flags go home, as today.

## How long a place is kept (HELD-MINUTE, later the same day)

The owner, 11:14 UTC: "A disconnect reserves the player's place for 60 seconds." The next host kept every place in the
record for two minutes from the change, also one that had waited for 28 s already. The record says now how many of the sixty
seconds are left (`hold`, `CHECKPOINT_READS` 7); the next host takes the record's age off them and keeps the place for the
rest, over a second change too. Whoever was connected has their two minutes to find the new host, as before (GPT, 16:28 UTC:
"Preserve the 90 s migration retry for connected players"). A link that broke just before the host left is no exception:
"I recommend … deferring any exception or wider rule change." On older pages on either side nothing changes.

## Order

One step for all fields (`CHECKPOINT_READS` 5), in lane A's hands, after lane B's rule for the fallen is written, since it
decides the list's shape. Files: ours `net/handoff.ts`, `client/game/matchHost.ts`, `BotFiller.restore` and `Match.resume` in
`sim/match.ts`, `zombies.ts` (one function to put the wave back), `koth.ts` and `forts.ts` (the same); lane B's
`breakthrough.ts`, `bomb.ts`, `hostage.ts`, `elim.ts`, `roundStart.ts` and the joining part of `match.ts`. In
`breakthrough.ts` lane B writes `btState()`'s and `restoreBtState()`'s line for `f` along with the rule; we take the
rest. Neither lane starts before the other has said yes here or in HANDOFF.
