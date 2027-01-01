// vehicle-fits.mts <tree> <map> <places.json>: the way a bot would drive from each vehicle to each place: does the vehicle fit along it, and if not, where is it too narrow?
// places.json as drives-out.mts takes it. (No match is played: the foot way and the driver's own fit check, FitCheck. At the wheel a bot then tries a way round the narrow place.)
import { readFileSync } from 'node:fs';
const [tree, file, pf] = process.argv.slice(2) as string[]; const S: any = await import(`${tree}/packages/shared/src/index.ts`), M: any = await import(`${tree}/packages/shared/src/match.ts`), V: any = await import(`${tree}/packages/shared/src/bots/vehicles.ts`); await S.initPhysics(); await M.initNavigation();
const map = S.loadMap(readFileSync(file!, 'utf8')).map; const P = JSON.parse(readFileSync(pf!, 'utf8')); const match = new M.Match(map, { ...S.rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0 }, 1); for (let k = 0; k < 40; k++) match.step(); const nav = (match as any).nav;
const ground = (x: number, z: number) => 20 - (match.physics.raycastWorld({ x, y: 20, z }, { x: 0, y: -1, z: 0 }, 40) ?? 20); let ok = 0, n = 0;
for (const [key, goals] of Object.entries<any>(P)) { const [kind, spot] = key.split('@'); const [sx, sz] = (spot ?? '0,0').split(',').map(Number) as [number, number]; const m = match.mounts.filter((x: any) => x.def.id === kind).sort((a: any, b: any) => Math.hypot(a.pos.x - sx, a.pos.z - sz) - Math.hypot(b.pos.x - sx, b.pos.z - sz))[0];
  for (const [name, [bx, bz]] of Object.entries<any>(goals)) { n++; const path = nav.findPath({ ...m.pos }, { x: bx, y: ground(bx, bz), z: bz }); if (!path) { console.log(`  ${kind} -> ${name}: no way`); continue; }
    const view = (match as any).mountView?.(m) ?? { ...m, half: m.def.half, routeHalfWidth: V.routeHalfWidth?.(m.def) ?? m.def.routeHalfWidth ?? Math.min(m.def.half[0], m.def.half[2]) }; const f = new V.FitCheck(match.physics, view, path); const r = f.run(Infinity); if (r) ok++;
    console.log(`  ${kind} -> ${name}: ${r ? 'fits' : 'too narrow at ' + JSON.stringify(f.shut).slice(0, 160)}`); } }
console.log(`${file!.split('/').pop()}: ${ok} of ${n} fit`); process.exit(0);
