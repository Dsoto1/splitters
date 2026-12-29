import fs from 'node:fs';
const root = '/home/user/wt/belt', [part, parts] = process.argv[2]!.split('/').map(Number); const V = process.env.V ?? '';
const s: any = await import(`${root}/packages/shared/src/index.ts`), M: any = await import(`${root}/packages/shared/src/match.ts`); await s.initPhysics(); await M.initNavigation();
const r = s.loadMap(JSON.parse(fs.readFileSync(`${root}/maps/canyon.json`, 'utf8'))); const out: any[] = [];
for (let i = part; i < 90; i += parts) { const seed = 1 + (i % 6), wait = Math.floor(i / 6) * 90;
  const m = new M.Match(r.map, s.rulesForMode(r.map, 'core.tdm'), seed); const me = m.addHuman('me'); for (let k = 0; k < 11; k++) m.addBot(`b${k}`, s.CORE_BOT_PROFILES[k % s.CORE_BOT_PROFILES.length], s.BOT_DIFFICULTIES.normal, true);
  let q = 0; const go = (o: any = {}) => { m.queueInputs(me.slot, [{ seq: ++q, forward: 0, right: 0, yaw: me.yaw, pitch: 0, buttons: 0, ...o }]); m.step(); me.health = me.maxHealth; };
  for (let t = 0; t < 600 && m.phase !== 'playing'; t++) go(); for (const c of m.combatants()) if (c.bot) { c.bot.nextMountTick = Number.MAX_SAFE_INTEGER; const th = c.bot.think.bind(c.bot); c.bot.think = (v: any) => ({ ...th(v), buttons: 0 }); } for (let t = 0; t < wait; t++) go();
  const free = m.mounts.filter((x: any) => x.def.id === 'troop_buggy' && x.alive && x.seats.every((y: any) => y === null)); const home = me.faction === 'tide' ? 60 : -60; const b = free.sort((a: any, c: any) => Math.abs(a.pos.z - home) - Math.abs(c.pos.z - home))[0]; if (!b) { out.push({ seed, wait, none: true }); continue; }
  const moved = +Math.min(...r.map.entities.filter((e: any) => e.model === 'troop_buggy').map((e: any) => Math.hypot(e.position[0] - b.pos.x, e.position[2] - b.pos.z))).toFixed(1);
  me.move = { pos: { x: b.pos.x, y: b.pos.y + 0.3, z: b.pos.z + (b.pos.z > 0 ? 3 : -3) }, velY: 0, grounded: false }; for (let t = 0; t < 40; t++) go(); go({ buttons: s.BUTTON_USE }); for (let t = 0; t < 120 && !me.mount; t++) go(); if (!me.mount) { out.push({ seed, wait, aboard: false }); continue; } for (let t = 0; t < +(process.env.SIT ?? 200); t++) go();
  const ride = m.mounts[me.mount.index], at = { ...me.move.pos }, y0 = ride.yaw; let last = 0, hit: any = null; const near = () => { const P = ride.pos; const L: any[] = []; for (const o of m.combatants()) if (o !== me && o.alive && !o.mount) L.push(['bot', o.move.pos]); for (const o of m.mounts) if (o !== ride) L.push([o.def.id + (o.seats.some((z: any) => z !== null) ? ' driven' : ''), o.pos]); return L.map(([n, p]) => [n, +Math.hypot(p.x - P.x, p.z - P.z).toFixed(1)]).sort((a, c) => a[1] - c[1])[0]; };
  const tick = (o: any) => { go(o); ride.health = ride.def.health; return Math.abs(ride.speed); };
  for (let t = 0; t < 600 && Math.hypot(me.move.pos.x - at.x, me.move.pos.z - at.z) < 8; t++) tick({ forward: 1 });
  const A = +(process.env.A ?? 100); let top = 0; const leg = (n: number, o: any) => { const y = ride.yaw; let v = 0, min = 99; for (let t = 0; t < n * 3; t++) { v = tick(o); min = Math.min(min, v); top = Math.max(top, v); } return { v: +v.toFixed(1), min: +min.toFixed(1), right: +Math.atan2(Math.sin(ride.yaw - y), Math.cos(ride.yaw - y)).toFixed(2) }; };
  const straight = leg(A, { forward: 1 }), turned = leg(20, { forward: 1, right: 1 }), on = leg(100 - A, { forward: 1 });
  out.push({ seed, wait, straight, turned, on, top: +top.toFixed(1), end: [ride.pos.x, ride.pos.z].map((z) => +z.toFixed(1)) }); }
fs.writeFileSync(`${S()}/leg${process.env.A}_${part}.json`, JSON.stringify(out)); function S() { return '/tmp/claude-0/s/944716166288/scratchpad'; }
