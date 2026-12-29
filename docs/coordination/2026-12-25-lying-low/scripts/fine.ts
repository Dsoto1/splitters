// fine.ts <checkout>: the least gap each body crawls out through, to the centimetre, and by which way it left the pen.
const root = process.argv[2];
const s = await import(`${root}/packages/shared/src/index.ts`); const M = await import(`${root}/packages/shared/src/match.ts`);
const { makeMap } = await import(`${root}/packages/shared/test/helpers.ts`);
await s.initPhysics(); await M.initNavigation();
const block = (id, position, size) => ({ id, kind: 'block', position, size, yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 });
const pen = (gap, thick = 0.5) => {
  const doc = makeMap([{ id: 'yard', tile: 'core.yard', x: 0, y: 0, z: 0, rotation: 0, edges: { '0,0,0:E': 'open' } }], [[0, 0, 0]]);
  doc.bounds = { min: [-20, -20], max: [20, 20], style: 'invisible', height: 8 };
  doc.entities.push(block('north', [12, 0, 13.25], [3, 5, 0.5]), block('south', [12, 0, 10.75], [3, 5, 0.5]), block('east', [13.25, 0, 12], [0.5, 5, 3]), block('west', [11 - thick / 2, gap - 0.05, 12], [thick, 5, 3]));
  return doc;
};
const T = 60;
const crawl = (g, size, thick, yaw, buttons) => {
  const m = new M.Match(pen(g, thick), s.DEFAULT_RULES['core.deathmatch']);
  const me = m.addHuman('me'); m.step(); me.size = size;
  me.move = { pos: { x: 12, y: -0.04, z: 12 }, velY: 0, grounded: true };
  let r = null; let top = 0;
  for (let i = 1; i <= 5 * T && !r; i++) { m.queueInputs(me.slot, [{ seq: i, forward: 1, right: 0, yaw, pitch: 0, buttons }]); m.step(); const p = me.move.pos; top = Math.max(top, p.y); if (Math.hypot(p.x - 12, p.z - 12) > 1.45 + thick) r = `out at ${(i / T).toFixed(1)} s, ${p.x.toFixed(1)},${p.y.toFixed(2)},${p.z.toFixed(1)}, highest ${top.toFixed(2)}`; }
  m.destroy?.(); return r;
};
for (const [name, size] of [['tiny', 0.507], ['small', 0.78], ['standard', 1], ['large', 1.18]]) for (const thick of [0.5, 2]) {
  const ok = []; for (let g = 40; g <= 112; g++) { const r = crawl(g / 100, size, thick, -Math.PI / 2, s.BUTTON_PRONE); if (r) ok.push(g); }
  const runs = []; for (const g of ok) { const l = runs.at(-1); if (l && g === l[1] + 1) l[1] = g; else runs.push([g, g]); }
  console.log(name, `lying ${(0.8 * size).toFixed(3)}, wall ${thick} m thick: gets out at gaps (cm)`, runs.map((r) => r.join('-')).join(', '));
}
console.log('large at 0.70:', crawl(0.7, 1.18, 0.5, -Math.PI / 2, s.BUTTON_PRONE));
