# The 368 matches for SPAWN-ON-MINE, raw results

- `without/`: commit f0ecb6a8d002adfae4a565c2e56477b4e9a225af, the rule not in it, whole (28 parts, 04:57 to 05:45 UTC 26 December 2026; every limit held, `judge.txt`).
- Its pair with the rule: bbb02470e80a197450155a907534bea2ec8d329c, `with/`, same commands, whole (05:45 to 06:25 UTC; every limit held). The two differ in game code only by the rule.

**Pairs:** 367 of 368 are the same in everything but computing time. One differs: Void Yard, Team Deathmatch, seed 2, 73 kills without the rule and 70 with it. The suite has no Deathmatch for all against all, where the rule matters most: see `docs/bots/2026-12-26-starts-on-mines.md` on `wip/notes-b`.

Command for each part N from 0 to 27:
`pnpm bot-report --suite=all --seeds=1,2 --seconds=180 --shard=N/28 --quiet --json=sN.json`

**Not a pair with 63d7d2582:** that commit also has the Rewind Mine and its bots in it (`bots/brain.ts` and more). Its own base without the rule is e781b53f6.
