// What a copy of a map holds, and what loading it costs here:
//   node --expose-gc --experimental-transform-types --no-warnings weigh.ts counts <map.json> …
//   … weigh.ts time <rounds> <a.json> <b.json> …     the maps take turns in one process, the order turned round every round
//   … weigh.ts memory <map.json>                      one map in a process of its own
// Counts are taken from the entities the game has after loading (set pieces laid out), not from the budget code; the budget
// code's own numbers stand beside them, and a line says so if the two disagree. `content` names what the map holds without
// the version id and the date Export stamps on every run, so equal copies have equal numbers.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

const s: any = await import('../../../packages/shared/src/index.ts');
const N: any = await import('../../../packages/shared/src/sim/mapNav.ts');
const NAV: any = await import('../../../packages/shared/src/nav/index.ts');
const [mode, ...rest] = process.argv.slice(2) as [string, ...string[]];
const content = (text: string) => {
  const d = JSON.parse(text);
  for (const o of [d.metadata, d.metadata?.version ?? {}, d.metadata?.release ?? {}]) for (const k of ['versionId', 'releasedAt']) delete o?.[k];
  return createHash('sha256').update(JSON.stringify(d, (k, v) => (k === 'versionId' || k === 'releasedAt' ? undefined : v))).digest('hex').slice(0, 12);
};
const load = (text: string) => {
  const r = s.loadMap(text);
  if (!r.ok) throw new Error(r.issues[0]?.message);
  return r;
};
const boxesOf = (map: any) => ({ level: s.buildMapGeometry(map), props: s.propBoxes(map, true), blocks: s.blockBoxes(map, true) });

if (mode === 'counts') {
  await s.initPhysics();
  console.log('copy | content | solid | moving | props | they break | (their boxes) | kinds | model files | tinted | lights | tiles | entities | draws | file KB | boxes | joined | colliders | issues');
  for (const f of rest) {
    const text = readFileSync(f, 'utf8');
    const r = load(text);
    const e = r.map.entities;
    const moving = s.dynamicBlockIds(r.map);
    const props = e.filter((x: any) => x.kind === 'prop' && !s.isEnvModel(x.model));
    const solid = e.filter((x: any) => x.kind === 'block' && !moving.has(x.id)).length;
    const lights = e.filter((x: any) => x.kind === 'light').length;
    const kinds = new Set(props.map((x: any) => x.model)).size;
    const bar = s.countBudgets(JSON.parse(text));
    const g = boxesOf(r.map).level;
    const shapes = s.environmentShapes(r.map);
    const joined = s.mergeBoxes(g.filter((b: any) => b.breakWall === undefined)).length;
    const W = new s.PhysicsWorld(g, s.mapTerrainMesh(r.map), shapes);
    const w = r.issues.filter((i: any) => i.severity !== 'info');
    const over = (n: number, most: number) => { if (n > most) process.exitCode = 1; return n > most ? `${n} OVER ${most}` : n; };
    console.log([basename(f), content(text), over(solid, 3000), moving.size, over(props.length, 1500), props.filter((x: any) => s.isBreakableProp(x, !!r.map.metadata.destruction)).length, boxesOf(r.map).props.length, over(kinds, 120), new Set(props.map((x: any) => s.kitModelFile(x.model, x.variant) ?? s.getProp(x.model)?.file ?? x.model)).size, props.filter((x: any) => x.tint).length, over(lights, 256), r.map.classicStructure.tiles.length, e.length, over(bar.draws, 136), Math.round(text.length / 1024), g.length, joined, W.world.colliders.len(), `${w.length}${w.length ? `: ${[...new Set(w.map((i: any) => i.code ?? i.message))].slice(0, 3).join(', ')}` : ''}`].join(' | '));
    if (bar.props !== props.length || bar.models !== kinds || bar.lights !== lights) console.log(`  MapMaker's bar says otherwise: props ${bar.props}, kinds ${bar.models}, lights ${bar.lights}`);
    W.free();
  }
} else {
  await s.initPhysics();
  await NAV.initNavigation();
  const phys = (map: any) => ({ gravity: map.physics?.gravity ?? 1, fallDamage: map.physics?.fallDamage ?? false });
  const once = (text: string, keep = false) => {
    const t = [performance.now()];
    const lap = () => t.push(performance.now());
    const { map } = load(text); lap();
    const geometry = s.buildMapGeometry(map), shapes = s.environmentShapes(map); lap();
    const world = new s.PhysicsWorld(geometry, s.mapTerrainMesh(map), shapes); lap();
    const nav = N.buildMapNavApart(map, geometry, shapes, phys(map)); lap();
    const bytes = N.navExportBytes(nav.export());
    if (!keep) { world.free(); nav.destroy(); }
    return { ms: [...t.slice(1).map((v, i) => v - t[i]!), t.at(-1)! - t[0]!], bytes, hold: keep ? [map, geometry, world, nav] : null };
  };
  if (mode === 'memory') {
    const text = readFileSync(rest[0]!, 'utf8');
    (globalThis as any).gc();
    const a = process.memoryUsage();
    const r = once(text, true);
    (globalThis as any).gc();
    const b = process.memoryUsage();
    console.log(`${basename(rest[0]!)}: held after loading: objects +${((b.heapUsed - a.heapUsed) / 1e6).toFixed(1)} MB, physics and bots' floor +${((b.external - a.external) / 1e6).toFixed(1)} MB, process +${((b.rss - a.rss) / 1e6).toFixed(0)} MB; floor data ${(r.bytes / 1024).toFixed(0)} KB${r.hold!.length ? '' : ' (nothing held)'}`);
  } else {
    const rounds = Number(rest[0]);
    const maps = rest.slice(1).map((f) => ({ f: basename(f), text: readFileSync(f, 'utf8'), got: [] as number[][], bytes: 0 }));
    for (let i = -1; i < rounds; i++) for (const m of i % 2 ? [...maps].reverse() : maps) {
      const r = once(m.text);
      m.bytes = r.bytes;
      if (i >= 0) m.got.push(r.ms); // (the first round warms up)
    }
    const at = (v: number[], q: number) => [...v].sort((x, y) => x - y)[Math.round((v.length - 1) * q)]!;
    console.log(`${rounds} rounds, middle (quarter to quarter; least to most), ms`);
    for (const m of maps) console.log(`${m.f}: ${['load', 'boxes', 'physics', "bots' floor", 'together'].map((n, k) => { const v = m.got.map((g) => g[k]!); return `${n} ${at(v, 0.5).toFixed(0)} (${at(v, 0.25).toFixed(0)} to ${at(v, 0.75).toFixed(0)}; ${at(v, 0).toFixed(0)} to ${at(v, 1).toFixed(0)})`; }).join(' | ')} | floor data ${(m.bytes / 1024).toFixed(0)} KB`);
    if (maps.length === 2) { const d = maps[1]!.got.map((g, i) => g[4]! - maps[0]!.got[i]![4]!); console.log(`second less first, round by round, together: middle ${at(d, 0.5).toFixed(0)} ms (${at(d, 0).toFixed(0)} to ${at(d, 1).toFixed(0)})`); }
  }
}
process.exit(process.exitCode ?? 0);
