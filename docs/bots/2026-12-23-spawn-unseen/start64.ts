// People starting together: joining one by one (a first match), then the same map starting again in the same process. tsx start64.ts <map> <mode>
import { readFileSync } from 'node:fs';
import { DEFAULT_RULES, initPhysics, loadMap, mapPlayerCaps } from '../shared/src/index.ts';
import { Match, initNavigation } from '../shared/src/match.ts';
import { readPropMesh } from './src/propMeshes.ts';
await Promise.all([initPhysics(), initNavigation()]);
const [id, mode, people] = [process.argv[2]!, process.argv[3] as 'core.deathmatch', Number(process.argv[4])];
const l = loadMap(readFileSync(new URL(`../../maps/${id}.json`, import.meta.url), 'utf8')); if (!l.ok) throw new Error('map');
const m = new Match(l.map, { ...DEFAULT_RULES[mode], scoreLimit: 0, timeLimitSeconds: 0 }, 1, { startGate: true, propMeshes: readPropMesh }) as any;
const time = (f: () => void) => { const t = performance.now(); f(); return performance.now() - t; };
const joins: number[] = []; for (let i = 0; i < people; i++) { let c: any; joins.push(time(() => { c = m.addHuman(`p${i}`); })); if (!c) throw new Error('full'); m.ready(c.slot); m.step(); }
let play = 0; for (let i = 0; i < 400; i++) play = Math.max(play, time(() => m.step()));
const again: number[] = [], next: number[] = [];
for (let r = 0; r < 25; r++) { // Everybody somewhere else on the map, as a match's end finds them.
  for (let i = 0; i < 240; i++) { for (const c of m.combatants()) m.queueInputs(c.slot, [{ seq: 1e4 + r * 1000 + i, forward: 1, right: 0, yaw: c.slot + r + Math.floor(i / 40), pitch: 0, buttons: 0, weapon: c.held ?? 0 }]); m.step(); }
  m.phase = 'intermission'; m.phaseEndTick = m.tick + 1; const no = m.matchNo; let n = 0, worst = 0; for (let i = 0; i < 3; i++) worst = Math.max(worst, time(() => m.step())); again.push(worst); n = m.combatants().filter((c: any) => c.alive).length; if (m.matchNo !== no + 1) throw new Error('no restart'); if (n !== people) throw new Error(`${n} alive`);
  let w2 = 0; for (let i = 0; i < 250; i++) w2 = Math.max(w2, time(() => m.step())); next.push(w2); }
const q = (v: number[], p: number) => { v = [...v].sort((a, b) => a - b); return v[Math.min(v.length - 1, Math.floor(p * v.length))]!.toFixed(1); };
console.log(`${process.env.ARM} ${id} ${mode.slice(5)} ${people} people (cap ${mapPlayerCaps(l.map, mode).max}) | one joining: ${q(joins, 0.5)}, most ${q(joins, 1)} | first match, longest tick as play begins ${play.toFixed(1)} | starts again, first time ${again[0]!.toFixed(1)}, second ${again[1]!.toFixed(1)}, then median ${q(again.slice(2), 0.5)}, most ${q(again.slice(2), 1)} | longest tick after ${q(next, 0.5)}`);
process.exit(0);
