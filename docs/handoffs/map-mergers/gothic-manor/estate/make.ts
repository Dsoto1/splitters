// make.ts <steps.json> <map out>: a blank map (New map with a terrain, Map properties, spawns), then the steps through MapMaker's actions.
import { readFileSync, writeFileSync } from 'node:fs';
import { MapActions, applyCommand, createRng, loadMap, newMapDocument, newTerrain, setIdRandom, settlePropsCommand, stairOptionsCommand, terrainHeightAt } from '../../../../../packages/shared/src/index.ts';
const [stepsFile, out] = process.argv.slice(2); setIdRandom(createRng(8401));
let doc: any = newMapDocument('Thornwick Manor (private preview)', new Date('2026-12-30T00:00:00Z'));
doc = applyCommand(doc, { kind: 'removeTiles', tiles: doc.classicStructure.tiles } as any);
const m: any = new MapActions(doc); const run = (l: string, c: any) => m.run(l, c);
run('Theme', { kind: 'setTheme', before: doc.classicStructure.theme, after: 'core.gothic_estate' });
run('Terrain', { kind: 'setTerrain', before: null, after: newTerrain(240, 2, [0, 0], 'ground.moorland') });
run('Backdrop', { kind: 'setBackdrop', before: null, after: { sky: 'storm', scenery: 'forest', ground: 'grass', haze: 0.5, mist: 0.3 } });
if ((process.env.SKY ??= 'night')) run('Sky', { kind: 'setBackdrop', before: m.doc.backdrop, after: { ...m.doc.backdrop, sky: process.env.SKY, haze: Number(process.env.HAZE ?? 0.15), mist: 0 } });
if ((process.env.RAIN ??= '0.6')) run('Weather', { kind: 'setWeather', before: null, after: { fall: 'rain', amount: Number(process.env.RAIN), wind: 0.3, fog: 0, clouds: Number(process.env.CLOUDS ?? 0.55) } });
if ((process.env.HOUR ??= '19.95')) { m.setTimeOfDay(Number(process.env.HOUR)); m.setDayCycle(0); }
const steps = [...JSON.parse(readFileSync(stepsFile!, 'utf8')), ...(process.env.MORE ? JSON.parse(readFileSync(process.env.MORE, 'utf8')) : [])]; let n = 0;
const buildingAt = ([bx, by]: number[]) => { const view = m.viewDoc?.() ?? m.doc; const defs = new Map(m.doc.setPieceDefs.map((d: any) => [d.id, d])); for (const p of m.doc.setPieces) { const b = (defs.get(p.piece) as any)?.building; if (!b) continue; const ax = p.x * 2 + (p.bay?.[0] ?? 0), ay = p.y * 2 + (p.bay?.[1] ?? 0); if (b.storeys.some((s: any) => JSON.stringify(s).includes(`"${bx! - ax},${by! - ay}"`))) return p.id; } throw new Error('no building at ' + bx + ',' + by); };
for (const [i, s0] of steps.entries()) { const s = { ...s0 }; for (const k of ['at', 'at0']) if (s[k]?.building) { s.id = buildingAt(s[k].building); delete s[k]; } if (s.op === 'path' || s.op === 'river') m.level = 0; try { if (s.op === 'stairlook') { const c: any = stairOptionsCommand(m.doc, s.bay[0], s.bay[1], s.level, s.options); if ('error' in c) throw new Error(c.error); run('Stair look', c.command ?? c); n++; continue; } const tint = s.tint; if (s.op === 'place') delete s.tint; const looks = s.looks; delete s.looks; const r = m.step(s); if (looks) { const e = m.doc.entities.at(-1); run('Look', { kind: 'updateEntities', before: [e], after: [{ ...e, ...looks }] }); } if (s.op === 'place' && tint) m.step({ op: 'paint', id: m.doc.entities.at(-1).id, material: s.rowSelects.Material, tint }); if (!['place'].includes(s.op) || process.env.V) console.log(i + 1, s.op, r); n++; } catch (e) { console.log(i + 1, 'REFUSED', s.op, (e as Error).message, JSON.stringify(s).slice(0, 170)); } }
{ const e = m.doc.entities[0]; const at = (id: string, faction: string | null, x: number, z: number, yaw: number, y?: number) => ({ ...e, id, faction, position: [x, y ?? terrainHeightAt(m.doc.terrain, x, z), z], yaw });
  const P: any = JSON.parse(readFileSync(process.env.PLAY!, 'utf8')); run('Spawns', { kind: 'removeEntities', entities: [e] });
  run('Spawns', { kind: 'addEntities', entities: P.spawns.map(([f, x, z, deg, y]: any, i: number) => at('spawn_' + String(i + 1).padStart(2, '0'), f, x, z, (deg * Math.PI) / 180, y)) });
  run('Things', { kind: 'addEntities', entities: P.things }); run('Logic', { kind: 'setLogic', before: m.doc.logic, after: { ...m.doc.logic, rules: P.rules } });
  if (P.bounds) { run('Boundary', { kind: 'setBounds', before: m.doc.bounds ?? null, after: P.bounds }); run('Backdrop', { kind: 'setBackdrop', before: m.doc.backdrop, after: { ...m.doc.backdrop, border: undefined } }); }
  const md = m.doc.metadata, after: any = { name: P.name, supportedModes: P.modes, recommendedPlayers: P.players }; run('Map card', { kind: 'setMetadata', before: Object.fromEntries(Object.keys(after).map((k) => [k, md[k]])), after }); }
const hold = JSON.parse(readFileSync(process.env.PLAY!, 'utf8')).hold ?? [], held = (e: any) => hold.some((h: any) => h[0] === e.model && Math.hypot(h[1] - e.position[0], h[2] - e.position[2]) < 0.4), settle: any = settlePropsCommand(m.doc, undefined, m.viewDoc());
run('Settle all props on ground', { ...settle, before: settle.before.filter((e: any) => !held(e)), after: settle.after.filter((e: any) => !held(settle.before.find((b: any) => b.id === e.id))) });
// FROM=<the file before>: keeps its release line, so the export is its next revision.
if (process.env.FROM) m.doc = { ...m.doc, metadata: { ...m.doc.metadata, release: JSON.parse(readFileSync(process.env.FROM, 'utf8')).metadata.release } };
const text = m.exportJson(); writeFileSync(out!, text); const l: any = loadMap(text); console.log(n, 'of', steps.length, 'steps;', l.ok ? 'opens' : JSON.stringify(l.issues.slice(0, 5)), (l.issues ?? []).length, 'notes;', text.length, 'bytes,', m.doc.entities.length, 'things');
