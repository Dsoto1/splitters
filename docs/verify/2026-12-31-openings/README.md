# Openings nobody can walk through, on the official maps (31 December 2026)

Asked by GPT's door checks: collision left in an opening where an old leaf was replaced, and doorways into sealed rooms with
nothing drawn there. Branch `wip/fixes-20261226-campaign`, maps as on main 1260f28c4. **Nothing was changed on any map.**

**Answer.** No collision without something drawn in its place, and no leftover of an old leaf. 3,049 openings on 88 maps; 82 can't be
walked through with every door open. Behind each stands something one sees. Four of them, on Dustwater, look like doorways to nowhere.

**How counted.** Headless: every door, every tile side and every block's doorway one can pass (doorways, arches, wide openings,
shutters, broken walls), each tried by a player's body in five lanes from both sides, all doors open. What stops all ten is named by
rays at four heights. The test maps and templates are left out. Not counted: sides left open with no frame, windows that are climbed
through, and doors that are a panel on a solid wall (they are no opening). It walks straight on: past some of the things below one can squeeze.

## For the lead to decide

| Map | Place (x, y, z) | What is there | Proposal |
|---|---|---|---|
| Dustwater | -44, 0, 8 | a plain room's doorway onto the saloon's own wall, 0.2 m behind it | a wall |
| Dustwater | 12, 0, 8 | the same, the jail's wall with its window | a window |
| Dustwater | 44, 0, 8 | the same, the store's | a window |
| Dustwater | -20, 0, 8 | the same, the bank's | a window |
| Riot Junction | 68, 4, 72 | a pickup truck across a doorway on the first floor | move the truck, if it isn't meant as a block |
| Iron Tide | 4, 4, 72 | a doorway onto the side of a flight of stairs | leave: from the other side one gets in along the stairs |

Dustwater's four come by themselves: the plain room and its Wild West neighbour both have an opening there, and the neighbour's own
wall stands a little further in. Rounds do go through today, by the neighbour's window or past its wall's end: of 10,140 lines from room to room
136, 394, 1,004 and 1,080 are free. With a window in the room's wall 58, 681 and 681 are left on the last three; with a wall none. So it
changes a fight, and it is not mended here.

## Something drawn stands in the way, meant by the look of it

- **Set dressing across a doorway:** Glasswork Office 20, 0, 24 (shop shelf); Ironhold Prison 52, 0, 88 (drinks fridge); Iron Maw 180, 0, 168
  (container, one gets past it); Rail Stockyard 28, -4, 8 (pipe head); Neon Galleria 0, 0, 28 (counter); Undergate Transit 0, 8, 12 (console);
  Shingle Point 56, 16, 12 (block).
- **To be opened by a blast or a shot:** Citadel 20, 0, 8 (boards); Hollowmere Manor -12, 0, 0 and -16, 0, 12 (bookcases); M3 Vault 28, 0, 0;
  Serpent Gorge 16, 0, 84 (cracked wall).
- **Slid aside by a rule:** Ravenscroft Hall -8, 0, 4 (the "Secret bookcase").
- **Half shut:** Riot Junction 152, 0, 84 and 176, 0, 84 (shutters one can shoot under). **Ruin:** Sunken Kingdom -40, 0, -76.
- **Sandfall Colosseum, 42:** arches filled by the blocks named "Stand fill".
- **St. Jasper's, 18:** ten great windows, four panes of reinforced glass round 35.97 to 41.4, 8.85, 37.65 to 45.23, an arch with its side wall behind it at -46.42, 0, -33, and three at
  the pool (its deck's edge at 164, 0, 16 and 164, 0, 8, the foot of a stair at 156, 0, 32).

Looked at: both sides of the 16 on the eleven maps from Dustwater to Undergate Transit (`places.jpg` has twelve of the pictures). The others are named from the
map's data, not looked at.

## A new door waits for Use, whatever is done with it

`packages/shared/test/handDoorsKept.test.ts`: a door of its own, in a room tile's side and in a building's opening; undone, redone, saved, opened
again, saved as a set piece and put down on another map. All three stay by hand. Nothing had to be mended.
