// proto/bot-mine-fixed (measurement only): how bots treat Proximity Mines with BOT_MINE_RULE set (own, shoot, round, both).
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_RULES, getWeapon, initPhysics, loadMap, weaponCode, type MapDocument, type Vec3 } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { THROWABLE_DEFS } from '../src/sim/weapons.ts';
import { makeMap } from './helpers.ts';
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const RULE = process.env.BOT_MINE_RULE ?? '';
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
function yard(w: number): MapDocument {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < 5; x++) for (let z = 0; z < w; z++) tiles.push({ id: `y${x}_${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  const r = loadMap(makeMap(tiles, [[0, 0, 0], [32, 0, 0]]));
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}
let nextId = 900000;
function plant(m: Any, by: Any, pos: Vec3, kind: 'mine' | 'inverter' = 'mine') {
  const p = { id: nextId++, owner: by.slot, by, side: by.faction, spec: THROWABLE_DEFS[kind].projectile, weapon: `core.${kind}`, pos: { ...pos }, vel: { x: 0, y: 0, z: 0 }, ticksLeft: 1e9, age: 0, stuck: true, armAt: 0 };
  m.projectiles.push(p);
  return p;
}
function scene(mode: 'core.tdm' | 'core.deathmatch' = 'core.tdm') {
  const m: Any = new Match(yard(3), { ...DEFAULT_RULES[mode], ...(mode === 'core.tdm' ? { teamSizes: [2, 2] } : {}), scoreLimit: 0, timeLimitSeconds: 0 } as Any, 1);
  const bots: Any[] = [0, 1, 2, 3].map((i) => m.addBot(`b${i}`, CORE_BOT_PROFILES[3]!, BOT_DIFFICULTIES.normal, true));
  for (let i = 0; i < 3; i++) m.step();
  return { m, bots };
}
/** The mines each bot's view holds as hazards (by the box's middle), read as its brain gets it. */
function views(m: Any, bots: Any[]) {
  const seen = new Map<number, Any>();
  for (const b of bots) {
    const brain = b.bot;
    const act = brain.act;
    brain.act = function (v: Any, ...r: Any[]) { seen.set(b.slot, { mines: [...(v.hazards ?? []), ...(v.prox ?? [])].filter((h: Any) => h.blast !== undefined).map((h: Any) => h.id), lifts: (v.mines ?? []).map((x: Any) => [x.id, x.ours]) }); return act.call(this, v, ...r); };
  }
  m.step();
  for (const b of bots) delete b.bot.act;
  return seen;
}
describe.skipIf(!RULE)(`rule ${RULE}`, () => {
  it('a side\'s own mine is no hazard to it, an enemy\'s is; the Gravity Inverter\'s list is as before', () => {
    const { m, bots } = scene();
    const a = bots[0], mate = bots.find((b) => b !== a && b.faction === a.faction), foe = bots.find((b) => b.faction !== a.faction);
    const p = plant(m, a, { x: 16, y: 0, z: 20 }), inv = plant(m, a, { x: 24, y: 0, z: 20 }, 'inverter');
    const v = views(m, bots);
    expect(v.get(a.slot).mines).toEqual([]);
    expect(v.get(mate.slot).mines).toEqual([]);
    expect(v.get(foe.slot).mines).toEqual([p.id]);
    expect([a, mate, foe].map((b) => v.get(b.slot).lifts[0])).toEqual([[inv.id, true], [inv.id, true], [inv.id, false]]);
  });
  it('a mine stays with the side it was laid for: its layer changes side, and so does another bot', () => {
    const { m, bots } = scene();
    const a = bots[0], mate = bots.find((b) => b !== a && b.faction === a.faction), foe = bots.find((b) => b.faction !== a.faction);
    const p = plant(m, a, { x: 16, y: 0, z: 20 });
    const was = a.faction;
    a.faction = foe.faction;
    let v = views(m, bots);
    expect(v.get(a.slot).mines).toEqual([p.id]);
    expect(v.get(mate.slot).mines).toEqual([]);
    expect(v.get(foe.slot).mines).toEqual([p.id]);
    // And the game agrees: it goes off under the one who laid it, now an enemy of the side it was laid for.
    a.move = { ...a.move, pos: { x: 16, y: 0, z: 19 } };
    m.step();
    expect(m.projectiles.some((x: Any) => x.id === p.id)).toBe(false);
    const q = plant(m, mate, { x: 24, y: 0, z: 20 });
    foe.faction = was;
    v = views(m, bots);
    expect(v.get(foe.slot).mines).toEqual([]);
    expect(v.get(a.slot).mines).toEqual([q.id]);
  });
  it('everyone for themselves: only its layer passes it', () => {
    const { m, bots } = scene('core.deathmatch');
    const p = plant(m, bots[0], { x: 16, y: 0, z: 20 });
    const v = views(m, bots);
    expect(bots.map((b) => v.get(b.slot).mines.length)).toEqual([0, 1, 1, 1]);
    expect(v.get(bots[1].slot).mines).toEqual([p.id]);
  });
  for (const lane of ['open', 'narrow'] as const) it(`${lane}: a bot walks its way past a mine`, () => {
    const out: Any = {};
    for (const whose of ['mate', 'foe'] as const) {
      const m: Any = new Match(yard(lane === 'open' ? 3 : 1), { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2], scoreLimit: 0, timeLimitSeconds: 0 } as Any, 2);
      const foe = m.addHuman('far')!;
      const team = m.teams.map((t: Any) => t.id).find((t: string) => t !== foe.faction);
      const bot = m.addBot('bot', CORE_BOT_PROFILES[3]!, BOT_DIFFICULTIES.normal, true, { team });
      for (let i = 0; i < 3; i++) m.step();
      const def = getWeapon('core.rifle');
      bot.weapons.clear();
      bot.weapons.set(weaponCode(def), { def, mag: 30, reserve: 90, alt: 0 });
      bot.current = weaponCode(def);
      const z = lane === 'open' ? 8 : 0;
      bot.move = { ...bot.move, pos: { x: 0, y: 0, z }, velY: 0 };
      const p = plant(m, whose === 'mate' ? bot : foe, { x: 14, y: 0, z });
      const brain = bot.bot;
      const goal = { x: 28, y: 0, z };
      const health = bot.health;
      let near = Infinity, goneAt = -1, distAt = 0, there = -1;
      const act = brain.act;
      brain.act = function (v: Any, ...r: Any[]) { const f = this.followPathTo; this.followPathTo = (vv: Any) => f.call(this, vv, goal, false); try { return act.call(this, { ...v, others: [] }, ...r); } finally { delete this.followPathTo; } };
      for (let t = 0; t < 60 * 25 && there < 0; t++) {
        foe.move = { ...foe.move, pos: { x: 32, y: 0, z: 90 } }; foe.health = 100;
        m.step();
        const d = Math.hypot(bot.move.pos.x - 14, bot.move.pos.z - z);
        if (m.projectiles.some((x: Any) => x.id === p.id)) near = Math.min(near, d); else if (goneAt < 0) { goneAt = t; distAt = d; }
        if (Math.hypot(bot.move.pos.x - goal.x, bot.move.pos.z - goal.z) < 2) there = t / 60;
      }
      out[whose] = { near: +near.toFixed(2), goneAt, distAt: +distAt.toFixed(2), there, start: health, health: bot.health, end: [bot.move.pos.x, bot.move.pos.z].map((n) => +n.toFixed(1)), doing: brain.doing, rounds: brain.proxRounds, vias: brain.proxVias, pops: brain.proxPops };
    }
    process.stderr.write(`${RULE} ${lane} ${JSON.stringify(out)}\n`);
    expect(out.mate.there).toBeGreaterThan(0);
    expect(out.mate.near).toBeLessThan(1.5);
    expect(out.foe.health).toBe(out.foe.start);
    if (RULE === 'both') expect(out.foe.there).toBeGreaterThan(0);
  });
});
