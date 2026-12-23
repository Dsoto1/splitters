// In the viewer's page: what its interpolator handed the view for each drawn frame, and where the bodies then stood.
() => {
  const R = (window.__n09 = { frames: [], pushes: [] });
  const go = () => {
    const I = window.__interp, cs = window.__cs;
    if (!I || !cs?.view?.scene) return false;
    const r = (x) => Math.round(x * 100) / 100;
    const sample = I.sample.bind(I), push = I.push.bind(I);
    let last = null, asked = [];
    I.sample = (...a) => { const p = sample(...a); asked.push([a.length ? 1 : 0, r(I.lastDraw.tick), I.latestTick]); last = { t: I.lastDraw.tick, latest: I.latestTick, P: p }; return p; };
    I.push = (tick, players, pr, hold, now, spawned) => {
      R.pushes.push([tick, spawned ? [...spawned] : [], hold ? [...hold] : [], I.latestTick, spawned ? players.filter((p) => spawned.includes(p.s)).map((p) => [p.s, p.alive ? 1 : 0, r(p.p[0]), r(p.p[1]), r(p.p[2])]) : []]);
      return push(tick, players, pr, hold, now, spawned);
    };
    let views = [];
    const bodies = () => { const o = []; for (const [s, a] of cs.view.avatars) { if (!a.root.isEnabled()) continue; const p = a.root.position; o.push([s, r(p.x), r(p.y), r(p.z)]); } return o; };
    cs.view.scene.onBeforeRenderObservable.add(() => { views = []; });
    cs.view.scene.onAfterCameraRenderObservable.add(() => views.push(bodies()));
    const record = () => {
      if (!last) return;
      // (A frame's views draw the same bodies: kept once, and counted when a view's differ.)
      const V = views.map((v) => JSON.stringify(v));
      R.frames.push([r(last.t), last.latest, last.P.filter((p) => p.alive).map((p) => [p.slot, r(p.x), r(p.y), r(p.z)]), views[0] ?? [], V.length, V.some((v) => v !== V[0]) ? 1 : 0, Math.round(performance.now()), asked]);
      last = null; asked = [];
    };
    // (NODRAW: the page's frame as it is, but nothing painted, so it runs at the screen's rate and not the software's.)
    if (window.__nodraw) cs.view.scene.render = () => { views = [bodies()]; record(); };
    else cs.view.scene.onAfterRenderObservable.add(record);
    return true;
  };
  return go();
}
