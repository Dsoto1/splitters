// counts.mts <tree> <map>…: every budget of a map as the map check counts it
const [tree, ...files] = process.argv.slice(2) as string[]; const S: any = await import(`${tree}/packages/shared/src/index.ts`); const { readFileSync } = await import('node:fs');
for (const f of files) { const r = S.loadMap(readFileSync(f, 'utf8')), m = r.map, E = m.entities; const n = (k: string) => E.filter((e: any) => e.kind === k); const dyn = S.dynamicBlockIds(m); const pr = n('prop').filter((e: any) => !S.isEnvModel(e.model));
  console.log(f.split('/').pop(), JSON.stringify({ entities: E.length, solid: n('block').filter((e: any) => !dyn.has(e.id)).length, dynamic: dyn.size, props: pr.length, kinds: new Set(pr.map((e: any) => e.model)).size, lights: n('light').length, tiles: m.classicStructure.tiles.length }), r.issues.map((i: any) => `${i.severity}: ${i.message}`).join(' | ').slice(0, 300)); }
process.exit(0);
