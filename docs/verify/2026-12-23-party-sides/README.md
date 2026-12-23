# Friends by invite link in a match without bots, in real pages (PARTY-ONE-SIDE, 2026-12-23)

Lane B's lead, 20:16 to 20:43 UTC. A host, its friends and their pages in browsers of their own over a hub on the same machine (headless Chromium 158,
software rendering, Low). Friends follow the host's invite link, which carries the party. No hardware numbers here.

| Step | Without the repair (da660728a, the code of LANE-B-NEXT-8) | First half (7bf9a06f3) | Whole (4e5bcf852; its build carries the stamp of d366ee980, the same code) |
|---|---|---|---|
| Breakthrough, the host alone | waits | waits | waits |
| the first friend comes | both on one side, **the round never begins** | against the host, the round begins | the same |
| the second friend | 0 against 3 | 1 against 2 | 1 against 2 |
| Two players at the host's screen, then two friends | 4 against nobody | 2 against 2, the screen together | the same |
| the host changes the map | 4 against nobody | **3 against 1** | 2 against 2, the screen together |
| Checks right, of 11 | 6 | 10 | **11** |
| Page errors | none | none | none |

- **Why the change of map failed at first:** the friends' pages are back while the host's page still builds the new map, and only then did it ask for
  the second player at its own screen. Ann came in on the host's side by the tie, then Player 2 beside the host. Now that screen's players sit down as the
  match starts, before any friend is let in.
- With bots nothing changes: a bot gives its place on the party's side first, as before (15 cases in `packages/shared/test/partySides.test.ts`).
- The same order also cured two cases nobody had reported (`packages/client/test/seats.test.ts`, each failing before): in a match of two a side with bots
  a friend could take the place beside the host, and the host's second player landed opposite; on a map for four a third friend took the second
  player's place, who was then turned away.
- **Not played in pages:** two parties at once, three teams, uneven sizes, a friend who leaves and comes back, two players at the host's screen among
  bots (all in the unit tests); a second change of map in the same match.

**Played again:** `docs/verify/2026-12-23-lane-b-next-8/scripts/cases.patch` adds the case `party` to lane A's script (its README says how).
