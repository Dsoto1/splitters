# BELT-PAINT on main: close up on High, memory on Low (23:52 UTC, 23 December)

Main f97425a37, one player, software rendering; `belt.mjs <map> <site dir> <pictures prefix> low|high`.

**High, `sheet.jpg`:** both maps wear what the owner approved. Cinder Foundry: brick, dark concrete, rows of office windows; Neon
Galleria: office windows and dark concrete, no brick. No hazard stripes, from the map's edge or from 9 m before a block (a place no player
reaches). On Cinder Foundry some blocks stand partly in the hills outside.

**Memory:** the textures only these blocks use, all 512 x 512 on both presets:

| | Low | High | core-feel's before and after (Low / High) |
|---|---:|---:|---:|
| Cinder Foundry | 8.0 MB (three paints) | 8.0 | +8.0 / +2.6 |
| Neon Galleria | 5.3 MB (two paints) | 5.3 | +5.1 / +5.2 |

So on Low it is still what was measured on the branch. The two columns are not the same thing: ours is what the blocks' paints take now, core-feel's the
whole page before against after (the old paints went). All textures together: Cinder Foundry 271 MB on Low and 552 on High, Neon Galleria 537 and 808;
the smaller window here makes these totals not comparable with core-feel's.
