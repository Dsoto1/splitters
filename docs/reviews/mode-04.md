# MODE-04: Co-op, Zombies, Roulette, Disc Arena

**Status: in progress.** Started 01:02 UTC, this version 01:15 UTC, 2026-12-23. Read at main `0405fcfc8`. Reading only:
no build, no test, no browser, no game run. "Read only" below means: the code says so, nobody has seen it happen.

The first finding comes early, as the brief asks. The other modes, the ranked table and the first-minute explanations follow
in this same file.

## First finding: Zombies can raise a zombie where nobody can get, and then the game never moves on

**Mode: Zombies. Demonstrated from the code. Effort S. Owner: lane B (waves).**

- A wave ends only when its last zombie is dead (`packages/shared/src/sim/zombies.ts:151`). There is no other way out: no time
  limit, no guard for one that is left over.
- The fallen come back only when the next wave starts (`zombies.ts:181`; their own respawn is switched off,
  `packages/shared/src/sim/match.ts:8369`).
- The places where zombies rise include **every** walkable sample of the map (`match.ts:1569`, `nav.places()`), roofs and
  pits with no way down or out among them (`packages/shared/src/nav/index.ts:947-952`). The list with only the places that
  lead to the players and back is there beside it (`mainPlaces()`, `nav/index.ts:1362-1380`). Bots, squads and the
  "outside the play area" rule use that one; the wave director doesn't.
- So one zombie on such a place holds the wave open for good, and everyone who fell stays down.
- It fits what was measured once: on 12 December, three of three bot games on Cedar Lane stayed in wave 1 for the full
  20 minutes (12 to 13 zombies downed; `docs/bots/2026-12-12-mode-review.md:141-142`). That this was the cause there is
  likely, not proven. Its fix 8 (`:192-193`) was never queued, claimed or built (searched: QUEUE, HANDOFF, CHANGELOG, GPT's
  master list, the six mode-fix papers).

**The smallest change:** raise zombies from `mainPlaces()` instead of `places()`, and let a leftover that hasn't come nearer
for 60 seconds rise again beside the squad.
