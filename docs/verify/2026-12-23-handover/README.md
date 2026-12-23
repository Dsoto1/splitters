# A change of host in the modes, in real pages (2026-12-23)

What the unit tests hold about the record a host hands on (docs/MULTIPLAYER_PROTOCOL.md, "Host handoff"), looked at with
real pages: a host, friends and bots, every page in a browser of its own, over a hub of the run's own.

    CHROMIUM=<browser> node docs/verify/2026-12-23-handover/scripts/handoff-modes.mjs <host's page> <friends' page> <out folder> [case,case…]

- **The two pages** are addresses the game is served at (`vite preview` of a build); the same one twice, or another build
  on one side. The first line of a run names both revisions. The hub is started from the checkout the script lies in.
- **Cases:** `zombies`, `breakthrough`, `life`, `koth`, `bomb`, `forts`; one part of a case by its name after a dot
  (`zombies.break`, `life.elim`). A case takes one to five minutes, each on its own. `SLOW=2` doubles every wait.
- **A line a check:** `right` or `WRONG`, what is, what should be; at the end the count, and exit code 1 with a `WRONG`.
  A picture or more per case goes into the out folder.
- **An older build on one side** (it doesn't know the record's new fields): the script sees that by itself and checks
  that the mode starts as it did before and the match goes on.

How it works: the state is set through the host's own simulation (`window.__sim`); the friend's page must hold a record
that says so before the host leaves by the menu; the next host's simulation is watched on every tick from its first one,
so a life given back, or a line said twice, for a moment shows too. Bots stand still and nobody is hurt but by the script.

| Case | Map | What happens |
| --- | --- | --- |
| `zombies.wave` | Arena | wave 3 with 6 left, the friend and a bot down: the host leaves in the wave |
| `zombies.break` | Arena | the same two down, the wave beaten: the host leaves in the break |
| `breakthrough` | Breakthrough Range | sector 2, no reinforcements, a bot and then the friend out: the host leaves; then the sector falls |
| `life.zombies`, `.elim`, `.breakthrough` | Arena, Arena, Breakthrough Range | the friend falls and comes back by Spectate and Join game, by a reload while down, by a reload while watching; somebody new joins; then the next wave, round or sector |
| `life.handover` | Arena | the friend falls, watches, closes the page; the host leaves, a third page takes over, the friend comes back by its code |
| `koth` | Skyward | the second hill with 20 s to go, 31 to 12: the host leaves |
| `bomb.round`, `.break` | Obsidian Orb | first to 4, 2 to 2, the sides swapped: the host leaves in round 5, or in the break after it |
| `forts` | Skyward | the last fight's overtime at 1 to 1, 12 pieces up, 4 damaged: the host leaves; then overtime runs out |
