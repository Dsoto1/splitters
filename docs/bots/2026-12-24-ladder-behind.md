# LADDER-BEHIND: bots hung on a ladder under the next floor's edge (24 December 2026)

Branch `wip/fix-ladder-behind`, from main 6a523e4c2. Bots only: people's ladders are unchanged.

## What was wrong
The rungs hold a body at the distance it got on. A bot that comes through a ladder from behind climbs in the middle of the
rungs and meets the edge of the floor above. LADDER-HOP's push off the rungs should free it, but:
1. it looked for the ceiling from a standard body's head, so a large bot (1.18) never pushed;
2. with the head already at the ceiling a push moves nobody (it goes up as well as out);
3. the bot kept walking into the wall meanwhile, which outweighs the push.

## What it does now (`bots/brain.ts`, `underSlab`)
After a third of a second no higher, with its own body against something above: 0.2 s down the rungs, a push off them
without keys until its drift clears the edge, then held towards the ladder until it is up, two seconds at most. Only its feet
are bound: it still looks round and shoots. Without that hold a bot that heard a shot on the way walked off the rungs.
For those two seconds it doesn't step aside from anything either.

## Numbers
Express Lobby, Team Deathmatch, 12 bots, 24 matches of two minutes (seeds 1-6, 9-16, 29-32, 53-58), main against the fix:

| | main | fix |
|---|---|---|
| Hangs of 4 s and more behind a ladder | 3 (108 s; the longest 62 s, 40 s) | 0 |
| The same in front of one (mostly bots fighting from it) | 22 (129 s) | 18 (109 s) |
| Climbs | 1,019 | 1,025 |
| Deaths without a killer | 37 of 590 | 33 of 583 |

- The new way out ran 26 times: 19 got up; of the other 7, 3 were killed on the way and 4 came down again.
- A looser count (any 4 s behind a ladder, whether it moves a little or not) still finds 3 of 4 to 8 s, 4 on main.
- Matches part ways after the first difference, so small gaps in the table are chance; the long hangs are not.

## Tests
`ladderFoot.test.ts`: small, standard and large, from four places in the middle of the rungs, must be up within 4 s (the climb
alone takes 1.6 s). With it 63 other test files that name ladders, or that a movement change asks for: 1,410 tests, all passed.
Not run: the 368 matches (they come with the joined round) and prepush.
