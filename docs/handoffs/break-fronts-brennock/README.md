# BREAK-FRONTS: three breakable fronts on Brennock Hall, for the timings

2 January 2027, on main 3960de3c44. Three north classroom walls of Brennock on St. Jasper's break by blasts and are whole again next round. Counted from the clock tower: bay 1 on the ground floor, bay 2 on the top floor, bay 4 on the middle floor.

| File | What it is |
| --- | --- |
| [st-jaspers-269-break-fronts.json](st-jaspers-269-break-fronts.json) | main's map (revision 269) with the three fronts: **the copy for the timings** |
| [st-jaspers-277-break-fronts.json](st-jaspers-277-break-fronts.json) | the same steps on lane A's newer save (revision 277, 4773e20445) |
| [steps-break-fronts-brennock.json](steps-break-fronts-brennock.json) | the three steps, for `tools/maps/apply-steps.ts` (word for word lane A's trial list of 31 December) |
| [check.mts](check.mts) | the check below: original, copy; run with tsx from `packages/server` |

Nothing else differs: in either map the three set pieces gain one mark each and no entity changes. The 277 copy keeps all of lane A's edits. Neither copy goes to main from here.

## Pictures (left whole, then open)
Looked at on High and Low: [outside, High](outside-high.jpg), [inside, High](inside-high.jpg), [outside, Low](outside-low.jpg), [inside, Low](inside-low.jpg).

The rooms behind are finished: floor, ceiling, walls and furniture go up to the hole, nothing hangs in it and nothing floats. Windows, frames and sills go with the wall. Buttresses and the pennants on the wall above the top hole stay.

## Checked, on both copies unless it says otherwise
| | |
| --- | --- |
| Whole at the start | 13,560 rays at the three walls, from both sides: all as on the original |
| Each by itself | five blasts of 100 open it, from outside or inside; the other two stand; nothing beside or above the bay changes |
| Gunfire | 5,000 damage: each wall stands |
| Next round | all three walls and their 12 panes are back, every ray as at the start |
| Guest, and a guest who joins late | every ray as the host's, with the walls whole, broken and after the reset. Two physics worlds fed by the match's own state, not two browser pages |
| Bots (269) | ten bots, 40 s, same start: the same places each second as on the original. They don't use the holes |
| Limits | 3 of 64 breakable walls; solid and drawn boxes, entities and map warnings as before |

**Walking out (269), three body sizes, every 20 cm across the bay.** Ground floor: free over the whole hole (on the way in tried every 60 cm). Upstairs there are free places for every size, but not everywhere. The front desks stand close to the wall; whoever steps up onto one meets the jagged edge with their head. The largest body, jumping, gets out only at some places. I found no radiator in these rooms; the trial's "radiator" is probably these desks.

## Draws (269, 1600 x 900)
| Draws | original | marked, whole | all three open |
| --- | --- | --- | --- |
| Low: lawn, top room, from afar | 87, 178, 110 | 91, 181, 114 | 90, 181, 114 |
| Medium | 98, 176, 122 | 101, 180, 125 | 101, 179, 126 |
| High | 99, 175, 128 | 103, 178, 132 | 105, 181, 133 |

Three or four draws more while whole; triangles the same but for about a hundred.

The chapel's low arched bay stays as it is: [why](CHAPEL_BAY.md).

## Left for others
- **Timings** (perf): intact against marked, Low, Medium, High, one and two players.
- **The first break on High.** Lane A's small shadow fix (`first-break-shadow.patch` in its trial, perf measured 719 to 242 ms) is not on main 3960de3c44. Measured without it, the first break will look slow.
- Not tried here: two real pages against each other, sounds, a full match with people, other times of day.
