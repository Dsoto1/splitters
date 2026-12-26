const [tree,from,to,label]=process.argv.slice(2) as string[]; const {readFileSync}=await import('node:fs'); const {BOT_DIFFICULTIES, ProfileDealer, initPhysics, loadMap, normalizeSetup, playableModes, rulesFromSetup}:any=await import(`${tree}/packages/shared/src/index.ts`); const {Match, initNavigation}:any=await import(`${tree}/packages/shared/src/match.ts`); await Promise.all([initPhysics(), initNavigation()]);
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Stuck events beside the parked hull in the first three minutes of `seed`, and how many of them against it (a body's width off, nothing between). */
function pushes(seed: number): { beside: number; against: number } {
  const map = loadMap(readFileSync(`${tree}/maps/sky_islands.json`, 'utf8'));
  if (!map.ok) throw new Error('Sky Islands does not load');
  const setup = normalizeSetup({ map: 'sky_islands', mode: 'core.tdm', bots: 7, scoreAuto: true, timeAuto: true }, playableModes(map.map))!;
  const { rules, fill } = rulesFromSetup(setup, map.map);
  const match = new Match(map.map, rules, seed);
  const dealer = new ProfileDealer(seed); // as a real match deals (BotFiller)
  for (let i = 0; i < fill; i++) match.addBot(`bot${i}`, dealer.deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  const m = match as Any;
  const fighter = (m.mounts as Any[]).find((x) => x.def.id === 'skyfighter' && x.pos.x < 0)!;
  // A stuck event (brain.ts checkStuck: pushing a second and moving under 0.6 m) within 1.5 m of the parked hull's sides.
  const beside = (p: Any, off = 1.5) => {
    if (Math.hypot(fighter.vel?.x ?? 0, fighter.vel?.z ?? 0) > 1) return false;
    const c = Math.cos(fighter.yaw);
    const s = Math.sin(fighter.yaw);
    const dx = p.x - fighter.pos.x;
    const dz = p.z - fighter.pos.z;
    return Math.abs(dx * c - dz * s) < fighter.def.half[0] + off && Math.abs(dx * s + dz * c) < fighter.def.half[2] + off && Math.abs(p.y - fighter.pos.y) < 1.5;
  };
  let stuck = 0;
  let against = 0;
  for (const c of m.combatants()) {
    if (!c.bot) continue;
    const b = c.bot as Any;
    const check = b.checkStuck.bind(b);
    b.checkStuck = (view: Any, ...rest: Any[]) => {
      const before = b.stuckCount;
      const r = check(view, ...rest);
      if (b.stuckCount > before && beside(view.self.pos)) stuck++;
      if (b.stuckCount > before && beside(view.self.pos, 0.47)) against++;
      return r;
    };
  }
  for (let t = 0; t < 60 * 180; t++) match.step();
  match.destroy();
  return { beside: stuck, against };
}

for(let s=+from!;s<=+to!;s++){const r=pushes(s);console.log(label,s,r.beside,r.against);} process.exit(0);
