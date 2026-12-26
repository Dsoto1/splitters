// office-loops.mts <tree> <map>: every body size steered from point to point once round the desk and once round the table of the three offices, both ways, and in at one door and out at the other, by the game's own movement
import { readFileSync } from 'node:fs'; const [tree, file] = process.argv.slice(2) as string[]; const S: any = await import(`${tree}/packages/shared/src/index.ts`); await S.initPhysics();
const map = S.loadMap(readFileSync(file!, 'utf8')).map; const W = new S.PhysicsWorld([...S.buildMapGeometry(map), ...S.propBoxes(map, true), ...S.blockBoxes(map, true)], S.mapTerrainMesh(map), S.environmentShapes(map)); const c = W.createPlayerCollider(); const HZ = S.TICK_RATE;
const loops: [string, number[][]][] = [
  ['round the desk', [[4.27, 7.75], [2.0, 7.72], [0.62, 7.9], [0.62, 10.6], [2.6, 10.64], [3.5, 10.35], [4.27, 10.0], [4.27, 7.75]]],
  ['round the table', [[4.27, 7.75], [4.27, 10.0], [4.75, 10.4], [5.5, 10.88], [7.38, 10.9], [7.41, 7.9], [6.4, 7.66], [4.27, 7.66]]],
  ['in at one door, out at the other', [[1.9, 4.2], [1.9, 6.6], [2.35, 7.72], [4.27, 7.72], [5.9, 7.2], [5.9, 4.2]]]];
for (const size of ['small', 'standard', 'large']) { const scale = S.BODY_SIZES[size].scale; let ok = 0, all = 0; const lines: string[] = [];
  for (const f of [0, 1, 2]) for (const [n, L] of loops) for (const back of [0, 1]) { all++; const P = (back ? [...L].reverse() : L).map(([px, pz]) => [-104 - (f === 1 && !n.startsWith('in at') ? 8 - px! : px!), -72 - pz!]);
      let s: any = { pos: { x: P[0]![0]!, y: 4 * f + 0.05, z: P[0]![1]! }, velY: 0, grounded: true }; let i = 1, k = 0; for (; k < 25 * HZ && i < P.length; k++) { const [x, z] = P[i]!; const yaw = Math.atan2(x! - s.pos.x, z! - s.pos.z); s = S.stepMovement(W, c, s, { ...S.emptyInput(k + 1), forward: 1, right: 0, yaw, buttons: 0 }, 1, undefined, 1, { scale }); if (Math.hypot(s.pos.x - x!, s.pos.z - z!) < 0.12) i++; }
      if (i >= P.length) ok++; else lines.push(`   ${f} ${n}${back ? ' back' : ''}: stops at px ${(-104 - s.pos.x).toFixed(2)} pz ${(-72 - s.pos.z).toFixed(2)} on the way to point ${i} of ${P.length - 1}`); }
  console.log(size, `${ok} of ${all}`); for (const l of lines) console.log(l); }
