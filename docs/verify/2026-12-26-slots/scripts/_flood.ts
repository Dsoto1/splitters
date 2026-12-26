// _flood.ts <map>: every place a player can get to from the starts in the real sim (walk, sprint-jump, crouch), and which of them don't lead back to a start
import { readFileSync, writeFileSync } from 'node:fs';
import { BUTTON_CROUCH, BUTTON_JUMP, BUTTON_SPRINT, initPhysics, loadMap, rulesForMode } from '../../packages/shared/src/index.ts';
import { Match, initNavigation } from '../../packages/shared/src/match.ts';
import { readPropMesh } from '../../packages/server/src/propMeshes.ts';
await Promise.all([initPhysics(), initNavigation()]);
const id = process.argv[2]!, C = 0.9, H = 0.7; const map: any = (loadMap(readFileSync(`${process.env.SLOTS}/maps/${id}.json`, 'utf8')) as any).map;
const m: any = new Match(map, { ...rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0, respawnDelayTicks: 1 } as any, 1, { propMeshes: readPropMesh } as any);
const me = m.addHuman('probe')!; for (let i = 0; i < 600 && m.phase !== 'playing'; i++) m.step();
let seq = 1; const step = (yaw: number, f: number, b: number) => { m.queueInputs(me.slot, [{ seq: seq++, forward: f, right: 0, yaw, pitch: 0, buttons: b }]); m.step(); };
type P = { x: number; y: number; z: number }; const key = (p: P) => `${Math.round(p.x / C)},${Math.round(p.y / H)},${Math.round(p.z / C)}`;
const put = (p: P) => { for (let i = 0; i < 30 && !me.alive; i++) m.step(); me.health = 1e4; me.size = 1; me.outsideTicks = 0; me.move = { pos: { x: p.x, y: p.y + 0.03, z: p.z }, velY: 0, grounded: true }; };
const at = new Map<string, P>(), back = new Map<string, Set<string>>(), roots: string[] = [], q: string[] = []; let died = 0, outside = new Map<string, P>();
const add = (p: P, from?: string) => { const k = key(p); if (!at.has(k)) { at.set(k, { ...p }); q.push(k); } if (from && from !== k) { let s = back.get(k); if (!s) back.set(k, (s = new Set())); s.add(from); } return k; };
for (const e of map.entities) if (e.kind === 'spawn') { put({ x: e.position[0], y: e.position[1] + 0.1, z: e.position[2] }); for (let i = 0; i < 20; i++) step(0, 0, 0); if (me.alive && me.move.grounded) roots.push(add(me.move.pos)); else console.log('start without footing', e.position); }
const t0 = performance.now(); let n = 0;
while (q.length && performance.now() - t0 < +(process.argv[3] ?? 500) * 1000) { const k = q.shift()!, p = at.get(k)!; n++;
  for (let d = 0; d < 8; d++) for (const mode of ['walk', 'jump', 'duck', 'late'] as const) { if (mode === 'duck' && d % 2) continue; const yaw = (d * Math.PI) / 4; put(p);
    for (let i = 0; i < 170; i++) { const push = mode === 'walk' ? i < 22 : mode === 'duck' ? i < 40 : i < 60; step(yaw, push || !me.move.grounded ? 1 : 0, mode === 'walk' ? 0 : mode === 'duck' ? BUTTON_CROUCH : BUTTON_SPRINT | (i === (mode === 'late' ? 12 : 0) || i === (mode === 'late' ? 13 : 1) ? BUTTON_JUMP : 0));
      if (!me.alive) { died++; break; } if (me.move.grounded || me.move.ladder !== undefined) { if (me.move.grounded) { const kk = add(me.move.pos, k); if (!outside.has(kk) && !m.inPlay(me.move.pos, true)) outside.set(kk, { ...me.move.pos }); } if (!push && me.move.grounded) break; } } } }
const good = new Set(roots), w = [...roots]; while (w.length) for (const s of back.get(w.pop()!) ?? []) if (!good.has(s)) good.add(s), w.push(s);
const bad = [...at].filter(([k]) => !good.has(k)).map(([, p]) => p), groups: P[][] = []; for (const p of bad) { const g = groups.find((g) => g.some((r) => Math.hypot(r.x - p.x, r.z - p.z) < 1.6 && Math.abs(r.y - p.y) < 1.5)); g ? g.push(p) : groups.push([p]); }
const ys = [...at.values()]; console.log(id, 'places', at.size, 'tried', n, 'left', q.length, 'highest', Math.max(...ys.map((p) => p.y)).toFixed(1), 'died', died, 'outside play', outside.size, 'no way back', bad.length, Math.round((performance.now() - t0) / 1000), 's');
for (const g of groups.sort((a, b) => b.length - a.length).slice(0, 25)) { const a = (k: 'x' | 'y' | 'z') => (g.reduce((s, p) => s + p[k], 0) / g.length).toFixed(1); console.log(`  no way back: ${g.length} places round (${a('x')}, ${a('y')}, ${a('z')})`); }
writeFileSync(`${process.env.OUT}/flood-${id}.json`, JSON.stringify({ all: ys, bad, outside: [...outside.values()] })); process.exit(0);
