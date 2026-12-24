# SEAT-SMOKE-BALLS: a damaged vehicle's light smoke, before and after

`smoke.jpg`: before is main d776f57f8, after is `wip/fix-seat-smoke` 87edc61a2 (built together with the foam, which these places don't show).
Frost Basin's tank at 50 % health, Medium, day and night. The script (`seat-smoke.mjs`) plays 3 s of the game's own smoke at 60 frames a second from a fixed start, so the same seven puffs stand in the same places before and after.

- **From the seat:** the big see-through octagons in the sky, over the rock and over the turret are gone; a soft haze is there instead. Alone, at night and in the upper of two views.
- **From outside, 10 m off:** the smoke is there, as faint as it was, for somebody on foot and for the second player on the same screen. By eye, not measured.
- **Heavy, burning and wreck** (the lead's question): heavy and burning, alone and beside a second burning vehicle, on Low and Medium, the pack's smoke was drawn in 25 of 25 frames and no black ball went up (`heavy.txt`). Your own vehicle's smoke is the nearest thing asking, so it gets a place first: Low has 4, Medium 10. By the code the balls can still come while the pack is not loaded yet, or with more than four nearer effects on Low. The wreck was not played: nobody sits in one.
- **The thin white line in one "after" picture's sky** ends at a parachuting bot. By its look and length it is that bot's bullet streak (up to 12 m, `ImpactVisuals.fire`), which this branch doesn't change; main draws the same. The round itself was not traced.
