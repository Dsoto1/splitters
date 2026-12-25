# What a walk through Harlan Pryce found

25 December 2026, campus session. The list is the Athletics session's (its page `WALK-PRYCE.md`); this is the map writer's own look at it on the ground it will land on: main with the walk's landing, lane A's joined paths and lamp, and the seven back doors. **Not on the map.** It lands with the back doors: `scripts/landing.sh <checkout> backdoors`, then `… prycewalk` (`draft-pryce-walk.json`, 17 steps, `SEED=231`; with `CEILINGS=yes` also `draft-pryce-ceilings.json`, 3 steps, `SEED=232`).

![Before and after, Low, 15:00](harlan-pryce-mends.jpg)

- **The strip before the arch** takes the walk's cobbles. Where lane A lays the ground anew, only the paving changes: the ground under it is the same everywhere, before and after.
- **Two living rooms:** no sofa's back to the door; the kitchens and bedrooms beside them are lighter.
- **The washroom's ceiling** is paler and smoother, from one hidden lamp under the floor. Three more such lamps, for the entrance hall, the stairs and the corridor, are a choice of their own; I would take them: the entrance hall's brown ceiling and the arches' dark undersides turn pale.
- **The low west wing:** a stone pier stands clean in both inner corners.

| | back doors alone | with this list | and the three lamps |
|---|---|---|---|
| Map content | `f89bab13aa22` | `3780bd6a6c3b` | `a02068920038` |
| Lights, of 256 | 221 | 222 | 225 |
| Blocks, props, kinds, draws | 2,791 · 1,444 · 120 · 131 | the same | the same |
| Bots' ways, traps | 1,888 of 1,888, none | the same | the same (lamps touch nothing solid) |
| Two faces in one plane | none | none | none |

The lists' own numbers: `99c7d8426a3f`, with the three lamps `820d22525dc4`; the same with and without the back doors under them. Taken in MapMaker's own page it gives the same map. Every piece it moves stands on its floor. Looked at on Low and High. All 54 test files that read this map hold with every lamp in.

The patch that goes with it, [`hall-doorway.patch`](../../map-briefs/st_johns/patches/hall-doorway.patch), is a change to the hall's piece and rides with the third set.
