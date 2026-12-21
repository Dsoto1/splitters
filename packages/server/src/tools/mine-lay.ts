// BOT-MINE-LAY measurement (proto/bot-mine-lay only, never merges; lead 18:23 12-21). Bot-only matches, the way
// bot-report plays one (Normal bots, the map's team sizes and set); run it twice, with BOT_MINE_LAY=1 and without,
// same seeds. Per match: Proximity Mines laid, kills by mine, enemies hurt, wasted lays (never hurt an enemy:
// went off on nobody, ran out its fuse, or still down at the end), self-blasts and team-blasts (the layer / a
// teammate hurt by it), escapes (the layer alive 5 s after laying), and the layers' deaths within 5 s.
//   MINELAY_MAPS=riot_junction,runway_nine MINELAY_MODES=tdm,ctf MINELAY_SEEDS=1,2 MINELAY_SECONDS=180 MINELAY_JSON=out.json
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, initPhysics, loadMap, mapCanRun, rulesForMode, type GameMode } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';

const mapsDir = resolve(fileURLToPath(import.meta.url), '../../../../../maps/') + '/';
const maps = (process.env.MINELAY_MAPS ?? 'riot_junction,runway_nine,iron_tide').split(',');
const modes = (process.env.MINELAY_MODES ?? 'tdm,ctf,koth').split(',').map((m) => `core.${m}` as GameMode);
const seeds = (process.env.MINELAY_SEEDS ?? '1,2').split(',').map(Number);
const seconds = Number(process.env.MINELAY_SECONDS ?? 180);
const BLAST = 4.5;

await Promise.all([initPhysics(), initNavigation()]);

type P = { id: number; owner: number; side: string | null; stuck?: boolean; spec: { mine?: unknown; float?: unknown }; pos: { x: number; y: number; z: number } };
type Lay = { id: number; owner: number; side: string | null; tick: number; pos: { x: number; y: number; z: number }; enemiesHurt: number; kills: number; self: boolean; team: boolean; gone: 'blast' | 'end'; escaped: boolean | null };
const rows: unknown[] = [];
for (const id of maps) {
  const r = loadMap(readFileSync(`${mapsDir}${id}.json`, 'utf8'));
  if (!r.ok) continue;
  for (const mode of modes) {
    if (!r.map.metadata.supportedModes.includes(mode) || !mapCanRun(r.map, mode)) continue;
    for (const seed of seeds) {
      const base = rulesForMode(r.map, mode);
      const rules = { ...base, scoreLimit: 0, timeLimitSeconds: 0 };
      const total = rules.teamSizes?.length ? rules.teamSizes.reduce((a, b) => a + b, 0) : 16;
      const match = new Match(r.map, rules, seed);
      for (let i = 0; i < total; i++) match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, true);
      const proj = () => (match as unknown as { projectiles: P[] }).projectiles;
      const lays = new Map<number, Lay>();
      const live = new Map<number, P>();
      let carriedSamples = 0;
      let carriers = 0;
      let deaths = 0;
      const kWeapons: Record<string, number> = {};
      for (let k = 1; k <= seconds * TICK_RATE; k++) {
        const before = new Map(match.combatants().map((c) => [c.slot, { hp: c.alive ? c.health : 0, alive: c.alive, side: c.faction, pos: { ...c.move.pos } }]));
        const ev = match.step() as { e: string; killer?: number | null; victim?: number; weapon?: string }[];
        const now = proj();
        const ids = new Set(now.map((p) => p.id));
        for (const p of now) {
          if (!p.spec.mine || p.spec.float || lays.has(p.id)) continue;
          lays.set(p.id, { id: p.id, owner: p.owner, side: p.side, tick: k, pos: { ...p.pos }, enemiesHurt: 0, kills: 0, self: false, team: false, gone: 'end', escaped: null });
          live.set(p.id, p);
        }
        for (const [pid, p] of live) {
          if (ids.has(pid)) {
            lays.get(pid)!.pos = { ...p.pos };
            continue;
          }
          live.delete(pid);
          const lay = lays.get(pid)!;
          lay.gone = 'blast';
          for (const c of match.combatants()) {
            const b = before.get(c.slot);
            if (!b || !b.alive) continue;
            const hurt = (c.alive ? c.health : 0) < b.hp - 0.5 && Math.hypot(b.pos.x - lay.pos.x, b.pos.y + 1 - lay.pos.y, b.pos.z - lay.pos.z) <= BLAST;
            if (!hurt) continue;
            if (c.slot === lay.owner) lay.self = true;
            else if (b.side === lay.side) lay.team = true;
            else {
              lay.enemiesHurt++;
              if (!c.alive) lay.kills++;
            }
          }
        }
        for (const e of ev) if (e.e === 'kill') {
          deaths++;
          if (e.weapon && /mine/i.test(e.weapon)) kWeapons[e.weapon] = (kWeapons[e.weapon] ?? 0) + 1;
        }
        for (const lay of lays.values()) if (lay.escaped === null && k - lay.tick === 5 * TICK_RATE) lay.escaped = !!match.slots[lay.owner]?.alive;
        if (k % TICK_RATE === 0) {
          carriedSamples++;
          carriers += match.combatants().filter((c) => c.alive && (c.throwable as { kind?: string } | undefined)?.kind === 'mine' && ((c.throwable as { count?: number }).count ?? 0) > 0).length;
        }
      }
      const L = [...lays.values()];
      const row = {
        map: id, mode: mode.slice(5), seed, players: total, proto: process.env.BOT_MINE_LAY === '1',
        carriersMean: Math.round((carriers / Math.max(1, carriedSamples)) * 10) / 10,
        laid: L.length, kills: L.reduce((a, l) => a + l.kills, 0), enemiesHurt: L.reduce((a, l) => a + l.enemiesHurt, 0),
        wasted: L.filter((l) => l.enemiesHurt === 0).length, stillDown: L.filter((l) => l.gone === 'end').length,
        selfBlasts: L.filter((l) => l.self).length, teamBlasts: L.filter((l) => l.team).length,
        escaped: L.filter((l) => l.escaped === true).length, diedWithin5s: L.filter((l) => l.escaped === false).length,
        deaths, killWeapons: kWeapons,
      };
      rows.push(row);
      console.log(JSON.stringify(row));
      (match as unknown as { destroy?: () => void }).destroy?.();
    }
  }
}
if (process.env.MINELAY_JSON) writeFileSync(process.env.MINELAY_JSON, JSON.stringify(rows, null, 1));
