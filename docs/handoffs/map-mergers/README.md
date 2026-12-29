# Five map mergers for Lane B

Owner direction · 29 December 2026 · [Source revision](https://github.com/Dsoto1/splitters/commit/59781be18561f9635dfa9acd92ac793d1a2423d9)

Start with [The Annex — Pump Works](the-annex.json). Open this file as a separate map in MapMaker. Its parent is Pump Tower and its ID is `map_2lui4no88l`. The four other maps have concept boards and build briefs. All six images are art references. The owner opened these five builds only. Keep the original maps, their access rules and the live list intact.

## The Annex

[Open shaft reference](boards/annex-shaft.png) · [West hangar and service route reference](boards/annex-hangar.png)

![The target view across the shaft](boards/annex-shaft.png)

Keep the height difference players remember from [Pump Tower](../../../maps/pump_tower.json) and the room to maneuver in [Concrete Annex](../../../maps/concrete_annex.json). Players who cut across the bridge should know they are taking a risk. Players who take the longer route should have somewhere to break sight both uphill and downhill.

| Area | In the editable draft | Next comparison in the engine |
|---|---|---|
| Shaft | Five levels. Six Embers starts on the warm pump floor and six Tide starts on the blue control level, 16 m apart vertically. The central floor and midlevel span stay clear. | Look up from the pump floor and down from control. Check both spawn groups for direct fire and make sure no position controls both climbs. Keep the center bare. |
| Flanks | Two double-height halls with concrete piers, overhead hoists, cable reels and pump returns. Sheltered lower entrances, upper half-walls and two outer stair routes. | Check the whole climb in each direction, including headroom and the view past each landing. Compare the scale, red pipework and light pools to the hangar board. |
| Underfloor | Two connected lit tunnel sections under the shaft approach. | Walk the route end to end, check bot traversal and compare travel time with the exposed crossing. |

![West hangar target](boards/annex-hangar.png)

## Four reusable MapMaker pieces

Import the individual set piece files into the editor library for use in other maps. The Annex contains the placed parts so the whole assembly can be adjusted in its room. Use the files below to place fresh copies with their options intact.

| File | Use | Option |
|---|---|---|
| [Flanged pump return](pieces/works_return.setpiece.json) | A steel base, riser, boxed red bend and two collars. No explosive valve. | Switch the straight extension off in a shallow bay. |
| [Runway crane](pieces/works_hoist.setpiece.json) | Position above two piers in a double-height hall. The hook hangs 3.8 m above the base plane. | Hide the trolley and hook for a plain beam. |
| [Sheltered doorway](pieces/works_canopy.setpiece.json) | A concrete overhang, striped edge and end pier protect an exposed entrance. Rotate it to face the approach. | Remove the short wing wall for more clearance. |
| [Gallery half-wall](pieces/works_screen.setpiece.json) | A low concrete screen with a steel cap gives the high side partial cover. | Remove the blue identification plate to reuse it elsewhere. |

**Remaining visual work.** The boxed bend approximates the curved elbow on the board. Check the [factory refresh](https://github.com/Dsoto1/splitters/blob/2eaa411c248de9b4b5b1dcb47292ba6275e0d20f/HANDOFF.md#L954) first. If the smooth bend is still missing, match the pipe diameter and flange at both ends with a rotatable, tintable, nonexplosive fitting. Use existing markings for the large floor numbers wherever possible. Keep collision clear at the doors. Check each new part on a second map before adopting it across the set.

**Checks on this handoff.** The current shared MapMaker editor exported format 82 with 120 authored tiles, two tunnel instances and 237 entities. Loading for editing and for play data returned zero issues. Reopening and exporting the editor copy reproduced the file byte for byte. All four files passed the set piece parser and definition checks. A separate scratch document retained the placed copies, rotations and disabled options after saving. No match, render or frame-time checks were run. Lane B should capture matching camera angles, swap teams to compare first contact and early deaths, and compare frame time, draw calls and memory against the originals.

## Four companion builds

| Board | Source maps | Keep this distinction |
|---|---|---|
| [The Cul-de-sac](boards/cul-de-sac.png) | [Atomic Court](../../../maps/atomic_court.json) + [Maple Court](../../../maps/maple_court.json) | One self-contained asphalt circle framed by contrasting furnished homes. No incoming road, side street or road stub. Gates and backyards make the alternate circuit. Keep the truck, pool and tree house legible. |
| [Canyon](boards/canyon.png) | [Rockfall Canyon](../../../maps/canyon.json) + [Coldwater Gulch](../../../maps/coldwater_gulch.json) | A wide, grassy valley between sunlit cliffs, with two readable bases. Give vehicles turning room and a continuous loop. Let infantry cross through sheltered ruins. This stays outside Story. |
| [Void Decks](boards/void-decks.png) | [Grid Rings](../../../maps/grid_rings.json) + [Void Yard](../../../maps/void_yard.json) | Add more bank walls and launchpads than the board shows. Aim one aerial rebound around cover and a two-wall shot across the gap. Give defenders room to dodge and leave open edges for knock-offs. Preserve Disc Arena access and the paired Ricochet unlock. |
| [Gothic manor](boards/gothic-manor.png) | [Hollowmere Manor](../../../maps/hollowmere_manor.json) + [Ravenscroft Hall](../../../maps/ravenscroft_hall.json) | Use a candlelit two-storey library as the landmark. Build the sliding bookcase, lever traps and falling floors from editable pieces. Keep an escape route usable with the traps sprung. |

Use one writer per map. Reuse the palette and inspector first. Compare actual views with each board before filling gaps. Give any missing part a reusable editor control and a second use outside the map. Keep source IDs, map format and publishing decisions separate from the drafts.
