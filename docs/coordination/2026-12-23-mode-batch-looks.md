# The mode batch: what is looked at in the page before its check (lane B's lead, 23 Dec 2026)

One batch: `wip/fix-mode-rules`, `wip/fix-mode-screen`, `wip/fix-menu-status-narrow`, `wip/fix-rewards-reach`,
`wip/fix-server-shrink` and lane A's `wip/fix-handover-state` (HC04-ALONE in it). It is joined after LANE-B-NEXT-5 has
landed. The unit tests of every rule are on the branches; this page is about what only a running match shows. Everything is
looked at on the **joined** commit, not on a branch alone. Software rendering unless a line says otherwise.

**The joined states (`wip/lane-b-modes`, no hub file):** 1482d6902 (06:34 UTC), all six branches on LANE-B-NEXT-5's check commit; the whole local
test passes on it (07:01 UTC: types, content check, 852 test files, 9,404 tests, none failed; the branches' own 31 files had passed on the rehearsal a682b4a86). a1f6f1b50 (06:43 UTC): the same with lane A's
LIFE-BY-COMING-BACK (2c9a4489f); rows 8, 13, 14 and `handoff` in row 21 need this one, for the others both will do.
**cf7b5f189 (07:19 UTC):** a1f6f1b50 with split-screen's last styles (41b51e8db: every seat's own row in view), SQUAD-RADAR
(4971e5b23), lane A's HOST-KEY-KEPT (fc038aec8) and main 04b5b43ac; types clean, no hub file; the whole local test passes on it (07:46 UTC: 848 test files, 9,327 tests, none failed).
**d06060037 (08:14 UTC): the state that goes up,** 7f8e49a92 and one repair more (0e1ae146b: a split-screen host leaves, and the bot in the second player's place gets a name of its own); the whole local test runs on it since 08:14 UTC.
**7f8e49a92 (08:01 UTC):** cf7b5f189 with the repairs a second reader's findings asked for (`wip/fix-mode-review` 3d1de72fb: QUEUE, MODE-REVIEW), lane A's HOST-BY-ACCOUNT (66fe8f574) and split-screen's last two points
(9d0b6e2fe: the next map of a chain on the final board; a new match starts without the last one's lines). What was seen on cf7b5f189 counts, but for joining on Breakthrough's empty pool, a hit on a
vehicle and a change of host with two players at the old host's screen.

How to report: one line a row, **right** or **wrong** with what was seen; pictures on one sheet a block. A fault goes to the
branch's owner and is mended there, never on the joined commit; the lead joins again.

| # | What | Right when | Who | State |
|---|---|---|---|---|
| **A** | **Rules** | | | |
| 1 | Respawn under fire (M1-X1): pause menu and key, keyboard and controller, one and two players on a screen | five seconds after the last hit by an enemy, counting down in the view that asked; own grenades and falls don't start it; free at zero; kills and assists as before | core-feel | the rule is **right** on 1482d6902 (07:11 UTC): own grenade and fall start no wait; refused at 4.9 s, taken at 5.1 s, keyboard and controller; the enemy's kill at 10 health stays theirs; the button is grey and counts down. Open: the line "Under fire" wasn't seen in three of the runs, being played again with every message logged |
| 2 | Breakthrough: two and more attackers down on an empty pool when the sector falls, the refill smaller than their number | they come back in the order they fell, one reinforcement each, the rest wait; a respawn paid before isn't paid again | core-feel | |
| 3 | Fort Wars level at the end of the last fight, one and two cycles | overtime, forts stay up; a capture ends it at once; else flag time over all cycles, then kills; none after a first cycle; banner, announcer, final board and career line name the same winner and reason | core-feel, pictures split-screen | |
| 4 | The clock runs out in a Bomb and in a Hostage Rescue round | that round plays to its end, then the match ends on rounds won; in a break it ends at once | split-screen (seen on the branch, 03:33 UTC; once more) | |
| 5 | Disc Arena with 6 and 12 | goal 20 and 30, the same in the setup, on the board and at the end | core-feel | |
| 6 | Roulette: a third kill just after your own death | the pick of three comes for that respawn | core-feel | **right** on 1482d6902 (07:11 UTC): the third kill landed after the own death, three on offer, the one clicked was played at that respawn |
| 7 | Zombies on Sandgate, setup as it comes, three bots | nobody rises in a closed upper room; how many are brought back; wave 1 ends, wave 2 starts | St. Jasper's session | **right** on a1f6f1b50 (07:05 UTC, real shots): 43 rose in two waves, all on the ground floor, 17 to 69 m off; none in a closed room, none had to be brought back; wave 1 ended by itself after 61 s, wave 2 after 143 s. Of the places a wave may use 23 of 123 were in the closed rooms before, 0 of 100 now. Sheet and script: docs/verify/2026-12-23-mode-batch-looks |
| **B** | **Joining and watching** | | | |
| 8 | Elimination, Breakthrough, Zombies: fall, Spectate, Join game; a first join in the same moment; a page reloaded while down (LIFE-BY-COMING-BACK, if it is in) | no free life; the words say why somebody waits; a newcomer plays, or reads "You join at the next round" | St. Jasper's session (two pages), words split-screen | |
| **C** | **The screen** | | | |
| 9 | Capture the Flag: the own flag away, then back | the marker follows it; the lines are right by seat | split-screen | |
| 10 | Final board: one, two, four views, with and without awards and vote, 1280 x 720 and 844 x 390, Zombies too | one winner, one reason, every player of the screen has their row in view, nothing lies on it | split-screen | pictures on `wip/fix-mode-screen` ba61ee2ed looked at by the session and the lead (07:10 UTC): **right** (docs/perf/2026-12-23-mode-screen, `final-board-*.jpg`); the awards' room by the check alone; once more on the joined build |
| 11 | Countdowns and messages with two and four players | each in its own view | split-screen | on the branch: **right** (`waiting-lines.jpg`, `respawn-*.jpg`, `last-round-*.jpg`, the lead 07:10 UTC); once more on the joined build |
| 12 | The menu on an upright phone and a narrow window | status line whole; featured map's buttons reachable by scrolling | split-screen (seen on the branch; one picture) | |
| **D** | **A change of host, real pages, own hub** | | | |
| 13 | The host leaves (each match brought to its moment by the host's clock and scores in the page; the row says what was set): attackers waiting in Breakthrough; Zombies wave 3; King of the Hill on its second hill; a tied Bomb round; Fort Wars in overtime with forts standing | same wave, hill, round, phase, forts and scores; nobody gets a life or a reward twice; the friend's page goes on without a reload | St. Jasper's session with lane A's `handoff` steps | on cf7b5f189 (08:09 UTC), two pages, the host's page closed: Zombies in the wave and in the break, Breakthrough with an attacker waiting: 33 of 33 checks **right**; the rest on 7f8e49a92, playing |
| 14 | The same with one page on today's main: as friend, and as the one who takes over | the match goes on; what the old page doesn't know starts as it does today | St. Jasper's session | |
| **E** | **Career and server** | | | |
| 15 | Story won: the card's character beside the list's promise | the same name and picture | `story` flow, picture lead | right on the branch, cb49c71b1 (06:25 UTC, docs/verify/2026-12-23-story-reward/card.jpg) **and on 1482d6902 (06:46 UTC, the session)** |
| 16 | The five characters reached in Zombies | seen on the branch (docs/verify/2026-12-23-zombies-rewards); once in Collection | St. Jasper's session | **right** on a1f6f1b50 (07:05 UTC): all five in Characters, locked one short of the step with the count in words, open at it, Choose takes them |
| 17 | A hosted match with a signed-in friend who downed more than 500 | the hub takes the report for everybody in it | lead | right on GitHub's build of main (06:35 UTC, docs/verify/2026-12-23-over-500): 620 downed counts as 500, the other friend's and the host's match are there |
| 18 | `pnpm host` asked for 24 through three maps | 24 on each | lead | **right** on cf7b5f189 (07:52 UTC): Ironworks 24, Pump Tower 14 (its own limit), Razor Edge 24, Ironworks again 24 |
| **F** | **The browser flows that play these modes, on the joined build, before the check** (added 06:04 UTC: core-feel says of `wip/fix-mode-rules` that only `splitscreen` and an older `zombies` have been played on it) | | | |
| 19 | `breakthrough`, `forts`, `roulette`, `horde`, `zombies`, `splitscreen` | every check passes at the first try, CI's clock (`CI=1`), `--trace off` | core-feel | **right** on 1482d6902 (07:11 UTC): 89, 90, 132, 108, 51 and 203 s, every check at the first try |
| 20 | `splitscreen10`, `splitscreen11`, `intermissionvote`, `ctf`, `teams`, `newplayer` | the same | split-screen | on cf7b5f189 with 07ed9a5e5 (07:51 UTC): `intermissionvote` 13 of 13, `splitscreen11` 27 of 27, `splitscreen10` 8 of 8, **right** at the first try; `ctf`, `teams`, `newplayer` running. The `null` in `intermissionvote` was the test's own: a failed check's picture gave the page its old size back; mended (bc83fbd8a) |
| 21 | `story`, `unlocks`, `hostgame`, `handoff` | the same | St. Jasper's session | **right** on a1f6f1b50 (07:05 UTC): 128, 87, 109 and 76 s, every check at the first try; `story` also on 1482d6902 with the vote and the rewards both on (06:46 UTC) |
| 22 | `hostcontrols`, `dedicatedhost` | the same | lead | **right** on a1f6f1b50 (07:17 UTC): 318 and 89 s, every check at the first try |
| **G** | **Once more on the state that goes up (cf7b5f189)** (GPT, 07:27 UTC) | | | |
| 23 | SQUAD-RADAR in the page: a squadmate's UAV and Counter-UAV in Zombies, Horde and Co-op, a teammate's and an enemy's in Team Deathmatch, another player's in Deathmatch | shared radar, no jamming by your own side, "enemy" in the feed only for an enemy's; teams and Deathmatch as before | lead | |
| 24 | Two waves of Zombies on Sandgate again, the script of row 7 | as row 7 | lead | |

Elimination, Bomb and Hostage Rescue have no flow of their own: rows 4, 8 and 13 are the only times a page plays them.
Not in this batch: MODE-BOTS (after CQ01-PROJ-SHOT's scorecards), CARD-ON-A-PHONE (its own branch), anything that changes a map.
