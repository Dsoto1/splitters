# ROCK-REPEAT: the dark spots on big rocks no longer repeat as a pattern

`wip/rock-repeat` e87aa33b4 = the belt rocks (76769efb1) + ROCK-LOW (1a00cbf94) + this. Waits for the owner's yes. No prepush, no check yet.

**What changes (Medium and High):** the rock picture repeated every 2.6 m, so a rock of 10 m showed its dark spots four times over. On rocks from 4 m tall the picture grows, to twice the size (5.2 m) from 8 m. Smaller rocks stay as they are. No extra texture and no extra read; one more material for the spires.

**On Low** the larger picture changes nothing: there the picture is laid on by the model, not by place. What `low.jpg` shows is ROCK-LOW (the rocks were too dark on Low).

**Pictures** (one real build, the changes switched off for "before", noon and night): `high.jpg`, `low.jpg`: spires and standing stones from 12 m, a map's edge at walking height, both kinds from 2 m. `spire-2m.jpg`: the largest spire from 2 m, before beside after at full size.

**From 2 m** a big rock has fewer and larger cracks, and its grain is a little softer. In the standing stone I don't see it as a loss; on the largest spire one can find it beside the old picture, hardly while walking past.

**Tests:** `packages/client/test/rockRepeat.test.ts` (only the tall kinds get their own material, the same at every level of detail), 21 related tests and the client's types pass. Medium was not pictured.

## `wip/fix-rock-repeat` 02b05d4c1 beside main b65b78b92 (approved by the owner; 20:08 UTC)

The larger picture alone, without the belt rocks and ROCK-LOW. Two real builds, noon.

- **Medium** (`medium-and-sizes.jpg`): a spire and a boulder from 12 m and 2 m. The spots no longer cover them; from 2 m the grain is a little softer. The largest boulder any shipped map places is 7.4 m (scale stops at 4), so there is none of 10 m to show.
- **Sizes**: 4, 6 and 7.4 m side by side, High and Medium (three rocks put into Sandsweep for the picture only, not in the map). They read as the same stone.
- **Walk past them** (`walk.jpg`, eight steps 2.8 m apart, both levels): the picture stays on the stone, nothing swims or jumps. The size comes from the copy's scale and its kind's height, never from the distance or the level of detail. Single pictures, not a film.
- **Low**: one rock material as on main; both views of the spires match main in every pixel (960x540, difference 0).
- **Draws and programs** (Dustwater, 12 m from the spires), rocks only, main and branch the same: Low 1 and 1, Medium 1 and 1, High 2 and 2. In that view only one kind of rock is drawn: where spires and other rocks are in view together their materials differ on Medium and High, but they were separate meshes, so separate draws, before too. The frame's totals differ by 2 to 5 draws either way between runs, on Low as well, where nothing changed: noise.
- Types pass; the 8 test files that name envMaterials or envModels pass (51 tests, a new one for Low among them).
