# COI01-FEEL: the three replacement maps under the feet

Core-feel session, 26 December 2026. Main 3a606c4e2, the files of `wip/gpt-jade-empire-handoff` 00bf181e1, laid into their slots in memory only. No map file was changed. Ids, numbers and coordinates only: the maps are private.

**Nothing stops a player on any of the three, and nothing I saw stands against publishing them.** Three things are worth changing in the map files (six fields on four ladders, two on two ziplines) and three in the game's own code.

## What to change in the map files

| map | where | what happens | how bad | mend, tried on a copy in memory |
|---|---|---|---|---|
| `jungle_steps` | ladders (±12.18, 0, -29.35) | The ground lies 0.22 to 0.66 m under their foot. Walking straight in, 1 of 5 tries climbs; jumping in, 5 of 5. All sizes. | Looks broken; nobody is trapped. | Foot at y -0.5, height 8.5, on both: 5 of 5 walk up, and down again, all sizes. |
| `vinefall_sanctum` | ladders (±24, -4, -2.3) | Something up to 0.6 m high begins 0.3 m in front of the rungs. A large body (1.18) stops 0.79 m out, a ladder takes feet up to 0.75 m out: 0 of 3. | Large bodies only; the other two ladders and the ends of the channel work. | z -2.15 on both: all sizes go up and down. |
| `vinefall_sanctum` | both ziplines, 6.5 to 7 m along: (-24.3, 4.9, 20.5), (24.3, 4.9, -20.5) | A large body's feet meet an edge and it is knocked off after half a second. | Large bodies only. | **Height 4.3** on both: all sizes get on from the floor (25 of 35 places, as today) and ride to the end. **Not 4.5**, my first number: from there nobody reaches the line without a jump. |

## Ours (code)

1. **STEP-HOP: leaning on a wall at the foot of a stair makes the body hop.** Where a wall stands about a body's width from a lowest tread, the body steps up by 0.18 m, finds no footing, falls back and steps up again, several times a second. The camera's step ease only takes rises that stay on the ground, so the view jumps with it.
   - Longest stretch: `step_temple` (27.6, 0.2, 17.5) and (-27.6, 0.2, -17.3), up to 14 hops in 2 s. At one spot there it goes on while standing still.
   - Fastest: `vinefall_sanctum` (-11.6, 2.2, -11.4) and (11.6, 2.4, 10.2), 38 and 54 hops in 2 s, up to 0.19 m.
   - How often: `step_temple` 37 of 12,409 leans in 8 places; `vinefall_sanctum` 81 of 26,089 in 27 places. Standard body. `jungle_steps` 22 of 11,323 in 9.
   - It is the same with the wedge fix of 25 December taken out, so that fix didn't cause it.
2. **TOWER-BRACES: two boards, 7 m wide and 5 m tall, stand where a tower should have slim diagonal braces.** They hide the stair inside the tile `jungle.watch_tower`. One walks and shoots through them but can't see through them, and in the shade they are pure black: from (45.4, 1.8, -43.3) on `vinefall_sanctum` the whole screen is black one way, on Low and High.
   - Cause: `packTilesJungle.ts:553` gives the brace a box from y 1.0 to 6.0 and tilts it. `packTilesSnow.ts:212` (`snow.watchtower`) has the same line.
   - Where: four on `vinefall_sanctum`, today's map as well as the new one, and one on `verdant_ziggurat`. No public map uses the snow one.
   - Cure, not built or tried: make the box as thin as a beam, about 0.2 m, before it is tilted.
3. **LADDER-FOOT-HIGH**, its own page: [2026-12-26-ladder-foot](../2026-12-26-ladder-foot/README.md).

## The views

Low: 45 to 50 places a map, four ways round each. High: 14 to 16 places, with Low's dark places first.

- **Nowhere did I see through or under the ground or a wall**, on either level.
- **No glare** on either level: at most 0.7 % of a view is near white.
- **Black surfaces:** the tower's boards above; roof beams and undersides in the shade on all three maps, which is a matter of looks; and at (-2.2, 4.0, 43.7) on `step_temple` a large face that the map itself paints almost black (`#111823`). That one is the map's to change, if the owner minds it.
- **Checked by eye:** the darkest and most doubtful views of each map and some others, about 60 in all; the rest by count only. A few rays met something solid where the count found nothing drawn; the nearest of them is the edge of a tree trunk, which is drawn; three of the others I looked at show nothing missing.

## What is right

- **No traps.** The game's own mover went from every start in 12 directions, walking and jumping, in all three sizes: 24,000 to 25,600 places on `jungle_steps`, about 37,000 on `vinefall_sanctum`, about 20,000 on `step_temple`. Every place leads back to a start, and nobody falls out of a map.
- **Sizes:** a large body misses no passage a standard one uses, but for the ladders and ziplines above.
- **Water:** from nine places along the channel of `vinefall_sanctum` one is out within 6 seconds. (42, 0) and (-42, 0) at its floor lie inside something; no walk reached them.
- **Gates** (switched on by hand), **pads**, and all other ladders and ziplines work in all sizes.
- **Steep ground:** one slides slowly, about 0.3 m a second, on slopes steeper than the game's limit of 50 degrees. That is the game's rule everywhere.
- **The ground's sound** fits the surface. On an edge with a drop under the middle of the body no surface is found and the stone step is played, whatever lies there. Small, ours.

## What this did not test

- Crouching and lying down in narrow places, doors in play, and other players in the way.
- The dark tint of beams: whether a lighter one would be better is not judged here.
- A real graphics card: the views are drawn in software.
- The camera's jolts are read from the feet's movement and the camera's rule, not filmed.
