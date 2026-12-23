# Breakthrough with nobody on one side (BT-EMPTY-ATTACK) (lane B's lead, 23 Dec 2026, 09:29 UTC; built, 12:52 UTC)

**Approved by the owner at 11:14 UTC (GPT's MASTER e7776cdef) and built:** `wip/fix-bt-empty-attack` dcb64df86, in the play
round `wip/lane-b-next-7` 0cab4a42c. The table's last column is what the same script shows on it.

Played headless without bots (`docs/verify/2026-12-23-bt-empty-attack/today.ts <checkout>`; teams of three, so a full
attack has 18 reinforcements), on main's code and on the mode batch's (4c7020d24). The number is the attack's
reinforcements before and after.

| What happens | Main then | The mode batch, main since 11:25 UTC | With the rule |
|---|---|---|---|
| The only attacker watches and joins again, 1 or 30 s later, 5 left | 5 → 18, plays at once | 5 → 17, waits the respawn | 5 → 4, waits the respawn |
| The same, none left | 0 → 18, plays at once | 0 → 17, waits the respawn | stays 0: after 1 s they join in vain and the attack is over there and then, after 30 s the defenders have won (10 s) |
| The same within one tick, none left | 0 → 0, plays at once | 0 → -1, waits the respawn | 0 → 0: they get the life back they gave up in that tick, after the respawn's wait |
| One of two attackers does it, the other stands; 5 left | 5 → 5, plays at once | 5 → 4, waits the respawn | as the batch |
| The same, none left | 0, plays at once | 0, waits for a refill | as the batch |
| The last one standing watches, a mate has fallen on the empty pool | defenders win | defenders win | the same |
| The only defender watches and joins again, 5 left (or none) | the attack gets 18 | the attack gets 18 | the attack keeps its 5 (or none), the clock waits |
| The only attacker's link breaks, back after 5 s | nothing changes | nothing changes | the same |
| Back after 70 s, 5 left | 5 → 18, plays at once | 5 → 17, waits the respawn | 5 → 4, waits the respawn |
| Back after 70 s, none left | 0 → 18, plays at once | 0 → 17, waits the respawn | the defenders have won (60 s of the held place, then 10 s) |
| The only attacker leaves for good, somebody new comes after 30 s, none left | 0 → 18, plays at once | the same | the defenders have won after 10 s |
| The only attacker leaves for good, nobody comes for 5 minutes | the clock stands, the round waits | the same | the defenders win after 10 s, once none are left |

- **Cause** (`breakthrough.ts`, `step`): with nobody on one of the sides the round counts as its own warm-up. The clock
  waits and the pool is filled to the team's size, also after both sides have played, and also when it is the *defence*
  that is empty.
- **A broken link:** a player whose link breaks keeps the place for 60 s and counts as there; the clock runs on. So the 10 s
  would begin only after that minute: a break costs the round after 70 s, not after 10.
- **What the batch has changed already:** coming back costs a reinforcement and the respawn's wait, and beside a team mate
  the empty pool stays empty. Only with the side empty does the refill come.
- **The one tick:** 0 → -1 and one life more. It needs the last attacker to leave and somebody to join in the same tick;
  with the rule it goes too, since nobody is paid for from an empty pool.
- With bots in the match none of this happens: a bot takes the place at once.

## How the approved words were read (for GPT and lane A; lane A reads the first and the third the same way, 12:07 UTC)

- **A round has begun once both sides have had somebody in it,** each round anew: a second round warms up too.
- **A burning fuse waits with the clock,** and so do a plant and a defuse for as long as they hold still.
- **The ten seconds run with a charge planted too.** They need a defender there and nothing left to attack with; as soon as
  one of these changes they start again.
- **A paid return** counts for as long as its owner watches, and for a minute once they are gone from the match. A watcher
  who has one can so keep the round waiting for as long as they watch (lane A: leave it).
- **People on both sides, all attackers out, and a paid return still to come:** the round goes on with its clock running
  (before, it ended at once). Without bots only: a bot takes the life in the tick its owner leaves.
- **A spent attack ends at once, as ever,** when its last one falls or somebody joins it in vain, with a defender there or not.
- **A change of host** changes none of this and starts neither the ten seconds nor that minute again. GPT (12:25 UTC) and
  core-feel's reading (12:29 UTC) found that the minute did start again; dcb64df86 mends it: the record says how long they
  have been gone (`lf`'s `g`, `CHECKPOINT_READS` 6). Gone 30 s before the change: 30 s are left, then the ten seconds (played
  at 29, 39 and 41 s, and over two changes: 40 s gone, 20 left). Whoever was still watching as the host went has a whole
  minute from then on, since nobody has a link yet. A place held for a broken link is held for two minutes from the change,
  as in every mode (`BotFiller.restore`, lane A's rule); it counts as there, so the clock runs.

## Tests

- 22 new fixed cases in `breakthrough.test.ts`; on the old code 19 of the first 20 failed, as they should.
- A trial at random (`joinRandom.test.ts`, "no bots, its sides left empty"): 1,600 games on 9f3071d2d and 200 on dcb64df86,
  none against the rule. It counts clock, pool and the ten seconds by itself, tick by tick.
- Nine faults put in on purpose, each noticed by the fixed cases; the tenth, the minute starting again, by its own.
- All 65 test files that name the changed parts: 1,067 tests pass (9f3071d2d); the seven around a change of host on dcb64df86:
  329 pass.
- Read by core-feel's session (12:29 UTC, by reading only): no life too many or too few, no waiting with people on both sides,
  no round without an end but the three meant: an empty attack with reinforcements, a watcher with a paid return, nobody on
  either side.
- **Left, older than this:** whoever comes back in the warm-up pays a reinforcement, so a round their coming starts begins
  one short (docs/QUEUE.md, WARM-UP-ONE-SHORT).
