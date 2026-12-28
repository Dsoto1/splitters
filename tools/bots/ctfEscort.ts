/**
 * How a Capture the Flag team moves with the flags away (docs/BOTS.md, "Escort and recovery"): whole matches of bots,
 * read after each tick, nothing changed. Once a second, for every flag that is carried: how many of the carrier's side
 * stand close to it, how far each is from its nearest teammate, who is ahead, beside and behind; the largest crowd; how
 * often two crowds meet; and by match what the flags did (takes, captures, returns) and what a tick costs.
 *
 *   packages/server/node_modules/.bin/tsx tools/bots/ctfEscort.ts <map id…> [--size=32] [--seeds=1,2,3] [--minutes=15]
 *     [--parts=0|1] [--out=file (one JSON line a match)] [--trace=file (places every half second while both are away)]
 *     [--stage (every two minutes each side's flag is put into the hands of the attacker of the other side nearest its own base: both carriers home, waiting)]
 *   … ctfEscort.ts --table <file> [<file to compare with>]
 */
import { appendFileSync, readFileSync } from 'node:fs';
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
const at = (k: string) => resolve(process.env.INIT_CWD ?? process.cwd(), k);
/** With the carrier; its neighbourhood; a crowd: this many of a side round one of them; two crowds this near have met. */
const WITH = 10;
const ROUND = 40;
const CROWD = 6;
const MEET = 15;

if (args[0] === '--table') table(args.slice(1));
else await run();

/** What was seen in the seconds of one kind (one flag carried; both). */
function seen() {
  return { s: 0, mates: 0, with10: 0, max10: 0, over8: 0, near: 0, nearN: 0, ahead: 0, beside: 0, behind: 0, hunters: 0, inWay: 0, crowd: 0, chase: 0 };
}

async function run(): Promise<void> {
  const { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, normalizeSetup, playableModes, rulesFromSetup } = await import('../../packages/shared/src/index.ts');
  const { Match, initNavigation } = await import('../../packages/shared/src/match.ts');
  const { readPropMesh } = await import('../../packages/server/src/propMeshes.ts');
  await Promise.all([initPhysics(), initNavigation()]);
  const size = Number(opt('size', '0'));
  const root = fileURLToPath(new URL('../../', import.meta.url));
  for (const id of args.filter((a) => !a.startsWith('--')))
    for (const seed of opt('seeds', '1,2,3').split(',').map(Number)) {
      const loaded = loadMap(readFileSync(`${root}maps/${id}.json`, 'utf8'));
      if (!loaded.ok) throw new Error(`${id}: map failed validation`);
      const map = loaded.map;
      const got = rulesFromSetup(normalizeSetup({ map: id, mode: 'core.ctf', bots: 11, scoreAuto: true, timeAuto: true } as Any, playableModes(map))!, map);
      const rules = { ...got.rules, ...(size ? { teamSizes: [size, size] } : {}), scoreLimit: 0, timeLimitSeconds: 0 };
      const match = new Match(map, rules, seed, { propMeshes: readPropMesh });
      const m = match as Any;
      const dealer = new ProfileDealer(seed);
      for (let i = 0; i < (rules.teamSizes ?? []).reduce((a, b) => a + b, 0); i++) match.addBot(`bot${i}`, dealer.deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
      const mode = m.mode;
      if (opt('parts', '1') === '0') mode.botPlan.parts = null;
      const flags = mode.flags as Any[];
      // (Every route asked for, by the bots and by the plan.)
      let routes = 0;
      const find = m.nav.findPath.bind(m.nav);
      m.nav.findPath = (...a: Any[]) => (routes++, find(...a));
      const r = {
        map: id, seed, size: rules.teamSizes, trip: Math.round(dist(flags[0].base, flags[1].base)), minutes: Number(opt('minutes', '15')),
        one: seen(), both: seen(), takes: 0, captures: [0, 0], returns: 0, drops: 0, carryS: 0, bothAway: 0, longestBoth: 0, meets: 0, meetSize: 0, bothSpells: 0,
        still: 0, alive: 0, kills: 0, errors: 0, tickMs: 0, tickP95: 0, thinkMs: 0, thinkP95: 0, slow: 0, routes: 0,
      };
      const ticks: number[] = [];
      const thinks: number[] = [];
      let both = 0;
      let lastMeet = -Infinity;
      const last = new Map<number, P>();
      for (let t = 1; t <= r.minutes * 60 * TICK_RATE; t++) {
        if (args.includes('--stage') && t % (TICK_RATE * 120) === TICK_RATE * 60)
          for (const f of flags) {
            if (f.carrier !== null) continue;
            const base = flags.find((x) => x !== f).base as P;
            const who = match.combatants().filter((c) => c.alive && c.faction !== f.team && mode.botPlan.roles.get(c.slot) === 'attack').sort((a, b) => dist(a.move.pos, base) - dist(b.move.pos, base))[0];
            if (who) mode.take(f, who);
          }
        const t0 = performance.now();
        let ev: Any[];
        try {
          ev = match.step() as Any[];
        } catch (e) {
          r.errors++;
          console.error(id, seed, t, e);
          break;
        }
        const ms = performance.now() - t0;
        // (Not the first seconds: everything is being compiled.)
        if (t > TICK_RATE * 20) {
          ticks.push(ms);
          thinks.push(m.lastAiMs ?? 0);
          if (ms > 50) r.slow++;
        }
        for (const e of ev) {
          if (e.e === 'kill') r.kills++;
          if (e.e !== 'flag') continue;
          if (e.a === 'take') r.takes++;
          else if (e.a === 'drop') r.drops++;
          else if (e.a === 'return') r.returns++;
          else if (e.a === 'capture') r.captures[flags.findIndex((f) => f.team !== e.team)]!++;
        }
        if (t % (TICK_RATE / 2) === 0 && opt('trace', '') && flags.every((f) => f.carrier !== null))
          appendFileSync(at(opt('trace', '')), JSON.stringify({ map: id, seed, t: t / TICK_RATE, f: flags.map((f) => [f.team, f.carrier, +f.base.x.toFixed(1), +f.base.z.toFixed(1)]), c: match.combatants().filter((c) => c.alive).map((c) => [c.slot, c.faction === flags[0].team ? 0 : 1, +c.move.pos.x.toFixed(1), +c.move.pos.z.toFixed(1), mode.botPlan.roles.get(c.slot) ?? '', mode.botPlan.partOf?.(c.slot) ?? '']) }) + '\n');
        if (t % TICK_RATE) continue;
        const live = match.combatants().filter((c) => c.alive);
        for (const c of live) {
          r.alive++;
          const w = last.get(c.slot);
          if (w && dist(w, c.move.pos) < 0.3) r.still++;
          last.set(c.slot, { ...c.move.pos });
        }
        const carried = flags.filter((f) => f.carrier !== null);
        r.carryS += carried.length;
        if (carried.length === 2) {
          if (!both) r.bothSpells++;
          both++;
          r.bothAway++;
          r.longestBoth = Math.max(r.longestBoth, both);
        } else both = 0;
        const into = carried.length === 2 ? r.both : r.one;
        const crowds: P[][] = [[], []];
        const seats = [0, 1].map((k) => live.filter((c) => c.faction === flags[k].team).map((c) => c.move.pos as P));
        seats.forEach((ps, k) => {
          for (const p of ps) {
            const n = ps.filter((q) => dist(p, q) < WITH).length;
            if (n >= CROWD) crowds[k]!.push(p);
          }
        });
        for (const f of carried) {
          const c = live.find((x) => x.slot === f.carrier);
          if (!c) continue;
          const home = flags.find((x) => x.team === c.faction).base as P;
          const mates = live.filter((x) => x !== c && x.faction === c.faction);
          const d = mates.map((x) => dist(x.move.pos, c.move.pos));
          const close = d.filter((x) => x < WITH).length;
          into.s++;
          into.mates += mates.length;
          into.with10 += close;
          into.max10 = Math.max(into.max10, close);
          if (close > 8) into.over8++;
          const mine = flags.find((x) => x.team === c.faction);
          if (mine.carrier !== null) into.chase += mates.filter((x) => dist(x.move.pos, mine.pos) < 25).length;
          into.hunters += live.filter((x) => x.faction !== c.faction && dist(x.move.pos, c.move.pos) < 25).length;
          const all = [c, ...mates];
          let crowd = 0;
          for (const [i, x] of mates.entries()) {
            crowd = Math.max(crowd, all.filter((o) => dist(o.move.pos, x.move.pos) < WITH).length);
            if (d[i]! > ROUND) continue;
            into.near += Math.min(...all.filter((o) => o !== x).map((o) => dist(o.move.pos, x.move.pos)));
            into.nearN++;
            const cos = ((home.x - c.move.pos.x) * (x.move.pos.x - c.move.pos.x) + (home.z - c.move.pos.z) * (x.move.pos.z - c.move.pos.z)) / (Math.max(0.1, d[i]!) * Math.max(0.1, dist(home, c.move.pos)));
            if (cos > 0.6) into.ahead++;
            else if (cos < -0.6) into.behind++;
            else into.beside++;
            if (cos > 0.8 && d[i]! < 2) into.inWay++;
          }
          into.crowd += crowd;
        }
        if (carried.length === 2 && crowds[0]!.some((a) => crowds[1]!.some((b) => dist(a, b) < MEET))) {
          if (t - lastMeet > TICK_RATE * 5) {
            r.meets++;
            const a = crowds[0]!.find((p) => crowds[1]!.some((b) => dist(p, b) < MEET))!;
            r.meetSize += live.filter((x) => dist(x.move.pos, a) < 25).length;
          }
          lastMeet = t;
        }
      }
      const p95 = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length * 0.95)] ?? 0;
      const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
      Object.assign(r, { routes: routes / (r.minutes * 60), tickMs: mean(ticks), tickP95: p95(ticks), thinkMs: mean(thinks), thinkP95: p95(thinks) });
      match.destroy();
      const line = JSON.stringify(r);
      if (opt('out', '')) appendFileSync(at(opt('out', '')), line + '\n');
      console.log(line);
    }
}

function table(files: string[]): void {
  for (const file of files) {
    const all = readFileSync(at(file), 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Any);
    for (const id of [...new Set(all.map((r) => `${r.map} ${r.size}`))]) {
      const rs = all.filter((r) => `${r.map} ${r.size}` === id);
      const sum = (f: (r: Any) => number) => rs.reduce((a, r) => a + f(r), 0);
      console.log(`== ${file.split('/').at(-1)} · ${id} · ${rs.length} matches of ${rs[0].minutes} min, flags ${rs[0].trip} m apart`);
      for (const k of ['one', 'both'] as const) {
        const q = (key: string, by = 's') => sum((r) => r[k][key]) / Math.max(1, sum((r) => r[k][by]));
        console.log(`  ${k === 'one' ? 'one flag carried  ' : 'both flags carried'} ${sum((r) => r[k].s)} carrier seconds · side alive ${q('mates').toFixed(1)} · within 10 m ${q('with10').toFixed(1)} (most ${Math.max(...rs.map((r) => r[k].max10))}, over 8: ${(100 * q('over8')).toFixed(0)} % of the time) · largest crowd ${q('crowd').toFixed(1)} · nearest teammate ${q('near', 'nearN').toFixed(1)} m · within 40 m ahead ${q('ahead').toFixed(1)}, beside ${q('beside').toFixed(1)}, behind ${q('behind').toFixed(1)} · within 25 m of the enemy carrier ${q('chase').toFixed(1)} · in the way ${(q('inWay') * 100).toFixed(0)} % · enemies within 25 m ${q('hunters').toFixed(1)}`);
      }
      console.log(`  both carried ${sum((r) => r.bothAway)} s in ${sum((r) => r.bothSpells)} spells, longest ${Math.max(...rs.map((r) => r.longestBoth))} s · crowds met ${sum((r) => r.meets)} times (${((60 * sum((r) => r.meets)) / Math.max(1, sum((r) => r.bothAway))).toFixed(1)} a minute of it), ${(sum((r) => r.meetSize) / Math.max(1, sum((r) => r.meets))).toFixed(0)} people there`);
      console.log(`  takes ${sum((r) => r.takes)} · captures ${sum((r) => r.captures[0] + r.captures[1])} [${rs.map((r) => r.captures.join(':')).join(' ')}] · returns ${sum((r) => r.returns)} · drops ${sum((r) => r.drops)} · kills ${sum((r) => r.kills)} · standing ${((100 * sum((r) => r.still)) / sum((r) => r.alive)).toFixed(1)} %`);
      console.log(`  tick ${(sum((r) => r.tickMs) / rs.length).toFixed(2)} ms, 95 % under ${(sum((r) => r.tickP95) / rs.length).toFixed(1)} · bots ${(sum((r) => r.thinkMs) / rs.length).toFixed(2)} ms, 95 % under ${(sum((r) => r.thinkP95) / rs.length).toFixed(1)} · routes ${(sum((r) => r.routes ?? 0) / rs.length).toFixed(0)} a second · over 50 ms ${sum((r) => r.slow)} · errors ${sum((r) => r.errors)}`);
    }
  }
}
