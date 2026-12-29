// START-FACES-WALL: what happens to those who arrive at a start that looks at a wall, with and without the turn.
// node --experimental-transform-types lab.ts <checkout> <label> <rule's checkout> <mode> <seconds> <seeds, commas> <maps…>
// `count` for <mode>: only how many fixed starts look at a wall, by map.
const [root, label, rule, mode, secs, seeds, ...maps] = process.argv.slice(2) as string[];
import { readFileSync } from 'node:fs';
const s: any = await import(`${root}/packages/shared/src/index.ts`);
const M: any = await import(`${root}/packages/shared/src/match.ts`);
const turnedOf: Record<string, { i: number; x: number; z: number }[]> = JSON.parse(readFileSync(rule!, 'utf8')); // (which starts the rule turns: faces.ts)
const { readPropMesh } = (await import(`${root}/packages/server/src/propMeshes.ts`)) as any;
await s.initPhysics(); await M.initNavigation();
for (const id of maps) {
  const r = s.loadMap(JSON.parse(readFileSync(`${root}/maps/${id}.json`, 'utf8'))); if (!r.ok) throw new Error(id);
  const playable = s.playableModes(r.map);
  const use = mode === 'count' ? 'core.deathmatch' : mode!;
  if (mode !== 'count' && !playable.includes(use)) { process.stderr.write(`${label} ${id}: no ${use}\n`); continue; }
  for (const seed of seeds!.split(',').map(Number)) {
    const { rules, fill } = s.rulesFromSetup(s.normalizeSetup({ map: id, mode: use, bots: 11, scoreAuto: true, timeAuto: true }, playable), r.map);
    const m = new M.Match(r.map, { ...rules, scoreLimit: 0, timeLimitSeconds: 0 }, seed, { propMeshes: readPropMesh });
    const turned = turnedOf[id] ?? [];
    for (const t of turned) if (Math.hypot(m.spawnPoints[t.i].pos.x - t.x, m.spawnPoints[t.i].pos.z - t.z) > 0.01) throw new Error(`${id}: start ${t.i} stands elsewhere`);
    const blocked: boolean[] = m.spawnPoints.map((_: any, i: number) => turned.some((t) => t.i === i));
    if (label === 'new' && m.spawnPoints.some((p: any, i: number) => (p.facing !== undefined) !== blocked[i])) process.stderr.write(`${id} ${use}: other starts turned than in faces.ts\n`);
    if (mode === 'count') { console.log(`${id} ${blocked.filter(Boolean).length} ${blocked.length}`); m.destroy?.(); break; }
    const dealer = new s.ProfileDealer();
    for (let i = 0; i < fill; i++) m.addBot(`B${i}`, dealer.deal(m.nextBotTeam()), s.BOT_DIFFICULTIES.normal, true);
    const lives = new Map<number, any>(), rows: any[] = [], seen = new Map<number, number>();
    const damage = m.damage.bind(m);
    m.damage = (victim: any, amount: number, by: any, ...rest: any[]) => {
      if (by && by !== victim && amount > 0) {
        const v = lives.get(victim.slot), a = lives.get(by.slot);
        if (v && v.taken === undefined) v.taken = m.tick - v.at;
        if (a && a.dealt === undefined) a.dealt = m.tick - a.at;
      }
      return damage(victim, amount, by, ...rest);
    };
    const end = +secs! * s.TICK_RATE; let kills = 0;
    for (let t = 0; t < end; t++) {
      for (const e of m.step()) if (e.e === 'kill') { kills++; const l = lives.get(e.victim); if (l) { l.life = m.tick - l.at; lives.delete(e.victim); } }
      for (const c of m.combatants()) {
        if ((c.spawns ?? 0) === (seen.get(c.slot) ?? 0)) continue;
        seen.set(c.slot, c.spawns ?? 0);
        let at = -1, near = 0.6;
        m.spawnPoints.forEach((p: any, i: number) => { const d = Math.hypot(p.pos.x - c.move.pos.x, p.pos.z - c.move.pos.z) + Math.abs(p.pos.y - c.move.pos.y) / 3; if (d < near) { near = d; at = i; } });
        const l = { v: label, map: id, mode: use, seed, b: at < 0 ? -1 : +blocked[at]!, at: m.tick } as any;
        lives.set(c.slot, l); rows.push(l);
      }
    }
    for (const l of rows) if (end - l.at >= 600) console.log(JSON.stringify(l));
    process.stderr.write(`${label} ${id} ${use} seed ${seed}: ${rows.length} arrivals, ${rows.filter((x) => x.b === 1).length} at a wall, ${kills} kills\n`);
    m.destroy?.();
  }
}
