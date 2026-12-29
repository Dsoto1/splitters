import { appendFileSync, readFileSync, readdirSync } from 'node:fs';
import { beforeAll, it } from 'vitest';
import { BUTTON_JUMP, PLAYER, PhysicsWorld, buildMapGeometry, emptyInput, initPhysics, loadMap, stepMovement, type MoveState, type Vec3, type WorldBox } from '../src/index.ts';
import { initNavigation } from '../src/match.ts';
import { mapNavigation } from '../src/sim/mapNav.ts';
import { mantleLedge } from '../src/sim/moves.ts';
import { makeMap } from './helpers.ts';
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
const DIR = new URL('../../../maps/', import.meta.url), PART = 0;
function count(name: string, p: PhysicsWorld, all: Vec3[], gravity: number) {
  const t0 = Date.now(), step = Math.max(1, Math.ceil(all.length / 3000)), places = all.filter((_, i) => i % step === 0);
  let old = false, armed = false, last = { x: 0, y: 0, z: 0 }, room = 0; const mc = p.moveCharacter.bind(p), hr = p.headroom.bind(p);
  p.moveCharacter = (...a) => { armed = false; const r = mc(...a); last = r.feet; armed = a[2].y > 0 && r.movedY < a[2].y - 1e-4; return r; };
  p.headroom = (f, ...r) => { if (armed && f.x === last.x && f.z === last.z && Math.abs(f.y - last.y - 0.1) < 1e-9) { armed = false; const ok = hr(f, ...r); if (ok) room++; return old ? false : ok; } return hr(f, ...r); };
  const c = p.createPlayerCollider(); let path: string[] = []; const run = (x: number, y: number, z: number, yaw: number, goal: number, need: number) => { path = []; let over = false; const fx = Math.sin(yaw), fz = Math.cos(yaw); let s: MoveState = { pos: { x, y, z }, velY: 0, grounded: true }; for (let t = 0; t < 120; t++) { armed = false; s = stepMovement(p, c, s, { ...emptyInput(t), forward: 1, yaw, buttons: BUTTON_JUMP }, 1, undefined, undefined, { gravity }); const along = (s.pos.x - x) * fx + (s.pos.z - z) * fz; if ((s.pos.y > goal && along > need) || (s.grounded && s.pos.y > goal - 0.05 && s.pos.y < goal + 0.25)) over = true; path.push(`${along.toFixed(2)}/${(s.pos.y - y).toFixed(2)}/${s.velY.toFixed(1)}${s.grounded ? 'g' : ''}`); } return over; };
  let climbs = 0, touched = 0, up = 0, down = 0, both = 0, neither = 0; const reached: number[][] = [], fresh: number[][] = []; const where: string[] = [], spots = new Set<string>();
  for (const q of places) for (let k = 0; k < 16; k++) { const yaw = (k * Math.PI) / 8, fx = Math.sin(yaw), fz = Math.cos(yaw), y = q.y + 0.02;
    const face = p.raycastWorld({ x: q.x, y: y + 1, z: q.z }, { x: fx, y: 0, z: fz }, 3); if (face === null) continue;
    for (const back of [0.01, 0.05, 0.12, 0.35]) { const d = face - PLAYER.radius - back; if (d < 0) continue; const x = q.x + fx * d, z = q.z + fz * d; if (!hr({ x, y, z }, PLAYER.height)) continue; const led = mantleLedge(p, { x, y, z }, yaw, true, PLAYER.radius, PLAYER.height); if (!led) continue; climbs++;
      const goal = y + led.rise - 0.05, need = PLAYER.radius + back; old = false; room = 0; const nu = run(x, y, z, yaw, goal, need), pn = path; const lip = [x + fx * (need + 0.2), y + led.rise, z + fz * (need + 0.2)]; if (!room) { if (nu) reached.push(lip); continue; } touched++; old = true; const ou = run(x, y, z, yaw, goal, need), po = path; old = false; if (ou) reached.push(lip); else if (nu) fresh.push([...lip, x, y, z, k * 22.5]);
      if (nu && !ou) { up++; spots.add([x, y, z].map((v) => Math.round(v)).join()); } else if (ou && !nu) { down++; } else if (nu) both++; else neither++;
      if (nu !== ou && where.length < 4) where.push((nu ? 'UP ' : 'DOWN ') + [x, y, z].map((v) => v.toFixed(2)).join(',') + ' deg ' + k * 22.5 + ' rise ' + led.rise.toFixed(2)); if (ou && !nu) appendFileSync('/tmp/down.txt', `${name} ${[x, y, z].map((v) => v.toFixed(2))} deg ${k * 22.5} back ${back} rise ${led.rise.toFixed(2)}\n new ${pn.slice(0, 40).join(' ')}\n old ${po.slice(0, 40).join(' ')}\n`); } }
  appendFileSync('/tmp/maps.txt', JSON.stringify({ map: name, places: places.length, of: all.length, climbs, touched, up, down, both, neither, spots: spots.size, fresh: fresh.filter((f) => !reached.some((r) => Math.hypot(r[0]! - f[0]!, r[2]! - f[2]!) < 1.5 && Math.abs(r[1]! - f[1]!) < 0.25)).map((f) => f.map((v) => +v.toFixed(2))), s: Math.round((Date.now() - t0) / 1000), where }) + '\n'); p.removeCollider(c); p.free();
}
it('maps', { timeout: 7_200_000 }, () => {
  if (PART === 0) { const tiles: never[] = []; for (let x = 0; x < 5; x++) for (let y = 0; y < 4; y++) (tiles as unknown[]).push({ id: 'y' + x + y, tile: 'core.yard', x, y, z: 0, rotation: 0 }); for (const pitch of [0, 0.05]) count('CONTROL ' + pitch, new PhysicsWorld([...buildMapGeometry(makeMap(tiles)), { min: [12, 0, 9.5], max: [20, 1.8, 13.5], kind: 'wall', sourceId: 'b', pitch } as WorldBox]), [14, 15, 16, 17, 18].map((x) => ({ x, y: 0, z: 8.3 })), 1); }
  for (const f of readdirSync(DIR).filter((f) => f.endsWith('.json')).sort().filter((_, i) => i % 3 === PART)) { const l = loadMap(readFileSync(new URL(f, DIR), 'utf8')); if (!l.ok) { appendFileSync('/tmp/maps.txt', f + ' did not load\n'); continue; }
    const { physics, nav, phys } = mapNavigation(l.map); const all = nav.mainPlaces().map((v) => ({ ...v })); nav.destroy(); count(f.slice(0, -5), physics, all, phys.gravity); }
});
