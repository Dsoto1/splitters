import { readFileSync } from 'node:fs';
import { DEFAULT_RULES, initPhysics, loadMap } from '../shared/src/index.ts';
import { Match, initNavigation } from '../shared/src/match.ts';
import { readPropMesh } from './src/propMeshes.ts';
await Promise.all([initPhysics(), initNavigation()]);
for (const id of process.argv.slice(2)) {
  const l = loadMap(readFileSync(new URL(`../../maps/${id}.json`, import.meta.url), 'utf8')); if (!l.ok) throw 0;
  const m = new Match(l.map, { ...DEFAULT_RULES['core.tdm'] }, 1, { propMeshes: readPropMesh }) as any;
  const by: Record<string, any> = {}; const home = m.nav.mainPlaces()[0];
  for (const p of m.nav.places()) { const f = Math.round(p.y / 8) * 8; const b = (by[f] ??= { n: 0, cut: 0, out: 0, noWayTo: 0 }); b.n++; if (m.nav.stranded(p, true)) b.cut++; if (!m.inPlay(p)) b.out++; if (!m.nav.findPath(home, p)) b.noWayTo++; }
  console.log(id, 'home', home, JSON.stringify(by));
  m.destroy();
}
process.exit(0);
