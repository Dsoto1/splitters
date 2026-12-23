# The joined play round, looked at: what everybody carries over a change of host

Lane B's weapons session, 23 December 2026. `wip/lane-b-next-7` b96a99778 on both sides, real pages on Phase 0 Arena, Deathmatch.

**The same numbers before and after, for all four kits: whoever hosts next, whoever follows, and whoever comes back to a kept place.**

Hosty hosts, Ann, Bo and Cy join, every page a browser of its own. Everybody is given the kit. Cy closes the page, so a bot keeps the place;
Hosty leaves by the menu; Ann's page hosts on, Bo's follows by itself; Cy comes back by the new code. "After" was read in the next host's match on its first tick
and again once play went on, and on each player's own page. Rounds are magazine / reserve.

| What | None | Some | All | One gun, no gear | After |
|---|---|---|---|---|---|
| Grenades in hand | none | 2 frags | 3 mines (the most) | 1 frag | the same |
| Assault Rifle | 3 / 0 | 17 / 40 | 30 / 180 | 17 / 40 | the same |
| Its underbarrel launcher | 0 | 2 | 4 (full) | 1 | the same |
| Battle Axe's blunderbuss | 0 | 2 (full) | 2 (full) | 1 | the same |
| Pistol | 5 / 0 | 6 / 21 | 12 / 96 | 6 / 21 | the same |
| Second pistol | empty | 5 | 12 (full) | no second one | the same |
| Riot Shield's health | 5 % | 40 % | whole | 40 % | the same |
| Jetpack | empty | 100 of 720 | full | none | the same fuel, and it fills up from there |
| Glider | none | yes | yes | none | the same |

- **The kept place:** Cy's bot carried all of it on both hosts, and Cy had it back. Only what is in hand can differ: a bot draws the gun it wants (here the rifle), today as well.
- **A jetpack fills by itself** (full in 6 s), so it is read on the next host's first tick; a minute later everybody's is full.
- Nobody's page reloaded, no page error, nothing says "The host left" afterwards.

**100 checks, 100 right** (15 minutes, software rendering). A first run had 4 of 104 wrong, all by the script: it held the bot in Cy's place to the gun
Cy had in hand, and allowed the old host's refilling jetpack 2 units too few. The numbers were the same in it too.

How: [scripts/carried.mjs](2026-12-23-play-round-looks/scripts/carried.mjs), which is docs/verify/2026-12-23-handover/scripts/handoff-modes.mjs of that branch with the case `carry` added
(`carry.none`, `.some`, `.all`, `.nogear`); it is run from that folder's place in a checkout of the branch. [Pictures](2026-12-23-play-round-looks/cases.jpg): left the next host, right Cy back; none, some, all, one gun.
