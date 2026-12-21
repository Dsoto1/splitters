// BOT-GUN-CHOICE measurement (lead 18:23 12-21; measurement only). Bot-only matches the way bot-report plays one.
// Every 0.5 s, for each living bot: is the held weapon a no-damage one (def.damage 0 and no splash damage), and
// does the bot carry a damaging weapon with rounds left? Seconds per held weapon, split by an enemy alive within
// 30 m (in reach of a fight) or not. GC_MAPS=a,b (default: every map) GC_SEEDS=1 GC_SECONDS=120 GC_JSON=out.json
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, initPhysics, loadMap, mapCanRun, rulesForMode, type WeaponDefinition } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';

const mapsDir = resolve(fileURLToPath(import.meta.url), '../../../../../maps/') + '/';
const maps = process.env.GC_MAPS ? process.env.GC_MAPS.split(',') : readdirSync(mapsDir).filter((f) => f.endsWith('.json') && !f.startsWith('test_')).map((f) => f.slice(0, -5));
const seeds = (process.env.GC_SEEDS ?? '1').split(',').map(Number);
const seconds = Number(process.env.GC_SECONDS ?? 120);
await Promise.all([initPhysics(), initNavigation()]);

// No damage of its own: no hit, impact or splash damage, and no zone that hurts (oil, goo and smoke do not).
const HURTING_ZONES = new Set(['fire', 'toxic', 'singularity']);
const noDamage = (d: WeaponDefinition): boolean => {
  const p = d.projectile as { impactDamage?: number; splashDamage?: number; zone?: { kind: string } } | undefined;
  return !(d.damage > 0) && !((p?.impactDamage ?? 0) > 0) && !((p?.splashDamage ?? 0) > 0) && !(p?.zone && HURTING_ZONES.has(p.zone.kind));
};
type W = { def: WeaponDefinition; mag: number; reserve: number };
const rows: unknown[] = [];
for (const id of maps) {
  let r;
  try { r = loadMap(readFileSync(`${mapsDir}${id}.json`, 'utf8')); } catch { continue; }
  if (!r.ok) continue;
  const mode = r.map.metadata.supportedModes.find((m) => mapCanRun(r.map, m));
  if (!mode) continue;
  for (const seed of seeds) {
    const t0 = Date.now();
    let match: Match;
    try {
      const rules = { ...rulesForMode(r.map, mode), scoreLimit: 0, timeLimitSeconds: 0 };
      const total = rules.teamSizes?.length ? rules.teamSizes.reduce((a, b) => a + b, 0) : 16;
      match = new Match(r.map, rules, seed);
      for (let i = 0; i < total; i++) match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, true);
    } catch (e) { console.log(id, 'skip', String(e).slice(0, 80)); continue; }
    let alive = 0;
    const carried: Record<string, number> = {};
    const held: Record<string, { s: number; alt: number; altNear: number; only: number }> = {};
    const every = TICK_RATE / 2;
    for (let k = 1; k <= seconds * TICK_RATE; k++) {
      match.step();
      if (k % every) continue;
      const cs = match.combatants();
      for (const c of cs) {
        if (c.kind !== 'bot' || !c.alive) continue;
        alive += 0.5;
        const ws = (c as unknown as { weapons: Map<number, W>; current: number });
        const cur = ws.weapons.get(ws.current);
        for (const w of ws.weapons.values()) if (noDamage(w.def)) carried[w.def.id] = (carried[w.def.id] ?? 0) + 0.5;
        if (!cur || !noDamage(cur.def)) continue;
        const h = (held[cur.def.id] ??= { s: 0, alt: 0, altNear: 0, only: 0 });
        h.s += 0.5;
        const other = [...ws.weapons.values()].some((w) => w !== cur && !noDamage(w.def) && (w.mag > 0 || w.reserve > 0 || w.def.kind === 'melee'));
        if (!other) { h.only += 0.5; continue; }
        h.alt += 0.5;
        const near = cs.some((e) => e.alive && e !== c && (c.faction === null || e.faction !== c.faction) && Math.hypot(e.move.pos.x - c.move.pos.x, e.move.pos.z - c.move.pos.z) < 30);
        if (near) h.altNear += 0.5;
      }
    }
    const row = { map: id, mode, seed, aliveBotSeconds: alive, carried, held, ms: Date.now() - t0 };
    rows.push(row);
    console.log(JSON.stringify(row));
  }
}
if (process.env.GC_JSON) writeFileSync(process.env.GC_JSON, JSON.stringify(rows, null, 1));
