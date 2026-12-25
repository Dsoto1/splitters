# The rooms at the halls' ends: one colour a hall

25 December 2026, campus session. **A proposal, not on the map.** The idea has lane B's lead's yes (00:47 UTC); this is the third set, with their two changes of 03:02 UTC (Aldergrove a third less saturated, DeVarne lighter
and dustier). If the owner likes it, it goes on with the other halls, not with the chapel or the first buildings.

Eight entrance rooms with a stair stand at the ends of six buildings. They are one and the same piece, so whoever comes in at an end sees the same white walls, the same slab and the same door, and doesn't
know which hall it is. A colour tells it, on every floor. Muted colours of old plaster; fieldstone, stairs, doors and floors stay as they are.

| Hall | Colour | |
|---|---|---|
| Harlan Pryce | cream | `#ebe0c4` |
| Ravelstone | rose | `#f8d2c4` |
| Brennock | sage | `#cde0c1` |
| Wexcombe | blue | `#c7e0f1` |
| DeVarne | lavender, dusty, beside its wine-red carpets | `#d5cbde` |
| Aldergrove | ochre, soft | `#ecd0a8` |

![Six halls, coming in and on the floor above, today and in their colours (High, 15:00)](1-colours-high.jpg)

**How it came to these six:** DeVarne was buff first, the third yellow beside Harlan Pryce's cream and Aldergrove's ochre, then a plum that stood too dark and too red beside the oak. Under the warm lamps
every colour turns a step redder, so the lavender is bluer on paper than it looks in the room. Aldergrove's ochre has a third less colour than in the second set and is hardly lighter. The other four
stay as they were. The smooth beige slab beside each stair, the largest thing one sees on coming in, wears the hall's colour, so that the room reads as one.

**The slab** is the end of the stair itself and shares its stone with every step, so paint alone can't colour it. A plastered panel of 5 cm stands in front of it: one plain block at each of 14 places.
Tried and left out: white plaster (beside a coloured wall it looks unpainted), fieldstone (good on the floors above, where it joins the outer wall, but then nothing there tells the hall), the whole
stair in the floor's speckled stone (too loud).

## On Low

![On Low at noon: coming in, and four people ten metres off](2-colours-low.jpg)

At noon every hall shows its colour. Low draws no shadows, so the sun falls into rooms as well, and a wall that faces it comes out white whatever its paint: at noon the wall behind the slab at Ravelstone and
at Wexcombe, at 15:00 Harlan Pryce's and Brennock's walls and DeVarne's back wall. Their white walls of today are as overlit. A paint that still showed there would be far too strong on High.

## People before these walls

![Four people ten metres off, today and before the coloured walls (15:00, High and Low)](3-people.jpg)

Four characters stood ten metres off before each wall: the lightest look the game has, the darkest, the one nearest to that wall's own colour, and a khaki one marked as an enemy. Of each, the share of its
pixels that differs clearly from the wall behind it, as a mean over the six halls:

| | High, today | High, in colour | Low, today | Low, in colour |
|---|---|---|---|---|
| lightest | 77 % | **84 %** | 72 % | **82 %** |
| darkest | 89 % | 87 % | 99 % | 98 % |
| nearest to the wall's colour | 89 % | 79 % | 98 % | 95 % |
| khaki, enemy | 82 % | 83 % | 98 % | 98 % |

The hardest cases today are the white character before Wexcombe's white wall (74 % on High) and before DeVarne's (70 % on Low). In colour they are one in grey before Wexcombe's blue (69 % on High) and one in
sand brown before Ravelstone's rose (71 % on High); at DeVarne and Aldergrove nobody falls under 75 %. A darker set of the same colours was drawn too and given up: there the nearest look fell to 74 % in the
mean, 54 % at Wexcombe.

## What it costs

71 MapMaker steps (`docs/map-briefs/st_johns/draft-hall-colours.json`, `SEED=135`, after all halls and grounds). 14 solid blocks, all from this session's share of 15; no prop, no kind, no light, and the same 131 draws
in MapMaker's count (2,838 of 3,000 blocks on the finished copy). Every bot's way is as long as before to the centimetre (1,888 of 1,888), 0 traps.

**The corridors between the ends** can take these colours too: a paint of their own and a list of 87 steps, both drafts ([the third set](../2026-12-25-third-set/README.md)). **Not done:** the steps in MapMaker's own page (they are paint and plain blocks, both taken there many times).
