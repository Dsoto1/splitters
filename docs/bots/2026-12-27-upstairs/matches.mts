// matches.mts <tree> <out.jsonl> <mode> <seeds> <label=map>…: whole bot matches on the campus; how much of the living time is spent above the ground floors, who kills from there, who dies there, deaths soon after a start, sides, stuck. SECS, N.
const [tree, out, mode, seeds, ...maps] = process.argv.slice(2) as string[]; const { readFileSync, appendFileSync } = await import('node:fs');
const S: any = await import(`${tree}/packages/shared/src/index.ts`), M: any = await import(`${tree}/packages/shared/src/match.ts`), PM: any = await import(`${tree}/packages/server/src/propMeshes.ts`);
await Promise.all([S.initPhysics(), M.initNavigation()]); const T = S.TICK_RATE, r1 = (v: number) => Math.round(v * 10) / 10;
const secs = Number(process.env.SECS ?? 300), n = Number(process.env.N ?? 32);
const level = (y: number) => (y > 7.4 ? 'top' : y > 3.4 ? 'mid' : 'low');
for (const pair of maps) { const [label, file] = pair.split('='); const map = S.loadMap(readFileSync(file!, 'utf8')).map;
  for (const seed of seeds!.split(',').map(Number)) { const t0 = Date.now(); const rules = { ...S.rulesForMode(map, mode), scoreLimit: 0, timeLimitSeconds: 0, teamSizes: [n / 2, n / 2] };
    const m = new M.Match(map, rules, seed, { propMeshes: PM.readPropMesh }) as any; const dealer = new S.ProfileDealer(); for (let i = 0; i < n; i++) m.addBot(`bot${i}`, dealer.deal(m.nextBotTeam()), S.BOT_DIFFICULTIES.normal, true);
    const R: any = { label, mode, seed, n, secs, alive: 0, lv: { low: 0, mid: 0, top: 0 }, kills: 0, side: {}, from: { low: 0, mid: 0, top: 0 }, on: { low: 0, mid: 0, top: 0 }, above: 0, dist: [], arrivals: 0, early: 0, earlyFrom: { low: 0, mid: 0, top: 0 }, stuck: 0, stuckUp: 0, hint: {}, hintKills: 0, caps: {}, still: 0, stuckAt: [], cells: {} };
    const hints = (map.botHints ?? []).map((h: any) => ({ id: h.id, x: h.position[0], y: h.position[1], z: h.position[2] })); for (const h of hints) R.hint[h.id] = 0;
    const atHint = (p: any) => hints.find((h: any) => Math.abs(h.y - p.y) < 1.5 && Math.hypot(h.x - p.x, h.z - p.z) < 2.2);
    const life = new Map<number, any>(), at = new Map<number, any>();
    for (const c of m.combatants()) { const b = c.bot; if (!b?.checkStuck) continue; const cs = b.checkStuck.bind(b); b.checkStuck = (v: any, mv: boolean, pace: number) => { const k = b.stuckCount; const r = cs(v, mv, pace); if (b.stuckCount > k) { R.stuck++; if (v.self.pos.y > 3.4) { R.stuckUp++; R.stuckAt.push([r1(v.self.pos.x), r1(v.self.pos.y), r1(v.self.pos.z), b.state, b.stuckCount]); } } return r; }; }
    for (let i = 0; i < secs * T; i++) { const ev = m.step() as any[];
      for (const e of ev) { if (e.e === 'flag' && e.a === 'capture') { const f = m.actor(e.s)?.faction; R.caps[f] = (R.caps[f] ?? 0) + 1; }
        if (e.e === 'kill') { const v = m.actor(e.victim), k = e.killer !== null && e.killer !== undefined && e.killer !== e.victim ? m.actor(e.killer) : null; const vp = at.get(e.victim) ?? v?.move.pos, kp = k ? (at.get(e.killer) ?? k.move.pos) : null; R.kills++; if (vp) R.on[level(vp.y)]++;
          if (k && kp && vp) { if (k.faction) R.side[k.faction] = (R.side[k.faction] ?? 0) + 1; R.from[level(kp.y)]++; if (kp.y - vp.y > 3.4) { R.above++; R.dist.push(Math.round(Math.hypot(kp.x - vp.x, kp.z - vp.z))); } if (atHint(kp)) R.hintKills++; }
          const l = life.get(e.victim); if (l && !l.done && k && i - l.i <= 5 * T) { l.done = 1; R.early++; if (kp) R.earlyFrom[level(kp.y)]++; } } }
      for (const c of m.combatants()) { if (!c.alive) { at.delete(c.slot); continue; } const p = { ...c.move.pos }; const L = life.get(c.slot); if (c.spawnedAt !== undefined && (!L || L.sp !== c.spawnedAt)) { life.set(c.slot, { sp: c.spawnedAt, i }); R.arrivals++; }
        R.alive++; R.lv[level(p.y)]++; if (p.y > 3.4 && i % 60 === 0) { const q = Math.round(p.x / 4) * 4 + ',' + Math.round(p.y / 4) * 4 + ',' + Math.round(p.z / 4) * 4; R.cells[q] = (R.cells[q] ?? 0) + 1; } const h = atHint(p); if (h) R.hint[h.id]++; at.set(c.slot, p); } }
    const mins = R.alive / T / 60; for (const k in R.lv) R.lv[k] = r1(100 * R.lv[k] / R.alive); for (const k in R.hint) R.hint[k] = Math.round(R.hint[k] / T); R.alive = r1(mins); R.dist.sort((a: number, b: number) => a - b); appendFileSync(out!, JSON.stringify(R) + '\n');
    console.log(`${label} ${mode} ${seed}: kills ${R.kills} (from mid ${R.from.mid}, top ${R.from.top}; above ${R.above}), time mid ${R.lv.mid} % top ${R.lv.top} %, early ${R.early}/${R.arrivals}, stuck ${R.stuck} (up ${R.stuckUp}), sides ${JSON.stringify(R.side)}, at posts ${Object.values(R.hint).reduce((a: any, b: any) => a + b, 0)} s, ${R.hintKills} kills (${Math.round((Date.now() - t0) / 1000)} s)`); m.destroy?.(); } }
process.exit(0);
