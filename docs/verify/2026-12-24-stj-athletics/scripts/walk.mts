// Players' own bodies between named places, moved by the game's own movement: every way the bots' navmesh gives, both ways.
//   node --experimental-transform-types --no-warnings walk.mts <tree> <map.json> <places.json> <small|standard|large>
// <tree>: absolute path of a checkout whose pieces the map needs. places.json: {"places": {"name": [x, y, z], …}}.
// GAITS=walk,run,crouch picks how they go (walk,run when not given); SHARD=0/4 walks every fourth start (walkall.sh runs them all).
// Made after the campus session's walkers.mts; ladders and water are handed to the movement as a match does, and a body that comes no
// nearer to its next point for 3 s counts as stopped.
import { readFileSync } from 'node:fs';

const [tree, file, places, size] = process.argv.slice(2) as string[];
const S: any = await import(`${tree}/packages/shared/src/index.ts`);
const N: any = await import(`${tree}/packages/shared/src/nav/index.ts`);
await S.initPhysics();
await N.initNavigation();
const scale = S.BODY_SIZES[size!]?.scale;
if (!scale) throw new Error(`small, standard or large, not ${size}`);

const map = S.loadMap(readFileSync(file!, 'utf8')).map;
const boxes = [...S.buildMapGeometry(map), ...S.propBoxes(map, true), ...S.blockBoxes(map, true)];
const world = new S.PhysicsWorld(boxes, S.mapTerrainMesh(map), S.environmentShapes(map));
const nav = N.NavWorld.build(boxes, S.mapTerrainMesh(map), S.navLinks(map.entities, world));
const body = world.createPlayerCollider();
const env = { scale, ladders: S.mapLadders(map.entities), liquids: S.mapLiquids(map.entities) };
const HZ = S.TICK_RATE;
const BUTTONS: Record<string, number> = { walk: 0, run: S.BUTTON_SPRINT, crouch: S.BUTTON_CROUCH };
const gaits = (process.env.GAITS ?? 'walk,run').split(',');
const [shard, shards] = (process.env.SHARD ?? '0/1').split('/').map(Number) as [number, number];

const step = (s: any, k: number, yaw: number, buttons: number) =>
  S.stepMovement(world, body, s, { ...S.emptyInput(k), forward: 1, right: 0, yaw, buttons }, 1, undefined, 1, env);
const floorUnder = (p: any) => {
  const h = world.raycastWorld({ x: p.x, y: p.y + 1.2, z: p.z }, { x: 0, y: -1, z: 0 }, 3);
  return h === null || h === undefined ? p.y : p.y + 1.2 - (typeof h === 'number' ? h : (h.distance ?? h.toi));
};
const at = (p: any) => [p.x, p.y, p.z].map((v: number) => v.toFixed(2)).join(', ');

const P: Record<string, [number, number, number]> = JSON.parse(readFileSync(places!, 'utf8')).places;
const names = Object.keys(P);
const V = ([x, y, z]: number[]) => ({ x, y, z });
const failed: string[] = [];
let walks = 0;
let arrive = 0;
let noWay = 0;
for (const [i, a] of names.entries()) {
  if (i % shards !== shard) continue;
  for (const b of names) {
    if (a === b) continue;
    const path = nav.findPath(V(P[a]!), V(P[b]!), 0, false, 0, false, scale > 1.1);
    const end = path?.at(-1);
    if (!end || path.length < 2 || Math.hypot(end.x - P[b]![0], end.z - P[b]![2]) > 1.3 || Math.abs(end.y - P[b]![1]) > 1.5) {
      noWay++;
      failed.push(`no way ${a} -> ${b}`);
      continue;
    }
    for (const gait of gaits) {
      walks++;
      let s: any = { pos: { x: path[0].x, y: floorUnder(path[0]) + 0.02, z: path[0].z }, velY: 0, grounded: true };
      let next = 1;
      let nearest = 1e9;
      let since = 0;
      for (let k = 0; next < path.length && k - since < 3 * HZ; k++) {
        const t = path[next];
        const far = Math.hypot(t.x - s.pos.x, t.z - s.pos.z);
        if (far < (next === path.length - 1 ? 0.4 : 0.3) && Math.abs(t.y - s.pos.y) < 1.6) {
          next++;
          nearest = 1e9;
          since = k;
          continue;
        }
        const left = far + Math.abs(t.y - s.pos.y); // (up a ladder counts as getting nearer)
        if (left < nearest - 0.05) {
          nearest = left;
          since = k;
        }
        const ladder = t.y - s.pos.y > 1.6 && env.ladders.find((l: any) => Math.hypot(l.pos.x - s.pos.x, l.pos.z - s.pos.z) < 1.6);
        s = step(s, k + 1, ladder ? ladder.yaw + Math.PI : Math.atan2(t.x - s.pos.x, t.z - s.pos.z), ladder ? 0 : BUTTONS[gait]!);
      }
      if (next >= path.length) arrive++;
      else failed.push(`${gait} ${a} -> ${b} stops at ${at(s.pos)} (point ${next} of ${path.length}: ${at(path[next])})`);
    }
  }
}
console.log(`${size}: ${walks} walks, ${arrive} arrive, ${walks - arrive} do not, ${noWay} pairs without a way`);
for (const f of failed) console.log('  ', f);
process.exit(0);
