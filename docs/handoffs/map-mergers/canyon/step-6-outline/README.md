# The Canyon 5 with a drawn playable area (a trial copy, not a play file)

2 January 2027. **The file: [canyon-5-area.json](canyon-5-area.json)**, map format 84, name "The Canyon — Valley Road 5, drawn area", id `map_cny5area84x`. It opens only with the code of `wip/playable-area` (7d0ddfd270). Canyon 5 itself is unchanged and stays at format 83. Apart from the area, the map's rectangle and its name, nothing differs from Canyon 5. Made with MapMaker's own "playable area" command (`area.mts`).

![The line from above](plan.jpg)

## What is drawn
- **The outline:** 57 points, hard edge, shots pass. It runs 0.5 to 3.5 m inside the rock, all round the valley. All starts (27), flags (2), hills (3) and pickups (44) are inside.
- **The shelf:** 16 closed areas, the most the format allows, 654 points. They lie flush with the rock's edge from the ground up. The outline alone did not do it: behind the rock's edge a strip of the 9 m shelf stayed open, and each search found other jumps onto it.
- **The spur at (56, 74) stays**, with the small ledge behind it. From it none of the 16 starts at the two bases and no flag can be seen; the single starts at (46, 73) and (60, 48), 18 and 31 m away, can. 15 m of rock stands behind the ledge. The step on to the shelf at (75, 92) is shut. The other spurs stay too.

## Checked on this exact file
| | Canyon 5 | with the area |
| --- | --- | --- |
| Way-out finder: places | 103,033 | 57,786 |
| places not set off from | 638 | 0 |
| outside the map or the line | 0 | 0 |
| highest place | 46 m | 11.0 m (the watch tower) |
| places the game fetches a player back from | 1,168 | 6 (a crack at (-99, 104)) |
| Bots stuck, one match each: CTF, TDM, KOTH | 46, 29, 14 | 25, 36, 17 |

- The finder ran until nothing new was left: 21 minutes, 20 directions from each place (Canyon 5: 25 minutes, 12 directions, not finished). Finding nothing proves nothing for grapples, vehicles or blasts.
- **Where somebody meets the unseen wall:** of 1,149 m, ground goes on at the player's own height for 0.4 m down in the valley (two nooks) and for 49 m up at 8 m, where spurs meet the shelf. There one does see grass behind it: mostly round (-95, 103), (-112, 103) and (87, 91).
- **Lost ground:** 43 of the 55,766 low places of Canyon 5, all nooks under leaning rock.
- Looked at 36 places, standing and crouched, from the valley and from the spurs. [Four of them](along-the-line.jpg).
- **The far hills and loose rocks outside** stand a little differently: they are laid out from the map's rectangle, and that is now the outline's.
- **Not measured:** draws and frame times, shots through the line (the format's default), clicking through in the browser.

**The mossy wedges** at the rock corners are left as they are. There are four, the map is mirrored, and hiding them takes eight rocks moved by 70 cm, which closes sight lines.

## For the area tool: a closed area that begins in the air can be hung from
Case: a hard closed area from 7 m up over open ground (`hang.mts`, wip/playable-area 7d0ddfd270). A body falls past its side and holds forward and jump. Just under the lower edge the game counts it as standing; it jumps again, and after three seconds it is still at 7.9 m. Holding forward only, it stands for four ticks and falls. The same area from below the ground up: never.

In an earlier version of this copy, with areas from 7 m up round the whole valley, the finder hopped along the entire cliff in this way. Not tried: whether an ordinary block's lower edge does the same.
