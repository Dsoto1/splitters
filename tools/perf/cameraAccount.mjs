// Per-camera accounting for a frame with one or more views (GPT audit T03, docs/audits/gpt/PERFORMANCE-CALIBRATION.md
// at 189b3adc9). The old observers in client-perf.mjs read Babylon's active-index counter at each camera's end, but
// the counter runs on through the frame: an empty second view inherited the first view's triangles ("A then empty B"
// read 12 / 12). Render targets drawn before the cameras were charged to whichever camera was active, outside its
// draw total, and post-process quads were counted nowhere.
//
// Here every draw and index of a frame is owned once:
// - a shared target (a scene-level render target, drawn before any camera);
// - a camera's own targets (its shadow maps and render targets, drawn inside its pass: the sun's shadow map is
//   charged to the camera that first needs it);
// - a camera's post-process quads (one draw each, no indices);
// - a camera's main view (the rest of its pass);
// - unassigned (drawn outside all of these).
// The cameras' order is kept on its own. The old reading is kept as `legacyTris`, not mixed in.
//
// Self-contained (no imports): client-perf.mjs injects its source into the page; tests call it directly.

/**
 * Starts accounting on `scene`. `draws()`: the frame's draw calls so far (client-perf's counter on engine._drawCalls).
 * Returns `result()` (per-frame averages so far) and `stop()`.
 */
export function cameraAccount(scene, draws) {
  const idx = () => scene.getActiveIndices();
  const cams = new Map();
  const cam = (c) => {
    let r = cams.get(c);
    if (!r) cams.set(c, (r = { name: c.name, frames: 0, total: 0, main: 0, mainTris: 0, targets: 0, targetTris: 0, post: 0, legacyTris: 0 }));
    return r;
  };
  const frame = { n: 0, draws: 0, sharedTargets: 0, sharedTargetTris: 0, unassigned: 0, where: { before: 0, between: 0, after: 0 }, orders: new Map() };
  // Where the unassigned draws fell: before the first camera, between cameras, after the last (draws since `mark`
  // that no target owned).
  let mark = 0;
  let ownedSinceMark = 0;
  let cameraSeen = false;
  let inFrame = false;
  let inCam = null;
  let camAt = null;
  let targetAt = null;
  let targetsInCam = { d: 0, i: 0 };
  let owned = 0;
  let order = [];
  let start = 0;
  const obs = [
    [scene.onBeforeRenderObservable, () => {
      frame.n++;
      start = draws();
      inFrame = true;
      mark = start;
      ownedSinceMark = 0;
      cameraSeen = false;
      owned = 0;
      order = [];
      inCam = null;
    }],
    [scene.onBeforeRenderTargetsRenderObservable, () => {
      targetAt = { d: draws(), i: idx() };
    }],
    [scene.onAfterRenderTargetsRenderObservable, () => {
      if (!targetAt) return;
      const d = draws() - targetAt.d;
      const i = idx() - targetAt.i;
      targetAt = null;
      if (inCam) {
        targetsInCam.d += d;
        targetsInCam.i += i;
      } else {
        frame.sharedTargets += d;
        frame.sharedTargetTris += i / 3;
        owned += d;
        ownedSinceMark += d;
      }
    }],
    [scene.onBeforeCameraRenderObservable, (c) => {
      frame.where[cameraSeen ? 'between' : 'before'] += draws() - mark - ownedSinceMark;
      cameraSeen = true;
      inCam = c;
      camAt = { d: draws(), i: idx() };
      targetsInCam = { d: 0, i: 0 };
      order.push(c.name);
    }],
    [scene.onAfterCameraRenderObservable, (c) => {
      const r = cam(c);
      const d = draws() - (camAt?.d ?? draws());
      const i = idx() - (camAt?.i ?? idx());
      const post = Math.min(Math.max(0, d - targetsInCam.d), (c._postProcesses ?? []).filter((p) => p && p.isEnabled !== false && p.enabled !== false).length);
      r.frames++;
      r.total += d;
      r.targets += targetsInCam.d;
      r.targetTris += targetsInCam.i / 3;
      r.post += post;
      r.main += d - targetsInCam.d - post;
      r.mainTris += (i - targetsInCam.i) / 3;
      r.legacyTris += idx() / 3;
      owned += d;
      mark = draws();
      ownedSinceMark = 0;
      inCam = null;
      camAt = null;
    }],
    [scene.onAfterRenderObservable, () => {
      const total = draws() - start;
      frame.draws += total;
      frame.unassigned += total - owned;
      frame.where.after += draws() - mark - ownedSinceMark;
      inFrame = false;
      const key = order.join(' > ');
      frame.orders.set(key, (frame.orders.get(key) ?? 0) + 1);
    }],
  ].map(([o, f]) => [o, o.add(f)]);
  return {
    /** Whether a draw now would be unassigned (in a frame, outside every camera and target pass). */
    outside: () => inFrame && !inCam && !targetAt,
    result() {
      const n = Math.max(1, frame.n);
      return {
        frames: frame.n,
        drawsPerFrame: frame.draws / n,
        sharedTargets: frame.sharedTargets / n,
        sharedTargetTris: frame.sharedTargetTris / n,
        unassigned: frame.unassigned / n,
        unassignedWhere: { before: frame.where.before / n, between: frame.where.between / n, after: frame.where.after / n },
        // How often each order of the cameras was seen (render order, on its own).
        orders: Object.fromEntries(frame.orders),
        cameras: [...cams.values()].map((r) => {
          const k = Math.max(1, r.frames);
          return { name: r.name, frames: r.frames, total: r.total / k, main: r.main / k, mainTris: r.mainTris / k, targets: r.targets / k, targetTris: r.targetTris / k, post: r.post / k, legacyTris: r.legacyTris / k };
        }),
      };
    },
    stop() {
      for (const [o, h] of obs) o.remove(h);
    },
  };
}
