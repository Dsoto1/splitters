// canyon-5.mts <the-canyon-4.json> <out.json>: The Canyon 5: the finish of Canyon 4, as MapMaker steps on that file (MapActions.run). Run with packages/server's tsx from packages/server; it needs the rock pieces (kit.crag.*).
// Starts, flags, hills, pickups, vehicles, lamps and the ground are not touched. Everything is done at both ends: a thing at (x, z) has its twin at (-x, -z).
import { readFileSync, writeFileSync } from 'node:fs'; import { resolve } from 'node:path';
const S: any = await import(resolve(process.cwd(), '../shared/src/index.ts')); const [from, out] = process.argv.slice(2) as string[];
const was = S.loadMap(readFileSync(from!, 'utf8'), undefined, { forEditing: true }).map, m: any = new S.MapActions(structuredClone(was)); const r = (v: number) => Math.round(v * 1000) / 1000;
const inGroup = new Map<string, string>(); for (const g of was.groups) for (const i of g.members) inGroup.set(i, g.name); let n = 0; const id = (k: string) => `${k}_d${(++n).toString(36).padStart(4, '0')}`;
const change = (label: string, list: any[], f: (e: any) => any) => m.run(label, { kind: 'updateEntities', before: list, after: list.map((e) => f(structuredClone(e))) });
const remove = (label: string, list: any[]) => { const gone = new Set(list.map((e) => e.id)); const before = m.doc.groups; m.run('Out of the group', { kind: 'setGroups', before, after: before.map((g: any) => ({ ...g, members: g.members.filter((i: string) => !gone.has(i)) })) }); m.run(label, { kind: 'removeEntities', entities: list }); };
const add = (label: string, group: string, entities: any[]) => { m.run(label, { kind: 'addEntities', entities }); const before = m.doc.groups; m.run('Into the group', { kind: 'setGroups', before, after: before.map((g: any) => (g.name === group ? { ...g, members: [...g.members, ...entities.map((e) => e.id)] } : g)) }); };
const of = (group: string, f: (e: any) => boolean) => m.doc.entities.filter((e: any) => inGroup.get(e.id) === group && f(e));

// 1. The 21 stacks. A small face stood over each joint; its cut end, made to lie against the next piece, stood free and was nearly black. Without them the same corner rock goes round all four corners;
// the two corners where the ground showed through at the foot stand 35 cm further out (more would close sight lines).
remove('Stacks: joint pieces out', of('Stacks', (e) => Math.abs(e.scale - 0.9) < 0.01));
const OUT = Number(process.env.OUT ?? 0.35);
change('Stacks: one corner rock all round', of('Stacks', (e) => e.model === 'kit.crag.corner'), (e) => { const s = Math.hypot(e.position[0] + 70, e.position[2] - 81.9) < 6 ? 0 : Math.abs(e.yaw) < 0.1 ? 1 : -1; // (beside the rifle at (-70, 82) it stays where it was)
  e.model = 'kit.crag.end'; e.position = [r(e.position[0] + s * OUT), e.position[1], r(e.position[2] + s * OUT)]; return e; });

// 2. The ends of the cutting: the same free cut ends, and the bare bank beside the last rock.
if (!process.env.KEEP) remove('Cutting: joint pieces at the ends out', of('The cutting', (e) => (e.model === 'kit.crag.face_b' || e.model === 'kit.crag.face_a') && ((Math.abs(Math.abs(e.position[0]) - 19.1) < 0.05 && Math.abs(Math.abs(e.position[2]) - 13.28) < 0.05) || (Math.abs(Math.abs(e.position[0]) - 17.03) < 0.05 && Math.abs(Math.abs(e.position[2]) - 2.92) < 0.05))));
// The two rocks at the crossing had the same piece between their corners: out, and the corners 50 cm towards each other.
remove('Crossing: joint pieces out', of('The cutting', (e) => e.model === 'kit.crag.face_b' && Math.abs(Math.abs(e.position[0]) - 5.39) < 0.05 && Math.abs(e.position[2]) < 0.05));
change('Crossing: corners closed', of('The cutting', (e) => e.model === 'kit.crag.corner' && Math.abs(Math.abs(e.position[0]) - 4.95) < 0.05 && Math.abs(Math.abs(e.position[2]) - 3.05) < 0.05), (e) => { e.position[2] = r(e.position[2] - Math.sign(e.position[2]) * 0.5); return e; });
change('Crossing: the wall rock behind the corner, whose cut end showed past it, 2 m back', of('The cutting', (e) => e.model === 'kit.crag.face_b' && Math.abs(Math.abs(e.position[0]) - 10.05) < 0.05 && Math.abs(Math.abs(e.position[2]) - 2.83) < 0.05), (e) => { e.position[0] = r(e.position[0] + Math.sign(e.position[0]) * 2); return e; });
const prop = (model: string, x: number, z: number, scale: number, yaw: number) => ({ id: id('prop'), kind: 'prop', position: [x, r(S.terrainHeightAt(was.terrain, x, z)), z], model, yaw: r(yaw), scale, solid: !/grass|fern/.test(model), tint: null });
const bank: any[] = []; for (const s of [1, -1]) for (const [k, x, z, c, a] of [['kit.crag.boulder', -28.6, 13, 1.9, 0.5], ['kit.crag.boulder', -31.2, 13.4, 1.1, 2.2], ['kit.crag.boulder', -28.4, 2.7, 1.8, 1.4], ['kit.crag.boulder', -30.8, 2.1, 1, 0.2], ['env.shrub.laurel', -28.6, 15.6, 1, 0.9], ['env.shrub.laurel', -28.2, 0.4, 0.9, 2.1], ['env.fern.bracken', -30.2, 14.4, 1.1, 0.3], ['env.fern.bracken', -30, 1, 1.1, 1.9], ['env.grass.tussock', -26.9, 14.3, 1.2, 0.7], ['env.grass.tussock', -26.6, 1.4, 1.2, 2.7]] as const) bank.push(prop(k, s * x, s * z, c, a + (s > 0 ? 0 : Math.PI)));
add('Cutting: rock and green on the banks at both ends', 'The cutting', bank); m.run('Settle', S.settlePropsCommand(m.doc, bank.map((e) => e.id)));
change('Cutting: the boulders on the banks sit deeper', m.doc.entities.filter((e: any) => bank.some((b) => b.id === e.id) && e.model === 'kit.crag.boulder'), (e) => { e.position[1] = r(e.position[1] - 0.32 * e.scale); return e; });

// 3. The garages' stairs had posts and no handrail: one rail over the eight posts of each.
for (const base of ['West base', 'East base']) { const posts = of(base, (e) => e.kind === 'block' && Math.abs(e.size[1] - 0.95) < 0.001 && e.size[0] === 0.07 && e.size[2] === 0.07).sort((a: any, b: any) => a.position[1] - b.position[1]); const a = posts[0], b = posts.at(-1); const d = [0, 1, 2].map((k) => b.position[k] - a.position[k]), flat = Math.hypot(d[0]!, d[2]!), long = Math.hypot(flat, d[1]!) + 0.16, h = 0.1;
  add(`${base}: handrail on the stairs`, base, [{ ...structuredClone(a), id: id('block'), position: [r((a.position[0] + b.position[0]) / 2), r((a.position[1] + b.position[1]) / 2 + 0.95 - h / 2), r((a.position[2] + b.position[2]) / 2)], size: [0.08, h, r(long)], yaw: r(Math.atan2(d[0]!, d[2]!)), pitch: r(Number(process.env.PSIGN ?? 1) * Math.atan2(d[1]!, flat)) }]); console.log(base, posts.length, 'posts, rail', long.toFixed(2), 'm'); }

// 4. A stone of the ruin by the stream hung 0.9 m over the bed: it lies on the gravel.
const at = (x: number, z: number) => S.terrainHeightAt(m.doc.terrain, x, z); change('Ruin by the stream: the fallen stone lies on the ground', m.doc.entities.filter((e: any) => e.id === 'block_c00mn'), (e) => { e.position[1] = r(Math.min(at(e.position[0], e.position[2]), at(e.position[0] - 0.4, e.position[2]), at(e.position[0] + 0.4, e.position[2])) - 0.2); return e; });

// 5. What stood on the pieces that went stands on the ridge behind them; corner rocks over falling ground reach down to it.
const { floatingProps } = (await import(resolve(process.cwd(), '../shared/src/map/settle.ts'))) as any; const loose = new Map<string, number>(floatingProps(m.doc).map((f: any) => [f.id, f.gap])); const sits = m.doc.entities.filter((e: any) => loose.has(e.id));
change('Plants back on the ridge', sits.filter((e: any) => e.id.startsWith('prop_c') && e.model.startsWith('env.')), (e) => { const s = Math.sign(e.position[2]), z = Math.abs(e.position[2]); e.position[2] = r(s * (z > 8 ? Math.max(15.2, z + 2) : z - 2.2)); e.position[1] = r(at(e.position[0], e.position[2]) - 0.06); return e; });
change('Corner rocks down to the ground', sits.filter((e: any) => e.model.startsWith('kit.crag.')), (e) => { e.position[1] = r(e.position[1] - loose.get(e.id)! - 0.1); return e; });
change('Ferns on the bank', sits.filter((e: any) => e.id.startsWith('prop_d')), (e) => { e.position[1] = r(e.position[1] - loose.get(e.id)! - 0.05); return e; });
const crossing = m.doc.entities.filter((e: any) => e.kind === 'prop' && e.model.startsWith('env.') && Math.abs(e.position[0]) > 4.3 && Math.abs(e.position[0]) < 8.3 && Math.abs(e.position[2]) < 3.6);
change('Crossing: plants back on the ridge', crossing.filter((e: any) => e.position[1] > 2), (e) => { const [x, , z] = e.position; e.position[0] = r(Math.sign(x) * Math.min(9, Math.max(6.5, Math.abs(x) + 1.6))); e.position[2] = r(Math.sign(z) * Math.min(1.9, Math.abs(z) * 0.55)); e.position[1] = r(at(e.position[0], e.position[2]) - 0.04); return e; });
remove('Crossing: two shrubs that stood in the rock', crossing.filter((e: any) => e.position[1] < 0));
if (process.env.LIST) for (const f of floatingProps(m.doc)) console.log(JSON.stringify(f));
m.run('Map properties', { kind: 'setMetadata', before: { id: m.doc.metadata.id, name: m.doc.metadata.name }, after: { id: process.env.ID ?? 'map_cny5kq7w3d', name: 'The Canyon — Valley Road 5' } });
const first: any = S.loadMap(m.exportJson()); if (!first.ok) { for (const i of first.issues.slice(0, 8)) console.log(JSON.stringify(i).slice(0, 300)); process.exit(1); } const text = (new S.MapActions(first.map) as any).exportJson(); writeFileSync(out!, text); const l: any = S.loadMap(text); console.log(l.ok ? 'opens' : 'REFUSED', 'things', was.entities.length, '->', m.doc.entities.length, l.map?.metadata.name); for (const i of l.issues ?? []) console.log(i.severity, i.code, i.message.slice(0, 160)); process.exit(0);
