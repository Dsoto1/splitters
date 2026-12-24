// What Breakthrough does when one side has nobody in it (BT-EMPTY-ATTACK), on any checkout. No bots, teams of three; five yards in a row, one
// sector. The fourth column says when the round in play ended, if it did: what stands beside it then belongs to the next match.
//   node --experimental-transform-types --no-warnings today.ts <checkout>
const root = process.argv[2]!;
const s: any = await import(`${root}/packages/shared/src/index.ts`);
const M: any = await import(`${root}/packages/shared/src/match.ts`);
const { makeMap } = await import(`${root}/packages/shared/test/helpers.ts`) as any;
await s.initPhysics(); await M.initNavigation();
const T = s.TICK_RATE;
function game() {
  const map = makeMap(Array.from({ length: 5 }, (_, y) => ({ id: `y${y}`, tile: 'core.yard', x: 0, y, z: 0, rotation: 0 })), []);
  map.metadata.supportedModes = ['core.breakthrough'];
  const add = (e: object) => map.entities.push(e);
  add({ id: 'sec', kind: 'sector', position: [0, 0, 0], yaw: 0, order: 1, name: 'One' });
  add({ id: 'obj', kind: 'objective', objective: 'zone', sector: 1, label: 'A', position: [0, 0, 16], yaw: 0, radius: 2, seconds: 60 });
  for (const x of [-2, 2]) {
    add({ id: `a${x + 2}`, kind: 'spawn', position: [x, 0, 0], yaw: 0, faction: null, sector: 1, side: 'attack' });
    add({ id: `d${x + 2}`, kind: 'spawn', position: [x, 0, 32], yaw: Math.PI, faction: null, sector: 1, side: 'defend' });
  }
  const m = new M.Match(map, { ...s.DEFAULT_RULES['core.breakthrough'], teamSizes: [3, 3] }, 4);
  const mode = m.mode as any, filler = new M.BotFiller(m);
  let from = -1, ended = '';
  const step = (n: number) => {
    for (let i = 0; i < n; i++) {
      m.step();
      if (from >= 0 && !ended && mode.outcome !== s.BT_ROUND_PLAYING) ended = `${mode.outcome === s.BT_ROUND_DEFENDERS ? 'defenders win' : 'attackers win'} after ${Math.round((m.tick - from) / T)} s`;
    }
  };
  const human = (name: string, side: 'attackers' | 'defenders') => m.addHuman(name, undefined, mode[side]);
  const kill = (c: any) => m.kill(c, null, 'core.knife');
  const left = () => { if (from < 0) from = m.tick; return Math.round((mode.clockEnd - m.tick) / T); }; // (The first look starts the count.)
  const won = () => ended || 'plays on';
  return { m, mode, filler, step, human, kill, left, won };
}
const rows: string[][] = [];
const say = (what: string, before: number, g: ReturnType<typeof game>, c: any, clock: [number, number]) =>
  rows.push([what, `${before} → ${g.mode.pool}`, c ? (c.alive ? 'plays' : c.respawnTick < Infinity ? 'waits, comes back' : 'waits for a refill') : '-', g.won(), `${clock[0]} → ${clock[1]} s`]);

for (const pool of [0, 5, 10]) for (const [gap, word] of [[0, 'in the same tick'], [T, 'after 1 s'], [30 * T, 'after 30 s']] as const) {
  const g = game(); const me = g.human('me', 'attackers'); g.human('foe', 'defenders'); g.step(20 * T);
  g.mode.pool = pool; const t0 = g.left();
  g.m.spectate(me.slot); g.step(gap); const c = g.m.joinFromSpectating(me.slot); g.step(5);
  say(`The only attacker watches and joins again ${word}`, pool, g, c, [t0, g.left()]);
}
for (const pool of [0, 5]) {
  const g = game(); const me = g.human('me', 'attackers'); g.human('mate', 'attackers'); g.human('foe', 'defenders'); g.step(20 * T);
  g.mode.pool = pool; const t0 = g.left();
  g.m.spectate(me.slot); g.step(T); const c = g.m.joinFromSpectating(me.slot); g.step(5);
  say('One of two attackers watches and joins again after 1 s, the other stands', pool, g, c, [t0, g.left()]);
}
{ const g = game(); const me = g.human('me', 'attackers'), mate = g.human('mate', 'attackers'); g.human('foe', 'defenders'); g.step(20 * T);
  g.mode.pool = 0; const t0 = g.left(); g.kill(mate); g.step(2); g.m.spectate(me.slot); g.step(T);
  say('The last one standing watches, a mate has fallen on the empty pool', 0, g, null, [t0, g.left()]); }
for (const pool of [0, 5]) {
  const g = game(); g.human('me', 'attackers'); const foe = g.human('foe', 'defenders'); g.step(20 * T);
  g.mode.pool = pool; const t0 = g.left();
  g.m.spectate(foe.slot); g.step(T); const c = g.m.joinFromSpectating(foe.slot); g.step(5);
  say('The only defender watches and joins again after 1 s', pool, g, c, [t0, g.left()]);
}
for (const [secs, word] of [[5, 'back after 5 s, the place still held'], [70, 'back after 70 s, the place gone']] as const) for (const pool of [0, 5]) {
  const g = game(); const me = g.filler.join('me', undefined, 0, undefined, ['key']); const foe = g.filler.join('foe', undefined, 0, undefined, ['other']); g.step(20 * T);
  const attacker = [me, foe].find((c: any) => c.faction === g.mode.attackers), key = attacker === me ? 'key' : 'other';
  g.mode.pool = pool; const t0 = g.left();
  g.filler.hold(attacker.slot, 'dropped', key, 0, 60);
  for (let i = 0; i < secs; i++) { g.step(T); g.filler.watch(0, new Set()); }
  const c = g.filler.reclaim?.(key) ?? g.filler.join(attacker.name, undefined, 0, undefined, [key]); g.step(5);
  say(`The only attacker's link breaks, ${word}`, pool, g, c, [t0, g.left()]);
}
{ const g = game(); const me = g.human('me', 'attackers'); g.human('foe', 'defenders'); g.step(20 * T);
  g.mode.pool = 0; const t0 = g.left(); g.m.remove(me.slot); g.step(30 * T); const c = g.human('new', 'attackers'); g.step(5);
  say('The only attacker leaves for good, somebody new joins the attack after 30 s', 0, g, c, [t0, g.left()]); }
{ const g = game(); const me = g.human('me', 'attackers'); g.human('foe', 'defenders'); g.step(20 * T);
  g.mode.pool = 0; const t0 = g.left(); g.m.remove(me.slot); g.step(300 * T);
  say('The only attacker leaves for good, nobody comes for 5 minutes', 0, g, null, [t0, g.left()]); }
const w = rows[0]!.map((_, i) => Math.max(...rows.map((r) => r[i]!.length)));
for (const r of rows) console.log(r.map((x, i) => x.padEnd(w[i]!)).join(' | '));
