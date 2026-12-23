// What a player who holds a route with mines gets for them: one defender (a bot that stays by its post) at the far end of
// a yard whose only way in is a one-tile lane, four attackers coming again and again for 2 minutes, and 0 to 3 of the
// defender's mines in the lane, each laid again 20 s after it went. The defender's health is topped up between fights only
// by respawning. Everyone has a rifle whose spare rounds don't run out (with the pistols they start with they ran dry and
// stood there). From the repo root: npx --prefix packages/server tsx <this> <main|both> <seeds>
const root = process.cwd(), T = `${root}/packages/shared`;
const X: any = await import(`${T}/src/index.ts`), M: any = await import(`${T}/src/match.ts`), { BOT_SWITCHES }: any = await import(`${T}/src/bots/brain.ts`), { THROWABLE_DEFS, throwableWeaponId }: any = await import(`${T}/src/sim/weapons.ts`), { makeMap }: any = await import(`${T}/test/helpers.ts`), { loaded }: any = await import(`${T}/test/kit20.ts`);
await Promise.all([X.initPhysics(), M.initNavigation()]);
const [arm, seeds] = process.argv.slice(2) as string[]; BOT_SWITCHES.minePass = BOT_SWITCHES.mineRound = BOT_SWITCHES.minePop = arm !== 'main';
for (const mines of (process.env.MINES ?? '0,1,2,3').split(',').map(Number)) for (const seed of seeds!.split(',').map(Number)) {
  const t: any[] = [], add = (x: number, y: number) => t.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 });
  for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) { add(x, y); add(x + 8, y); } for (let x = 3; x < 8; x++) add(x, 1);
  const map = loaded(makeMap(t, [[2, 0, 2], [2, 0, 14], [80, 0, 2], [80, 0, 14]])), m: any = new M.Match(map, { ...X.rulesForMode(map, 'core.tdm'), teamSizes: [5, 5], scoreLimit: 0, timeLimitSeconds: 0, respawnDelayTicks: 180 }, seed);
  const d = m.addBot('holder', X.CORE_BOT_PROFILES[3], X.BOT_DIFFICULTIES.normal, true), other = m.teams.map((q: any) => q.id).find((q: string) => q !== d.faction);
  const at = Array.from({ length: 4 }, (_, i) => m.addBot(`a${i}`, X.CORE_BOT_PROFILES[(seed + i) % X.CORE_BOT_PROFILES.length], X.BOT_DIFFICULTIES.normal, true, { team: other })); for (let i = 0; i < 3; i++) m.step();
  const post = { x: 72, y: 0, z: 8 }, far = { x: 4, y: 0, z: 8 }, put = (c: any, p: any) => (c.move = { ...c.move, pos: { ...p }, velY: 0 });
  const go = (c: any, goal: any) => { const act = c.bot.act; c.bot.act = function (v: any, ...r: any[]) { const f = this.followPathTo; this.followPathTo = (vv: any) => f.call(this, vv, goal, false); try { return act.call(this, v, ...r); } finally { delete this.followPathTo; } }; };
  go(d, post); for (const a of at) go(a, post); put(d, post); at.forEach((a, i) => put(a, { ...far, z: 2 + 4 * i }));
  const s = Array.from({ length: mines }, (_, i) => ({ x: 30 + 12 * i, id: -1, gone: -1e9 })), was = new Map<any, boolean>([d, ...at].map((c) => [c, true])), out = { through: 0, holderDeaths: 0, attackerDeaths: 0, byMine: 0, gone: 0, mineHits: 0, mineDamage: 0, crossSeconds: 0 }, born = new Map<any, number>(at.map((c) => [c, 0])), inn = new Set<any>();
  const kill = m.damage; m.damage = function (v: any, n: number, a: any, w: string, ...r: any[]) { const alive = v.alive, hp = v.health + (v.armor ?? 0); kill.call(this, v, n, a, w, ...r); if (w === throwableWeaponId('mine') && at.includes(v)) { out.mineHits++; out.mineDamage += hp - Math.max(0, v.health) - (v.armor ?? 0); } if (alive && !v.alive && w === throwableWeaponId('mine') && at.includes(v)) out.byMine++; };
  const rifle = X.getWeapon('core.rifle'), code = X.weaponCode(rifle);
  for (let k = 0; k < 7200; k++) {
    for (const c of [d, ...at]) if (c.alive) { let w = c.weapons.get(code); if (!w) { c.weapons.clear(); c.weapons.set(code, (w = { def: rifle, mag: rifle.magazine, reserve: 90, alt: 0 })); c.current = code; } w.reserve = 90; }
    for (const p of s) { const live = m.projectiles.some((q: any) => q.id === p.id); if (p.id >= 0 && !live) { p.id = -1; p.gone = k; out.gone++; }
      if (p.id < 0 && k - p.gone > 1200) { p.id = m.nextProjectileId++; m.projectiles.push({ id: p.id, owner: d.slot, by: d, side: d.faction, spec: THROWABLE_DEFS.mine.projectile, weapon: throwableWeaponId('mine'), pos: { x: p.x, y: 0, z: 8 }, vel: { x: 0, y: 0, z: 0 }, ticksLeft: 1e9, age: 0, stuck: true, armAt: m.tick + 72 }); } }
    m.step();
    for (const c of [d, ...at]) { if (was.get(c) && !c.alive) { if (c === d) out.holderDeaths++; else out.attackerDeaths++; inn.delete(c); } if (!was.get(c) && c.alive) { put(c, c === d ? post : far); born.set(c, k); } was.set(c, c.alive); }
    for (const a of at) if (a.alive && a.move.pos.x > 65 && !inn.has(a)) { inn.add(a); out.through++; out.crossSeconds += (k - born.get(a)!) / 60; }
  }
  console.log(JSON.stringify({ arm, mines, seed, ...out }));
}
