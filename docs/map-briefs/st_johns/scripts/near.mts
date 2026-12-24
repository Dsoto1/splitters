// near.mts <tree> <map> x y z [radius]: every entity near a spot, set pieces expanded
import { readFileSync } from 'node:fs'; const [tree, file, X, Y, Z, R = '4'] = process.argv.slice(2) as string[]; const S: any = await import(`${tree}/packages/shared/src/index.ts`);
const map = S.loadMap(readFileSync(file!, 'utf8')).map; const at = [+X!, +Y!, +Z!];
for (const e of map.entities) { const p = e.position; if (!p) continue; const d = Math.hypot(p[0] - at[0], p[2] - at[2]); if (d < +R!) console.log(d.toFixed(1), e.id, e.kind, e.model ?? e.fixture ?? '', p.map((v: number) => v.toFixed(2)).join(' '), e.size ? e.size.join('x') : '', e.scale ?? ''); }
for (const k of Object.keys(map)) if (Array.isArray(map[k]) && k !== 'entities') { let n = 0; for (const e of map[k]) { const p = e?.position ?? (e?.x !== undefined ? [e.x, 0, e.z] : null); if (p && Array.isArray(p) && Math.hypot(p[0] - at[0], p[2] - at[2]) < +R!) n++; } if (n) console.log(k, n); }
