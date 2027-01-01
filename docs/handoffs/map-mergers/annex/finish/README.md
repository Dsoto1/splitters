# The Annex: way out closed, corners and supports finished

Against main 5ca2933558, as MapMaker steps on revision 4 of `maps/pump_tower.json` ([mend.mts](mend.mts)). Nothing here is landed or published.

## 1. The way out: closed

**Patch: [1-way-out.patch](1-way-out.patch)** (the map, `paintLooks.json`, a new test).

On both climbs there was a gap over the red doors by the pump room, 3.6 m wide, from the doors' tops (9.4 m) to the upper deck (15.6 m). From the galleries at 8 and 12 m a sprint and a jump, or a climb over the parapet, led through it onto the pump room's roof, which is open at the back.

One solid concrete wall on each side now fills the gap: as thick as the red wall below it, up to the deck, from the lobby's wall to the shaft's corner. The doors below are as they were.

![Before and after, both sides](1-way-out.jpg)

**How it was looked for** ([out.mts](out.mts)). A body with the game's own movement starts at every starting point and, from every place where it comes to rest, tries eight directions sprinting, jumping and sliding, and goes on from there until nothing new turns up. Three runs: standard, a stronger jump, a small body; about 11,000 places and 180,000 tries each.

| | On the pump room's roof, revision 4 | now |
|---|---|---|
| Standard body | 48 places, both sides | 0 |
| Jump 15 % higher | 44 | 0 |
| Small body (0.78) | 47 | 0 |

No run found any other way out of the building. It can't prove there is none: it tries eight directions and three ways of moving.

**The test** (`annexRoof.test.ts`): 64 players sprint and jump at the two gaps. None gets through; with the two walls taken out of the same map, some do on each side.
