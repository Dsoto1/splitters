import { readFileSync } from 'node:fs';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, initPhysics, loadMap, rulesForMode } from '@tiletrigger/shared';
import { BUTTON_JUMP as J, BUTTON_CROUCH as C, BUTTON_PRONE as PR, BUTTON_SPRINT as SP } from '../shared/src/index.ts';
import { Match, initNavigation } from '../shared/src/match.ts';
await Promise.all([initPhysics(), initNavigation()]);
const l = loadMap(readFileSync('/home/user/wt-invbase/maps/vinefall_sanctum.json', 'utf8')); if (!l.ok) throw new Error('map');
const match = new Match(l.map, { ...rulesForMode(l.map, 'core.koth'), scoreLimit: 0, timeLimitSeconds: 0 } as any, 6); const m = match as any;
for (let i = 0; i < 24; i++) match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, true);
const c = m.combatants().find((x: any) => x.slot === 12); let last: any = null;
const th = c.bot.think.bind(c.bot); let force: any = null; c.bot.think = (v: any) => { last = th(v); return force ? { ...last, ...force } : last; };
const f = (n: number) => +n.toFixed(3); let prev = '';
for (let t = 0; t < 20 * 60; t++) { match.step(); const p = c.move.pos; const q = [f(p.x), f(p.y), f(p.z)].join(); if (t > 9 * 60 && t < 14.2 * 60 && q !== prev && t % 4 === 0) console.log((t / 60).toFixed(2), q, 'velY', f(c.move.velY ?? 0), c.move.grounded ? 'ground' : 'air', c.move.climb ? 'CLIMB' : '', c.move.crouching || c.move.crouch ? 'crouch' : '', c.bot.doing ?? c.bot.state ?? '', 'in', f(last.forward), f(last.right), last.jump ? 'J' : '', last.crouch ? 'C' : '', 'yaw', f(last.yaw)); prev = q; }
console.log('MOVE', JSON.stringify(c.move), 'body', JSON.stringify(Object.keys(last)));
const at = structuredClone(c.move);

const one = (x0: any, ticks: number, input: (t: number) => any, log = 0) => { c.move = structuredClone(x0); c.alive = true; for (let t = 0; t < ticks; t++) { c.health = 100; force = input(t); match.step(); if (log && t % log === 0) console.log('  ', t, f(c.move.pos.x), f(c.move.pos.y), f(c.move.pos.z), 'h', f(c.move.height ?? 0), JSON.stringify(c.move.stance ?? c.move.crouch ?? '')); } return c.move.pos; };

{ const p = one(at, 900, () => ({ yaw: 0, pitch: 0, forward: 0, right: 0, buttons: C })); console.log('crouch held 15 s, no walking:', JSON.stringify(p)); }
for (const d of [0, 4, 8, 12]) { let out = 0; one(at, 900, (t) => { if (!out && Math.hypot(c.move.pos.x - at.pos.x, c.move.pos.z - at.pos.z) > 1) out = t; return { yaw: (d * Math.PI) / 8, pitch: 0, forward: 1, right: 0, buttons: C }; }); console.log('crouch held and walking, yaw', d / 8, 'pi: out after', out ? f(out / 60) + ' s' : 'never in 15 s', JSON.stringify(c.move.pos)); }

const P = m.physics; let n = 0, held = 0, through = 0; const ex: string[] = [];
const stuckAt = (land: any) => { let best = 0; for (let k = 0; k < 16 && best < 0.6; k++) for (const j of [0, 1]) { const q = one(land, 60, (t) => ({ yaw: (k * Math.PI) / 8, pitch: 0, forward: 1, right: 0, buttons: j && t % 30 < 3 ? J : 0 })); best = Math.max(best, Math.hypot(q.x - land.pos.x, q.z - land.pos.z)); } return best < 0.3; };
// On the ground, from 1.2 to 2 m round the gap, walking and sprinting at it (aim spread 0.5 m), with and without a jump on the way.
const gx = -11.1, gz = -11.6;
for (let a = 0; a < 24; a++) for (const r of [1.2, 1.7]) for (const off of [-0.4, -0.2, -0.1, 0, 0.1, 0.2, 0.4]) for (const b of [0, SP, J]) {
  const th = (a * Math.PI) / 12, x = gx + Math.sin(th) * r, z = gz + Math.cos(th) * r; const s = { pos: { x, y: 0.05, z }, velY: 0, grounded: true } as any; if (!P.headroom(s.pos, 1.8, 0.4)) continue; n++;
  const tx = gx + Math.cos(th) * off - x, tz = gz - Math.sin(th) * off - z, yaw = Math.atan2(tx, tz);
  one(s, 75, (t) => ({ yaw, pitch: 0, forward: 1, right: 0, buttons: b === J ? (t % 30 < 3 ? J : 0) : b })); const land = structuredClone(c.move), p = land.pos;
  const moved = one(land, 5, () => ({ yaw, pitch: 0, forward: 1, right: 0, buttons: 0 })); if (Math.hypot(p.x - gx, p.z - gz) > 0.7) { through++; continue; }
  if (stuckAt(land)) { held++; if (ex.length < 14) ex.push(`from ${f(x)},${f(z)} yaw ${f(yaw)} ${b === J ? 'jump' : b ? 'sprint' : 'walk'}: held at ${f(p.x)},${f(p.y)},${f(p.z)}`); } }
console.log('approaches', n, 'ended elsewhere', through, 'held', held); console.log(ex.join('\n'));
process.exit(0);
