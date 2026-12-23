// The sizes an admin sets by hand on a dedicated server, over map changes (SERVER-SHRINK, 23 Dec 2026). A real server in this
// process, our own maps, an admin over a socket. Run it in a checkout with its packages installed:
//   cd <checkout>/packages/server && node --import tsx <this file> <checkout>
// Each step: the map, the mode, what the admin did there, how many are in the match, the teams.
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const root = process.argv[2]!;
const need = createRequire(join(root, 'packages/server/package.json'));
const WebSocket = need('ws');
const { startServer } = await import(pathToFileURL(join(root, 'packages/server/src/server.ts')).href);
const s = await import(pathToFileURL(join(root, 'packages/shared/src/index.ts')).href);
const quiet = console.log; console.log = () => {}; console.warn = () => {};
const say = (...a: unknown[]) => quiet(...a);
const maps = join(root, 'maps');
type Step = { map: string; mode?: string; admin?: Record<string, unknown> };
// Diamond Park holds 72, Pump Tower 14, Frost Basin 48 (Team Deathmatch).
const BIG = 'diamond_park', SMALL = 'pump_tower', MID = 'frost_basin', T = 'core.tdm', D = 'core.deathmatch';
const CASES: [string, number, Step[]][] = [
  ['nobody changes anything', 24, [{ map: BIG }, { map: SMALL }, { map: MID }, { map: BIG }]],
  ['teams of 10 set on the first map', 24, [{ map: BIG, admin: { teamSize: 10 } }, { map: SMALL }, { map: MID }, { map: BIG }]],
  ['teams of 30 set on the first map', 24, [{ map: BIG, admin: { teamSize: 30 } }, { map: MID }, { map: SMALL }, { map: BIG }]],
  ['teams of 5 set on the small map', 24, [{ map: BIG }, { map: SMALL, admin: { teamSize: 5 } }, { map: MID }, { map: BIG }]],
  ['teams of 10 and 8 set on the first map', 24, [{ map: BIG, admin: { teamSizes: [10, 8] } }, { map: SMALL }, { map: BIG }]],
  ['only the skill changed on the small map', 24, [{ map: BIG }, { map: SMALL, admin: { skill: 'hard' } }, { map: BIG }]],
  ['30 set in Deathmatch, then teams', 24, [{ map: BIG, mode: D, admin: { fill: 30 } }, { map: SMALL, mode: D }, { map: MID, mode: T }, { map: BIG, mode: D }]],
  ['bots turned off in Deathmatch, then teams', 24, [{ map: BIG, mode: D, admin: { fill: 0 } }, { map: MID, mode: T }, { map: BIG, mode: D }]],
  ['a server without bots', 0, [{ map: BIG }, { map: SMALL }, { map: MID, mode: D }, { map: BIG }]],
];
const wait = async (ok: () => unknown, what: string, ms = 60000) => { const end = Date.now() + ms; while (!ok()) { if (Date.now() > end) throw new Error('never: ' + what); await new Promise((r) => setTimeout(r, 20)); } };
const connect = (port: number) => {
  const ws = new WebSocket(`ws://127.0.0.1:${port}`), got: any[] = [];
  ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', protocol: s.PROTOCOL_VERSION, mf: s.MAP_FORMAT_VERSION, name: 'Admin', admin: 'sesame' })));
  ws.on('message', (d: Buffer) => got.push(JSON.parse(d.toString())));
  return { ws, got, send: (m: unknown) => ws.send(JSON.stringify(m)) };
};
for (const [name, fill, steps] of CASES) {
  const first = steps[0]!;
  const mode = first.mode ?? T;
  const server = await startServer({ port: 0, map: join(maps, `${first.map}.json`), mapsDir: maps, botFill: fill, seed: 5, startGate: false, mode, adminToken: 'sesame' });
  const row: string[] = [];
  try {
    for (const [i, step] of steps.entries()) {
      const me = connect(server.port);
      await wait(() => me.got.some((m) => m.t === 'host' && m.state), 'the admin is in');
      if (step.admin) { me.got.length = 0; me.send({ t: 'host', cmd: { c: 'bots', ...step.admin } }); await wait(() => me.got.some((m) => m.t === 'notice' || (m.t === 'host' && m.error)), 'the change'); const e = me.got.find((m) => m.t === 'host' && m.error); if (e) row.push(`refused: ${e.error}`); }
      await new Promise((r) => setTimeout(r, 200));
      const all = server.match.combatants(), teams = new Map<string, number>();
      for (const c of all) if (c.faction) teams.set(c.faction, (teams.get(c.faction) ?? 0) + 1);
      const by = server.match.teams ? ` (${[...teams.values()].sort((a, b) => b - a).join(' v ')})` : '';
      row.push(`${step.map}${step.mode === D ? ' Deathmatch' : ''} ${all.length}${by}${step.admin ? ` after ${JSON.stringify(step.admin)}` : ''}`);
      const to = steps[i + 1];
      if (to) { me.send({ t: 'host', cmd: { c: 'map', map: to.map, mode: to.mode ?? T } }); await wait(() => server.match.map.metadata.id === to.map, 'the next map'); }
      me.ws.close();
    }
  } catch (e) { row.push(String((e as Error).message)); }
  await server.close();
  say(`${name} (BOT_FILL ${fill}): ${row.join(' → ')}`);
}
process.exit(0);
