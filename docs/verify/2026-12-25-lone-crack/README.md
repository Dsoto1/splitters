# A crack in the air at the middle of the map (LONE-CRACK, perf session, 25 Dec 2026)

![Training Yard's range and Crossroads, main and with the cure](before-after.jpg)

Seen from two metres, Low, software; also on Maple Court, Citadel and, through the water, Norman Shores.

Cracks in glass and the level's bullet holes are each one mesh drawn by instances. With none to draw, Babylon draws the mesh
itself, at 0, 0, 0. The hole has stood there as long as there are holes; the crack since the cracks are made while a match
loads (22 December), on every map with glass panes or windows that can be shot.

Now both are off while they hold none (`GlassVisuals.drawCracks`, `ImpactVisuals.drawHoles`), and so are the holes on a block
that comes back whole. The water's rings and drops had the same fault once and the same cure (WM01).

Tests: one each in `glassVisuals`, `warmDraws` and `blockHoles` fails without it; the 79 around it pass.
