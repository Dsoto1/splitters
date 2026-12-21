// RECUR-TEAMS-a study (2026-12-21; prototype): how many whole matches the identities can make with no close pair, as
// Random checks them (CIEDE2000 23 normal / 12 simulated, and the owner's close groups): the cliques of the "can play
// together" graph, at 6, 7 and 8 teams, per Colour vision setting. Then a greedy search for the extra colours that add
// the most red-green 7- and 8-team matches (tritan next, then normal vision), readable on the emblem plate and not grey.
// Run: node tools/proto/teamColourCliques.mjs [step=15] [minChroma=0.10] [fixed hex,...] [minOwn ΔE=0]
import { deltaE2000, hexRgb, rgbHex, simulate } from '../../packages/client/src/game/colourSim.ts';
import { oklab } from '../../packages/client/src/frontend/teamColourPick.ts';

const TWENTY = { tide: '#00b7ff', ember: '#ff5a36', havoc: '#a800ff', frost: '#7fd6ff', onyx: '#8a8a8a', viper: '#7cff56', rift: '#c084ff', apex: '#ffd166', echo: '#00e5ff', volt: '#ffe600', vortex: '#ff4d9e', phantom: '#b3b3ff', flint: '#d97945', talon: '#e53935', surge: '#00ffd1', wraith: '#ffffff', cinder: '#ff8c42', stratus: '#4da3ff', reign: '#d4af37', rook: '#5e7fff' };
const GROUPS = [['tide', 'echo', 'surge', 'stratus'], ['ember', 'cinder', 'flint', 'talon'], ['rift', 'phantom', 'havoc'], ['apex', 'volt', 'reign']];
const step = Number(process.argv[2] ?? 15);
const minChroma = Number(process.argv[3] ?? 0.1);
const fixed = (process.argv[4] ?? '').split(',').filter(Boolean);
/** A candidate must sit at least this far (CIEDE2000, normal vision) from every identity, so it reads as a new colour, not another team's twin. */
const minOwn = Number(process.argv[5] ?? 0);
const PLATE = '#0d1119';
const MODES = { redgreen: [null, 'deutan', 'protan'], tritan: [null, 'tritan'], default: [null] };
const lum = (hex) => { const l = hexRgb(hex).map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const chroma = (hex) => { const [, a, b] = oklab(hexRgb(hex)); return Math.hypot(a, b); };
const minContrast = Math.min(...Object.values(TWENTY).map((c) => contrast(c, PLATE)));
const simCache = new Map();
const seen = (hex, v) => { const k = hex + v; if (!simCache.has(k)) simCache.set(k, v ? simulate(hexRgb(hex), v) : hexRgb(hex)); return simCache.get(k); };
const apart = (a, b, mode) => MODES[mode].every((v) => deltaE2000(seen(a, v), seen(b, v)) >= (v ? 12 : 23));

function graph(ids, colors, mode) {
  const n = ids.length;
  return ids.map((a, i) => { let m = 0n; for (let j = 0; j < n; j++) if (j !== i && apart(colors[i], colors[j], mode) && !GROUPS.some((g) => g.includes(a) && g.includes(ids[j]))) m |= 1n << BigInt(j); return m; });
}
/** Cliques of size 6, 7, 8 (counts). */
function cliques(adj) {
  const out = { 6: 0, 7: 0, 8: 0 };
  const n = adj.length;
  const rec = (size, cand, start) => {
    if (size >= 6) out[size]++;
    if (size === 8) return;
    for (let j = start; j < n; j++) if (cand & (1n << BigInt(j))) rec(size + 1, cand & adj[j], j + 1);
  };
  for (let i = 0; i < n; i++) rec(1, adj[i], i + 1);
  return out;
}
const report = (ids, colors) => Object.fromEntries(Object.keys(MODES).map((m) => [m, cliques(graph(ids, colors, m))]));

let ids = Object.keys(TWENTY);
let colors = Object.values(TWENTY);
fixed.forEach((c, k) => { ids.push(`x${k}`); colors.push(c); });
console.log('clean whole matches (cliques) at 6/7/8 teams:', JSON.stringify(report(ids, colors)));

const grid = [];
for (let r = 0; r <= 255; r += step) for (let g = 0; g <= 255; g += step) for (let b = 0; b <= 255; b += step) {
  const hex = rgbHex([r, g, b]);
  if (contrast(hex, PLATE) >= minContrast && chroma(hex) >= minChroma && colors.every((c) => deltaE2000(hexRgb(hex), hexRgb(c)) >= minOwn)) grid.push(hex);
}
const results = grid.map((hex) => {
  const I = [...ids, 'cand'];
  const C = [...colors, hex];
  const rg = cliques(graph(I, C, 'redgreen'));
  const tri = cliques(graph(I, C, 'tritan'));
  const def = cliques(graph(I, C, 'default'));
  return { hex, rg, tri, def };
});
results.sort((a, b) => b.rg[8] - a.rg[8] || b.rg[7] - a.rg[7] || b.tri[8] - a.tri[8] || b.tri[7] - a.tri[7] || b.def[8] - a.def[8]);
console.log(`next pick (grid ${grid.length}), top 15:`);
for (const x of results.slice(0, 15)) console.log(`  ${x.hex} rg ${x.rg[6]}/${x.rg[7]}/${x.rg[8]} tri ${x.tri[6]}/${x.tri[7]}/${x.tri[8]} def ${x.def[6]}/${x.def[7]}/${x.def[8]}  C ${chroma(x.hex).toFixed(2)} contrast ${contrast(x.hex, PLATE).toFixed(1)} deutan ${rgbHex(seen(x.hex, 'deutan'))}`);
