# MapMaker's reliability for own structures: an independent browser replay (22 Dec 2026) — PARTIAL, being filled in

Stage 1 so far (main before the fix 104c7b02d, against main since 16:26 UTC d123c5d56, tested as d170c5b58, the same code):
- Five edits on the map: before, only the last survives each step, Save and reopening; since, all five.
- Five edits in the Structure Designer: before, none reaches the map; since, four of five: **the Roof chosen in the designer is
  not saved** (a separate fault, `saveStructureCommand`, `structureDesign.ts` line 287, on every build looked at).
