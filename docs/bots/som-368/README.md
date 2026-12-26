# The 368 matches for SPAWN-ON-MINE, raw results

- `without/`: commit f0ecb6a8d002adfae4a565c2e56477b4e9a225af, the rule not in it, whole (28 parts, 04:57 to 05:45 UTC 26 December 2026; every limit held, `judge.txt`).
- Its pair with the rule: bbb02470e80a197450155a907534bea2ec8d329c, same commands. The two differ in game code only by the rule.

Command for each part N from 0 to 27:
`pnpm bot-report --suite=all --seeds=1,2 --seconds=180 --shard=N/28 --quiet --json=sN.json`

**Not a pair with 63d7d2582:** that commit also has the Rewind Mine and its bots in it (`bots/brain.ts` and more). Its own base without the rule is e781b53f6.
