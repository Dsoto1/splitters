# BOT-AIRSTRIKE-LATE: why bots held an airstrike, and the mend

31 December 2026. `bot-airstrike.patch`, one commit on `wip/lane-b-play-next-20261231` 6d6ff81bf1. Files: `brain.ts` (one line in
`considerGrenade`, one new method, one constant), a test file, `docs/BOTS.md`, CHANGELOG. DOOR-TICKS' one `export` is elsewhere in the file.

## The cause

A bot keeps its last grenade for when an enemy in sight has it pinned behind cover (`grenadeWorthIt`). An airstrike is always
one, so always "the last". Each time a bot holding one thought about throwing (old rule, 12 ordinary matches):

| What stood in the way | Share |
|---|---|
| It saw an enemy, but wasn't hiding behind cover | 40 % |
| No enemy in sight and no spot known | 33 % |
| Last seen too far off | 11 % |
| Hiding, but the enemy out of range | 6 % |
| A good spot in range, kept as "the last one" | 5 % |
| Hiding, in range, the dice said no | 2 % |

The rest is waiting after a throw or a refused one.

## The mend

An airstrike has a rule of its own (`considerAirstrike`): called on an enemy in sight, or seen within 5 s, who is 12 to 23 m off. The marker
lies at most 14 m out (about as far as the flare carries) and the line of bombs reaches on to them. Refused:
under a roof, where a bomb would fall by a teammate (friendly fire on or off), or where the nearest would fall on the thrower. The flare and the
"Airstrike inbound!" line are unchanged.

The thrower then backs off while the flare burns. Without that it walked on into its own bombs: 0.31 hits on itself per strike, against
0 in the same 8 matches with it. Aiming at places where shots were only heard was tried and brought nothing, so it is not in.

## Numbers

Bots only, Team Deathmatch, 15 bots, sandgate, twin_spires, fernwood_moon and cinder_foundry, the same maps and seeds before and after.

**Airstrike after 3 kills in a row** (only for measuring, no other streak rewards; 4 minutes a match): enough strikes to count.

| | Classes, before | Classes, after | Ordinary, before | Ordinary, after | Classes, friendly fire on, before | after |
|---|---|---|---|---|---|---|
| Matches | 12 | 12 | 12 | 12 | 8 | 8 |
| Earned | 98 | 102 | 107 | 101 | 53 | 59 |
| Thrown | 13 (13 %) | 46 (45 %) | 9 (8 %) | 37 (37 %) | 8 (15 %) | 29 (49 %) |
| Fell with it in hand | 73 | 46 | 90 | 53 | 39 | 26 |
| Seconds held, all / per airstrike | 2,410 / 25 | 2,147 / 21 | 1,544 / 14 | 1,522 / 15 | 853 / 16 | 715 / 12 |
| Wait of those thrown, middle one | 12.6 s | 5.0 s | 15.1 s | 5.8 s | 17.9 s | 5.5 s |
| Enemies hit per strike | 0.85 | 0.76 | 0.33 | 0.76 | 0.62 | 0.55 |
| Own side in a blast, per strike | 0.38 | 0.26 | 0.11 | 0.24 | 0.75 | 0.34 |
| Thrower hit, per strike | 0.08 | 0.11 | 0.22 | 0 | 0.25 | 0.07 |
| Kills per strike | 0.23 | 0.26 | 0.11 | 0.38 | 0.38 | 0.34 |
| Kills per match, everything | 86.1 | 80.8 | 97.5 | 95.8 | 86.5 | 89.6 |

**As the game is, after 9 kills in a row** (8 minutes a match, 8 matches each): too few strikes to say how well they hit.

| | Classes, before | Classes, after | Ordinary, before | Ordinary, after |
|---|---|---|---|---|
| Earned / thrown | 7 / 2 | 5 / 4 | 6 / 1 | 8 / 4 |
| Seconds held, all | 206 | 94 | 253 | 263 |
| Kills per match | 173.0 | 173.8 | 210.8 | 210.9 |

## How to read them

- **Three to five times as many of the airstrikes earned are used.** That is what the mend does.
- **Seconds held per airstrike hardly fall.** Those thrown go sooner, but the others are still held until the bot falls. For most of that time it knows of no
  enemy (about 40 %), or they are over 23 m off (40 % in ordinary matches), farther than the flare can reach. Bots don't go looking for a place to use one; that would be
  a new behaviour.
- **Kills per match: no clear change.** After 3 kills the difference is -5.2 a match (give or take 3.2) in Classes and -1.8 (3.2) in
  ordinary; after 9 it is +0.4 (0.8).
- **Own side:** none is aimed near a teammate, but the bombs come down over 3 s after the throw and some walk in. With friendly fire off that does them no
  harm. The figures before the mend rest on 8 to 13 strikes each, so per strike they are rough.
- **The thrower** is still hit now and then in Classes (5 of 46 strikes): it goes back in before the last bomb.

Tests: `botAirstrike.test.ts`, five cases (called within 2 s of seeing an enemy 16 m off, hits them and not itself; kept when too near, too
far, by a teammate, under a roof). The first fails with the old rule. The 15 test files that have to do with throws and streaks: 176 passed, 2 skipped. The
whole set of 88 bot test files was not finished: stopped after 9.5 minutes, no result. No browser, as nothing drawn changed.

`strike.ts.txt` is the measuring script; the switch it uses for the old rule is not in the patch.
