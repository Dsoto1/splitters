// post-view.mts <tree> <out.jsonl> <mode> <seeds> <map file>: what bots standing at a hint post have in front of them (enemies in free sight, in their view, noticed), what they hold, shots, hits, kills; the ground's bots beside it. SECS, N.
const [tree, out, mode, seeds, file] = process.argv.slice(2) as string[]; const { readFileSync, appendFileSync } = await import('node:fs');
const S: any = await import(`${tree}/packages/shared/src/index.ts`), M: any = await import(`${tree}/packages/shared/src/match.ts`), PM: any = await import(`${tree}/packages/server/src/propMeshes.ts`);
await Promise.all([S.initPhysics(), M.initNavigation()]); const T = S.TICK_RATE; const secs = Number(process.env.SECS ?? 300), n = Number(process.env.N ?? 32);
const map = S.loadMap(readFileSync(file!, 'utf8')).map; const hints = (map.botHints ?? []).map((h: any) => ({ id: h.id, x: h.position[0], y: h.position[1], z: h.position[2] }));
const near = (p: any) => hints.find((h: any) => Math.abs(h.y - p.y) < 1.5 && Math.hypot(h.x - p.x, h.z - p.z) < 2.2);
for (const seed of seeds!.split(',').map(Number)) { const t0 = Date.now();
  const m = new M.Match(map, { ...S.rulesForMode(map, mode), scoreLimit: 0, timeLimitSeconds: 0, teamSizes: [n / 2, n / 2] }, seed, { propMeshes: PM.readPropMesh }) as any; const dealer = new S.ProfileDealer(); for (let i = 0; i < n; i++) m.addBot(`bot${i}`, dealer.deal(m.nextBotTeam()), S.BOT_DIFFICULTIES.normal, true);
  const mk = () => ({ s: 0, free: 0, cone: 0, seen: 0, dist: [] as number[], shots: 0, hits: 0, kills: 0, died: 0, guns: {} as any, posted: 0, kinds: {} as any, stances: {} as any });
  const P: any = {}; for (const h of hints) P[h.id] = mk(); const G = mk(); const where = new Map<number, any>(); let eyeErr = 0;
  for (let i = 0; i < secs * T; i++) { const ev = m.step() as any[];
    for (const e of ev) { if (e.e === 'shot') { const a = where.get(e.s); if (a) { a.shots++; if ((e.hit ?? []).some((h: any) => h !== null && h !== undefined)) a.hits++; } } if (e.e === 'kill') { if (e.killer !== e.victim) { const a = where.get(e.killer); if (a) a.kills++; } const d = where.get(e.victim); if (d) d.died++; } }
    for (const c of m.combatants()) { if (!c.alive) { where.delete(c.slot); continue; } const h = near(c.move.pos); where.set(c.slot, h ? P[h.id] : G); }
    if (i % 30) continue; const all = m.combatants().filter((c: any) => c.alive);
    for (const c of all) { const a = where.get(c.slot); const b = c.bot; if (!b) continue; a.s += 0.5; const eye = m.eyeOf(c); let f = 0, k = 0, d0 = 999;
      for (const o of all) { if (o.faction === c.faction) continue; const q = { x: o.move.pos.x, y: o.move.pos.y + 1.1, z: o.move.pos.z }; const dx = q.x - eye.x, dz = q.z - eye.z, d = Math.hypot(dx, dz); if (d > 120) continue; if (!m.physics.lineOfSight(eye, q)) continue; f++; d0 = Math.min(d0, d); const yaw = c.yaw ?? c.input?.yaw ?? 0; if ((dx * Math.sin(yaw) + dz * Math.cos(yaw)) / d > 0.5) k++; }
      if (f) { a.free += 0.5; a.dist.push(Math.round(d0)); } if (k) a.cone += 0.5; if (b.targetSlot !== null && b.targetSlot !== undefined && b.targetSlot >= 0) a.seen += 0.5; if (b.post) { a.posted += 0.5; a.kinds[b.post.kind] = (a.kinds[b.post.kind] ?? 0) + 0.5; } const w = c.weapons.get(c.current)?.def?.id ?? '?'; a.guns[w] = (a.guns[w] ?? 0) + 0.5; const st = c.move.stance ?? 0; a.stances[st] = (a.stances[st] ?? 0) + 0.5; } }
  appendFileSync(out!, JSON.stringify({ seed, mode, P, G }) + '\n'); console.log(seed, Math.round((Date.now() - t0) / 1000), 's'); m.destroy?.(); }
process.exit(0);
