// NPC-COVER-RANGE: each rule alone and both, on the same seeds. From the repo root:
//   npx --prefix packages/server tsx <this> <arm> <duel|encounter> <seeds> <out.jsonl>    arm: today | close | shells | both
import { appendFileSync, readFileSync } from 'node:fs';
const root = process.cwd(), T = `${root}/packages/shared`;
const S: any = await import(`${T}/src/index.ts`), M: any = await import(`${T}/src/match.ts`), B: any = await import(`${T}/src/bots/brain.ts`), H: any = await import(`${T}/test/kit20.ts`), { makeMap }: any = await import(`${T}/test/helpers.ts`);
await Promise.all([S.initPhysics(), M.initNavigation()]);
const [arm, what, seedList, out] = process.argv.slice(2) as string[];
B.BOT_SWITCHES.npcCloseIn = arm === 'close' || arm === 'both';
B.BOT_SWITCHES.npcFewShells = arm === 'shells' || arm === 'both';
const seeds = seedList!.split(',').map(Number), log = (o: object) => appendFileSync(out!, JSON.stringify({ arm, what, ...o }) + '\n');
const flat = (a: any, b: any) => Math.hypot(a.x - b.x, a.z - b.z);
const enc = (o: object) => ({ kind: 'encounter', yaw: 0, faction: 'syndicate', activeCap: 1, reinforcements: 0, perPlayer: 0, respawnSeconds: 4, radius: 1, order: 'attack', orderTarget: null, startActive: true, difficulty: 'normal', ...o });

/** Damage dealt, by the attacker's slot, to the other side. */
function tally(match: any) {
  const by = new Map<number, number>(), damage = match.damage;
  match.damage = function (v: any, n: number, a: any, ...r: any[]) {
    const h = v.health + (v.armor ?? 0); damage.call(this, v, n, a, ...r);
    if (a && a !== v && (a.faction !== v.faction || a.faction === null)) by.set(a.slot, (by.get(a.slot) ?? 0) + Math.max(0, h - Math.max(0, v.health) - (v.armor ?? 0)));
  };
  return by;
}

function duel(who: string, gun: string | null, dist: number, how: string, seed: number) {
  const tiles = []; for (let x = 0; x < 5; x++) tiles.push({ id: `room_${x}`, tile: 'core.room', x, y: 0, z: 0, rotation: 0 });
  const map = makeMap(tiles, [[0, 0, 0]]);
  if (!gun) map.entities.push(enc({ id: 'enc_d', position: [dist, 0, 0], roster: { trooper: 0, gunner: 0, heavy: 0, [who]: 1 } }));
  const match = new M.Match(H.loaded(map), { ...S.rulesForMode(H.loaded(map), 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0 }, seed);
  const me = match.addHuman('me'), d = new H.Driver(match, me), by = tally(match);
  const bot = gun ? match.addBot('b', S.CORE_BOT_PROFILES[seed % S.CORE_BOT_PROFILES.length], S.BOT_DIFFICULTIES.normal, true) : null;
  d.place(0, 0, 0);
  let shots = 0, closest = Infinity, first: number | null = null, inReach = 0, foe: any = bot;
  for (let k = 0; k < 15 * 60; k++) {
    if (bot && (k < 2 || !bot.alive)) { bot.move = { pos: { x: dist, y: 0, z: 0 }, velY: 0, grounded: true }; const def = S.getWeapon(gun); bot.weapons.clear(); bot.weapons.set(S.weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 }); bot.current = S.weaponCode(def); }
    if (Math.abs(me.move.pos.z) > 3) me.move.pos.z = Math.sign(me.move.pos.z) * 3;
    d.input({ right: how === 'strafe' ? (Math.floor(k / 48) % 2 ? 1 : -1) : 0 });
    foe ??= [...match.npcs.values()][0]; me.health = me.maxHealth ?? 100;
    if (!foe) continue;
    const g = flat(foe.move.pos, me.move.pos); closest = Math.min(closest, g);
    if (g <= (foe.weapons.get(foe.current)?.def.botRange[1] ?? 0)) inReach++;
    for (const ev of d.events.splice(0)) if (ev.e === 'shot' && ev.s === foe.slot) { shots++; first ??= k / 60; }
  }
  log({ who, gun, dist, how, seed, shots, first, closest: +closest.toFixed(1), inReach: +(inReach / 60).toFixed(1), damage: Math.round(by.get(foe?.slot) ?? 0) });
}

function encounter(id: string, swap: string | null, seed: number) {
  const map = JSON.parse(readFileSync(`${root}/maps/${id}.json`, 'utf8'));
  if (swap) for (const e of map.entities) if (e.kind === 'encounter' && e.roster.gunner) { e.roster[swap] = e.roster.gunner; e.roster.gunner = 0; }
  const doc = H.loaded(map), match = new M.Match(doc, { ...S.rulesForMode(doc, 'core.coop'), timeLimitSeconds: 0 }, seed);
  const me = match.addHuman('observer'), d = new H.Driver(match, me), by = tally(match), far = { x: me.move.pos.x - 300, y: 0, z: me.move.pos.z - 300 };
  const allies = [0, 1, 2, 3].map((i) => match.addBot(`ally${i}`, S.CORE_BOT_PROFILES[i % S.CORE_BOT_PROFILES.length]));
  const home = new Map<string, any>(map.entities.filter((e: any) => e.kind === 'encounter').map((e: any) => [e.id, e]));
  const per = new Map<number, any>(); let deaths = 0, npcKills = 0, over = 0; const killsBy = new Map<number, number>();
  for (let k = 0; k < 240 * 60; k++) {
    me.health = me.maxHealth ?? 100; me.invulnerable = true; me.move = { pos: { ...far }, velY: 0, grounded: true };
    d.input();
    for (const ev of d.events.splice(0)) {
      if (ev.e === 'shot' && per.has(ev.s)) per.get(ev.s).shots++;
      if (ev.e === 'kill') { if (allies.some((a) => a.slot === ev.victim)) { deaths++; if (ev.killer !== null) killsBy.set(ev.killer, (killsBy.get(ev.killer) ?? 0) + 1); } else npcKills++; }
    }
    if (match.phase !== 'playing') { over ||= k / 60; if (match.phase === 'intermission') break; }
    for (const n of match.npcs.values()) {
      if (n.faction !== 'syndicate') continue;
      const e = home.get(n.npc?.encounter ?? n.npc?.encounterId ?? n.npc?.group);
      const r = per.get(n.slot) ?? { role: n.npc.role, order: e?.order ?? '?', alive: 0, engaged: 0, outCover: 0, inReach: 0, away: 0, lives: 1, shots: 0 }; per.set(n.slot, r);
      if (!n.alive) continue;
      r.alive++; if (e) r.away += flat(n.move.pos, { x: e.position[0], z: e.position[2] });
      const near = Math.min(...allies.filter((a) => a.alive).map((a) => flat(a.move.pos, n.move.pos)), 999), hi = [...n.weapons.values()][0]?.def.botRange?.[1] ?? 99;
      if (near < 30) r.engaged++; if (near <= hi) r.inReach++;
      if (near < 30 && near > hi + 2 && n.bot?.state === 'cover') r.outCover++;
    }
  }
  const roles: any = {};
  for (const [slot, r] of per) { const b = (roles[`${r.role}/${r.order}`] ??= { n: 0, alive: 0, engaged: 0, outCover: 0, inReach: 0, away: 0, shots: 0, damage: 0, kills: 0 }); b.n++; for (const k of ['alive', 'engaged', 'outCover', 'inReach', 'away', 'shots']) b[k] += r[k] / (k === 'shots' ? 1 : 60); b.damage += by.get(slot) ?? 0; b.kills += killsBy.get(slot) ?? 0; }
  log({ map: id + (swap ? `+${swap}` : ''), seed, over, seconds: match.tick / 60, deaths, npcKills, teamDamage: Math.round(allies.reduce((a, c) => a + (by.get(c.slot) ?? 0), 0)), roles });
}

for (const seed of seeds) {
  if (what === 'duel') for (const dist of [10, 25]) for (const how of ['stand', 'strafe']) {
    for (const role of ['gunner', 'pirate', 'boglurker', 'trooper', 'heavy']) duel(role, null, dist, how, seed);
    if (arm === 'today' || arm === 'both') for (const gun of ['core.shotgun', 'core.sawed_off']) duel('player bot', gun, dist, how, seed);
  } else { encounter('m4_outpost', null, seed); encounter('blackout', null, seed); encounter('m4_outpost', 'pirate', seed); }
}
