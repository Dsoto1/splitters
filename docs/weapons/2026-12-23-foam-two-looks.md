# Barrier Foam: two looks before its check (23 December 2026)

On `wip/barrier-foam` 64018ccf4, nothing changed. Scripts: `docs/weapons/2026-12-23-foam-two-looks/`.

**(a) A friend who doesn't hear the cannon.** A host and two friends in real pages over a local hub, drawn in software. Twenty shots, ten with
the friends across the wall from the shooter and ten beside them: 39 of 40 heard. The one missing was a friend's very first, while that page
stood still for 850 ms. Freezing a friend's page on purpose as the host fires:

| The page stood still for | Heard |
|---|---|
| about 0.6 s | 4 of 4 |
| about 0.9 s | 3 of 4 |
| about 1.1 s | 2 of 4 |
| about 1.3 s | 1 of 4 |
| about 1.6 s | 0 of 4 |
| about 2.1 s | 1 of 4 |
| 2.7 s (separate run) | 0 of 4 |

So yes: the page was behind its match. It is a rule of the game for every gun, not the foam's (`game/snapshotMerge.ts`): a page about a second
behind drops other people's shots instead of playing them all at once when it catches up. The wall is not dropped, so its own sound still
comes. That the 850 ms miss went the same way fits the table; that single shot wasn't traced further. A computer that draws at normal speed was
not tried.

**(b) Shut in where nobody can jump.** A passage 2 m high, a wall across it, one of the seven guns that take nothing off the foam, no knife.
Jumping doesn't get over (tried with each). The quick-melee key does: with any gun in hand it punches, and the punch damages cover. The wall is
down in 4.2 s with each of the seven. No knife needed, so nobody is shut in.

Without a knife one starts only with "discs only" and in Disc Arena: all 14 modes, 6 weapon sets and 3 weapon rules were started (252). There the
only weapon is the disc, and the punch is off with a disc in hand.
