// tower-matches.mts <tree> <out.jsonl> <mode> <seeds> <label=map>... : whole bot matches, 32 bots, five minutes, no score limit, sides dealt per side. What happens on, in and under the tower. Read-only on the match. SECS, N: length and bots. Run it with tsx (packages/server/node_modules/.bin/tsx).
const [tree, out, mode, seeds, ...maps] = process.argv.slice(2) as string[]; const { readFileSync, appendFileSync } = await import('node:fs');
const S: any = await import(`${tree}/packages/shared/src/index.ts`), M: any = await import(`${tree}/packages/shared/src/match.ts`), PM: any = await import(`${tree}/packages/server/src/propMeshes.ts`);
await Promise.all([S.initPhysics(), M.initNavigation()]); const T = S.TICK_RATE, r1 = (v: number) => Math.round(v * 10) / 10;
const secs = Number(process.env.SECS ?? 300), n = Number(process.env.N ?? 32);
// the tower's ground plan: rear to the street (west), red wall to the campus (east), the door north
const B = { x0: -184.6, x1: -175.2, z0: -45, z1: -36.2 }; const inBox = (p: any) => p.x > B.x0 && p.x < B.x1 && p.z > B.z0 && p.z < B.z1;
const zone = (p: any) => (!inBox(p) ? (p.x >= B.x1 && p.x < -170.5 && p.z > B.z0 && p.z < B.z1 ? 'pebbles' : '') : p.y > 7.2 ? 'deck' : p.y > 0.6 ? 'stairs' : 'foot');
for (const pair of maps) { const [label, file] = pair.split('='); const map = S.loadMap(readFileSync(file!, 'utf8')).map;
  const W = new S.PhysicsWorld([...S.buildMapGeometry(map), ...S.propBoxes(map, true), ...S.blockBoxes(map, true)], S.mapTerrainMesh(map), S.environmentShapes(map));
  const spawns = map.entities.filter((e: any) => e.kind === 'spawn'); const eyes: any[] = []; for (let x = -183.6; x <= -179.4; x += 0.7) for (let z = -43.8; z <= -37; z += 0.85) eyes.push({ x, y: 7.77 + 1.62, z });
  const seen = new Set(spawns.filter((s: any) => eyes.some((e) => W.lineOfSight(e, { x: s.position[0], y: s.position[1] + 1.5, z: s.position[2] }) || W.lineOfSight(e, { x: s.position[0], y: s.position[1] + 0.9, z: s.position[2] }))).map((s: any) => s.id));
  const near = (p: any) => { let b: any = null, d = 1e9; for (const s of spawns) { const q = Math.hypot(s.position[0] - p.x, s.position[2] - p.z) + Math.abs(s.position[1] - p.y) * 0.5; if (q < d) { d = q; b = s; } } return [b?.id, d]; };
  for (const seed of seeds!.split(',').map(Number)) { const t0 = Date.now(); const rules = { ...S.rulesForMode(map, mode), scoreLimit: 0, timeLimitSeconds: 0 }; if (rules.teamSizes?.length) rules.teamSizes = rules.teamSizes.map((_: any, i: number, a: any[]) => Math.floor(n / a.length) + (i < n % a.length ? 1 : 0)); else if (S.isTeamMode(mode)) rules.teamSizes = [n / 2, n / 2];
    const m = new M.Match(map, rules, seed, { propMeshes: PM.readPropMesh }) as any; const dealer = new S.ProfileDealer(); for (let i = 0; i < n; i++) m.addBot(`bot${i}`, dealer.deal(m.nextBotTeam()), S.BOT_DIFFICULTIES.normal, true);
    const R: any = { label, mode, seed, n, seesStarts: seen.size, alive: 0, zoneT: {}, visits: [], kills: 0, tk: 0, side: {}, deck: { kills: 0, dist: [], deaths: 0, shots: 0, byOther: 0 }, tower: { deaths: 0 }, arrivals: 0, early: 0, earlySeen: 0, arrivalsSeen: 0, earlyFromDeck: 0, earlyBy: {}, stuck: 0, stuckTower: [], still: [], caps: {}, takes: 0, west: 0, cells: {}, kcells: {} };
    const cur = new Map<number, any>(), life = new Map<number, any>(), at = new Map<number, any>(), still = new Map<number, any>();
    for (const c of m.combatants()) { const b = c.bot; if (!b?.checkStuck) continue; const cs = b.checkStuck.bind(b); b.checkStuck = (v: any, ...rest: any[]) => { const k = b.stuckCount; const r = cs(v, ...rest); if (b.stuckCount > k) { R.stuck++; const p = v.self.pos; if (inBox(p) || zone(p)) R.stuckTower.push([r1(p.x), r1(p.y), r1(p.z)]); } return r; }; }
    const close = (s: number, i: number, how: string) => { const v = cur.get(s); if (v) { v.s = r1((i - v.i) / T); v.end = how; delete v.i; R.visits.push(v); cur.delete(s); } };
    for (let i = 0; i < secs * T; i++) { const ev = m.step() as any[];
      for (const e of ev) { if (e.e === 'shot') { const c = m.actor(e.s); if (c && zone(c.move.pos) === 'deck') R.deck.shots++; }
        if (e.e === 'flag') { if (e.a === 'capture') { const f = m.actor(e.s)?.faction; R.caps[f] = (R.caps[f] ?? 0) + 1; } if (e.a === 'take') R.takes++; }
        if (e.e === 'kill') { const v = m.actor(e.victim), k = e.killer !== null && e.killer !== undefined && e.killer !== e.victim ? m.actor(e.killer) : null; R.kills++; { const w = at.get(e.victim); if (w) { const q = `${Math.floor(w.x / 20) * 20},${Math.floor(w.z / 20) * 20}`; R.kcells[q] = (R.kcells[q] ?? 0) + 1; } } if (e.tk) R.tk++; if (k?.faction) R.side[k.faction] = (R.side[k.faction] ?? 0) + 1;
          const vp = at.get(e.victim) ?? v?.move.pos, kp = k ? (at.get(e.killer) ?? k.move.pos) : null; const kz = kp ? zone(kp) : '', vz = vp ? zone(vp) : '';
          if (kz === 'deck') { R.deck.kills++; R.deck.dist.push(Math.round(Math.hypot(kp.x - vp.x, kp.y - vp.y, kp.z - vp.z))); } if (vz === 'deck') { R.deck.deaths++; if (kz !== 'deck') R.deck.byOther++; } if (vz === 'stairs' || vz === 'foot') R.tower.deaths++;
          const l = life.get(e.victim); if (l && !l.done && k && i - l.i <= 5 * T) { l.done = 1; R.early++; if (seen.has(l.id)) R.earlySeen++; if (kz === 'deck') { R.earlyFromDeck++; } }
          close(e.victim, i, 'killed'); } }
      for (const c of m.combatants()) { if (!c.alive) { cur.delete(c.slot); still.delete(c.slot); at.delete(c.slot); continue; } const p = { ...c.move.pos };
        const L = life.get(c.slot); if (c.spawnedAt !== undefined && (!L || L.sp !== c.spawnedAt)) { const [id] = near(p); life.set(c.slot, { sp: c.spawnedAt, i, id }); R.arrivals++; if (seen.has(id)) R.arrivalsSeen++; cur.delete(c.slot); }
        R.alive++; if (i % 30 === 0) { const q = `${Math.floor(p.x / 20) * 20},${Math.floor(p.z / 20) * 20}`; R.cells[q] = (R.cells[q] ?? 0) + 1; } if (p.x < -140 && p.z > -50 && p.z < 45) R.west++; const z = zone(p); if (z) R.zoneT[z] = (R.zoneT[z] ?? 0) + 1;
        if (z === 'deck') { if (!cur.has(c.slot)) cur.set(c.slot, { slot: c.slot, t: r1(i / T), i, from: '' }); } else if (cur.has(c.slot)) close(c.slot, i, z || 'away');
        if (inBox(p)) { const q = still.get(c.slot); if (!q || Math.hypot(q.p.x - p.x, q.p.y - p.y, q.p.z - p.z) > 1) { if (q && i - q.i > 20 * T) R.still.push([r1((i - q.i) / T), r1(q.p.x), r1(q.p.y), r1(q.p.z)]); still.set(c.slot, { p, i }); } } else { const q = still.get(c.slot); if (q && i - q.i > 20 * T) R.still.push([r1((i - q.i) / T), r1(q.p.x), r1(q.p.y), r1(q.p.z)]); still.delete(c.slot); }
        at.set(c.slot, p); } }
    for (const s of [...cur.keys()]) close(s, secs * T, 'end');
    for (const [, q] of still) if (secs * T - q.i > 20 * T) R.still.push([r1((secs * T - q.i) / T), r1(q.p.x), r1(q.p.y), r1(q.p.z)]);
    R.aliveMin = r1(R.alive / T / 60); R.westShare = r1(100 * R.west / R.alive); for (const k in R.zoneT) R.zoneT[k] = r1(R.zoneT[k] / T); delete R.alive; delete R.west; appendFileSync(out!, JSON.stringify(R) + '\n');
    console.log(`${label} ${mode} ${seed}: ${R.kills} kills, deck ${R.zoneT.deck ?? 0} s in ${R.visits.length} visits, ${R.deck.kills} from it, ${R.deck.deaths} on it, early ${R.early}/${R.arrivals}, stuck ${R.stuck}/${R.stuckTower.length}, sides ${JSON.stringify(R.side)} caps ${JSON.stringify(R.caps)} (${Math.round((Date.now() - t0) / 1000)} s)`); } }
process.exit(0);
