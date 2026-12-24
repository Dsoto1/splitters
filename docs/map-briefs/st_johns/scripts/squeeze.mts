// Can a body get through an opening it shouldn't? argv: tree map size x y z axis half [reach]
// The opening's middle on the floor, the axis one passes it along (x or z), half its width. Bodies start on both sides, 0.6 to 2.4 m off and all along its width, and go at
// it straight and on a slant in every way a player can: walk, sprint, jump, jump with the legs tucked, crouch, crawl, roll, slide. DAMAGED=1: everything that can break is gone.
// Prints for every way of moving how many got through, from each side, and the first few that did. Run it on a map where the opening is known to let people through as well.
import { readFileSync } from 'node:fs';
const [tree, file, size, ...a] = process.argv.slice(2) as string[]; const [x0, y0, z0] = a.slice(0, 3).map(Number) as [number, number, number]; const ax = a[3] === 'x' ? 0 : 2, half = Number(a[4]), secs = Number(a[5] ?? 4);
const S: any = await import(`${tree}/packages/shared/src/index.ts`); await S.initPhysics(); const map = S.loadMap(readFileSync(file!, 'utf8')).map; const scale = S.BODY_SIZES[size!].scale, HZ = S.TICK_RATE;
const things = process.env.DAMAGED ? [] : [...S.propBoxes(map, true), ...S.blockBoxes(map, true)]; const W = new S.PhysicsWorld([...S.buildMapGeometry(map), ...things], S.mapTerrainMesh(map), S.environmentShapes(map)); const c = W.createPlayerCollider();
const J = 1, RUN = 128, DUCK = 256, PRONE = 512, DODGE = 262144;
const WAYS: Record<string, (k: number) => number> = { walk: () => 0, sprint: () => RUN, jump: (k) => (k % 24 < 4 ? J : 0), 'sprint and jump': (k) => RUN | (k % 24 < 4 ? J : 0), 'jump, legs tucked': (k) => (k % 60 < 4 ? J : 0) | (k % 60 > 5 && k % 60 < 50 ? DUCK : 0),
  'jump at the wall, then crouch': (k) => (k % 90 < 4 ? J | RUN : 0) | (k % 90 > 14 ? DUCK : 0), crouch: () => DUCK, crawl: () => PRONE, roll: (k) => DUCK | (k % 40 < 3 ? DODGE : 0), dodge: (k) => RUN | (k % 40 < 3 ? DODGE : 0), slide: (k) => RUN | (k % 60 > 30 ? DUCK : 0) };
const got: string[] = []; const line: string[] = []; let all = 0, through = 0;
for (const [way, press] of Object.entries(WAYS)) { const n = [0, 0], of = [0, 0];
  for (const side of [-1, 1]) for (const u of [-0.9, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.9]) for (const off of [0.6, 1.5, 2.4]) for (const lean of [-0.5, 0, 0.5]) {
    const at = [x0, y0, z0] as [number, number, number], ux = ax === 0 ? 2 : 0; at[ax]! += side * (0.25 + 0.4 * scale + off); at[ux]! += u * half;
    const d = W.raycastWorld({ x: at[0], y: at[1] + 1.2, z: at[2] }, { x: 0, y: -1, z: 0 }, 4); if (d == null) continue; at[1] = at[1] + 1.2 - d;
    if (!W.boxClear({ x: at[0], y: at[1] + 1, z: at[2] }, { x: 0.35 * scale, y: 0.8 * scale, z: 0.35 * scale })) continue;
    let s: any = { pos: { x: at[0], y: at[1] + 0.03, z: at[2] }, velY: 0, grounded: true }; const to = ax === 0 ? (side > 0 ? -Math.PI / 2 : Math.PI / 2) : side > 0 ? Math.PI : 0; all++; of[(side + 1) / 2]!++;
    for (let k = 0; k < secs * HZ; k++) { const drift = k < HZ ? lean : 0; s = S.stepMovement(W, c, s, { ...S.emptyInput(k + 1), forward: 1, right: 0, yaw: to + drift, buttons: press(k) }, 1, undefined, 1, { scale }); const p = [s.pos.x, s.pos.y, s.pos.z];
      if ((p[ax]! - [x0, y0, z0][ax]!) * side < -(0.25 + 0.4 * scale)) { if (Math.abs(p[ux]! - [x0, y0, z0][ux]!) < half + 1) { through++; n[(side + 1) / 2]!++; if (got.length < 6) got.push(`${way} from ${at.map((v) => v.toFixed(2)).join(',')} out at ${p.map((v) => v.toFixed(2)).join(',')} after ${(k / HZ).toFixed(1)} s`); } break; } }
  }
  line.push(`${way} ${n[0]}/${of[0]} and ${n[1]}/${of[1]}`); }
console.log(`${size}${process.env.DAMAGED ? ', all broken' : ''}: ${through} of ${all} got through | ${line.join(' | ')}`); for (const g of got) console.log('   ', g);
