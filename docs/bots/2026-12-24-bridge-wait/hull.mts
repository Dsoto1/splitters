import { readFileSync } from 'node:fs'; const [, , W, seeds] = process.argv; type Any = any;
const { BOT_DIFFICULTIES, ProfileDealer, initPhysics, loadMap, normalizeSetup, playableModes, rulesFromSetup } = await import(`${W}/packages/shared/src/index.ts`); const { Match, initNavigation } = await import(`${W}/packages/shared/src/match.ts`); await initPhysics(); await initNavigation();
for (const seed of seeds!.split(',').map(Number)) {
  const map = loadMap(readFileSync(`${W}/maps/sky_islands.json`, 'utf8'));
  if (!map.ok) throw new Error('Sky Islands does not load');
  const setup = normalizeSetup({ map: 'sky_islands', mode: 'core.tdm', bots: 7, scoreAuto: true, timeAuto: true }, playableModes(map.map))!;
  const { rules, fill } = rulesFromSetup(setup, map.map);
  const match = new Match(map.map, rules, seed);
  const dealer = new ProfileDealer();
  for (let i = 0; i < fill; i++) match.addBot(`bot${i}`, dealer.deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  const m = match as Any;
  const fighter = (m.mounts as Any[]).find((x) => x.def.id === 'skyfighter' && x.pos.x < 0)!;
  // A stuck event (brain.ts checkStuck: pushing a second and moving under 0.6 m) within 1.5 m of the parked hull's sides.
  const beside = (p: Any) => {
    if (Math.hypot(fighter.vel?.x ?? 0, fighter.vel?.z ?? 0) > 1) return false;
    const c = Math.cos(fighter.yaw);
    const s = Math.sin(fighter.yaw);
    const dx = p.x - fighter.pos.x;
    const dz = p.z - fighter.pos.z;
    return Math.abs(dx * c - dz * s) < fighter.def.half[0] + 1.5 && Math.abs(dx * s + dz * c) < fighter.def.half[2] + 1.5 && Math.abs(p.y - fighter.pos.y) < 1.5;
  };
  let stuck = 0, all = 0; const at: string[] = [];
  for (const c of m.combatants()) {
    if (!c.bot) continue;
    const b = c.bot as Any;
    const check = b.checkStuck.bind(b);
    b.checkStuck = (view: Any, moving: boolean, pace: number) => {
      const before = b.stuckCount;
      const r = check(view, moving, pace);
      if (b.stuckCount > before) { all++; if (beside(view.self.pos)) { stuck++; const p = view.self.pos; at.push(`${(match.tick/60).toFixed(0)}s #${c.slot} ${b.doing} ${p.x.toFixed(1)},${p.z.toFixed(1)}`); } }
      return r;
    };
  }
  for (let t = 0; t < 60 * 180; t++) match.step();
  console.log(W!.slice(-5), 'seed', seed, 'beside', stuck, 'all', all, 'bots', new Set(at.map((x) => x.split(' ')[1])).size, at.slice(0, 12).join(' | ')); match.destroy();
}
