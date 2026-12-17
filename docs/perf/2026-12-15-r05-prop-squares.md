# R05: prop squares set their index lists again unchanged (2026-12-15)

GPT audit R05 (docs/audits/gpt/M1-DELIVERY.md on `wip/gpt-engine-audit`): when one copy in a merged prop square
changes level or ends a fade, `PropBatches.showLevels` works out every mesh of the square again and calls
`setIndices` for each non-empty one, and Babylon then replaces the index buffer, rebuilds the submeshes and disposes
their draw wrappers (deferred removals), even for a list identical to the one there. GPT showed the mechanism without
rendering and asked for its size in real play.

## How

`PERF_PROPCELLS=1 node tools/perf/client-perf.mjs <map>` wraps `showLevels` and, during it, `Mesh.setIndices`: each
list set is compared with the mesh's current list, element by element (a permutation of equal length counts as
changed). A firefight (seat 2 beside a living bot every 4 s), 63 combatants, Medium, 480 × 270, 20 s measured after
20 s, one seat and two. Software rendering: times are this machine's.

| Map, seats | showLevels calls (a second) | Lists set | **Identical to the list there** | Identical bytes | Changed bytes | Longest call | All calls |
|---|---|---|---|---|---|---|---|
| Maple Court, 1 | 10 (0.5) | 150 | **138 (92 %)** | 10.9 MB | 0.9 MB | 16.5 ms | 56 ms |
| Maple Court, 2 | 12 (0.6) | 180 | **166 (92 %)** | 13.0 MB | 1.0 MB | 10.3 ms | 50 ms |
| St. Jasper's, 1 | 33 (1.7) | 337 | **207 (61 %)** | 6.6 MB | 8.2 MB | 5.4 ms | 48 ms |
| St. Jasper's, 2 | 28 (1.4) | 312 | **195 (62 %)** | 5.3 MB | 11.1 MB | 6.1 ms | 45 ms |

- Confirmed in play: 61–92 % of the index lists a level change sets are the same list again, up to 14–15 meshes a
  call. That is 0.3–0.65 MB a second of index data uploaded for nothing, each with its submesh rebuild and draw-wrapper
  disposals (the deferred removals GPT counted in the Mac trace: 7,106 of 10,261 end-of-frame removals followed these).
- Its time here is small on average (2–3 ms a second of `showLevels` with what Babylon does inside it) but comes in
  calls of 5–16 ms on this machine, on the frame where a copy changes level: a hitch source, not a steady cost.
- A second seat doesn't change it much: squares change level by either eye.

## Recommendation

A small, safe fix: in `showLevels`, set a mesh's indices only when the new list differs from its current one (exact
comparison, not length; or a cheap hash kept per mesh, compared first), and leave `setEnabled` as now. It removes
61–92 % of the uploads, submesh rebuilds and wrapper disposals without touching which copies are drawn. Tests: a
level change in one mesh sets one list; a permutation of equal length is still set; fades (reversible), stale cells,
empty-to-visible, late joins; both camera orders draw the same index streams (the T03 accounting's main-pass counts
unchanged). Tracking which meshes a change touches (GPT's larger option) isn't needed for this size.

The counter stays: `PERF_PROPCELLS=1`.
