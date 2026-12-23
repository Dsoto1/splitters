# Breakthrough with nobody on one side (BT-EMPTY-ATTACK), what happens today (lane B's lead, 23 Dec 2026, 09:29 UTC)

Played headless without bots (`docs/verify/2026-12-23-bt-empty-attack/today.ts <checkout>`; teams of three, so a full
attack has 18 reinforcements), on main's code and on the mode batch's (4c7020d24). The number is the attack's
reinforcements before and after. The last column is the proposed rule, not built: the owner decides
(docs/QUEUE.md, "Waiting on the owner").

| What happens | Main | The mode batch | With the proposed rule |
|---|---|---|---|
| The only attacker watches and joins again, 1 or 30 s later, 5 left | 5 → 18, plays at once | 5 → 17, waits the respawn | 5 → 4, waits the respawn |
| The same, none left | 0 → 18, plays at once | 0 → 17, waits the respawn | stays 0, no life; after 10 s the defenders win |
| The same within one tick, none left | 0 → 0, plays at once | 0 → -1, waits the respawn | stays 0, as above |
| One of two attackers does it, the other stands; 5 left | 5 → 5, plays at once | 5 → 4, waits the respawn | as the batch |
| The same, none left | 0, plays at once | 0, waits for a refill | as the batch |
| The last one standing watches, a mate has fallen on the empty pool | defenders win | defenders win | the same |
| The only defender watches and joins again, 5 left (or none) | the attack gets 18 | the attack gets 18 | the attack keeps its 5 (or none) |
| The only attacker's link breaks, back after 5 s | nothing changes | nothing changes | the same |
| Back after 70 s, 5 left | 5 → 18, plays at once | 5 → 17, waits the respawn | 5 → 4, waits the respawn |
| Back after 70 s, none left | 0 → 18, plays at once | 0 → 17, waits the respawn | the defenders have won |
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
