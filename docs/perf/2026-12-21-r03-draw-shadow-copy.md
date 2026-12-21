# R03-DRAW, first change: the shadow cache's depth copy stops asking GL which framebuffer is bound (perf session, 2026-12-21)

**Branch** `wip/fix-r03-shadow-copy` from main 6a977924c:
- 281c969d5: failing unit test (`packages/client/test/shadowCacheCopy.test.ts`; a fake GL counts `getParameter` over 6 copies: main makes 12, it expects 0).
- 7f3eafc58: the fix (`packages/client/src/game/shadowCache.ts`, `DepthCopy.copy()`). Before the blit it reads the binding Babylon already keeps (`engine._currentFramebuffer`) and puts that back afterwards, instead of reading READ and DRAW from GL. An engine without that field is asked as before.
- Unit 8/8, typecheck clean. Software here (SwiftShader, headless Chromium); nothing about real GPU time is claimed. The point is that a synchronous GL query, which can stall a real driver, is gone from every frame (docs/perf/2026-12-21-saf-webgpu-feasibility.md).

## Browser proof on St. Jasper's (`st_johns`, `?test=1&seed=1&god=1&gamemode=core.tdm`, 640 × 368, one view; `r03-shadow-copy/sc.mjs.txt`)
The probe wraps `WebGL2RenderingContext.prototype`:
- `getParameter`: counts every call by name. At each READ (0x8CAA) or DRAW (0x8CA6) framebuffer read it compares GL's answer with `engine._currentFramebuffer` at that moment.
- `bindFramebuffer` and `blitFramebuffer`: track the real bindings and check that after each copy's two restores, READ and DRAW are what they were before the copy's own bind.

Rows: 30 still frames, four 45° snap turns of 6 frames each (static-cache redraws), then 20 still frames back at the start.

| Build | Quality | getParameter per frame (still / turns) | Framebuffer reads equal to `_currentFramebuffer` | Copies with both bindings put back |
|---|---|---|---|---|
| before (main's code) | High | 6.2 / 7.0, all READ+DRAW framebuffer reads | **480 / 480** | (not recorded in this run) |
| after | High | **0 / 0** | none asked | **240 / 240** |
| before | Medium | 2.07 / 2.33 | **160 / 160** | 80 / 80 |
| after | Medium | **0 / 0** | none asked | **80 / 80** |

- (a) **The assumption holds.** At every copy on the build that still asks, GL's READ and DRAW bindings equal Babylon's `_currentFramebuffer`. 640 reads in all (480 at High, 160 at Medium). So the fixed copy binds exactly the framebuffers the old one did: same GL calls, same arguments.
- (b) **Calls per frame**: High 6.2–7.0 → 0, Medium 2.1–2.3 → 0. These were the only `getParameter` calls in a frame. Two per copy: High copies about 3 cascades a frame (3.1 still, 3.5 turning), Medium about 1.
- (c) **Pictures** (`before-after-high-medium.jpg`): a live match isn't pixel-repeatable between runs (the bots don't stay out, the wind sways the grass, the clock and scores move). A pixel diff of the still frames differs only in the grass, the HUD text and moving bodies. By eye, at High and Medium, the tree shadows, the path, the gun's shading and the distant buildings match. The equal-arguments result in (a) is the exact proof; the pictures are the sanity check.
- (d) **Flows** (one at a time, local, after build): editorenv (day cycle: "the sun moves on, the shadows following a step"), arsenal (two lost contexts: the cache and its DepthCopy are recreated), environment, firstperson (your body's shadow at High): **editorenv, environment and firstperson pass. arsenal passes, its lost-context shadow check included**: its first run failed only "damage numbers (on)", a listed flake (docs/FLAKES.md), and the one re-run passed every check. CI runs the full suite: `shadowCache.ts` is unmapped in e2e/flowMap.mjs.

Hardware: **missing**. Whether the removed queries were a measurable stall on the owner's Mac (Safari/Metal) needs the owner's recording; how much it costs on Chromium is not measured here (software rendering can't show it).

## Through a context loss and a seat change (GPT's ask, 2026-12-21 04:40 UTC; `r03-shadow-copy/sc2.mjs.txt`)
Same page and probe, High. Rows of 20 frames: one view; after `WEBGL_lose_context` lose + restore (the cache and its DepthCopy are made again, waited until the view's context state stops restoring); `view.setSeats(2)`; `view.setSeats(1)` again.

| Build | Row | getParameter per frame | Framebuffer reads equal to `_currentFramebuffer` | Copies with both bindings put back |
|---|---|---|---|---|
| before | each of the 4 rows | 6.30 | 126 / 126 each (**504 / 504**) | 63 / 63 each |
| after | each of the 4 rows | **0** | none asked | **63 / 63 each (252 / 252)** |

Through both the assumption holds, and the fixed copy puts both bindings back. With two seats the copies stay at 63 per 20 frames: the second seat's cascades draw every caster themselves and copy nothing. Pictures after the loss, in two seats and back in one render normally (`after-loss-two-seats-back.jpg`; a live fight, so by eye).

## Item 2 (next): the frames that draw every caster
Core-feel's samples (234–237 casters after a 45° snap turn; docs/perf/2026-12-21-r03-sustain.md) come from `shadowCache.keepSquares` working as designed: the cascades' view slices sit in front of the camera, so a fast turn moves each cascade's frustum center out of its kept square (`cascadeHolds` fails). Every moved cascade then redraws its static casters in that frame (`getCustomRenderList` returns `near`). The candidate is a square that doesn't move with yaw (centered on the camera, sized for any heading), at the cost of shadow resolution. To measure first: how often real play turns that fast, using the cache's `stats.redraws/renders` over a bot-driven match.
