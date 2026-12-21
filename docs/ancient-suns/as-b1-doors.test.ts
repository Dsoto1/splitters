// AS-B1 doors and gates closing on a body (Ancient Suns, lane B). Headless sim, a unit fixture; run by hand.
import { beforeAll, it } from 'vitest';
import { appendFileSync } from 'node:fs';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_RULES, TICK_RATE, initPhysics, loadMap, type MapDocument, type MatchRules, type Vec3 } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { EAST, act, twoRooms } from './kit20.ts';
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const OUT = process.env.ASB1_OUT ?? '/tmp/asb1-doors.log';
const log = (...a: unknown[]) => appendFileSync(OUT, a.map(String).join(' ') + '\n');
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Style = 'sliding' | 'portcullis' | 'blast' | 'oak';
function fixture(style: Style): MapDocument {
  return twoRooms([{ id: 'door_1', kind: 'door', position: [4, 0, 0], yaw: EAST, style, startOpen: true, locked: false, auto: false } as Any], {}, [-2, 0, 0]);
}
function start(style: Style, withBot = false) {
  const r = loadMap(fixture(style));
  if (!r.ok) throw new Error(JSON.stringify(r.issues).slice(0, 400));
  const rules = { ...DEFAULT_RULES['core.tdm'], teamSizes: [1, 1], scoreLimit: 0, timeLimitSeconds: 0, fillBots: false } as MatchRules;
  const match = new Match(r.map, rules, 3);
  const me = match.addHuman('me')!;
  const own = (match as Any).teams.map((t: { id: string }) => t.id).find((t: string) => t !== me.faction)!;
  const bot = withBot ? match.addBot('bot', { ...CORE_BOT_PROFILES[3]!, accuracy: 0, tags: [] }, BOT_DIFFICULTIES.normal, false, { team: own })! : null;
  match.step();
  const door = (match.scenario as Any).doors.get(r.map.entities.findIndex((e) => e.id === 'door_1'));
  return { match, me, bot, door };
}
type S = ReturnType<typeof start>;
let seq = 0;
const place = (c: Combatant, p: Vec3, yaw = 0) => { c.move = { ...c.move, pos: { ...p }, velY: 0, grounded: true }; c.yaw = yaw; };
const input = (s: S, c: Combatant, forward = 0, yaw = c.yaw) => s.match.queueInputs(c.slot, [{ seq: ++seq, forward, right: 0, yaw, pitch: 0, buttons: 0 }]);
const close = (s: S) => (s.match.scenario as Any).execute(act('door_close', { target: 'door_1' }), null);
const f = (n: number) => n.toFixed(2);
let EASTYAW = 0;

it('calibrate', () => {
  const s = start('sliding');
  place(s.me, { x: -2, y: 0, z: 0 }, Math.PI / 2);
  for (let t = 0; t < 10; t++) { input(s, s.me, 1); s.match.step(); }
  EASTYAW = s.me.move.pos.x > -2 ? Math.PI / 2 : -Math.PI / 2;
  log(`facing +x: yaw ${f(EASTYAW)}`);
});

it('standing in or by the doorway while the door closes', () => {
  for (const style of ['sliding', 'portcullis', 'blast', 'oak'] as Style[]) {
    for (const dx of [0, 0.5, 0.9, 1.05, 1.3]) {
      const s = start(style);
      const at = { x: 4 + dx, y: 0, z: 0 };
      place(s.me, at, EASTYAW);
      s.match.step();
      close(s);
      for (let t = 0; t < 2 * TICK_RATE; t++) { input(s, s.me); s.match.step(); }
      const held = s.door.open;
      const moved = Math.hypot(s.me.move.pos.x - at.x, s.me.move.pos.z - at.z);
      // Then walk away west 1.5 s and wait 1.5 s.
      for (let t = 0; t < 1.5 * TICK_RATE; t++) { input(s, s.me, 1, EASTYAW + Math.PI); s.match.step(); }
      const xAway = s.me.move.pos.x;
      for (let t = 0; t < 1.5 * TICK_RATE; t++) { input(s, s.me); s.match.step(); }
      log(`| ${style} | stand ${f(dx)} m east of the door plane | open after 2 s ${f(held)} | body moved ${f(moved)} m | walked west to x ${f(xAway)} | open after leaving ${f(s.door.open)} |`);
    }
  }
});

it('running in while the door closes', () => {
  for (const style of ['sliding', 'portcullis', 'blast', 'oak'] as Style[]) {
    for (const lead of [3, 2, 1.5, 1.2, 1.0, 0.6]) {
      const s = start(style);
      place(s.me, { x: -1, y: 0, z: 0 }, EASTYAW);
      let closedAt = -1;
      let minOpenWhileIn = 1;
      let maxX = -99;
      let inSlab = 0;
      for (let t = 0; t < 4 * TICK_RATE; t++) {
        if (closedAt < 0 && s.me.move.pos.x >= 4 - lead) { close(s); closedAt = s.me.move.pos.x; }
        input(s, s.me, 1, EASTYAW);
        s.match.step();
        maxX = Math.max(maxX, s.me.move.pos.x);
        if (Math.abs(s.me.move.pos.x - 4) < 0.4 + 0.1) { inSlab++; minOpenWhileIn = Math.min(minOpenWhileIn, s.door.open); }
      }
      log(`| ${style} | close called with the runner ${f(lead)} m short (x ${f(closedAt)}) | got through ${maxX > 6 ? 'yes' : 'no'} (furthest x ${f(maxX)}) | ticks within 0.5 m of the plane ${inSlab}, door at least ${f(minOpenWhileIn)} open then | end open ${f(s.door.open)} |`);
    }
  }
});

it('narrow gaps', () => {
  for (const style of ['sliding', 'portcullis', 'oak'] as Style[]) {
    for (const z of [-1, 0, 1]) {
      for (const lead of [3.3, 3.6, 4.0, 4.5]) {
        const s = start(style);
        place(s.me, { x: -1, y: 0, z }, EASTYAW);
        let closedAt = -1;
        let maxX = -99;
        let stopX = 0;
        for (let t = 0; t < 4 * TICK_RATE; t++) {
          if (closedAt < 0 && s.me.move.pos.x >= 4 - lead) { close(s); closedAt = s.me.move.pos.x; }
          input(s, s.me, 1, EASTYAW);
          s.match.step();
          maxX = Math.max(maxX, s.me.move.pos.x);
        }
        stopX = s.me.move.pos.x;
        const heldOpen = s.door.open;
        for (let t = 0; t < 2 * TICK_RATE; t++) { input(s, s.me, 1, EASTYAW + Math.PI); s.match.step(); }
        for (let t = 0; t < 1.5 * TICK_RATE; t++) { input(s, s.me); s.match.step(); }
        log(`| ${style} | z ${z} | ${f(lead)} m short | through ${maxX > 6 ? 'yes' : 'no'} (ends x ${f(stopX)}, z ${f(s.me.move.pos.z)}) | door held at ${f(heldOpen)} while pressing on it | after backing off ${f(s.door.open)} |`);
      }
    }
  }
});

it('a bot standing in the doorway', () => {
  const s = start('sliding', true);
  place(s.me, { x: -3, y: 0, z: 3 }, 0);
  place(s.bot!, { x: 4, y: 0, z: 0 }, 0);
  (s.bot as Any).frozen = true;
  s.match.step();
  close(s);
  let minOpen = 1;
  let botX = 0;
  for (let t = 0; t < 2 * TICK_RATE; t++) {
    input(s, s.me); s.match.step();
    if (Math.abs(s.bot!.move.pos.x - 4) < 1.0) minOpen = Math.min(minOpen, s.door.open);
    botX = s.bot!.move.pos.x;
  }
  log(`| sliding | a bot in the doorway (it may walk) | door open at least ${f(minOpen)} while it was within 1 m | door ${f(s.door.open)} after 2 s, bot at x ${f(botX)} |`);
});
