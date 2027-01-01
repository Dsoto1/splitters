# Harlan Pryce's open hallways, played by bots

26 December 2026. The map of `wip/dorm-floors-map` (a2b52deaae, content 8ac07411c) against main's map (content de9c985e4a38), both on that branch's code. 128 matches of five minutes with 32 bots, sides dealt per side: 16 seeds each of TDM, CTF and DM, and 16 fresh seeds of TDM, every seed on both maps. A "±" is the 95 % range of the difference between the two maps, seed by seed.

**Result: the open hallway is not a lane that one bot at an end rules. Nothing needs to be put in it.** Team matches do not change. Deathmatch gets longer shots along the hall, and the two starts in the ground-floor hall now see each other: the one thing worth a decision.

## What the change does to the hall

| | before | after |
|---|---|---|
| Seen of the 63 m hall from its west / east end | 34 m / 25 m | 61 m from both, every floor |
| Bots' way from end to end | 61.1 m, round the wall through the stair corner | 59.0 m, straight |
| Longest closed wall between two doorways | 3 m | 3 m |

## Matches

| | before | after | difference |
|---|---|---|---|
| Kills per match, TDM, 32 seeds | 127.9 | 132.9 | 5.0 ± 12.0 |
| Kills per match, CTF | 265.4 | 265.6 | 0.2 ± 9.1 |
| Kills per match, DM | 249.2 | 251.0 | 1.8 ± 8.2 |
| West's share of kills, TDM | 49.3 % | 50.6 % | 1.3 ± 2.1 |
| Captures per match, CTF | 0.38 | 0.31 | -0.06 ± 0.42 |
| Killed within 5 s of arriving, all modes | 1.48 % | 1.47 % | -0.01 ± 0.27 |
| Stuck moments per match, whole map | 78.6 | 77.7 | -0.9 ± 3.2 |

The first 16 TDM seeds alone showed 14.1 ± 12.9 more kills; the 16 fresh ones showed 4.1 ± 19.7 fewer. That is chance.

## Time in the building, by floor

Share of all bots' living time, all modes; in brackets the part in the hall.

| | before | after | difference |
|---|---|---|---|
| Ground floor | 4.40 % (1.33) | 4.28 % (1.50) | -0.12 ± 0.46 |
| Second floor | 1.00 % (0.17) | 1.12 % (0.26) | 0.13 ± 0.15 |
| Third floor | 0.41 % (0.22) | 0.41 % (0.21) | 0.00 ± 0.07 |

## Kills along the hall

Both killer and killed in the hall of the same floor.

| | before | after |
|---|---|---|
| TDM and CTF, 48 matches | 16 | 11 |
| of them over 20 m | 0 | 1 |
| DM, 16 matches | 55 | 65 |
| of them under 10 m / 10 to 20 m / over 20 m | 39 / 14 / 2 | 27 / 27 / 11 |
| Longest | 26 m | 40 m |
| Across the place of the old wall, all modes | 0 | 32 |
| Killer standing at an end of the hall, all modes | 12 | 9 |

In DM the number of kills there is the same within chance (0.6 ± 1.5 a match), but the distance grows.

**Who holds an end:** nobody. Stays of 5 s or more at an end: 4 before, 2 after, the longest 10 s, and no kill came from any of them. Bots do not camp by nature, so this says little about a person who wants to. What speaks against it for a person: a doorway to step into at most 3 m away, and an end that is itself seen from all 61 m.

## The new rooms

- **Bedrooms over the offices:** bots spent 13 s there in 64 matches (12 s before), none stuck. That is too little to prove anything, so the rooms were walked (below).
- **Lounge at the stair corner:** 51 s after, 1,511 s before. The old wall sent every bot through that corner; now they pass by in the hall. Stuck moments there: 13 before, 1 after (-105.6, 0, -71.1).
- **On foot**, in the small, standard and large body: 312 walks each between the hall's ends on all floors, the four bedrooms and three places in the lounge, all arrive. 60 bodies each wandering 40 s at random there, asked 600 times whether they could leave: always yes.

## The building's starts

Killed within 5 s of arriving, of all arrivals there:

| | before | after |
|---|---|---|
| `spawn_2898`, outside by the west end | 0 of 359 | 2 of 370 |
| `spawn_2902`, ground-floor hall, x -118.3 | 4 of 380 | 5 of 375 |
| `spawn_2903`, ground-floor hall, x -95 | 4 of 830 | 3 of 797 |
| The two hall starts, TDM and CTF only | 4 of 1,086 | 1 of 1,064 |
| The two hall starts, DM only | 4 of 124 | 7 of 108 |
| of them within 3 s, DM only | 0 | 5 |

The two hall starts are 23 m apart. The old wall stood between them; now they see each other, and each sees both ends. In team modes that does no harm. In DM the numbers are small and the total is within chance, but all 7 deaths after came from somebody in the hall (2 of 4 before), and 5 fell within 3 s. The opened hall is the likely cause.

## If something is wanted, in words only

- **For the hall:** nothing needed. Should a person's play say otherwise, a chest-high piece against one wall near x -104 (a boot bench with a notice board over it) gives cover half-way without dividing the hall, which the owner wants in one piece. Not a wall or a frame.
- **For the two starts:** furniture that only partly fills the hall would not reliably hide them from each other. Moving one, `spawn_2903`, into the nearest bedroom would. Starts stay where they are until the owner decides; it is a DM matter only.

## Not covered

Bots, not people; no pictures and no browser run here. The number of long stays on one square metre in the building is the same on both maps (83 before, 82 after).

Scripts, on `claude/cool-allen-ckicpb` beside this page: `scripts/dorm-matches.mts` (matches), `dorm-table.mjs` (table), `see.mts` (sight along the hall), `way.mts` (bots' way), and `walkers.mts` of the map's folder with `places-dorm-floors.json`.
