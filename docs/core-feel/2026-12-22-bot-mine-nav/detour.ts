// Ways past Proximity Mines on made-up ground: a bot sent 30 m along it, with the mines and without. Per case: did it get there, how
// much further it walked, did it shoot a mine, how near it came to one still lying there. From the repo root:
//   npx --prefix packages/server tsx <this> <main|both> <seeds>
const root = process.cwd(), T = `${root}/packages/shared`;
const X: any = await import(`${T}/src/index.ts`), M: any = await import(`${T}/src/match.ts`), { BOT_SWITCHES }: any = await import(`${T}/src/bots/brain.ts`), { THROWABLE_DEFS }: any = await import(`${T}/src/sim/weapons.ts`), { makeMap }: any = await import(`${T}/test/helpers.ts`), { loaded }: any = await import(`${T}/test/kit20.ts`);
await Promise.all([X.initPhysics(), M.initNavigation()]);
const [arm, seeds] = process.argv.slice(2) as string[]; BOT_SWITCHES.minePass = BOT_SWITCHES.mineRound = BOT_SWITCHES.minePop = arm === 'both';
const open = (w: number) => { const c: number[][] = []; for (let x = 0; x < 5; x++) for (let z = 0; z < w; z++) c.push([x, z]); return c; };
/** A lane 32 m long, and a second way round from end to end `d` tiles (8 m each) off to the side. */
const loop = (d: number) => { const c: number[][] = []; for (let x = 0; x < 5; x++) c.push([x, 0], [x, d]); for (let z = 1; z < d; z++) c.push([0, z], [4, z]); return c; };
/** A row of mines over the ground's whole width (`to` m) but for one gap at z 14 where a body's middle has `g` m free (blast 4 m + body 0.4 m each side). */
const row = (to: number, g: number) => { const c = 4.4 + g / 2, z = [14 - c, 14 + c]; while (z[0]! > -4) z.unshift(z[0]! - 5); while (z.at(-1)! < to) z.push(z.at(-1)! + 5); return z.map((q) => [16, q]); };
const CASES: [string, number[][], number[][]][] = [
  ['one mine, open ground 24 m wide', open(3), [[16, 0]]],
  ...[1.2, 0.6, 0.3, 0.1, 0].map((g) => [`a row wall to wall, one gap ${g} m wide for a body's middle`, open(3), row(20, g)] as [string, number[][], number[][]]),
  ['a row 40 m long, free past its end', open(7), [-2, 3, 8, 13, 18, 23, 28, 33, 38].map((z) => [16, z])],
  ['the same row wall to wall', open(7), [-2, 3, 8, 13, 18, 23, 28, 33, 38, 43, 48].map((z) => [16, z])],
  ...[3, 6, 12, 20].map((d) => [`lane mined, a second way ${d * 8} m off to the side`, loop(d), [[16, 0]]] as [string, number[][], number[][]]),
  ['both ways mined', loop(6), [[16, 0], [16, 48]]],
  ['lane mined, no other way', open(1), [[16, 0]]],
];
for (const [name, cells, mines] of CASES) for (const seed of seeds!.split(',').map(Number)) {
  const map = loaded(makeMap(cells.map(([x, z]) => ({ id: `y${x}_${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 })), [[0, 0, 0], [32, 0, 0]]));
  const go = (laid: number[][]) => {
    const m: any = new M.Match(map, { ...X.rulesForMode(map, 'core.tdm'), teamSizes: [2, 2], scoreLimit: 0, timeLimitSeconds: 0 }, seed), foe = m.addHuman('far'), team = m.teams.map((q: any) => q.id).find((q: string) => q !== foe.faction);
    const bot = m.addBot('bot', X.CORE_BOT_PROFILES[seed % X.CORE_BOT_PROFILES.length], X.BOT_DIFFICULTIES.normal, true, { team }); for (let i = 0; i < 3; i++) m.step();
    const def = X.getWeapon('core.rifle'); bot.weapons.clear(); bot.weapons.set(X.weaponCode(def), { def, mag: 30, reserve: 90, alt: 0 }); bot.current = X.weaponCode(def);
    bot.move = { ...bot.move, pos: { x: 0, y: 0, z: 0 }, velY: 0 }; const goal = { x: 31, y: 0, z: 0 }, ps = laid.map(([x, z], i) => ({ id: 900000 + i, owner: foe.slot, by: foe, side: foe.faction, spec: THROWABLE_DEFS.mine.projectile, weapon: 'core.mine', pos: { x, y: 0, z }, vel: { x: 0, y: 0, z: 0 }, ticksLeft: 1e9, age: 0, stuck: true, armAt: 0 }));
    m.projectiles.push(...ps);
    const act = bot.bot.act; bot.bot.act = function (v: any, ...r: any[]) { const f = this.followPathTo; this.followPathTo = (vv: any) => f.call(this, vv, goal, false); try { return act.call(this, { ...v, others: [] }, ...r); } finally { delete this.followPathTo; } };
    const hp = bot.health; let there: number | null = null, walked = 0, near = Infinity, was = { ...bot.move.pos };
    for (let k = 0; k < 90 * 60 && there === null && bot.alive; k++) {
      foe.move = { ...foe.move, pos: { x: 32, y: 0, z: 400 } }; m.step(); const p = bot.move.pos; walked += Math.hypot(p.x - was.x, p.z - was.z); was = { ...p };
      for (const q of ps) if (m.projectiles.includes(q)) near = Math.min(near, Math.hypot(p.x - q.pos.x, p.z - q.pos.z));
      if (Math.hypot(p.x - goal.x, p.z - goal.z) < 2.5) there = k / 60;
    }
    return { there, walked, near, shots: bot.bot.proxPopped ?? 0, gone: ps.filter((q) => !m.projectiles.includes(q)).length, lost: hp - bot.health, dead: !bot.alive };
  };
  const plain = go([]), r = go(mines); console.log(JSON.stringify({ case: name, arm, seed, plain: +plain.walked.toFixed(1), plainThere: plain.there, ...r, walked: +r.walked.toFixed(1), near: +r.near.toFixed(2) }));
}
process.exit(0);
