# Do bots live upstairs? A short recount (STJ-ACCESS)

26 December 2026, campus session, for lane B's lead. Asked: do bots use St. Jasper's third floors and roofs more since the dorm halls were opened, and why does nobody go where nobody goes?

**Three maps:** *before* the campus round (`0a1c9dbe3`), *today* (`f2f110fb50`, dorm halls open, drill course, red tower) and the *finished* copy (all fourteen landings).
**54 matches:** the same six seeds a mode on each map, 32 bots, five minutes, Team Deathmatch, Capture the Flag and King of the Hill.

## The table

Share of everybody's time on foot, in per cent.

| | Deathmatch: before | today | finished | Flag: before | today | finished | Hill: before | today | finished |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Ground floors and cellars | 16.2 | 19.1 | 19.1 | 3.5 | 4.0 | **7.2** ¹ | 2.9 | 3.1 | 3.3 |
| Second floors of the halls | 7.0 | 4.9 ² | 6.9 | 0.2 | 0.0 | 0.2 | 0.0 | 0.0 | 0.0 |
| **Third floors and higher** | **2.7** | **2.1** | **2.6** | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| **Roofs of the halls** | **0.2** | **0.2** | **0.0** | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| Gym and pool, upstairs | 0.1 | 0.5 | 0.8 | 0.0 | 0.1 | **1.6** ¹ | 0.0 | 0.0 | 0.0 |
| *By building, all floors:* | | | | | | | | | |
| Harlan Pryce (dorm halls) | 4.9 | 5.3 | 7.2 | 0.7 | 0.9 | 1.1 | 1.0 | 1.2 | 1.4 |
| Brennock | 2.6 | 2.6 | 6.0 | 0.2 | 0.2 | 0.1 | 0.2 | 0.2 | 0.1 |
| Wexcombe | 4.5 | 3.9 | 2.7 | 0.0 | 0.1 | 0.0 | 0.1 | 0.1 | 0.0 |
| DeVarne | 4.7 | 3.7 | 2.3 | 0.7 | 0.7 | 0.6 | 0.4 | 0.1 | 0.2 |
| Aldergrove | 3.8 | 5.2 | 4.7 | 1.0 | 0.8 | 1.2 | 0.2 | 0.1 | 0.5 |
| Lantern Hall | 2.2 | 2.2 | 1.1 | 0.9 | 1.0 | 1.3 | 1.0 | 1.3 | 1.1 |
| Clock tower and skyway | 1.1 | 1.0 | 1.6 | 0.0 | 0.1 | 0.0 | 0.2 | 0.1 | 0.1 |
| Chapel | 1.2 | 1.1 | 1.8 | 0.2 | 0.1 | 0.1 | 0.0 | 0.0 | 0.0 |
| Gym | 0.5 | 1.0 | 1.3 | 0.1 | 0.2 | 4.0 | 0.0 | 0.0 | 0.0 |
| Pool | 0.8 | 0.8 | 0.7 | 0.0 | 0.1 | 0.5 | 0.0 | 0.0 | 0.0 |

¹ The clear change: the finished copy has a flag in the gym (its whole building +4.0 ± 0.7, upstairs +1.6 ± 0.5, ground floors and cellars +3.7 ± 1.5).
² −2.1 ± 1.6, but the finished copy, with the same open halls, shows none (−0.1 ± 2.2).

Each number was compared with *before*, seed by seed: 102 comparisons, of which some five leave out zero by chance alone. Besides ¹ and ² these do, all small and none repeated on fresh seeds, so hints and not findings: in Deathmatch the gym
and pool upstairs (today +0.4 ± 0.35, finished +0.7 ± 0.6), and on the finished copy the gym (+0.8 ± 0.6), Brennock (+3.4 ± 2.8) and DeVarne (−2.4 ± 2.3); in King of the Hill, there too, Aldergrove (+0.4 ± 0.3), Brennock (−0.2 ± 0.1) and
the clock tower with the skyway (−0.12 ± 0.11). **Third floors and roofs: no difference anywhere.**

## Rooms

| | before | today | finished |
|---|---:|---:|---:|
| Rooms, each floor by itself | 297 | 302 | 315 |
| a bot was in, in 18 matches | 109 | 113 | 122 |
| **open, and nobody came** | **143** | **144** | **138** |
| no way in | 45 | 45 | 55 |

- **No way in,** today: 28 cadets' rooms and 5 offices whose doors are shut on purpose, and 12 nooks of 4 to 35 m². The finished copy has ten more nooks (4 to 11 m²), no room.
- **Open, and nobody came,** today: 43 in Harlan Pryce, 33 in Wexcombe, 19 in DeVarne, 13 in Aldergrove, 10 in Brennock, 26 elsewhere. Every one has a way in from a start on the bots' own floor. Most are cadets' rooms of 18 m²: one door,
  nothing in them a bot looks for.

## In three sentences

1. Opening the dorm halls did not bring bots upstairs: third floors get 2 to 3 % of the time in Team Deathmatch and as good as none in the flag and hill modes, on all three maps, and the roofs nearly nothing.
2. For the 144 rooms nobody entered it is never a missing way; what is missing is a reason to go, and the one place that clearly gained is the one that got a reason, the gym with its flag.
3. So more stairs would change nothing; what worked on a copy on 25 December was look-outs ([7.5 % of the time on third floors and roofs in Team Deathmatch](../2026-12-25-upper-floors/README.md)), and those wait with flags and hills until the layout has settled.

A room here is indoor floor of 4 m² or more, cut from the next where it narrows to a doorway; a very small or very open room can be counted with its neighbour. Bots only.
Scripts: `scripts/access-where.mts` (one match), `scripts/access-rooms.mts` (the rooms), `scripts/access-table.py <folder>` (the table).
