// The two long ways round found in real matches, walked by one bot alone: does it arrive, and after how long? With and without the
// mines of the side against it (the study's own layout). From the repo root: npx --prefix packages/server tsx <this> <layout dir> <seeds>
import { readFileSync } from 'node:fs';
const root = process.cwd(), T = `${root}/packages/shared`;
const X: any = await import(`${T}/src/index.ts`), M: any = await import(`${T}/src/match.ts`), { THROWABLE_DEFS }: any = await import(`${T}/src/sim/weapons.ts`);
await Promise.all([X.initPhysics(), M.initNavigation()]); const [dir, seeds] = process.argv.slice(2) as string[], H = (a: any, b: any) => Math.hypot(a.x - b.x, a.z - b.z);
const CASES = JSON.parse(process.env.CASES!) as { map: string; at: number[]; goal: number[]; mine: number[] }[], v3 = (a: number[]) => ({ x: a[0]!, y: a[1]!, z: a[2]! });
for (const c of CASES) for (const seed of seeds!.split(',').map(Number)) for (const laid of [false, true]) {
  const q = X.loadMap(JSON.parse(readFileSync(`${root}/maps/${c.map}.json`, 'utf8'))); if (!q.ok) throw new Error(c.map);
  const lay = JSON.parse(readFileSync(`${dir}/layout-${c.map}.json`, 'utf8')), side = lay.reduce((a: any, b: any) => (H(b.pos, v3(c.mine)) < H(a.pos, v3(c.mine)) ? b : a)).side;
  const m: any = new M.Match(q.map, { ...X.rulesForMode(q.map, 'core.tdm'), teamSizes: [2, 2], scoreLimit: 0, timeLimitSeconds: 0 }, seed), foe = m.addHuman('far'), team = m.teams.map((t: any) => t.id).find((t: string) => t !== foe.faction);
  const bot = m.addBot('bot', X.CORE_BOT_PROFILES[seed % X.CORE_BOT_PROFILES.length], X.BOT_DIFFICULTIES.normal, true, { team }); for (let i = 0; i < 3; i++) m.step();
  const def = X.getWeapon('core.rifle'); bot.weapons.clear(); bot.weapons.set(X.weaponCode(def), { def, mag: 30, reserve: 90, alt: 0 }); bot.current = X.weaponCode(def);
  bot.move = { ...bot.move, pos: v3(c.at), velY: 0 }; const goal = v3(c.goal), away = { ...foe.move.pos };
  const ps = laid ? lay.filter((l: any) => l.side === side).map((l: any, i: number) => ({ id: 900000 + i, owner: foe.slot, by: foe, side: foe.faction, spec: THROWABLE_DEFS.mine.projectile, weapon: 'core.mine', pos: { ...l.pos }, vel: { x: 0, y: 0, z: 0 }, ticksLeft: 1e9, age: 0, stuck: true, armAt: 0 })) : []; m.projectiles.push(...ps);
  const act = bot.bot.act; bot.bot.act = function (v: any, ...r: any[]) { const f = this.followPathTo; this.followPathTo = (vv: any) => f.call(this, vv, goal, false); try { return act.call(this, { ...v, others: [] }, ...r); } finally { delete this.followPathTo; } };
  const hp = bot.health; let fought = 0, there: number | null = null, walked = 0, stood = 0, was = { ...bot.move.pos };
  for (let k = 0; k < 120 * 60 && there === null && bot.alive; k++) { foe.move = { ...foe.move, pos: { ...away } }; foe.alive = false; foe.respawnTick = Infinity; foe.respawnAt = Infinity; m.step(); fought += bot.bot.targetSlot !== null ? 1 : 0; const p = bot.move.pos, d = H(p, was) + Math.abs(p.y - was.y); walked += d; if (d < 0.01) stood++; was = { ...p }; if (H(p, goal) < 2.5 && Math.abs(p.y - goal.y) < 2) there = k / 60; }
  console.log(JSON.stringify({ map: c.map, seed, mines: laid ? ps.length : 0, there: there && +there.toFixed(1), walked: Math.round(walked), stood: +(stood / 60).toFixed(1), shots: bot.bot.proxPopped, fought, foeAlive: foe.alive, lost: hp - bot.health, end: [bot.move.pos.x, bot.move.pos.y, bot.move.pos.z].map((x) => +x.toFixed(1)) }));
}
process.exit(0);
