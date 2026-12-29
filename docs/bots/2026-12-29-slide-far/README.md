# How far ahead a bot looks for a mine before a slide: 6 m stays

29 December 2026, weapons session, the lead's order of 06:31 UTC. `SLIDE_FAR` (bots/brain.ts) 6 against 8 m, on ac6f3a0c8.
**Nothing is changed.** Proposed on 26 December for one case in 368 matches (Flatpack Depot, a slide that coasted about 7 m).

35 pairs of matches, the same seeds at 6 and at 8 m, 3 minutes each: **all 35 the same in every count** (kills, mines set
off, stuck, long stands, score). `slides.mts` also asks both distances at every look: they never answered differently.

| Matches a side | Looks | Refused | 6 and 8 m differ | Slides | Mines laid | Set off, own side / enemy | On a slide | Stuck |
|---|---|---|---|---|---|---|---|---|
| St. Jasper's CTF, 64 bots, Chaos, 4 | 266 | 0 | 0 | 130 | 77 | 0 / 9 | 0 | 411 |
| St. Jasper's TDM, 64 bots, Chaos, 4 | 393 | 2 | 0 | 174 | 45 | 0 / 2 | 0 | 421 |
| Flatpack Depot TDM, 16 bots, Chaos, 9 | 312 | 0 | 0 | 136 | 38 | 0 / 1 | 0 | 325 |
| St. Jasper's TDM, 64 bots, Standard, 1 | 132 | 0 | 0 | 62 | 0 | 0 / 0 | 0 | 176 |
| Everybody holds two Gravity Inverters (no map does that): | | | | | | | | |
| St. Jasper's CTF, 4 | 272 | 0 | 0 | 130 | 127 | 2 / 13 | 0 | 369 |
| St. Jasper's TDM, 4 | 410 | 0 | 0 | 187 | 101 | 0 / 9 | 0 | 517 |
| Flatpack Depot TDM, 9 | 276 | 2 | 0 | 115 | 187 | 4 / 6 | 0 | 367 |

- A mine killed nobody on either side (these mines lift; Proximity Mines, which kill, were not laid in any of these matches).
- Neither side captured a flag in the CTF matches, so their score says nothing; kills were the same.
- Tick time: the same but for the machine's noise (CTF 6.29 and 6.36 ms, TDM 6.02 and 6.15, three matches running at once).
- The switch works: with a mine straight ahead at 8 to 9.6 m a bot slides at 6 m and doesn't at 8 m (up to 7.6 m neither does,
  at 10 m both do).

So the case is real but too rare to show: 2061 looks, not one with a mine in those last two metres. No gain, left at 6.
