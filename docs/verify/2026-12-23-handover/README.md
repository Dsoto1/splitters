# A change of host in the modes, in real pages (2026-12-23)

What the unit tests hold about the record a host hands on (docs/MULTIPLAYER_PROTOCOL.md, "Host handoff"), looked at with
real pages: a host, friends and bots, every page in a browser of its own, over a hub of the run's own.

    CHROMIUM=<browser> node docs/verify/2026-12-23-handover/scripts/handoff-modes.mjs <host's page> <friends' page> <out folder> [case,case…]

- **The two pages** are addresses the game is served at (`vite preview` of a build); the same one twice, or another build
  on one side. The first line of a run names both revisions. The hub is started from the checkout the script lies in.
- **Cases:** `zombies`, `breakthrough`, `life`, `empty`, `koth`, `bomb`, `forts`; one part of a case by its name after a dot
  (`zombies.break`, `life.elim`). `party`, `start` and `paid` are lane B's (docs/verify/2026-12-23-lane-b-next-8/). A part takes one to five minutes, each on its own. `SLOW=2` doubles every wait.
- **A line a check:** `right` or `WRONG`, what is, what should be; at the end the count, and exit code 1 with a `WRONG`.
  A picture or more per case goes into the out folder.
- **An older build on one side** (it doesn't know the record's new fields): the script sees that by itself and checks
  that the mode starts as it did before and the match goes on.

How it works: the state is set through the host's own simulation (`window.__sim`); the friend's page must hold a record
that says so before the host leaves by the menu; the next host's simulation is watched on every tick from its first one,
so a life given back, or a line said twice, for a moment shows too. Bots stand still and nobody is hurt but by the script.

| Case | Map | What happens |
| --- | --- | --- |
| `zombies.wave` | Phase 0 Arena | wave 3 with 6 left, the friend and a bot down: the host leaves in the wave |
| `zombies.break` | Phase 0 Arena | the same two down, the wave beaten: the host leaves in the break |
| `breakthrough` | Breakthrough Range | sector 2, no reinforcements, a bot and then the friend out: the host leaves; then the sector falls |
| `life.zombies`, `.elim`, `.breakthrough` | Phase 0 Arena, the same, Breakthrough Range | the friend falls and comes back by Spectate and Join game, by a reload while down, by a reload while watching; somebody new joins; the next wave, round or sector; then Spectate and Join game while standing, a bot down |
| `life.standing` | Phase 0 Arena | a bot down, the friend stands: Spectate and Join game, three times; then the friend watches, every bot falls (one has their place) and they join again; the next wave |
| `life.handover` | Phase 0 Arena | the friend falls, watches, closes the page; the host leaves, a third page takes over, the friend comes back by its code |
| `life.left` | Phase 0 Arena | two friends leave a wave standing and close the page; the host leaves, a third page takes over with one bot up and one down; both come back by its code; the next wave |
| `life.follow` | Phase 0 Arena | the friend who is down isn't the one who takes over: their page follows the next host by itself |
| `empty.watched` | Breakthrough Range, no bots | Ann alone attacks, two defend, and the last reinforcement has paid for Ann's way back; Ann watches and closes the page, the host leaves 28 s later: sixty seconds since Ann left, then ten, and the attack is lost |
| `empty.back` | the same | the host leaves after 4 s and Ann comes back by the next host's code: the way back is paid for once and the match goes on; then Spectate and Join game while standing with nothing left |
| `empty.held` | the same | Ann's link breaks without Spectate, the host leaves 28 s later: the place is kept sixty seconds in all, whoever hosts, then the ten seconds (with an older build as the old or the new host: two minutes from the change) |
| `empty.twice` | the same, four players | Ann's link breaks, the host leaves, and the next host leaves too: the same sixty seconds go on through both changes |
| `empty.again` | the same | as before, but Ann comes back by the code of the host after the next one |
| `koth` | Skyward Yard | the second hill with 20 s to go, 31 to 12: the host leaves |
| `bomb.round`, `.break` | Obsidian Orb | first to 5, 2 to 2, the sides swapped: the host leaves in round 5, or in the break after it |
| `forts` | Skyward Yard | the last fight's overtime at 1 to 1, 12 pieces up, 4 damaged: the host leaves; then overtime runs out |

## What it found

2026-12-23, software rendering, one part at a time; every picture looked at ([one sheet](cases.jpg): the hill, the bomb
and the forts from a1f6f1b500, the others from 959bde75e9). No page error, no reload, nobody left on "The host left".

**HELD-MINUTE, `wip/fix-held-minute` 5a1ccc7de1** (on main since 20:37 UTC, d776f57f8): how long a place is kept when the host
changes. "Main" is e9ebcaad6, whose record doesn't say it yet.

| Case | The hosts, in order | Checks | The attack is lost |
| --- | --- | --- | --- |
| `empty.watched`, `.back`, `.held` | new, new | 28 right | `held`: 40.1 s after the change; the link had been gone for 28 s, so sixty and ten in all (130.5 before) |
| the same | main, new | 28 right | `held`: 130.6 s after the change: main's record says nothing, so two minutes |
| the same | new, main | 28 right | `held`: 130.5 s after the change: main as the next host doesn't read it |
| `empty.twice` | new, new, new | 11 right | 47.2 s after the second change; 60 s left in the first record, 40 s in the second; 75 s by the clock since the first host knew, the two changes' few seconds in it |
| `empty.again` | new, new, new | 11 right | Ann comes back to the third host with 46 s left, stands on the way back that was paid for once, 3 kills and 1 death kept; the round goes on; the next fall on the empty pool loses it at once |
| `empty.twice` | main, new, new | 10 right | 120.5 s after the second change: the second host starts at two minutes, and from there on they count down (114 s in its record) |

- While a place is kept a bot stands in it with the player's name; it is given up ten seconds before the attack is lost, and
  nothing is paid again in between.
- **The limit:** the sixty seconds hold over a change of host only when both the old and the new host have this build. With
  an older one on either side it is two minutes from that change on, as it was before.

**`check/lane-b-next-7-20261223` 8fe2a64911 on both sides** (lane B's play round on main a749d4fb79; its own build): 155 checks
as in the next table, 154 right and 1 WRONG (a word), and the three new cases, 28 checks, all right.

| Case | Checks | Seen |
| --- | --- | --- |
| `zombies`, `breakthrough` | 24 and 12 right | as in the tables below |
| `life` | 118 right, 1 WRONG | who stands, who waits, what is paid and every score as below. `life.breakthrough`: with the reinforcements spent, after Spectate and Join game the line reads "Respawning…" and not "Out of reinforcements" (`modeHud.ts` keeps what the last death of one's own had paid); nobody gains or loses a life |
| `empty.watched` | 9 right | lost 42.0 s after the change of host, 28 s after Ann had left: 70 in all; nobody stood on the attack, nothing paid again |
| `empty.back` | 11 right | Ann stands again on the way back they had paid for, 3 kills and 1 death kept, the ten seconds off; having given up the only life on an empty pool they never stand again and the attack is lost |
| `empty.held` | 8 right | lost 130.5 s after the change |

- A match of Breakthrough is one round unless the sides change (`rules.breakthroughSwap`), so the attack lost is its end.
- `empty.held`: the next host holds every place in the record for two minutes from the change, also one that had waited for
  28 s already. No life is given and nothing is paid twice; the defenders wait up to about a minute longer than after a link
  that breaks without a change of host (HELD-MINUTE, mended since: the table above).

**`wip/fix-join-places` 959bde75e9 on both sides** (joining again mended; the build's log and both pages name that
commit): 155 checks, all right.

| Case | Checks | Seen |
| --- | --- | --- |
| `zombies`, `breakthrough` | 24 and 12 right | as in the next table |
| `life` | 119 right, in its seven parts | in Zombies, whoever stands, watches and joins again with a bot down: 3 stand, three times over, never 4; whoever left the wave standing and whose bot has fallen waits for the next wave and is up in it; the same with the next host, whose record names whoever left |

**`wip/lane-b-modes` a1f6f1b500 on both sides**, before that. `zombies.break`, and `bomb` with main taking over, read
WRONG in their first run through the script's own set-up (it took a record from before the state it had set); mended, and
the counts are of the runs since.

| Case | Checks | Seen |
| --- | --- | --- |
| `zombies.wave` | 11 right | wave 3 and its 6 go on, the two down wait, wave 4 brings them back; "Wave 3 cleared" said once |
| `zombies.break` | 12 right | the break goes on where it was, nobody up before wave 4, "Wave 3 cleared" not said again |
| `breakthrough` | 12 right | sector, pool, clock and the two out in their order; the sector falls and each costs one reinforcement |
| `koth` | 9 right | the second hill keeps its seconds and moves on when they are up; 31 to 12 |
| `bomb` | 16 right | round 5 again at 2 to 2, round 6 after the break at 2 to 3, everybody in it, sides right, no round counted twice |
| `forts` | 10 right | the fight, its overtime and the clock go on, 12 pieces where they stood with their health; the match ends once, on kills |
| `life` | 60 right, 3 WRONG (one line's words, below); `life.elim` again since: 21 right | nobody stood up by coming back, whichever way, nor with the next host; the score stays theirs |

The same with today's main (04b5b43ac8) on one side: the match goes on, what the older page doesn't know starts as it
does today, everybody's score stays, no page reloads.

| Case | Main takes over | Main was the host | Seen |
| --- | --- | --- | --- |
| `zombies` | 13 right | 13 right | the first break, then wave 1 with everybody up |
| `breakthrough` | 6 right | 6 right | the same sector, pool and clock; the two who were out are back |
| `koth` | 8 right | 8 right | the first hill with its 60 s, 31 to 12 |
| `bomb` | 13 right | 16 right | the right round at the right score, but main as the next host: the last point below |
| `forts` | 7 right | 7 right | the first build phase, nothing built, 1 to 1 (main has no overtime there: as the host it left in the fight itself) |

- Elimination: somebody who fell and joins again reads "You join at the next round", as a newcomer does, not "Out until
  the next round": their page has had no body of theirs since (`Hud.setStatus`, `newcomer`). Both are true; the script
  expected the other line in that run and has taken either since.
- Zombies on a1f6f1b500, against the match itself: with a bot down, a player who stood, watched and joined again brought
  it back (3 standing became 4), and one whose bot had fallen meanwhile came back standing, with the next host too.
  Mended in `wip/fix-join-places`; `life.standing` and `life.left` hold it (there 14 of their 31 checks read WRONG).
- Main today (04b5b43ac8), Bomb: a side wiped out in a round, the host leaves in the break after it, and the next host
  starts the following round with that side still down, so it is lost at once (2 to 3 became 2 to 4). With a1f6f1b500 as
  the next host everybody is back in, also when main was the host.
