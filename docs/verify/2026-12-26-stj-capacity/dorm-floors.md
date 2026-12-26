# Harlan Pryce's open dorm floors, measured (26 December 2026)

Lane A's `wip/dorm-floors-map` a2b52deaa: three choices of the building's middle (the hall open from end to end, cadets' rooms in place of the chart room and the study, a
lounge by the ground floor's stair). Both columns are the **same build**, once with main's map, once with the three steps, so the difference is the steps alone.

**They cost nothing that shows.**

| | Low, before | Low, new | High, before | High, new |
|---|---|---|---|---|
| Draws a picture, the campus's 47 places | 219.1 | 219.1 | 327.5 | 327.5 |
| Dearest of them | 395 | 395 | 537 | 537 |
| Draws a picture, nine more in the building | 251.4 | 251.4 | 379.4 | 379.4 |
| Triangles, any single place | | at most +0.2 % | | at most +0.2 % |
| Hallway from the west, ground / second / top floor, draws | 337 / 337 / 334 | the same | 485 / 478 / 471 | the same |
| Page's own time there, ms a picture | 5.3 / 5.2 / 5.2 | 5.4 / 5.2 / 5.3 | 11.4 / 10.5 / 12.7 | 10.0 / 11.5 / 10.6 |
| Walk from end to end, ms a picture | 7.1 / 6.3 / 6.2 | 6.8 / 6.4 / 6.2 | 13.3 / 11.9 / 10.5 | 11.8 / 11.4 / 11.4 |
| Longest picture of the walk, ms | 11.3 / 10.3 / 9.8 | 14.0 / 11.6 / 10.3 | 23.0 / 20.1 / 18.3 | 22.5 / 20.3 / 20.9 |

Why the draws don't move: on this map nothing is left out for standing behind a wall, so the shut doors hid the far half of the hall from the eye and not from the count.
Looking east from the west end takes in the whole campus behind the walls, looking west little of it (128 draws on Low, about 210 on High).

**Times:** four loads each way in turns, on this container's processor, the browser's draw calls empty. They go both ways and lie within what two loads of the same map differ by.
Really drawn, by software, a picture took 493 to 640 ms on Low and 2.3 to 2.6 s on High, also both ways, with single loads far off. No phone and no graphics chip has run it.

## Looked at

![Before and now on High](dorm-floors-high.jpg)

![Before and now on Low](dorm-floors-low.jpg)

Every hallway from both ends, a new room on each upper floor and the lounge, High and Low. The halls are open to the far end on all three floors; the lounge stands clear of the stair
and of the hall. What isn't so good:

- **The new rooms are darker than the offices were.** The offices' two ceiling lamps go with them and the rooms get none; on the top floor the wall by the washbasin is dark grey.
- The wall between the lounge and the hall is in the shade too, on High more than on Low.
- Thin white dashes along the front of the armchair's cushion, as lane A's page says; older than this change.

Not measured here: matches with bots on the changed map, the night's 64 players. The course and the tower aren't in it yet; the last count comes on main, with all of it.
