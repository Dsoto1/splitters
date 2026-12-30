// node --experimental-transform-types --no-warnings docs/ancient-suns/river-gallery/dyers/make.ts docs/ancient-suns/river-gallery/dyers/walk-steps.json <map out>
// (on main 59781be18) A blank map with a terrain, backdrop and spawns as MapMaker's dialogs set them, then the steps through MapMaker's own actions.
import { readFileSync, writeFileSync } from 'node:fs';
import { MapActions, applyCommand, createRng, loadMap, newMapDocument, newTerrain, setIdRandom, settlePropsCommand, terrainHeightAt } from '../../../../packages/shared/src/index.ts';
const [stepsFile, out] = process.argv.slice(2); setIdRandom(createRng(4101));
let doc: any = newMapDocument('The Dyers’ Landing, walk (private preview)', new Date('2026-12-29T00:00:00Z'));
doc = applyCommand(doc, { kind: 'removeTiles', tiles: doc.classicStructure.tiles } as any);
const m: any = new MapActions(doc); const run = (l: string, c: any) => m.run(l, c);
run('Theme', { kind: 'setTheme', before: doc.classicStructure.theme, after: 'core.jungle_temple' });
run('Terrain', { kind: 'setTerrain', before: null, after: newTerrain(240, 2, [0, 10], 'ground.moorland') });
run('Backdrop', { kind: 'setBackdrop', before: null, after: { sky: process.env.SKY ?? 'clear', scenery: 'forest', ground: 'moss', haze: Number(process.env.HAZE ?? 0.8), mist: Number(process.env.MIST ?? 0.45), border: 'forest' } });
run('Weather', { kind: 'setWeather', before: null, after: { fall: 'none', amount: 0, wind: 0.2, fog: 0, clouds: Number(process.env.CLOUDS ?? 0.04) } });
m.setTimeOfDay(Number(process.env.HOUR ?? 8)); m.setDayCycle(0);
const held = new Set<string>(); const steps = JSON.parse(readFileSync(stepsFile!, 'utf8')); let n = 0;
const buildingAt = ([bx, by]: number[]) => { const view = m.viewDoc?.() ?? m.doc; const defs = new Map(m.doc.setPieceDefs.map((d: any) => [d.id, d])); for (const p of m.doc.setPieces) { const b = (defs.get(p.piece) as any)?.building; if (!b) continue; const ax = p.x * 2 + (p.bay?.[0] ?? 0), ay = p.y * 2 + (p.bay?.[1] ?? 0); if (b.storeys.some((s: any) => JSON.stringify(s).includes(`"${bx! - ax},${by! - ay}"`))) return p.id; } throw new Error('no building at ' + bx + ',' + by); };
for (const [i, s0] of steps.entries()) { const s = { ...s0 }; for (const k of ['at', 'at0']) if (s[k]?.building) { s.id = buildingAt(s[k].building); delete s[k]; } if (s.op === 'path' || s.op === 'river') m.level = 0; try { const tint = s.tint, hold = s.hold; delete s.hold; if (s.op === 'place') delete s.tint; const r = m.step(s); if (hold) held.add(m.doc.entities.at(-1).id); if (s.op === 'place' && tint) m.step({ op: 'paint', id: m.doc.entities.at(-1).id, material: s.rowSelects.Material, tint }); if (!['place'].includes(s.op) || process.env.V) console.log(i + 1, s.op, r); n++; } catch (e) { console.log(i + 1, 'REFUSED', s.op, (e as Error).message, JSON.stringify(s).slice(0, 170)); } }
{ const e = m.doc.entities[0]; const team = (id: string, x: number, z: number, yaw: number) => ({ ...e, id, position: [x, m.viewDoc() ? terrainHeightAt(m.doc.terrain, x, z) : 0, z], yaw }); run('Spawns', { kind: 'removeEntities', entities: [e] }); run('Spawns', { kind: 'addEntities', entities: [team('spawn_a', -4, -27, 0), team('spawn_b', 6, -26, 0), team('spawn_c', -8, 46, Math.PI), team('spawn_d', 12, 46, Math.PI)] }); }
{ const c: any = settlePropsCommand(m.doc, undefined, m.viewDoc()), k = (e: any) => !held.has(e.id); run('Settle all props on ground', { ...c, before: c.before.filter(k), after: c.after.filter(k) }); }
const text = m.exportJson(); writeFileSync(out!, text); const l: any = loadMap(text); console.log(n, 'of', steps.length, 'steps;', l.ok ? 'opens' : JSON.stringify(l.issues.slice(0, 5)), (l.issues ?? []).length, 'notes;', text.length, 'bytes,', m.doc.entities.length, 'things');
