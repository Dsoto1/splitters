/**
 * Is what stands in the way the same? The boxes of every pair, then the match's collision geometry of every map that holds one of the
 * old pieces, with the old pieces and with ours. Run: node --experimental-transform-types --no-warnings docs/coordination/2026-12-28-kit-takes-over/same.mts
 */
import { readFileSync, readdirSync } from 'node:fs';
import {
  KIT_ALIASES, aliasedProp, buildMapGeometry, coreCatalog, expandSetPieces, getProp, loadMap, builtInSetPieces, withGroundAsPlayed, withMountAliases, withPlayedAsNature, withPropAliases,
  withTileAliases, type MapDocument,
} from '../../../packages/shared/src/index.ts';

const ROOT = new URL('../../../', import.meta.url);
const read = (file: string) => readFileSync(new URL(file, ROOT), 'utf8');
const pairs = [...(JSON.parse(read('docs/coordination/2026-12-27-camp-kit/pairs.json')) as { from: string }[]).map((p) => p.from), 'prop.dg_banner'];
const alias = new Map(KIT_ALIASES.filter((a) => pairs.includes(a.from)).map((a) => [a.from, a]));
if (alias.size !== pairs.length) throw new Error(`${pairs.length - alias.size} of the pairs have no alias`);

for (const from of pairs) {
  const [a, b] = [getProp(from)!, getProp(alias.get(from)!.model)!];
  let d = 0;
  (a.boxes ?? []).forEach((box, i) => box.forEach((v, k) => (d = Math.max(d, Math.abs(v - (b.boxes?.[i]?.[k] ?? 9))))));
  console.log(`${from} -> ${b.id}: ${a.boxes?.length ?? 0} and ${b.boxes?.length ?? 0} boxes, furthest apart ${d.toFixed(4)} m, ${JSON.stringify(a.collision ?? a.size) === JSON.stringify(b.collision ?? b.size) ? 'the same size' : `size ${a.size} and ${b.size}`}, health ${a.breakable?.health ?? '-'} and ${b.breakable?.health ?? '-'}`);
}

/** A map as played (map/validate.ts mapAsPlayed), all but the one step this is about. */
const asPlayed = (made: MapDocument, props: (m: MapDocument) => MapDocument) => withGroundAsPlayed(withMountAliases(withPlayedAsNature(props(expandSetPieces(withTileAliases(made), builtInSetPieces(), coreCatalog).map))), coreCatalog);
const oldOnes = (m: MapDocument) => m.entities.filter((e) => e.kind === 'prop' && alias.has(e.model)).length;

let [maps, pieces, different] = [0, 0, 0];
for (const file of readdirSync(new URL('maps', ROOT)).filter((n) => n.endsWith('.json')).sort()) {
  const made = loadMap(read(`maps/${file}`), coreCatalog, { forEditing: true }).map;
  if (!made) continue;
  // (Before: every other retired prop has its replacement already.)
  const was = asPlayed(made, (m) => ({ ...m, entities: m.entities.map((e) => (e.kind === 'prop' && alias.has(e.model) ? e : aliasedProp(e))) }));
  const old = oldOnes(was);
  if (!old) continue;
  const now = asPlayed(made, withPropAliases);
  const left = oldOnes(now);
  const [A, B] = [buildMapGeometry(was), buildMapGeometry(now)];
  const same = A.length === B.length && A.every((x, i) => JSON.stringify([x.sourceId, x.min, x.max, x.kind, x.yaw, x.lattice, x.nav]) === JSON.stringify([B[i]!.sourceId, B[i]!.min, B[i]!.max, B[i]!.kind, B[i]!.yaw, B[i]!.lattice, B[i]!.nav]));
  maps++; pieces += old; if (!same || left) different++;
  console.log(`${file}: ${old} old pieces, ${A.length} boxes in all, ${same ? 'the same with ours' : 'NOT the same with ours'}`);
}
console.log(`${maps} maps, ${pieces} pieces, ${different} different`);
process.exitCode = different ? 1 : 0;
