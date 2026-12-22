# The lead's own check, without a browser (22 Dec 2026, lane A's second session)

Shared code only, on main 104c7b02d, with a look-D style made up in memory (no style file, no map file, nothing saved).
To run it again: copy `lead-check.test.ts.txt` and `lead-check.vitest.config.ts.txt` to `tools/proto/` without the
`.txt`, then `npx vitest run --config tools/proto/lead-check.vitest.config.ts`. Result: `lead-check.json`.

| What | Trim pieces |
|---|---|
| A room of 2 × 1 bays from the Build tool, in a style that gives look D | 48 (12 frieze, 24 damp, 12 cornice) |
| The same room in the same materials without trim | 0 |
| The same room in a look saved under My looks from that style | 0: a saved look holds materials only (`lookAsPack`, map/setPieces.ts:81; `SetPieceLookDef`, map/schema.ts:1349) |
| Four free blocks saved as a set piece (no building data), placed in the D style | 0; its four blocks take the style's wall material through the role |
| The whole map as a match plays it | 48, the room's only |

Shipped styles that give any trim: Collegiate, Medieval, Imperial, Urban. None gives the frieze, the damp foot or the
salt line, and no shipped style is a Jade Empire style: look D is in no build until a style file opts in.

This agrees with the lead's answer of 15:28 UTC (0 on a fixed piece, 48 on the room).

## A second check: a key today's loader does not know (19:16 UTC)

The review document's case for a format number rests on one claim: a MapMaker of today that meets a key written by a
later one drops it without a word. Checked with a fixture of my own, not the helper's (`lead-check2.test.ts.txt`, run
the same way; result `lead-check2.json`; main 104c7b02d's shared code, format 79, nothing saved):

| The file MapMaker writes today, plus | Loads? | The key after loading | Anything said? |
|---|---|---|---|
| `wall` on a block part of an own set piece | yes | gone | nothing |
| `building: { trim }` on a style of your own (`lookDefs`) | yes | gone | nothing |
| `takesTrim` on a free block | yes | gone | nothing |
| the same file as format 80 | **no** | – | "map format v80 is newer than this game supports (v79)" |

Written out again after loading, none of the three keys is in the file. So the helper's finding holds: a wall mark or
trim in a saved style added without a format number would be lost by an older MapMaker's next Save, silently; with a
number the older MapMaker refuses the map instead.
