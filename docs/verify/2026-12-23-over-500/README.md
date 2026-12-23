# A match with more than 500 enemies downed, in real pages (MATCH-OVER-500)

Lane B's lead, 23 Dec 2026, 06:33 to 06:35 UTC. GitHub's own build of LANE-B-NEXT-4 (7bae9a9d3, main since 06:12 UTC), three real pages on one
machine (software drawing), a real data link between them, the repository's own hub with a sign-in of its own. `over500.mjs`, `run.log`.

A host and two friends, all three signed in. After half a minute one friend is given 620 downed bots and the other 3 (kill events in the host's
match, as the match itself sends them); the host's page is set to 49,980 rounds fired and 50 real ones follow. Then the match ends.

| | Sent | What the hub has afterwards |
|---|---|---|
| The friend with 620 | 500 | one match, 500 downed, best streak 500 |
| The other friend | 3 | one match, 3 downed |
| The host | 50,000 rounds | one match, 50,000 rounds |
| The host's report about both friends | 500 and 3 | both counted (`vouched` 500 and 3) |

**Nothing is lost any more, for nobody in the match.** Before, the hub refused the friend's match and the host's report for both friends whole
(three failing unit tests on the old counting). What lies above 500 isn't counted: that is the hub's limit, a question for the owner in
docs/QUEUE.md ("Waiting on the owner").

The first run (06:29 UTC) failed one check, a fault of the script and not of the game: it wanted to read the hub's answer to the host's report,
which the page never reads, so there was nothing to read. It asks the hub's own record of the accounts now.

Not looked at: a guest who signs in later with such a match in their local career (unit tests only), Safari, several machines.
