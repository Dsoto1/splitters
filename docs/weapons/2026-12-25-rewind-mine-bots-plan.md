# Rewind Mine: what its bots need (plan, 25 December 2026)

Nothing here is built. It is read against lane A's joint bot round (`wip/bots-round-20261225` e4fa2473b) and starts once that
is on main. Two commits: the first makes bots live with the mine, the second lets them lay it.

## What they do today
- **They throw it like a grenade.** `considerGrenade` leaves out the Proximity Mine and the Inverter by name, not this one.
  Tried in a throwaway test (an enemy last seen out of sight, 192 looks each): at 7.2 and 7.8 m as many throws as with a frag
  grenade (146 and 144 against 146 and 149), at 8.5 m 19, at 10 m none (it doesn't fly that far).
- **They don't know it lies there.** `Match.plantedMines` lists only mines that lift.
- **Sent back, they keep the old route** (plan of 24 December, B1).

## Commit 1: living with it
1. **Never as a grenade**, and its pickup is worth nothing to a bot until commit 2 (`pickupNeed`), so none takes it from a player for nothing.
2. **Sent back, it thinks anew.** One call, `BotBrain.moved()`, from `Match.rewind` and from `stepOutOfBounds`.
   - Dropped: route, goal, failed searches (`noPath`, `shutIn`), waypoint, sidestep (also lane A's step down), door button,
     hop off a patch, ladder or pad link, way round a hull or a mine, stuck counts, cover, a planned throw.
   - Kept: whom it knows of, its task, the mines it has seen, and lane A's `jams` (places on the map, still true).
3. **It goes round one.** The mine joins `plantedMines` and `minesFor`. As with the Inverter: its own side's it knows, an enemy's
   once it has seen it.
   - The Inverter's rule only stops a bot short, then it shoots. The Proximity Mine's (`proxWay`) finds a real way round and
     shoots only if there is none. **Recommended: `proxWay`,** fed with the Rewind Mines it knows of. Its own side's it shoots only
     after the 4 s wait. The Inverter stays as it is.

**This commit changes matches without any mine:** `stepOutOfBounds` puts bots back today without telling them. So the 368 can
only be identical where nobody was put back. I would run them twice: with the call from `Match.rewind` alone (must be
identical), then with both (differences only in matches with a return, counted).

## Commit 2: laying it
| | Rule |
|---|---|
| **Chased** | As the Inverter: an enemy on foot in sight, 7 to 14 m off and closing. Dropped 2.7 m out on the line between them, then it backs off |
| **Holding a spot** | As the Inverter: nobody in sight, an enemy seen or heard lately. 4 to 6.5 m out toward them, in a doorway if there is one |
| **Not on somebody it has just hurt** | Whoever goes back gets the health of 3 s ago: that would heal them. If the bot hit them in the last 3 s, it shoots on |
| **Carrying the flag, chased** | Always, no dice: 3 s are worth most there |
| **Not** | Within 3 m of a teammate; where it would step on it itself |

**Two of the same team**
- None within 3 m of another mine of its side (reach 1.5 m each, so the two circles never overlap). An Inverter counts too.
- No third while its own two lie: it would take up the older one.
- Two bots deciding at the same moment: the list holds only mines that lie still, so neither sees the other's in the air. By
  the code the Inverter has the same gap. For this mine I count those in flight as well.

Left out for now: stepping on its own mine on purpose to get its health back, and guarding its own flag's exit with one.

## Tests, failing first
B1 to B5 of the 24 December plan (20 m back round a corner; on a map with drops; back onto the way to the same mine; mid-fight,
planting, on a ladder; under a low ceiling), B1 again for a bot put back into play, and:

| | |
|---|---|
| B6 | A mine in hand, an enemy last seen 7 to 8 m off: not thrown as a grenade |
| B7 | An enemy's mine in a corridor with a second way: it takes that way. Unseen: it walks onto it |
| B8 | The only way: it shoots it; its own side's after 4 s |
| B9 | Chased: laid, and the chaser goes back. Hurt by the bot a second ago: not laid |
| B10 | Two teammates in one doorway in the same tick: one mine |

## Matches
- Commit 1: the 368 twice, as above.
- Commit 2: the 368 must be identical (no map, supply or loadout has the mine). Its own set: grenade pickups swapped for the mine in
  memory, no map file touched, on the five mine comparisons' maps. Counted: laid, set off by whom, bots standing at one, kills after.

## For the lead
1. `proxWay` for going round, as recommended?
2. The call from `stepOutOfBounds` as a commit of its own, so that it can be taken back alone? I'd say yes.
