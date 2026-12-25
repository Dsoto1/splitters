// flood.ts <checkout> <ids with commas> [small,standard,large] [x0,z0,x1,z1]: every half metre on a map's lowest floor, off the bots' map, where a body of that size
// fits lying but not standing: what the out-of-play watch says (with the body's own gap, as the match asks it), beside what a real body does: from each place
// it reaches it crawls 0.4 s in 16 directions (and walks and jumps where it can stand), until it stands on the bots' ground or nothing new is left.
import { readFileSync } from 'node:fs';
const root = process.argv[2]; const ids = process.argv[3].split(','); const sizes = (process.argv[4] ?? 'small,standard,large').split(',');
const box = process.argv[5]?.split(',').map(Number);
const s = await import(`${root}/packages/shared/src/index.ts`); const M = await import(`${root}/packages/shared/src/match.ts`);
const mv = await import(`${root}/packages/shared/src/sim/movement.ts`); const cs = await import(`${root}/packages/shared/src/sim/constants.ts`);
await s.initPhysics(); await M.initNavigation();
const PRONE = cs.STANCES[2].height; const K_ = { small: 0.78, standard: 1, large: 1.18 }; const MOST = 4000;
for (const id of ids) {
  const { map } = s.loadMap(JSON.parse(readFileSync(`${root}/maps/${id}.json`, 'utf8')));
  const m = new M.Match(map, { ...s.rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, 7);
  void m.nav; const f = m.catchFloorNow(); if (!f) { console.log(id, 'no unseen floor'); continue; }
  const top = f.world.top; const ph = m.physics; const y = top + 0.07; const b = map.bounds;
  const g = m.geometry.filter((x) => x.kind !== 'barrier');
  const x0 = b ? b.min[0] : Math.min(...g.map((q) => q.min[0])), x1 = b ? b.max[0] : Math.max(...g.map((q) => q.max[0])), z0 = b ? b.min[1] : Math.min(...g.map((q) => q.min[2])), z1 = b ? b.max[1] : Math.max(...g.map((q) => q.max[2]));
  const ask = (p, gap) => { let r = m.standsInPlay(p, gap), n = 0; while (r === null && n++ < 9000) { f.step(); m.navNow?.stepHops?.(); r = m.standsInPlay(p, gap); } return r; };
  for (const name of sizes) {
    const K = K_[name]; const R = cs.PLAYER.radius * K; const gap = PRONE * K + cs_gap(); const good = new Set(), bad = new Set(); let steps = 0;
    const key = (p) => `${Math.round(p.x * 4)},${Math.round(p.y * 3)},${Math.round(p.z * 4)}`;
    const body = ph.createPlayerCollider();
    const out = (p) => {
      const first = { pos: { ...p }, velY: 0, grounded: true, stance: 2 }; const open = [{ st: first, from: -1, k: key(p) }]; const seen = new Set([open[0].k]);
      for (let i = 0; i < open.length && open.length < MOST; i++) {
        const { st } = open[i];
        const home = good.has(open[i].k) || (m.onNavmesh(st.pos) && !m.nav.stranded(st.pos));
        if (home) { for (let j = i; j >= 0; j = open[j].from) good.add(open[j].k); return { out: true, n: open.length }; }
        const stands = ph.headroom(st.pos, cs.PLAYER.height * K, R);
        for (const way of stands ? ['crawl', 'jump'] : ['crawl']) for (let k = 0; k < 16; k++) {
          let q = structuredClone(st); const yaw = (k / 16) * Math.PI * 2; const T = way === 'crawl' ? 24 : 40;
          for (let t = 0; t < T; t++) { steps++; q = mv.stepMovement(ph, body, q, { ...s.emptyInput(t), forward: 1, yaw, buttons: way === 'crawl' ? s.BUTTON_PRONE : t < 4 ? 0 : s.BUTTON_JUMP }, 1, undefined, 1, { scale: K }); }
          for (let t = 0; t < 60 && !q.grounded; t++) { steps++; q = mv.stepMovement(ph, body, q, { ...s.emptyInput(t), buttons: way === 'crawl' ? s.BUTTON_PRONE : 0 }, 1, undefined, 1, { scale: K }); }
          const kk = key(q.pos); if (seen.has(kk) || !q.grounded) continue; seen.add(kk);
          open.push({ st: q, from: i, k: kk });
        }
      }
      if (open.length < MOST) { for (const o of open) bad.add(o.k); return { out: false, n: open.length }; }
      return { out: null, n: open.length };
    };
    // The air a lying body's box fits in, a quarter metre at a time, from the pocket: does it join the play area's (a way in that isn't one out: a fall)?
    const W = 0.25, half = R * 0.8, tall = PRONE * K * 0.85; const airs = new Map();
    const leaks = (p) => { const k0 = `${Math.round(p.x / W)},${Math.round((p.y + 0.1) / W)},${Math.round(p.z / W)}`; if (airs.has(k0)) return airs.get(k0); const open = [k0]; const seen = new Set([k0]); let hit = null;
      for (let i = 0; i < open.length && open.length < 400000 && !hit; i++) { const [a, b, c] = open[i].split(',').map(Number);
        if (i % 7 === 0) { const q = { x: a * W, y: b * W, z: c * W }; const d = ph.moveRay({ ...q, y: q.y + 0.2 }, { x: 0, y: -1, z: 0 }, 8); if (d !== null) { const foot = { ...q, y: q.y + 0.2 - d + 0.02 }; if (m.onNavmesh(foot) && !m.nav.stranded(foot)) hit = foot; } else if (!m.insideBounds(q)) hit = q; }
        for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const [e, g_, h] = [a + dx, b + dy, c + dz]; const kk = `${e},${g_},${h}`; if (seen.has(kk) || g_ * W < top - 0.1 || g_ * W > top + 60) continue; seen.add(kk);
          if (ph.moveClear({ x: e * W - half, y: g_ * W + 0.08, z: h * W - half }, { x: e * W + half, y: g_ * W + tall, z: h * W + half })) open.push(kk); } }
      const r = hit ? `OPEN to ${hit.x.toFixed(1)},${hit.y.toFixed(1)},${hit.z.toFixed(1)}` : open.length >= 400000 ? 'unfinished' : `shut (${open.length} of ${W} m)`; for (const k of open) airs.set(k, r); return r; };
    let n = 0; const wrongOut = [], wrongIn = [], cut = []; let bothIn = 0, bothOut = 0;
    for (let x = Math.ceil(x0 * 2) / 2; x <= x1; x += 0.5) for (let z = Math.ceil(z0 * 2) / 2; z <= z1; z += 0.5) {
      if (box && (x < box[0] || z < box[1] || x > box[2] || z > box[3])) continue;
      const p = { x: x + 0.03, y, z: z + 0.04 };
      if (!ph.headroom(p, PRONE * K, R) || ph.headroom(p, cs.PLAYER.height * K, R)) continue;
      const down = ph.moveRay({ ...p, y: y + 0.2 }, { x: 0, y: -1, z: 0 }, 0.4); if (down === null || Math.abs(y + 0.2 - down - top) > 0.1) continue;
      if (m.onNavmesh(p)) continue;
      n++; const says = ask(p, gap); const kk = key(p); const real = good.has(kk) ? { out: true, n: 0 } : bad.has(kk) ? { out: false, n: 0 } : out(p);
      if (real.out === null) cut.push([p, says, real.n]); else if (says && !real.out) wrongIn.push([p, real.n, leaks(p)]); else if (!says && real.out) wrongOut.push([p, real.n]); else if (says) bothIn++; else bothOut++;
    }
    const at = (l) => l.slice(0, 24).map(([p, a, c]) => `${p.x.toFixed(2)},${p.z.toFixed(2)}(${c === undefined ? a : `${a} ${c}`})`).join(' ');
    console.log(`${id} ${name}: ${n} low places; both in ${bothIn}, both out ${bothOut}; CALLED OUT BUT GETS OUT ${wrongOut.length} ${at(wrongOut)}; CALLED IN BUT CAN'T ${wrongIn.length} ${at(wrongIn)} [air: ${[...new Set(wrongIn.map((w) => w[2]))].slice(0, 12).join(' | ')}]; not finished ${cut.length} ${at(cut)}; ${(steps / 1e6).toFixed(1)} M steps`);
    ph.world.removeCollider(body, false);
  }
  m.destroy?.();
}
function cs_gap() { return 0.06; }
