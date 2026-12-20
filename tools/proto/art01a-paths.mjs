// PROTO art01-a (proto/art01-study, never merged): writes the camera paths of the study map in lane B's own format
// (tools/perf/art-baseline.mjs --path): one file per courtyard, five stops each (approach, covered, overhead, near, far), and round three's sixth, `silt`: at the
// water's edge on the silt, looking across it to the path, so lane B's ground patch (lower left of the view: 5-40 % across,
// 62-90 % down) lies on dry silt at 16:9, phone and split sizes.
//   node tools/proto/art01a-paths.mjs        -> docs/design/art/art01a-paths/path-art01_study-<jt|jp|st|sp>.json
// pos is where the seat's feet go; yaw 0 looks along +z, pitch is down when negative (as lane B's paths).
import { writeFileSync } from 'node:fs';
export const Q = { jt: [-30, -30], jp: [30, -30], st: [-30, 30], sp: [30, 30], jc: [-32, -88], dc: [32, -88], jw: [-32, -152], dw: [32, -152] };
// proto/as-span: the span courtyards (jc dc jw dw) take the same stops, plus `span`: at the foot of the steps looking
// up at the span (its approach face, the three diamonds, the cap).
const SPAN_KEYS = new Set(['jc', 'dc', 'jw', 'dw']);
const r = (v) => Math.round(v * 1000) / 1000;
const look = (p, q) => r(Math.atan2(q[0] - p[0], q[1] - p[1]));
export function stops([x, z]) {
  const sunken = z > 0; // Sunken's silt is a narrow strip, widest at the courtyard's back
  const span = Object.entries(Q).some(([k, c]) => SPAN_KEYS.has(k) && c[0] === x && c[1] === z);
  return [
    ...(span ? [{ name: 'span', pos: [x, 0.1, z + 3], yaw: 0, pitch: 0.32, note: 'on the path 5 m before the first step, looking up at the span: approach face, diamonds, cap' }] : []),
    { name: 'approach', pos: [x, 0.1, z - 9], yaw: 0, pitch: -0.05, note: 'on the limestone path, 22 m from the gateway, looking at it' },
    { name: 'covered', pos: [x, 0.9, z + 13.4], yaw: look([0, 13.4], [-6, -14]), pitch: -0.12, note: 'inside the gateway (under its lintel), eye height, looking back over the path toward the bank' },
    { name: 'overhead', pos: [x - 4, 30, z - 6], yaw: 0, pitch: -1.35, hold: true, note: '30 m over the bank-to-path strip, looking down' },
    { name: 'near', pos: [x - 1.2, 0.1, z - 14], yaw: look([-1.2, -14], [-9, -8]), pitch: -0.3, note: 'at the path\'s edge, the ground 2 to 8 m away, the bank and the water beyond' },
    sunken
      ? { name: 'silt', pos: [x - 10.8, 0.1, z - 27], yaw: 1.3, pitch: -0.3, note: 'on the silt strip at the water\'s edge (its widest, 2.5 m), looking across it to the sand and the path; the lower-left patch lies on silt' }
      : { name: 'silt', pos: [x - 10.5, 0.1, z - 14], yaw: 1.2, pitch: -0.3, note: 'on the silt at the water\'s edge, looking across it to the clay and the path; the lower-left patch lies on silt' },
    { name: 'far', pos: [x + 6, 0, z - 28], yaw: look([6, -28], [-8, 10]), pitch: -0.03, note: 'eye height from the courtyard\'s far corner, a 40 m sightline across the ground to the bank' },
  ];
}
if (import.meta.url === new URL(process.argv[1], 'file://').href) {
  for (const [k, c] of Object.entries(Q)) writeFileSync(new URL(`../../docs/design/art/art01a-paths/path-art01_study-${k}.json`, import.meta.url), JSON.stringify(stops(c), null, 1) + '\n');
  console.log('paths written');
}
