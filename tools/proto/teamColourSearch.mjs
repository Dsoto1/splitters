// RECUR-TEAMS-a study (2026-12-21; prototype, not shipped): search for extra team colours that Random can pair with
// the most of the owner's 20 under the checks Random makes (frontend/randomTeam.ts, teamColourPick.ts: CIEDE2000, bar
// 23 under normal vision, 12 under each simulation; Red-green safe = normal + deutan + protan, Tritanopia = normal +
// tritan). No colour clears all 20 under red-green (the best one still sits 5 under the bar from its nearest), so the
// search counts clashes instead: how many of the 20 (and of the candidates already picked) a colour can't play beside,
// red-green first, then tritan, then normal vision. Kept: readable on the card's emblem plate (#0d1119: WCAG contrast at
// least the lowest of the 20's) and a real team colour (OKLCH chroma ≥ 0.10, not a grey: Onyx and Wraith are those).
// Run: node tools/proto/teamColourSearch.mjs [step=5] [minChroma=0.10]
import { deltaE2000, hexRgb, rgbHex, simulate } from '../../packages/client/src/game/colourSim.ts';
import { oklab } from '../../packages/client/src/frontend/teamColourPick.ts';

export const TWENTY = ['#00b7ff', '#ff5a36', '#a800ff', '#7fd6ff', '#8a8a8a', '#7cff56', '#c084ff', '#ffd166', '#00e5ff', '#ffe600', '#ff4d9e', '#b3b3ff', '#d97945', '#e53935', '#00ffd1', '#ffffff', '#ff8c42', '#4da3ff', '#d4af37', '#5e7fff'];
const PLATE = '#0d1119';
const step = Number(process.argv[2] ?? 5);
const minChroma = Number(process.argv[3] ?? 0.1);

const lum = (hex) => {
  const l = hexRgb(hex).map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const minContrast = Math.min(...TWENTY.map((c) => contrast(c, PLATE)));
const chroma = (hex) => { const [, a, b] = oklab(hexRgb(hex)); return Math.hypot(a, b); };
const hue = (hex) => { const [, a, b] = oklab(hexRgb(hex)); return ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360; };

const MODES = { redgreen: [null, 'deutan', 'protan'], tritan: [null, 'tritan'], default: [null] };
const seen = (rgb, v) => (v ? simulate(rgb, v) : rgb);
const clashes = (a, b, mode) => MODES[mode].some((v) => deltaE2000(seen(hexRgb(a), v), seen(hexRgb(b), v)) < (v ? 12 : 23));
const count = (hex, set, mode) => set.filter((s) => clashes(hex, s, mode)).length;

console.log('the 20, how many of the other 19 each clashes with (red-green / tritan / default):');
console.log('  ' + TWENTY.map((c, i) => { const o = TWENTY.filter((_, j) => j !== i); return `${c} ${count(c, o, 'redgreen')}/${count(c, o, 'tritan')}/${count(c, o, 'default')}`; }).join(', '));

const grid = [];
for (let r = 0; r <= 255; r += step) for (let g = 0; g <= 255; g += step) for (let b = 0; b <= 255; b += step) {
  const hex = rgbHex([r, g, b]);
  if (contrast(hex, PLATE) >= minContrast && chroma(hex) >= minChroma) grid.push(hex);
}
console.log(`grid: ${grid.length} colours (step ${step}; contrast ≥ ${minContrast.toFixed(2)} on ${PLATE}, chroma ≥ ${minChroma})`);

/** Least ΔE (minus its bar) to the set, in the mode's views: the tie-break, so a pick sits mid-gap. */
const margin = (hex, set, mode) => Math.min(...MODES[mode].flatMap((v) => set.map((s) => deltaE2000(seen(hexRgb(hex), v), seen(hexRgb(s), v)) - (v ? 12 : 23))));

function rank(set) {
  return grid
    .map((hex) => ({ hex, rg: count(hex, set, 'redgreen'), tri: count(hex, set, 'tritan'), def: count(hex, set, 'default'), m: margin(hex, set, 'redgreen') }))
    .sort((a, b) => a.rg - b.rg || a.tri - b.tri || a.def - b.def || b.m - a.m);
}
const set = [...TWENTY];
for (let k = 0; k < 3; k++) {
  const r = rank(set).filter((x) => !set.includes(x.hex));
  console.log(`\npick ${k + 1} (given ${set.length}): top 12`);
  for (const x of r.slice(0, 12)) console.log(`  ${x.hex} clashes rg ${x.rg} tri ${x.tri} def ${x.def}  rg-margin ${x.m.toFixed(1)}  hue ${hue(x.hex).toFixed(0)} C ${chroma(x.hex).toFixed(2)} contrast ${contrast(x.hex, PLATE).toFixed(1)}  deutan ${rgbHex(simulate(hexRgb(x.hex), 'deutan'))}`);
  set.push(r[0].hex);
}
