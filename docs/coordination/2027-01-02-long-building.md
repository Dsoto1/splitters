# LONG-BUILDING: one building across the map's whole 128 m

Owner, GPT's list, 00:18 UTC 2 January 2027: given to lane B, in a session of its own, in the first free helper place. Lane A skips it. Read the item itself first (GPT's `docs/audits/gpt/MASTER.md`, anchor `long-building`, read only).

**What the owner wants.** In MapMaker's Build tool somebody keeps on building up, down or sideways, from level −16 to +16 (4 m a level), and never meets "Too tall". The building parts itself into pieces the map can hold; joining rooms and editing across the join need no extra steps. The owner's own tower failed where two rooms on different storeys were to be joined; which refusal it was isn't known.

**What stands in the way today** (main 3c23b4c125):
- `packages/shared/src/editor/building.ts` `BUILDING_LIMITS` (from line 2007): 8 levels up (roof counted) and 8 down, 16 storeys, 1,024 parts, 256 openings in the outer walls, 256 cells. They are the map format's (`map/schema.ts` `SetPieceDefinition`); `longBuildings.test.ts` holds the two together.
- `packages/shared/src/editor/buildTool.ts` 764–795 (joining rooms makes one building of two) and 2242–2249 (a basement only under a building that has none, and not below −8).
- `d456b1a10e` already parts a wall or floor longer than 64 m; its tests stay.

**Order of work.**
1. Cases first, no change of the tool: a roofed tower that passes level +8, the same one dug down through the ground past −8, and two wings on different storeys joined by a bridge one bay wide. Write down which limit refuses each, with its count. Extend `packages/shared/test/longBuildings.test.ts`.
2. A short page with the way to part a building: where the cut runs, which piece owns the shared wall and the shared floor (one of each, never two), what happens to the roof, stairs, parapets and trim at the cut. Then build it without waiting, unless it needs a new map format.
3. The joins: no double faces, no gaps, no blocked openings; walked both ways, −16 to +16 on one continuous route; undo, redo, save, reopen, export and import keep the whole edit. An edit that still doesn't fit changes nothing and says which limit and where.
4. Cost: only the pieces touched and the edges beside them are made again. Drag and edit times, frame times and draws on the tower and on an existing map, before and after; the 200 ms edit gate (`tools/perf/mapmaker-times.mjs`) stays as it is.

**Limits.** No limit of the map format is raised and no number reserved: 84 is PLAYABLE-AREA's, the next one is settled with lane A's rivers first. Older maps open unchanged. No map is edited. The playable area's files aren't touched (`map/playArea.ts`, `editor/playAreaFit.ts`, `client/src/editor/playAreaTool.ts`, `buildArea.ts`, `ghostWhy.ts`).

**Before editing** `buildTool.ts` or `building.ts` (shared or client): lane A has earlier work on the ground warning there (HANDOFF, "ground warning"; lane A rests until 19:00 UTC on 2 January). Read it, and name the functions you change in your first report; the lead writes them into HANDOFF.

**Branch** `wip/long-building`, from main. Commit at every milestone. No push to main or to a check branch: the lead lands it, in a round of its own. Report after step 1, then after step 3.
