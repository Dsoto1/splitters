/**
 * The CTF carrier's way home (docs/bots/2026-12-12-mode-fixes3-carrier.md): plays Capture the Flag matches as
 * tools/bots/modes.ts does (Match Setup's suggested score and time, the map's teams) and follows every carry from
 * outside the sim: how far home it got, who hurt and killed the carrier (their CTF role, how long they had been alive,
 * where they stood: ahead of the carrier, beside or behind, near their own flag's base), and the carrier's teammates
 * round it (within 15 m, ahead of it or behind). Read-only: it reads the match after each tick and changes nothing.
 *
 *   packages/server/node_modules/.bin/tsx tools/bots/ctfCarries.ts <map id…> [--seeds=1,2,3] [--out=dir]
 *   packages/server/node_modules/.bin/tsx tools/bots/ctfCarries.ts --table <dir>
 *
 * One JSON file per map and seed: <out>/carries-<map>-<seed>.json; `--table` prints the summary.
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
interface P {
  x: number;
  y: number;
  z: number;
}
const args = process.argv.slice(2);
const opt = (k: string, d: string) => args.find((f) => f.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
const r1 = (v: number) => Math.round(v * 10) / 10;
/** A teammate this close (m) is with the carrier; an enemy this close is on it. */
const WITH = 15;
const ON = 30;
/** Near a flag's base (m). */
const BASE = 25;

if (args[0] === '--table') table(args[1] ?? 'carries-out');
else await run();

/** Where `o` stands from the carrier at `c` heading `home`: ahead (cos > 0.5), behind (< -0.5) or beside. */
function side(c: P, home: P, o: P): 'ahead' | 'beside' | 'behind' {
  const hx = home.x - c.x;
  const hz = home.z - c.z;
  const ox = o.x - c.x;
  const oz = o.z - c.z;
  const n = Math.hypot(hx, hz) * Math.hypot(ox, oz) || 1;
  const cos = (hx * ox + hz * oz) / n;
  return cos > 0.5 ? 'ahead' : cos < -0.5 ? 'behind' : 'beside';
}

async function run(): Promise<void> {
  const { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, normalizeSetup, playableModes, rulesFromSetup } = await import('../../packages/shared/src/index.ts');
  const { Match, initNavigation } = await import('../../packages/shared/src/match.ts');
  const { readPropMesh } = await import('../../packages/server/src/propMeshes.ts');
  const { ctfRoleOf } = await import('../../packages/shared/src/sim/modes/ctfBots.ts');
  await Promise.all([initPhysics(), initNavigation()]);
  const ids = args.filter((a) => !a.startsWith('--'));
  const seeds = opt('seeds', '1,2,3').split(',').filter(Boolean).map(Number);
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const out = resolve(process.env.INIT_CWD ?? process.cwd(), opt('out', 'carries-out'));
  mkdirSync(out, { recursive: true });
  for (const id of ids) {
    for (const seed of seeds) {
      const loaded = loadMap(readFileSync(`${root}maps/${id}.json`, 'utf8'));
      if (!loaded.ok) throw new Error(`${id}: map failed validation`);
      const map = loaded.map;
      const setup = normalizeSetup({ map: id, mode: 'core.ctf', bots: 11, scoreAuto: true, timeAuto: true }, playableModes(map))!;
      const { rules, fill } = rulesFromSetup(setup, map);
      const match = new Match(map, rules, seed, { propMeshes: readPropMesh });
      const dealer = new ProfileDealer(seed);
      for (let i = 0; i < fill; i++) match.addBot(`bot${i}`, dealer.deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
      const mode = (match as Any).mode;
      const flags = mode.flags as Any[];
      const plan = mode.botPlan;
      const trip = dist(flags[0].base, flags[1].base);
      const cap = Math.round((rules.timeLimitSeconds / 60 + 2) * 60 * TICK_RATE);
      const start = match.tick;
      const lifeAt = new Map<number, number>();
      const was = new Map<number, boolean>();
      const carries: Any[] = [];
      const open = new Map<number, Any>();
      const roleOf = (c: Any) => (c.kind === 'bot' ? ctfRoleOf(c, flags, plan) : 'person');
      const who = (slot: number, carrier: Any, home: P, tick: number) => {
        const k = match.combatants().find((c) => c.slot === slot);
        if (!k) return null;
        const ownFlag = flags.find((f) => f.team === k.faction);
        return {
          role: roleOf(k),
          life: r1((tick - (lifeAt.get(slot) ?? start)) / TICK_RATE),
          d: r1(dist(k.move.pos, carrier.move.pos)),
          side: side(carrier.move.pos, home, k.move.pos),
          atBase: ownFlag ? dist(k.move.pos, ownFlag.base) < BASE : false,
          state: (k as Any).bot?.state ?? null,
        };
      };
      let ended = false;
      while (match.tick - start < cap && !ended) {
        const evs = match.step() as Any[];
        const tick = match.tick;
        for (const c of match.combatants()) {
          if (c.alive && !was.get(c.slot)) lifeAt.set(c.slot, tick);
          was.set(c.slot, c.alive);
        }
        for (const e of evs) {
          if (e.e === 'round_end') ended = true;
          if (e.e === 'flag' && e.a === 'take' && e.s !== null) {
            const c = match.combatants().find((x) => x.slot === e.s)!;
            const own = flags.find((f) => f.team === c.faction);
            open.set(e.s, { map: id, seed, trip: r1(trip), t: r1((tick - start) / TICK_RATE), start: tick, slot: e.s, hp: c.health + c.armor, hits: [], samples: [], from: dist(c.move.pos, own.base) });
          }
          if (e.e === 'shot' && Array.isArray(e.hit)) {
            for (const h of e.hit) {
              const k = typeof h === 'number' ? open.get(h) : undefined;
              if (!k) continue;
              const c = match.combatants().find((x) => x.slot === h)!;
              const own = flags.find((f) => f.team === c.faction);
              const w = who(e.s, c, own.base, tick);
              if (w) k.hits.push({ t: r1((tick - k.start) / TICK_RATE), left: r1(dist(c.move.pos, own.base) / k.from), ...w });
            }
          }
          if (e.e === 'flag' && (e.a === 'capture' || e.a === 'drop') && e.s !== null) {
            const k = open.get(e.s);
            if (!k) continue;
            open.delete(e.s);
            const c = match.combatants().find((x) => x.slot === e.s)!;
            const own = flags.find((f) => f.team === c.faction);
            k.end = e.a;
            k.dur = r1((tick - k.start) / TICK_RATE);
            k.left = e.a === 'capture' ? 0 : r1(dist(c.move.pos, own.base) / k.from);
            k.leftM = r1(dist(c.move.pos, own.base));
            const mates = match.combatants().filter((o) => o.alive && o !== c && o.faction === c.faction && dist(o.move.pos, c.move.pos) < WITH);
            k.withAtEnd = mates.length;
            k.aheadAtEnd = mates.filter((o) => side(c.move.pos, own.base, o.move.pos) === 'ahead').length;
            k.enemiesAtEnd = match.combatants().filter((o) => o.alive && o.faction && o.faction !== c.faction && dist(o.move.pos, c.move.pos) < ON).length;
            carries.push(k);
          }
          if (e.e === 'kill') {
            // The carrier's killer (the drop comes in the same tick, before or after: kept on the carry either way).
            const k = open.get(e.victim) ?? carries.find((x) => x.slot === e.victim && x.end === 'drop' && x.start + x.dur * TICK_RATE >= tick - 1 && !x.killer);
            if (!k || e.killer === null) continue;
            const c = match.combatants().find((x) => x.slot === e.victim)!;
            const own = flags.find((f) => f.team === c.faction);
            k.killer = who(e.killer, c, own.base, tick);
            k.weapon = e.weapon;
          }
        }
        if ((tick - start) % TICK_RATE === 0) {
          for (const [slot, k] of open) {
            const c = match.combatants().find((x) => x.slot === slot);
            if (!c) continue;
            const own = flags.find((f) => f.team === c.faction);
            const mates = match.combatants().filter((o) => o.alive && o !== c && o.faction === c.faction && dist(o.move.pos, c.move.pos) < WITH);
            const foes = match.combatants().filter((o) => o.alive && o.faction && o.faction !== c.faction && dist(o.move.pos, c.move.pos) < ON);
            k.samples.push([
              r1(dist(c.move.pos, own.base) / k.from),
              mates.length,
              mates.filter((o) => side(c.move.pos, own.base, o.move.pos) === 'ahead').length,
              foes.length,
              foes.filter((o) => side(c.move.pos, own.base, o.move.pos) === 'ahead').length,
              (c as Any).bot?.state ?? null,
            ]);
          }
        }
      }
      for (const [, k] of open) carries.push({ ...k, end: 'end' });
      const file = `${out}/carries-${id}-${seed}.json`;
      writeFileSync(file, JSON.stringify({ map: id, seed, trip, carries }));
      console.log(`${id} seed ${seed}: ${carries.length} carries, ${carries.filter((k) => k.end === 'capture').length} home → ${file}`);
    }
  }
}

function table(dir: string): void {
  const runs = readdirSync(dir)
    .filter((f) => f.startsWith('carries-') && f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')));
  const all = runs.flatMap((r) => r.carries);
  const pct = (n: number, d: number) => (d ? `${Math.round((100 * n) / d)} %` : '–');
  const med = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]! : NaN);
  const by = <T>(list: T[], key: (t: T) => string) => {
    const m = new Map<string, number>();
    for (const t of list) m.set(key(t), (m.get(key(t)) ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${pct(n, list.length)}`).join(', ');
  };
  const drops = all.filter((k) => k.end === 'drop');
  console.log(`Carries ${all.length}: home ${pct(all.filter((k) => k.end === 'capture').length, all.length)}, dropped ${pct(drops.length, all.length)}, still out at the end ${pct(all.filter((k) => k.end === 'end').length, all.length)}`);
  console.log(`Where dropped (share of the way home still to go): ${by(drops, (k) => (k.left > 0.85 ? 'at the flag (>85 %)' : k.left > 0.6 ? 'first third' : k.left > 0.3 ? 'midfield' : 'last third'))}`);
  console.log(`Carry time to the drop (median): ${med(drops.map((k) => k.dur))} s; carrier's health at the take (median): ${med(all.map((k) => k.hp))}`);
  const killed = drops.filter((k) => k.killer);
  console.log(`Killers (${killed.length}): role ${by(killed, (k) => k.killer.role)}`);
  console.log(`  where: ${by(killed, (k) => k.killer.side)}; at their own base ${pct(killed.filter((k) => k.killer.atBase).length, killed.length)}; alive < 15 s ${pct(killed.filter((k) => k.killer.life < 15).length, killed.length)}; distance median ${med(killed.map((k) => k.killer.d))} m`);
  const hits = all.flatMap((k) => k.hits);
  console.log(`Hits on carriers (${hits.length}): role ${by(hits, (h) => h.role)}; ${by(hits, (h) => h.side)}`);
  console.log(`Teammates within ${WITH} m at the drop: ${by(drops, (k) => String(k.withAtEnd ?? 0))}; any ahead ${pct(drops.filter((k) => k.aheadAtEnd > 0).length, drops.length)}`);
  console.log(`Enemies within ${ON} m at the drop: ${by(drops, (k) => String(k.enemiesAtEnd ?? 0))}`);
  const s = all.flatMap((k) => k.samples);
  console.log(`Carry seconds ${s.length}: a teammate within ${WITH} m ${pct(s.filter((x) => x[1] > 0).length, s.length)}, one ahead ${pct(s.filter((x) => x[2] > 0).length, s.length)}; an enemy within ${ON} m ${pct(s.filter((x) => x[3] > 0).length, s.length)}, one ahead ${pct(s.filter((x) => x[4] > 0).length, s.length)}`);
  console.log(`Carrier's state: ${by(s, (x) => String(x[5]))}`);
  for (const r of runs) {
    const c = r.carries;
    console.log(`  ${r.map} ${r.seed} (${Math.round(r.trip)} m): ${c.length} carries, ${c.filter((k: Any) => k.end === 'capture').length} home; drops at ${c.filter((k: Any) => k.end === 'drop').map((k: Any) => `${Math.round(k.left * 100)}%${k.killer ? `/${k.killer.role[0]}${k.killer.side[0]}${k.killer.atBase ? 'B' : ''}` : ''}`).join(' ')}`);
  }
}
