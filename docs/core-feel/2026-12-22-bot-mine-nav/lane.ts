// What mines in a lane with no way round cost a bot, and a player who laid them there: a bot sent 60 m down a one-tile
// lane past 0 to 3 enemy mines, 16 seeds. From the repo root: npx --prefix packages/server tsx <this> <main|round|shoot|both> <seeds>
const root = process.cwd(), T = `${root}/packages/shared`;
const X: any = await import(`${T}/src/index.ts`), M: any = await import(`${T}/src/match.ts`), { BOT_SWITCHES }: any = await import(`${T}/src/bots/brain.ts`), { THROWABLE_DEFS }: any = await import(`${T}/src/sim/weapons.ts`), { makeMap }: any = await import(`${T}/test/helpers.ts`), { loaded }: any = await import(`${T}/test/kit20.ts`);
await Promise.all([X.initPhysics(), M.initNavigation()]);
const [arm, seeds] = process.argv.slice(2) as string[]; BOT_SWITCHES.minePass = arm !== 'main'; BOT_SWITCHES.mineRound = arm === 'round' || arm === 'both'; BOT_SWITCHES.minePop = arm === 'shoot' || arm === 'both';
for (const width of [1, 3]) for (const mines of [0, 1, 2, 3]) for (const seed of seeds!.split(',').map(Number)) {
  const t = []; for (let x = 0; x < 9; x++) for (let z = 0; z < width; z++) t.push({ id: `y${x}_${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  const map = loaded(makeMap(t, [[0, 0, 0], [64, 0, 0]])), m: any = new M.Match(map, { ...X.rulesForMode(map, 'core.tdm'), teamSizes: [2, 2], scoreLimit: 0, timeLimitSeconds: 0 }, seed), foe = m.addHuman('far'), team = m.teams.map((q: any) => q.id).find((q: string) => q !== foe.faction);
  const bot = m.addBot('bot', X.CORE_BOT_PROFILES[seed % X.CORE_BOT_PROFILES.length], X.BOT_DIFFICULTIES.normal, true, { team }); for (let i = 0; i < 3; i++) m.step();
  const def = X.getWeapon('core.rifle'); bot.weapons.clear(); bot.weapons.set(X.weaponCode(def), { def, mag: 30, reserve: 90, alt: 0 }); bot.current = X.weaponCode(def);
  const z = width > 1 ? 8 : 0; bot.move = { ...bot.move, pos: { x: 0, y: 0, z }, velY: 0 }; const goal = { x: 62, y: 0, z }, ids: number[] = [];
  for (let i = 0; i < mines; i++) { ids.push(900000 + i); m.projectiles.push({ id: 900000 + i, owner: foe.slot, by: foe, side: foe.faction, spec: THROWABLE_DEFS.mine.projectile, weapon: 'core.mine', pos: { x: 16 + 14 * i, y: 0, z }, vel: { x: 0, y: 0, z: 0 }, ticksLeft: 1e9, age: 0, stuck: true, armAt: 0 }); }
  const act = bot.bot.act; bot.bot.act = function (v: any, ...r: any[]) { const f = this.followPathTo; this.followPathTo = (vv: any) => f.call(this, vv, goal, false); try { return act.call(this, { ...v, others: [] }, ...r); } finally { delete this.followPathTo; } };
  const hp = bot.health; let there: number | null = null, k = 0; for (; k < 60 * 60 && there === null && bot.alive; k++) { foe.move = { ...foe.move, pos: { x: 64, y: 0, z: 190 } }; m.step(); if (Math.hypot(bot.move.pos.x - goal.x, bot.move.pos.z - z) < 2.5) there = k / 60; }
  console.log(JSON.stringify({ arm, width, mines, seed, there, dead: !bot.alive, lost: hp - bot.health, left: ids.filter((i) => m.projectiles.some((p: any) => p.id === i)).length }));
}
