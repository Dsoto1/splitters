# SS-SEAT2-SHADOW: High's second view shaded sunlit faces (AS-B6 gap 3)

**What a player saw.** Split screen at High: in the second player's view, walls and ground in the sun read about half as
bright as the same surfaces in the first player's view, with the players 1 m apart (Medium was fine).

**Cause.** Each further seat has cascades of its own (`Atmosphere.seatCascades`). Its map's own list holds only an empty
placeholder (`seatShadowKeep`); the casters come from the first map through `getCustomRenderList`. Babylon fits a cascaded
generator's depth range to the box round its map's own list (`_computeShadowCastersBoundingInfo`), so the seat's cascades
got the placeholder's empty box: a depth range about 1 m deep. With depth clamping on, every real caster was flattened
onto that range, and receivers behind it read as shadowed. The probe on lane A's art01_study fixture: removing the shadow
proxies from the seat's casters, or turning depth clamping off, brought the wall back (86 → 185 and 154); bias, normal
bias and culling changed nothing.

**Fix.** `keepStillCasterBounds` takes where the casters come from; each seat's cascades use the first map's list, so
their depth range covers the same casters as the first map's.

**Tests.**
- `packages/client/test/seatShadowDepth.test.ts`: the seat's caster box holds every caster (fails without the fix).
- e2e `splitsun`: both players at the same eye in Qasr Medina at High, four directions, each half as bright as the other.
  Without the fix: 92 vs 52 looking north, 72 vs 51 east (it also failed on Sandgate, 72 vs 59). With it: within 1.
- flashingSplit, flashingSplit2, flashingSplit3, splitlamps, splitwater pass.

**Pictures** (before left, after right; top: Player 1, bottom: Player 2, the same eye or 1 m apart):
- `qasr-medina-before-after.jpg`: the splitsun flow's view.
- `art01-study-before-after.jpg`: lane A's fixture, players 1 m apart at the courtyard approach (wall 86 → 179; Player 1 177).
