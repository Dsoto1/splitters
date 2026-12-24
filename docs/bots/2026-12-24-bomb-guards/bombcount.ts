/** Bomb, whole matches of bots: node bombcount.ts <worktree> <maps|all> <seeds>. One line a match (JSON): rounds, plants, what became of each plant, every try at the bomb and how it ended. */
import { readFileSync } from 'node:fs';
const [, , W, maps, seeds] = process.argv; const { BOT_DIFFICULTIES, ProfileDealer, BUTTON_CROUCH, BUTTON_JUMP, BUTTON_PRONE, BUTTON_SPRINT, TICK_RATE, initPhysics, loadMap, rulesForMode } = await import(`${W}/packages/shared/src/index.ts`);
const { Match, initNavigation } = await import(`${W}/packages/shared/src/match.ts`); await initPhysics(); await initNavigation();
const ALL = 'crossroads,diamond_park,fernwood_moon,glacier_line,iron_maw,iron_tide,ironhold_prison,obsidian_orb,riot_junction,runway_nine,sandgate,serene_city,shingle_point';
for (const id of (maps === 'all' ? ALL : maps!).split(',')) for (const seed of seeds!.split(',').map(Number)) {
  const r = loadMap(readFileSync(`${W}/maps/${id}.json`, 'utf8')); if (!r.ok) { console.log(JSON.stringify({ id, bad: 1 })); continue; }
  const rules = rulesForMode(r.map, 'core.bomb'); const m = new Match(r.map, rules, seed) as any; const n = rules.teamSizes.reduce((a: number, b: number) => a + b, 0);
  const dealer = new ProfileDealer(); for (let i = 0; i < n; i++) m.addBot(`bot${i}`, dealer.deal(m.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  const arm = process.env.ARM ?? ''; { const md = m.mode; const goal = md.botGoal.bind(md);
    // H: whoever is planting or defusing (or could start) stands still and crouches, as Breakthrough's botInput. P: a burning bomb's goal is one to keep to (push) for the defenders. C: with somebody at it, the others stay within 6 m.
    if (arm.includes('H')) md.botInput = (c: any, input: any) => { if (!c.alive || c.mount || md.restartAt !== null) return; const x = md.action; const mine = x ? x.slot === c.slot : md.state === 2 ? md.canDefuse(c) : md.carrier === c.slot && md.siteAt(c.move.pos) >= 0; if (!mine) return; input.forward = 0; input.right = 0; input.buttons = (input.buttons & ~(BUTTON_JUMP | BUTTON_SPRINT | BUTTON_PRONE)) | BUTTON_CROUCH; };
    // S: a side's guards shared out over the sites, each new one to the site with fewest, kept for the round.
    let posts = new Map<number, number>(), postRound = -1;
    const guard = (c: any) => { const st = md.sites(); if (postRound !== md.roundStart) { posts = new Map(); postRound = md.roundStart; } let k = posts.get(c.slot); if (k === undefined) { const by = st.map(() => 0); for (const v of posts.values()) by[v]++; k = by.indexOf(Math.min(...by)); posts.set(c.slot, k); } const x = st[k][1]; return { pos: { x: x.position[0], y: x.position[1], z: x.position[2] }, radius: x.radius + 2 }; };
    md.botGoal = (c: any) => { const g = arm.includes('S') && md.state !== 2 && c.faction === md.defenders && md.sites().length ? guard(c) : goal(c); if (!g || md.state !== 2 || c.faction !== md.defenders) return g; if (arm.includes('C') && md.action && md.action.slot !== c.slot) return { ...g, radius: 6, ...(arm.includes('P') ? { push: true } : {}) }; return arm.includes('P') ? { ...g, push: true } : g; }; }
  const mode = m.mode; const out: any = { id, seed, bots: n, rounds: 0, plants: 0, plantTries: 0, plantFail: { moved: 0, died: 0, other: 0 }, defuses: 0, blasts: 0, wins: { attack: 0, defend: 0 }, tries: [], per: [] };
  let act: any = null, plant: any = null, kills = 0, t = 0; const planted = () => mode.pos && mode.state === 2;
  const PL = 'plant'; let lastDef = '';
  for (; t < 1800 * TICK_RATE && m.phase !== 'intermission'; t++) {
    const before = mode.action ? { ...mode.action, st: mode.state } : null;
    const ev = m.step(); const now = mode.action;
    if (before && (!now || now.slot !== before.slot || now.start !== before.start)) {
      const c = m.slots[before.slot]; const done = ev.some((e: any) => e.e === 'bomb' && (e.a === PL || e.a === 'defuse')); const len = (m.tick - before.start) / TICK_RATE;
      const why = done ? 'done' : !c?.alive ? 'died' : Math.hypot(c.move.pos.x - before.from.x, c.move.pos.z - before.from.z) > 0.55 ? 'moved' : 'other';
      if (plant && !done && before.start > plant.t || (done && ev.some((e: any) => e.a === 'defuse'))) { out.tries.push([+len.toFixed(2), why]); if (plant) { plant.tries++; plant.best = Math.max(plant.best, len); } }
      else if (!plant && !done) out.plantFail[why === 'done' ? 'other' : why]++;
    }
    for (const e of ev) {
      if (e.e === 'elim' && e.a === 'win') { const k = `${mode.attackIndex}${e.team === mode.attackers ? 'att' : 'def'}${e.why ? '-time' : ''}${mode.blowAt > mode.roundStart ? '-planted' : ''}`; (out.ends ??= {})[k] = (out.ends[k] ?? 0) + 1; (out.lens ??= []).push(+((m.tick - mode.roundStart) / TICK_RATE).toFixed(0)); }
      if (e.e === 'kill') kills++;
      if (e.e === 'bomb' && e.a === PL) { out.plants++; plant = { st: {}, t: m.tick, tries: 0, best: 0, near: 0, clear: 0, def: m.combatants().filter((c: any) => c.alive && c.faction === mode.defenders).length, att: m.combatants().filter((c: any) => c.alive && c.faction === mode.attackers).length }; }
      if (e.e === 'bomb' && e.a === 'defuse') { out.defuses++; if (plant) plant.end = 'defused'; }
      if (e.e === 'bomb' && /blow|boom|explode/.test(e.a)) { out.blasts++; if (plant) plant.end = 'blew'; }
      if (e.e === 'bomb') (out.ev ??= {})[e.a] = (out.ev?.[e.a] ?? 0) + 1;
    }
    if (plant && !plant.end && m.tick % 6 === 0) { const ds = m.combatants().filter((c: any) => c.alive && c.faction === mode.defenders); const d = ds.map((c: any) => Math.hypot(c.move.pos.x - mode.pos.x, c.move.pos.z - mode.pos.z) + 2 * Math.abs(c.move.pos.y - mode.pos.y)).sort((a: number, b: number) => a - b); if (plant.d0 === undefined) plant.d0 = [d[0], d[d.length >> 1]].map((x) => +(x ?? -1).toFixed(0)); plant.min = Math.min(plant.min ?? 999, d[0] ?? 999); plant.dEnd = [d.length, m.combatants().filter((c: any) => c.alive && c.faction === mode.attackers).length, +(d[0] ?? -1).toFixed(0), +(d[d.length >> 1] ?? -1).toFixed(0)]; for (const c of ds) { const st = c.bot?.state ?? '?'; plant.st[st] = (plant.st[st] ?? 0) + 1; } }
    if (plant && !plant.end) { const cs = m.combatants().filter((c: any) => c.alive); const near = cs.filter((c: any) => mode.canDefuse(c)); if (near.length) plant.near++; if (cs.some((c: any) => c.faction === mode.defenders) && !cs.some((c: any) => c.faction === mode.attackers)) plant.clear++; }
    if (plant?.end || (plant && mode.state !== 2 && !ev.some((e: any) => e.a === PL))) { out.per.push({ end: plant.end ?? 'over', tries: plant.tries, best: +plant.best.toFixed(1), near: +(plant.near / TICK_RATE).toFixed(1), clear: +(plant.clear / TICK_RATE).toFixed(1), def: plant.def, att: plant.att, nearestThen: plant.d0?.[0], medianThen: plant.d0?.[1], closest: +(plant.min ?? -1).toFixed(1), end4: plant.dEnd, st: plant.st }); plant = null; }
  }
  Object.assign(out, { rounds: mode.round, seconds: Math.round(t / TICK_RATE), kills, score: [...(mode.wins ?? [])] }); console.log(JSON.stringify(out)); m.destroy();
}
