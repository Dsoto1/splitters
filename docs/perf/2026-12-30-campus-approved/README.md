# The approved campus items: draws, the flicker check, two short matches

30 December 2026. `main` 36eabf2471 against `wip/stj-approved-20261230` with that main merged in: Harlan Pryce's left-turning stair, Aldergrove Hall's buff limestone and north arch, the refectory's banners, the dusk glass.

**In short: nothing got dearer worth naming, the dusk passes the flicker check, bots play the map as before.**

## Draws and triangles

Eight places, four directions each, the mean of the four; main → branch. Counted in the browser, not timed.

| Place | High: draws | triangles, thousand | Low: draws | triangles, thousand |
|---|--:|--:|--:|--:|
| Aldergrove, front | 228 → 228 | 1815 → 1799 | 186 → 186 | 1040 → 1039 |
| Aldergrove, long wing | 221 → 221 | 1517 → 1517 | 195 → 195 | 1036 → 1035 |
| Aldergrove, lobby | 224 → 226 | 1759 → 1780 | 188 → 189 | 1061 → 1062 |
| Aldergrove, hall by the arch | 203 → 203 | 1732 → 1733 | 170 → 170 | 1008 → 1008 |
| Aldergrove, before the arch | 211 → 203 | 1596 → 1430 | 178 → 179 | 953 → 955 |
| Harlan Pryce, the stair | 195 → 196 | 1662 → 1668 | 161 → 162 | 1016 → 1020 |
| Refectory | 210 → 209 | 1737 → 1735 | 176 → 177 | 1179 → 1180 |
| Banner lamps | 179 → 179 | 946 → 945 | 159 → 160 | 642 → 643 |

One pass each. The drop before the arch on High is not a saving of these changes: nothing in them takes that much away, and it wasn't measured a second time.

## Flicker

`E2E_ONLY=flashing11`: passed. Dusk with its lamps, Reduce flashing on: 0 flashes a second, at most 1 change; off: 0 and 0.

## Matches

Player Bots, 24, five minutes each (`tools/bots/modes.ts`): Capture the Flag 1:0, 33 kills a minute, 6 flags taken, 1 brought home; Team Deathmatch 36:50, 17 kills a minute. One match each: enough to see that it plays, not to compare. No one died within 3 s of a start.
