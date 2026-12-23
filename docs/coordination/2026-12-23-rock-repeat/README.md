# ROCK-REPEAT: the dark spots on big rocks no longer repeat as a pattern

`wip/rock-repeat` e87aa33b4 = the belt rocks (76769efb1) + ROCK-LOW (1a00cbf94) + this. Waits for the owner's yes. No prepush, no check yet.

**What changes (Medium and High):** the rock picture repeated every 2.6 m, so a rock of 10 m showed its dark spots four times over. On rocks from 4 m tall the picture grows, to twice the size (5.2 m) from 8 m. Smaller rocks stay as they are. No extra texture and no extra read; one more material for the spires.

**On Low** the larger picture changes nothing: there the picture is laid on by the model, not by place. What `low.jpg` shows is ROCK-LOW (the rocks were too dark on Low).

**Pictures** (one real build, the changes switched off for "before", noon and night): `high.jpg`, `low.jpg`: spires and standing stones from 12 m, a map's edge at walking height, both kinds from 2 m. `spire-2m.jpg`: the largest spire from 2 m, before beside after at full size.

**From 2 m** a big rock has fewer and larger cracks, and its grain is a little softer. In the standing stone I don't see it as a loss; on the largest spire one can find it beside the old picture, hardly while walking past.

**Tests:** `packages/client/test/rockRepeat.test.ts` (only the tall kinds get their own material, the same at every level of detail), 21 related tests and the client's types pass. Medium was not pictured.
