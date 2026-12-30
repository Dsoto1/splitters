// draws.mjs: the cameras and the draw count of this page. fn pageDraws is run in the page; the count is every GL draw of a frame, shadow passes included.
export const EYE = 1.6; // over the feet
export const ARENA = { bank: [[-8.6, 0.1, -30.4], [-20, 2, -23]], landing: [[-8, 0.1, -24], [-2, 2.6, -4]], east: [[14, 0.1, -27], [-4, 1.9, -27]], steps: [[-2, 2.5, -8], [-14, 5, -60]] }; // feet, look-at
export const WALK = { painting: [[-2.6, 0.15, -36], [-20.5, 2.9, -29]], landing: [[6, 0.3, -30], [-4, 3, -10]], gallery: [[2, 2.6, 2], [2, 4, 40]], clearing: [[2, 2.6, 44], [2, 4, 10]] };
export async function pageDraws(n) {
  const sc = window.__cs.view.scene, eng = sc.getEngine();
  let frame = 0, last = 0; const per = [], tris = [], gaps = [];
  const wrap = (name) => {
    const o = eng[name];
    if (!o) return null;
    eng[name] = function (...x) { if (frame > 0) per[frame - 1] = (per[frame - 1] ?? 0) + 1; return o.apply(this, x); };
    return () => { eng[name] = o; };
  };
  // (engine.draw and drawUnIndexed call these two inside: only the two low ones are counted, so no draw counts twice.)
  const un = ['drawElementsType', 'drawArraysType'].map(wrap).filter(Boolean);
  const obs = sc.onAfterRenderObservable.add(() => { if (frame > 0) tris[frame - 1] = (tris[frame - 1] ?? 0) + sc.getActiveIndices() / 3; });
  // (softwareFrameMs: the time from one frame to the next with the frame cap off. Software rendering: a comparison
  // between versions on this machine only, never a frame rate.)
  await new Promise((r) => { const f = (t) => { if (frame > 0) gaps.push(t - last); last = t; frame++; if (frame > n) r(1); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
  un.forEach((u) => u());
  sc.onAfterRenderObservable.remove(obs);
  const med = (x) => [...x].sort((p, q) => p - q)[Math.floor(x.length / 2)];
  return { draws: med(per), triangles: Math.round(med(tris)), activeMeshes: sc.getActiveMeshes().length, softwareFrameMs: Math.round(med(gaps) * 10) / 10 };
}
