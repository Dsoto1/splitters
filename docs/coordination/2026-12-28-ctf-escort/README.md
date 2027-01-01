# CTF-ESCORT: escort and recovery with both flags away (28 December 2026)

Branch `wip/ctf-escort` off main c9fde31ca. What the bots do now: docs/BOTS.md, "Escort and recovery". Bots only, normal
difficulty, matches without a score limit; the same seeds in both columns. "Before" is this branch with the parts off
(`--parts=0`); on St. Jasper's it gives the same takes, captures, returns, drops and kills as main itself.

![From above, before and after](from-above.png)

The pictures are not picked: ten seconds after both flags are away, the first time that lasts so long in seeds 1, 3, 5.

## St. Jasper's, 32 v 32, 6 seeds of 20 minutes

| | Before | After |
|---|---|---|
| Both flags carried: largest crowd (a side's bots within 10 m of one of them) | 14.8 | **7.1** |
| Nearest teammate, within 40 m of the carrier | 3.3 m | **5.7 m** |
| Ahead / beside / behind the carrier, within 40 m | 2.0 / 1.8 / 15.6 | **4.5 / 4.4 / 8.4** |
| Two crowds of 6 or more meeting | 2 | 1 |
| Takes | 192 | 179 |
| Captures | 23 | **27** |
| by match (side 1 : side 2), seeds 1 to 6 | 1:2 2:2 1:5 1:5 1:1 1:1 | 1:4 2:2 1:2 2:3 3:1 2:4 |
| Returns / drops / kills | 90 / 166 / 14,450 | 78 / 150 / 14,681 |
| Longest time with both flags away | 22 s | 24 s |
| Bots, ms a tick: mean / 95 % under | 1.58 / 3.1 | 1.48 / 2.8 |
| Whole tick, ms: mean / 95 % under; over 50 ms in 2 h | 4.13 / 6.8; 2 | 3.87 / 6.1; 1 |
| Route searches a second | 68 | 62 |

Processor times are server simulation only, on a loaded 4-core machine; no frame times were measured (the drawing isn't
touched). The differences in time are within what two runs differ by: read them as "no worse".

## Both carriers home, waiting (staged)

Among bots alone no carrier got home while its own flag was carried in the two hours above, so this is staged: every two
minutes each flag goes to an attacker near its own base. 6 seeds of 12 minutes.

| | Before | After |
|---|---|---|
| Two crowds meeting | 45 | **4** |
| Largest crowd | 9.6 | 5.2 |
| Time with both flags away, a match | 343 s | 353 s |
| Longest | 153 s | 205 s |
| Takes / returns / captures | 164 / 67 / 35 | 117 / 50 / **27** |
| Captures by match, seeds 1 to 6 | 0:7 0:4 1:6 2:3 2:3 1:6 | 3:2 1:3 3:3 1:2 3:2 1:3 |

**The one number that went down:** in this stand-off fewer captures, 35 to 27. Everybody rushing the thief at once does get
the flag back a little oftener. The first version, which kept half of each side at home for good, stood off for up to 421 s;
so more go the longer the carrier waits.

## Other maps and sizes

| Map, a side, matches | Takes | Captures | Returns | Largest crowd | Crowds met | Bots ms, 95 % |
|---|---|---|---|---|---|---|
| Capitol Mall, 16, 6 x 15 min | 40 → 65 | 11 → 11 | 19 → 35 | 5.1 → 4.1 | 0 → 0 | 2.4 → 2.0 |
| Sunken Kingdom, 16, 6 x 15 min | 250 → 235 | 27 → 23 | 133 → 135 | 5.9 → 4.6 | 3 → 1 | 1.4 → 1.5 |
| Diamond Park, 12, 6 x 15 min | 383 → 380 | 52 → 52 | 201 → 250 | 5.1 → 4.4 | 6 → 2 | 1.0 → 1.0 |
| Bunker Cross, 8, 3 x 10 min | 57 → 60 | 19 → 25 | 23 → 29 | 3.2 → 3.1 | 0 → 0 | 0.7 → 0.7 |
| Bunker Cross, 4, 3 x 10 min | 36 → 36 | 20 → 20 | 14 → 14 | same | 0 → 0 | same |

Captures over all the natural matches together: 152 before, 158 after; by map they go either way by a few, which six
matches can't tell from chance. Longest time with both flags away: Bunker Cross 8 v 8 165 → 10 s, Diamond Park 13 → 54 s.

**4 v 4** is the same in every count above. **Fort Wars** (Bunker Cross and Diamond Park, 12 v 12, ten minutes): every
bot's place and health, twice a second, the same as on main c9fde31ca.

## Not measured

- A match with people in it: only unit tests (a person carrying gets guards; a person is never given a part).
- Fireteams with the parts on: its members take a part each and catch up with their leader when far behind, as before.
- Balance by map: later, as agreed.

`tools/bots/ctfEscort.ts st_johns --size=32 --seeds=1,2 --minutes=20 [--parts=0] [--stage]`, `--table <file>`.
