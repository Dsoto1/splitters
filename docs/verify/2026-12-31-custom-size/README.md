# Custom size (CUSTOM-SIZE)

31 December 2026, lane A, helper 3. Built on `wip/fixes-20261226-campaign`, 7de7ad2ea2.

## What changed

- **Match Setup** (`match-setup.jpg`). "Recommended" and "Custom size" stand at the players' heading, and the heading says who plays: "16 players · 15 bots" instead of "16 slots". Recommended is lit while the size is the map's own, and pressed it brings that size back and nothing else. Custom size lights as soon as any other size is set; pressed, it goes to the count under it. Every control that was there still is.
- **MapMaker's Play Test ▾** (`play-test.jpg`). The same two. Recommended is what a test always was: the map's saved teams, or you and the bots picked. Custom size counts per team, or everyone in a mode without teams, up to what the device runs (64, a phone 16), and warns with Match Setup's own words. After one test it is Recommended again.
- Not changed: saved maps, a map's own size, Quick Play, modes, the device's limits. Nothing new in the map file.

**Tried in a browser:** mouse, touch at two phone sizes, a pretend controller in Match Setup (it reaches both buttons and the counts). On Iron Maw (saved 16v16) a test at 24 per team had 48 players, one at 5 had 10, the next one 32 again, and the map was the same to the letter. Not tried: a real phone or controller, a controller on the Play Test menu (MapMaker's top bar can't be reached with one; only its New map window takes one; keys and touch do), hosting online at a size of one's own.

**To know:** Recommended in a Play Test isn't held to a phone's 16, as before: a map saved at 16v16 starts 32 there.

## 6v6, 16v16 and 32v32 on Concrete Annex

Team Deathmatch without a browser, three matches of 4 minutes each, normal bots. The map's own size is 6v6, with 28 spawn points. `sizes.mts.txt` makes the numbers.

| | 6v6 | 16v16 | 32v32 |
|---|---|---|---|
| Starts, first and later | 279 | 835 | 1,651 |
| Two starting in one another (under 0.7 m) | 0 | 0 | 0 |
| Closest two at a start | 1.40 m | 0.87 m | 0.81 m |
| Half of the starts have somebody within | 7.5 m | 1.4 m | 1.4 m |
| An enemy within 8 m at a start | 5 (1.8%) | 17 (2.0%) | 27 (1.6%) |
| First death after | 4.9 to 12.3 s | 3.9 to 7.3 s | 3.4 to 7.2 s |
| Deaths within 3 s of a start | 0 of 248 | 1 of 747 | 1 of 1,471 |
| Within 5 s | 12 (4.8%) | 26 (3.5%) | 32 (2.2%) |
| The same character twice | 0 | 0 | 0 |
| Held up beside a teammate | 0.1% of the time | 0.4% | 1.3% |
| of it on stairs | 0.0% | 0.2% | 0.7% |
| The match's own work a tick, mean / slowest 1% | 0.7 / 2.4 ms | 1.8 / 3.9 ms | 3.1 / 6.0 ms |

"Held up": a bot that moved less than 60 cm in 3 seconds, wasn't hurt meanwhile and had a teammate within 1.4 m, from half a minute into the match on. A bot that waits on purpose beside another counts too, so it is a ceiling.

**In short:** larger sizes start cleanly on this small map and nobody dies at the start more often. What grows is the crowd: at 32v32 bots wait ten times as long beside each other as at 6v6, more than half of it on the stairs near (39, 4, 45). The tick stays far under its 16.7 ms on this machine; frames are lane B's to measure.
