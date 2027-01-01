# WEBGPU-FADE: the picture was lost while props faded (core-feel, 26 Dec)

**Short:** only with `?renderer=webgpu` (the trial graphics; nobody gets them by default). While any prop changed between its near and far look, 0.3 s each time, WebGPU drew **no picture at all**, not just no prop. Fixed on `wip/webgpu-fade` 94356a0f3.

![Whiteout Station on Low: WebGPU before, standing and with ten props held half-way; WebGPU after; WebGL](fade.jpg)

- **Cause:** `game/propFade.ts` wrote `select(pfB < pfV + 2.0, pfB >= pfV, …)`. WGSL reads `a < b, c >` as a name with a list of types behind it. The shader fails, its pipeline is invalid, and so is every frame's command buffer that uses it.
- **Cure:** brackets round both comparisons.
- **Which props:** every prop with more than one level of detail whose materials take the fade; on Whiteout Station concrete barriers, steel drums, desks, chairs, long crates and cargo stacks. All were gone, with everything else in the frame.
- **Test:** `wgslShape.test.ts` looks through all WGSL we write ourselves for this shape, by the language's own rules. It failed on the old shader and found no other place.
- **Seen on the page:** before, one shader error and two more for every frame; after, none. The picture is WebGL's.
- **The `webgpu` flow** doesn't see it (it opens the menu and the environment lab). One map there takes 32 s to load here, over the half minute the lead set: left as it is.
- **For whoever tests WebGPU by hand with software drawing:** the page hands frames over faster than they are drawn and they pile up in memory (12.5 GB, then the browser is killed). Waiting for `device.queue.onSubmittedWorkDone()` before each frame keeps it at 3.3 GB.
- **Seen in passing:** on WebGPU the engine asks `cdn.babylonjs.com` for `glslang.js` (refused by this machine's network). Not looked into.
