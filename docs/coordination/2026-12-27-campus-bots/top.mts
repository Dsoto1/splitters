const [tree, ...maps] = process.argv.slice(2) as string[]; const { readFileSync } = await import('node:fs');
const S: any = await import(`${tree}/packages/shared/src/index.ts`), M: any = await import(`${tree}/packages/shared/src/match.ts`), PM: any = await import(`${tree}/packages/server/src/propMeshes.ts`);
await Promise.all([S.initPhysics(), M.initNavigation()]);
const seen: Record<string, any[]> = {};
for (const pair of maps) { const [label, file] = pair.split('='); const map = S.loadMap(readFileSync(file!, 'utf8')).map; const rules = { ...S.rulesForMode(map, 'core.ctf'), timeLimitSeconds: 0 };
  const m = new M.Match(map, rules, 1, { propMeshes: PM.readPropMesh }) as any; const d = new S.ProfileDealer(); for (let i = 0; i < 32; i++) m.addBot(`b${i}`, d.deal(m.nextBotTeam()), S.BOT_DIFFICULTIES.normal, true);
  for (let i = 0; i < 900 && !m.director?.vantage; i++) m.step();
  const v = m.director.vantage; const s = v.spots as any[]; seen[label!] = s; const up = (p: any) => p.y > 3.2;
  for (let i = 0; i < 1500; i++) m.step();
  const sizes = [...v.looks.keys()]; console.log(label, 'sizes', sizes.join(','));
  const z = sizes[0]; const rows = s.map((q: any, i: number) => { const l = v.lookFrom(i, z); return { q, l, t: q.score + (l?.bonus ?? v.bonus[i]) }; }).filter((r: any) => r.q.kind === 'sniper').sort((a: any, b: any) => b.t - a.t).slice(0, 14);
  console.log(rows.map((r: any) => (r.q.pos.x.toFixed(0) + ',' + r.q.pos.y.toFixed(1) + ',' + r.q.pos.z.toFixed(0) + ' = ' + r.t.toFixed(2) + (r.l ? (typeof r.l.reach === 'number' ? ' look' : ' BLIND') : ''))).join(' | ')); }
process.exit(0);
