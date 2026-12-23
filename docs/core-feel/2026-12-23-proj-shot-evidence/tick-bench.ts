// E5: a tick's time in a crowded match of fast guns (measuring only). node --import tsx zzE5.ts <arm> <map> <case> <seed>
import { appendFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BOT_DIFFICULTIES, BUTTON_FIRE, CORE_BOT_PROFILES, CORE_WEAPONS, SNAPSHOT_INTERVAL_TICKS, SnapshotStream, encodeSnapshots, initPhysics, loadMap, rulesForMode, weaponCode } from '@tiletrigger/shared';
import { Match, clumpArea, clumpInto, initNavigation, simProfile } from '@tiletrigger/shared/match';
const [arm, mapId, kase, seed] = process.argv.slice(2) as [string, string, string, string];
await Promise.all([initPhysics(), initNavigation()]);
const r = loadMap(readFileSync(fileURLToPath(new URL(`../../../../maps/${mapId}.json`, import.meta.url)), 'utf8'));
if (!r.ok) throw new Error('map');
const m: any = new Match(r.map, { ...rulesForMode(r.map, 'core.tdm' as any), scoreLimit: 0, timeLimitSeconds: 0 } as any, Number(seed));
const people: any[] = [];
if (kase === 'people') for (let i = 0; i < 8; i++) people.push(m.addHuman(`p${i}`));
for (let i = people.length; i < 16; i++) m.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, true);
for (const c of m.combatants().slice(0, 8)) m.watchers.add(c.slot);
const streams = Array.from({ length: 8 }, () => new SnapshotStream()); let pending: any[] = []; let sent = 0; let snap = 0; let area: any = null;
const def: any = CORE_WEAPONS['core.nailgun']; const code = weaponCode(def);
simProfile.on = true;
const ms: number[] = []; let shots = 0, bytes = 0, seq = 0, all = 0;
for (let t = 0; t < 60 * 70; t++) {
  for (const c of m.combatants()) {
    if (!c.alive) continue;
    const w = c.weapons.get(code);
    if (!w || c.weapons.size !== 1) { c.weapons.clear(); c.weapons.set(code, { def, mag: def.magazine, reserve: def.reserveMax, alt: 0, heat: 0 }); c.current = code; }
    else { w.mag = def.magazine; w.reserve = def.reserveMax; }
    if (people.includes(c)) c.health = c.maxHealth;
  }
  if (t === 120 && kase === 'bots') { area = clumpArea(m, 8); clumpInto(m, area, undefined, 7); }
  seq++;
  for (const p of people) m.queueInputs(p.slot, [{ seq, forward: 0, right: 0, yaw: p.slot * 0.8 + t / 90, pitch: 0.15, buttons: t % 6 < 3 || def.auto || def.automatic ? BUTTON_FIRE : 0 }]);
  if (t === 600) simProfile.reset();
  const t0 = performance.now(); const ev = m.step();
  if (area) { const back = ev.filter((e: any) => e.e === 'spawn').map((e: any) => e.s); if (back.length) clumpInto(m, area, back, m.tick); }
  for (const e of ev) pending.push(e);
  if (m.tick % SNAPSHOT_INTERVAL_TICKS === 0) { const a = performance.now(); const texts: string[] = encodeSnapshots(m.snapshot(pending), Array.from({ length: 8 }, (_, s) => ({ slot: s, ack: m.slots[s]?.lastSeq ?? 0, me: m.privateState(s), stream: streams[s] }))) as any; pending = []; if (t >= 600) { snap += performance.now() - a; for (const x of texts) sent += x.length; } }
  const dt = performance.now() - t0;
  if (t < 600) continue; // (10 s for the code to warm up)
  ms.push(dt);
  for (const e of ev) { const n = JSON.stringify(e).length; all += n; if (e.e === 'shot' && e.w === 'core.nailgun') { shots++; bytes += n; } }
}
ms.sort((a, b) => a - b);
appendFileSync(process.env.OUT!, JSON.stringify({ arm, map: mapId, kase, seed, avg: ms.reduce((a, b) => a + b, 0) / ms.length, p50: ms[ms.length >> 1], p95: ms[Math.floor(ms.length * 0.95)], p99: ms[Math.floor(ms.length * 0.99)], think: (simProfile.ms.get('bots') ?? 0) / ms.length, snapMs: snap / ms.length, sentKBs: sent / 8 / 60 / 1024, shotsPerS: shots / 60, shotKBs: bytes / 60 / 1024, allKBs: all / 60 / 1024, kills: m.combatants().reduce((n: number, c: any) => n + (c.kills ?? 0), 0) }) + '\n');
process.exit(0);
