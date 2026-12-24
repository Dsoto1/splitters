// who opens the cellar's two doors: a standing player on every spot of the landing, the game's own doors. argv: tree map out.json x0 x1 z0 z1 y
import { readFileSync, writeFileSync } from 'node:fs';
const [tree, file, out, ...n] = process.argv.slice(2) as string[]; const S: any = await import(`${tree}/packages/shared/src/index.ts`); await S.initPhysics();
const Sc: any = S.Scenario ? S : await import(`${tree}/packages/shared/src/sim/scenario.ts`); const [x0, x1, z0, z1, y] = n.map(Number) as number[];
const map = S.loadMap(readFileSync(file!, 'utf8')).map; const W = new S.PhysicsWorld([...S.buildMapGeometry(map)], S.mapTerrainMesh(map), S.environmentShapes(map));
const me: any = { slot: 0, alive: true, team: 0, pos: { x: 0, y: 0, z: 0 } }; const tick = { n: 0 }; const ev: any[] = [];
const sc = new Sc.Scenario(map, W, { get tick() { return tick.n; }, players: () => [me], actors: () => [me], teamOf: () => 0, hurt: () => {}, blast: () => {}, endRound: () => {}, encounter: () => {}, encounterAlive: () => 0, setPickupEnabled: () => {}, emit: (e: any) => ev.push(e) });
const doors = map.entities.map((e: any, i: number) => ({ e, i })).filter(({ e }: any) => e.kind === 'door' && e.auto && e.position[0] > x0! - 4 && e.position[0] < x1! + 4 && e.position[2] > z0! - 4 && e.position[2] < z1! + 4 && Math.abs(e.position[1] - y!) < 1);
for (const { e, i } of doors) console.log('door', i, e.id, e.position.map((q: number) => +q.toFixed(3)).join(' '), 'yaw', (e.yaw ?? 0).toFixed(2));
const rows: any[] = []; const count = [0, 0, 0]; const openOf = () => { const st = new Map<number, number>(); for (const q of ev) if (q.e === 'door') st.set(q.i, q.open); return st; };
for (let x = x0! + 0.1; x < x1!; x += 0.2) for (let z = z0! + 0.1; z < z1!; z += 0.2) { me.pos = { x: 1000, y: 0, z: 1000 }; for (let k = 0; k < S.TICK_RATE * 2.6; k++) { tick.n++; sc.step?.(tick.n); } me.pos = { x, y: y!, z }; for (let k = 0; k < 4; k++) { tick.n++; sc.step?.(tick.n); } const st = openOf(), o = doors.filter(({ i }: any) => st.get(i) === 1).length; count[o]!++; rows.push([+x.toFixed(2), +z.toFixed(2), o]); }
writeFileSync(out!, JSON.stringify(rows)); const T = rows.length; console.log(`${T} spots: no door ${count[0]}, one ${count[1]}, both ${count[2]} (${(100 * count[2]! / T).toFixed(0)} %)`); process.exit(0);
