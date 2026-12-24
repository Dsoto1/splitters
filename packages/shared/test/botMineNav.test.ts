/**
 * Bots and Proximity Mines on their way (docs/BOTS.md, "Past Proximity Mines"): their own side's they walk over, an
 * enemy's they go round outside its blast, or shoot from outside it where there is no way round.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_RULES, getWeapon, initPhysics, loadMap, weaponCode, type MapDocument, type Vec3 } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { THROWABLE_DEFS } from '../src/sim/weapons.ts';
import { makeMap } from './helpers.ts';
import { EAST, act, block, button, rule } from './kit20.ts';
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
function yard(w: number): MapDocument {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < 5; x++) for (let z = 0; z < w; z++) tiles.push({ id: `y${x}_${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  const r = loadMap(makeMap(tiles, [[0, 0, 0], [32, 0, 0]]));
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}
/** A lane of five tiles (0 to 32 m) with a second way from end to end, 48 m off to the side: 128 m against 28. */
function loop(): MapDocument {
  const cells: [number, number][] = [];
  for (let x = 0; x < 5; x++) cells.push([x, 0], [x, 6]);
  for (let z = 1; z < 6; z++) cells.push([0, z], [4, z]);
  const r = loadMap(makeMap(cells.map(([x, z]) => ({ id: `y${x}_${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 as const })), [[0, 0, 0], [32, 0, 0]]));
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
describe('bots and Proximity Mines', () => {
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
  /** A bot sent 28 m down a yard `w` tiles wide with a mine half way, laid by a teammate or an enemy. */
  function walk(w: number | 'loop', whose: 'mate' | 'foe', seconds: number, more?: (m: Any, bot: Any, t: number, mine: Any) => void, size = 1, from = 0, moving?: (t: number) => Vec3) {
    const m: Any = new Match(w === 'loop' ? loop() : yard(w), { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2], scoreLimit: 0, timeLimitSeconds: 0 } as Any, 2);
    const foe = m.addHuman('far')!;
    const team = m.teams.map((x: Any) => x.id).find((x: string) => x !== foe.faction);
    const bot = m.addBot('bot', CORE_BOT_PROFILES[3]!, BOT_DIFFICULTIES.normal, true, { team });
    const mate = m.addHuman('mate', undefined, team);
    for (let i = 0; i < 3; i++) m.step();
    const def = getWeapon('core.rifle');
    bot.weapons.clear();
    bot.weapons.set(weaponCode(def), { def, mag: 30, reserve: 90, alt: 0 });
    bot.current = weaponCode(def);
    const z = w !== 'loop' && w > 1 ? 8 : 0;
    bot.move = { ...bot.move, pos: { x: from, y: 0, z }, velY: 0 };
    bot.size = size;
    const mine = plant(m, whose === 'mate' ? (mate ?? bot) : foe, { x: 14, y: 0, z });
    const goal = { x: 28, y: 0, z };
    const brain = bot.bot;
    const act = brain.act;
    brain.act = function (v: Any, ...r: Any[]) {
      const f = this.followPathTo;
      this.followPathTo = (vv: Any) => f.call(this, vv, { ...goal }, !!moving);
      try {
        return act.call(this, { ...v, others: [] }, ...r);
      } finally {
        delete this.followPathTo;
      }
    };
    const start = bot.health;
    const out = { near: Infinity, goneAt: Infinity, there: Infinity, unhurt: true, rounds: 0 };
    const d = () => Math.hypot(bot.move.pos.x - 14, bot.move.pos.z - z);
    for (let k = 0; k < 60 * seconds && out.there === Infinity; k++) {
      if (moving) Object.assign(goal, moving(k / 60));
      foe.move = { ...foe.move, pos: { x: 32, y: 0, z: 90 } };
      if (mate) mate.move = { ...mate.move, pos: { x: 32, y: 0, z: 95 } };
      more?.(m, mate ?? bot, k, mine);
      m.step();
      if (m.projectiles.some((x: Any) => x.id === mine.id)) out.near = Math.min(out.near, d());
      else if (out.goneAt === Infinity) {
        out.goneAt = d();
        out.rounds = 120 - bot.weapons.get(bot.current).mag - bot.weapons.get(bot.current).reserve;
      }
      if (Math.hypot(bot.move.pos.x - goal.x, bot.move.pos.z - goal.z) < 2) out.there = k / 60;
    }
    out.unhurt = bot.health === start;
    return out;
  }

  it('walks over a teammate\'s mine, which stays', () => {
    const r = walk(3, 'mate', 10);
    expect(r.there).toBeLessThan(6);
    expect(r.near).toBeLessThan(1);
    expect(r.goneAt).toBe(Infinity);
  });
  it('with room, goes round an enemy\'s outside its blast, and leaves it', () => {
    const r = walk(3, 'foe', 15);
    expect(r.there).toBeLessThan(10);
    expect(r.near).toBeGreaterThan(4);
    expect(r.goneAt).toBe(Infinity);
    expect(r.unhurt).toBe(true);
  });
  it('with no way round, shoots an enemy\'s from outside its blast and walks on', () => {
    const r = walk(1, 'foe', 15);
    expect(r.goneAt).toBeGreaterThan(4);
    expect(r.goneAt).toBeLessThan(15);
    expect(r.there).toBeLessThan(12);
    expect(r.unhurt).toBe(true);
  });
  it.each([0.78, 1.18])('a body of size %f hits it from just outside its blast: it aims from its own eye', (size) => {
    const r = walk(1, 'foe', 15, undefined, size, 9.4);
    expect(r.rounds).toBeLessThan(4);
    expect(r.goneAt).toBeGreaterThan(4);
    expect(r.goneAt).toBeLessThan(15);
    expect(r.there).toBeLessThan(12);
  });
  it('doesn\'t shoot it with a teammate in its blast: it waits, and shoots once they are out', () => {
    let early = false;
    const r = walk(1, 'foe', 20, (m, mate, k, mine) => {
      // (A teammate crouched 3 m past the mine for 6 s: in its blast, not in its trigger.)
      if (k < 360) {
        mate.move = { ...mate.move, pos: { x: 17.2, y: 0, z: 0 } };
        if (!m.projectiles.some((x: Any) => x.id === mine.id)) early = true;
      }
    });
    expect(early).toBe(false);
    expect(r.goneAt).toBeGreaterThan(4);
    expect(r.there).toBeLessThan(20);
  });
  it.each([[0.78, 0.7, false], [1, 0.7, true], [1, 0.95, false]])('a body of size %f and a ledge %f m high before the mine: it shoots only if its own eye sees over (%s)', (size, high, sees) => {
    // (The ledge is in sight lines only: 2 m before the mine, so its route and its rounds are as in the lane.)
    let turns = 0;
    let last = 0;
    let way = 0;
    let bot: Any;
    const r = walk(1, 'foe', 12, (m) => {
      bot ??= m.combatants().find((c: Any) => c.name === 'bot');
      if (!m.ledge) {
        m.ledge = true;
        const real = m.physics.lineOfSight.bind(m.physics);
        m.physics.lineOfSight = (a: Vec3, b: Vec3, ...rest: Any[]) => {
          const t = (12 - a.x) / (b.x - a.x);
          return !(t > 0 && t < 1 && a.y + (b.y - a.y) * t < high) && real(a, b, ...rest);
        };
      }
      const step = bot.move.pos.x - last;
      last = bot.move.pos.x;
      if (Math.abs(step) > 0.01 && Math.sign(step) !== way) { if (way) turns++; way = Math.sign(step); }
    }, size);
    expect(bot.bot.proxPopped > 0).toBe(sees);
    if (sees) expect(r.there).toBeLessThan(12);
    else {
      // It stops at the mine, and doesn't walk back and forth between where it sees it and where it doesn't.
      expect(r.unhurt).toBe(true);
      expect(turns).toBeLessThan(3);
    }
  });
  it('looks for a way round a few searches a tick, out of the tick\'s budget, not all at once', () => {
    let most = 0;
    let all = 0;
    let now = 0;
    let nav: Any;
    const r = walk(3, 'foe', 15, (m) => {
      if (!nav) {
        nav = m.nav;
        const brain = m.combatants().find((c: Any) => c.name === 'bot').bot;
        // (No circle round it, so it looks for a place off to the side.)
        brain.proxRound = () => null;
        const via = brain.proxVia;
        const find = nav.findPath;
        let inside = false;
        brain.proxVia = function (...a: Any[]) { inside = true; try { return via.apply(this, a); } finally { inside = false; } };
        nav.findPath = function (...a: Any[]) { if (inside) now++; return find.apply(this, a); };
      }
      most = Math.max(most, now);
      all += now;
      now = 0;
    });
    expect(all).toBeGreaterThan(4);
    expect(most).toBeLessThanOrEqual(4);
    expect(r.there).toBeLessThan(12);
    expect(r.unhurt).toBe(true);
  });
  it('checks the way by a place off to the side with the route settings it then walks it with (cover, agility, height)', () => {
    const checked = new Set<string>();
    const walked = new Set<string>();
    let set = false;
    const r = walk(3, 'foe', 15, (m) => {
      if (set) return;
      set = true;
      const brain = m.combatants().find((c: Any) => c.name === 'bot').bot;
      brain.proxRound = () => null;
      Object.defineProperty(brain, 'coverRoutes', { get: () => 2, set: () => {} });
      brain.agile = () => true;
      const via = brain.proxVia;
      const find = m.nav.findPath;
      let inside = false;
      brain.proxVia = function (...a: Any[]) { inside = true; try { return via.apply(this, a); } finally { inside = false; } };
      m.nav.findPath = function (...a: Any[]) { (inside ? checked : walked).add(JSON.stringify([a[4] ?? 0, a[5] ?? false, a[6] ?? false])); return find.apply(this, a); };
    });
    expect([...walked]).toEqual([JSON.stringify([2, true, false])]);
    expect([...checked]).toEqual([...walked]);
    expect(r.unhurt).toBe(true);
  });
  it('drops the search when its mine is gone in the middle of it, and walks straight on', () => {
    let gone = -1;
    let after: Any = null;
    const r = walk(3, 'foe', 10, (m, _mate, k, mine) => {
      const brain = m.combatants().find((c: Any) => c.name === 'bot').bot;
      brain.proxRound = () => null;
      if (gone < 0 && brain.viaSearch) {
        gone = k;
        m.projectiles.splice(m.projectiles.findIndex((x: Any) => x.id === mine.id), 1);
      } else if (gone >= 0 && k === gone + 1) after = { search: brain.viaSearch, sidestep: brain.sidestep };
    });
    expect(gone).toBeGreaterThan(0);
    expect(after).toEqual({ search: null, sidestep: null });
    expect(r.there).toBeLessThan(6);
  });
  /** Shots at the mine set out on with no finished look for a way round it (one that found none, from within 3 m and 2 s of here). */
  function shotUnlooked(w: number, change: (brain: Any, k: number) => { fighting?: boolean; self?: Any }) {
    let bad = 0;
    let shots = 0;
    let look: { x: number; k: number } | null = null;
    let now = 0;
    let set = false;
    const r = walk(w, 'foe', 14, (m, _mate, k) => {
      now = k;
      const bot = m.combatants().find((c: Any) => c.name === 'bot');
      if (set) return;
      set = true;
      const brain = bot.bot;
      const { proxVia, proxWay } = brain;
      brain.proxRound = () => null;
      brain.proxVia = function (...a: Any[]) {
        const v = proxVia.apply(this, a);
        if (v === null) look = { x: bot.move.pos.x, k: now };
        return v;
      };
      brain.proxWay = function (v: Any, yaw: number, fighting: boolean) {
        const c = change(this, now);
        const before = this.proxPopped;
        const way = proxWay.call(this, c.self ? { ...v, self: { ...v.self, ...c.self } } : v, yaw, c.fighting ?? fighting);
        if (this.proxPopped > before) {
          shots++;
          if (!look || now - look.k > 120 || Math.abs(look.x - bot.move.pos.x) > 3) bad++;
        }
        return way;
      };
    });
    return { bad, shots, r };
  }
  it('shoots only after a finished look for a way round found none, whenever a fight ends', () => {
    let bad = 0;
    for (let n = 20; n <= 120; n += 5) bad += shotUnlooked(3, (_b, k) => ({ fighting: k < n })).bad;
    expect(bad).toBe(0);
    // With no way round it still shoots, a fight or not.
    const lane = shotUnlooked(1, (_b, k) => ({ fighting: k < 60 }));
    expect(lane.bad).toBe(0);
    expect(lane.shots).toBeGreaterThan(0);
    expect(lane.r.there).toBeLessThan(14);
  });
  it.each([{ climbing: true }, { grounded: false }])('doesn\'t shoot from a ladder or the air, where it doesn\'t look (%o)', (self) => {
    expect(shotUnlooked(1, () => ({ self })).shots).toBe(0);
  });
  it('holds its fire when a teammate walks into the blast after it set out to shoot', () => {
    let since = -1;
    let early = false;
    const r = walk(1, 'foe', 20, (m, mate, k, mine) => {
      const brain = m.combatants().find((c: Any) => c.name === 'bot').bot;
      if (since < 0 && brain.popPlan) since = k;
      if (since < 0 || k > since + 300) return;
      mate.move = { ...mate.move, pos: { x: 17.2, y: 0, z: 0 } };
      if (!m.projectiles.some((x: Any) => x.id === mine.id)) early = true;
    });
    expect(since).toBeGreaterThan(0);
    expect(early).toBe(false);
    expect(r.goneAt).toBeGreaterThan(4);
    expect(r.there).toBeLessThan(20);
  });
  const brainOf = (m: Any) => m.combatants().find((c: Any) => c.name === 'bot').bot;
  it('takes a much longer safe way rather than shoot, and keeps to it when it plans its route again', () => {
    let shots = 0;
    let turnedBack = 0;
    let far = 0;
    const r = walk('loop', 'foe', 60, (m, _mate, k) => {
      const brain = brainOf(m);
      const bot = m.combatants().find((c: Any) => c.name === 'bot');
      shots = brain.proxPopped;
      far = Math.max(far, bot.move.pos.z);
      // (Its route asked for afresh twice a second, as when its goal moves.)
      if (k % 30 === 0) brain.lastPathTick = -Infinity, (brain.goal = null);
      if (far > 12 && bot.move.pos.x < 16 && bot.move.pos.z < far - 3) turnedBack++;
    });
    expect(shots).toBe(0);
    expect(r.goneAt).toBe(Infinity);
    expect(r.near).toBeGreaterThan(4);
    expect(turnedBack).toBe(0);
    expect(far).toBeGreaterThan(44);
    expect(r.there).toBeLessThan(45);
    expect(r.unhurt).toBe(true);
  });
  it('a route with the mines\' ground closed leaves every other route as it was', () => {
    const m: Any = new Match(loop(), { ...DEFAULT_RULES['core.tdm'], scoreLimit: 0, timeLimitSeconds: 0 } as Any, 1);
    const a = { x: 0, y: 0, z: 0 }, b = { x: 28, y: 0, z: 0 };
    const len = (p: Vec3[]) => p.reduce((n, q, i) => (i ? n + Math.hypot(q.x - p[i - 1]!.x, q.z - p[i - 1]!.z) : 0), 0);
    const plain = m.nav.findPath(a, b);
    const one = { pos: { x: 14, y: 0, z: 0 }, r: 4.4 };
    expect(len(m.nav.findPathClear(a, b, [one])!)).toBeGreaterThan(100);
    expect(m.nav.findPathClear(a, b, [one, { pos: { x: 16, y: 0, z: 48 }, r: 4.4 }])).toBeNull();
    expect(m.nav.findPath(a, b)).toEqual(plain);
    expect(len(m.nav.findPathClear(a, b, [one])!)).toBeGreaterThan(100);
  });
  it('keeps to the longer way while its goal walks 15 m sideways behind the mined lane (a flag carrier), and never turns back', () => {
    let shots = 0;
    let rounds = 0;
    let top = 0;
    let low = 0;
    let out = true;
    const r = walk('loop', 'foe', 60, (m) => {
      shots = brainOf(m).proxPopped;
      const { x, z } = m.combatants().find((c: Any) => c.name === 'bot').move.pos;
      // (Each time it turns round on the first side, by 3 m or more either way.)
      if (x > 16) return;
      if (out) {
        top = Math.max(top, z);
        if (z < top - 3) (rounds++, (out = false), (low = z));
      } else {
        low = Math.min(low, z);
        if (z > low + 3) (rounds++, (out = true), (top = z));
      }
    }, 1, 0, (t) => ({ x: 32, y: 0, z: Math.min(15, t * 1.5) }));
    expect(rounds).toBe(0);
    expect(shots).toBe(0);
    expect(r.near).toBeGreaterThan(4);
    expect(r.there).toBeLessThan(45);
    expect(r.unhurt).toBe(true);
  });
  it('on the longer way with the tick\'s searches spent it goes on along the route it has', () => {
    let closed = 0;
    let refused = 0;
    let on = false;
    const r = walk('loop', 'foe', 60, (m, _mate, k) => {
      const brain = brainOf(m);
      if (!on && brain.mineDetour) {
        on = true;
        const clear = brain.clearRoute;
        brain.clearRoute = function (...a: Any[]) { closed++; return clear.apply(this, a); };
        // (One search a tick: its route's own, none for the one with the mines' ground closed.)
        let tick = -1;
        m.nav.takeSearch = () => (tick === m.tick ? (refused++, false) : ((tick = m.tick), true));
      }
      if (on && k % 30 === 0) brain.lastPathTick = -Infinity, (brain.goal = null);
    });
    expect(refused).toBeGreaterThan(5);
    expect(closed).toBeLessThan(3);
    expect(r.goneAt).toBe(Infinity);
    expect(r.near).toBeGreaterThan(4);
    expect(r.there).toBeLessThan(45);
  });
  it('doesn\'t shoot while the search for a longer way waits for the tick\'s budget', () => {
    let shots = 0;
    const r = walk('loop', 'foe', 12, (m) => {
      const brain = brainOf(m);
      shots = brain.proxPopped;
      m.nav.takeSearch = () => !brain.viaSearch || brain.viaSearch.k < 16;
    });
    expect(shots).toBe(0);
    expect(r.goneAt).toBe(Infinity);
    expect(r.unhurt).toBe(true);
  });
  it('with a mine on each of the two ways there is none: it shoots', () => {
    let second = false;
    const r = walk('loop', 'foe', 30, (m) => {
      if (second) return;
      second = true;
      plant(m, m.combatants().find((c: Any) => c.name === 'far'), { x: 16, y: 0, z: 48 });
    });
    expect(r.goneAt).toBeGreaterThan(4);
    expect(r.goneAt).toBeLessThan(15);
    expect(r.there).toBeLessThan(15);
    expect(r.unhurt).toBe(true);
  });
  it('finds the way inside one large open polygon past the end of a 40 m row of mines, and shoots none', () => {
    let shots = 0;
    let laid = false;
    const row: Any[] = [];
    let near = Infinity;
    const r = walk(7, 'foe', 40, (m) => {
      shots = brainOf(m).proxPopped;
      const { x, z } = m.combatants().find((c: Any) => c.name === 'bot').move.pos;
      for (const p of row) near = Math.min(near, Math.hypot(x - p.pos.x, z - p.pos.z));
      if (laid) return;
      laid = true;
      const far = m.combatants().find((c: Any) => c.name === 'far');
      for (const z of [-2, 3, 13, 18, 23, 28, 33, 38]) row.push(plant(m, far, { x: 14, y: 0, z }));
    });
    expect(shots).toBe(0);
    expect(r.goneAt).toBe(Infinity);
    expect(Math.min(near, r.near)).toBeGreaterThan(4);
    expect(r.there).toBeLessThan(25);
    expect(r.unhurt).toBe(true);
  });
  it('the same row from wall to wall leaves none: it shoots', () => {
    let laid = false;
    const r = walk(7, 'foe', 40, (m) => {
      if (laid) return;
      laid = true;
      const far = m.combatants().find((c: Any) => c.name === 'far');
      for (const z of [-2, 3, 13, 18, 23, 28, 33, 38, 43, 48]) plant(m, far, { x: 14, y: 0, z });
    });
    expect(r.goneAt).toBeGreaterThan(4);
    expect(r.unhurt).toBe(true);
  });
  it('looks once more just before it shoots: a way that opened since its look is taken', () => {
    let second: Any = null;
    let opened = false;
    let shots = 0;
    const r = walk('loop', 'foe', 60, (m, mate) => {
      const brain = brainOf(m);
      shots = brain.proxPopped;
      second ??= plant(m, m.combatants().find((c: Any) => c.name === 'far'), { x: 16, y: 0, z: 48 });
      // (A teammate in the blast holds its fire until then.)
      if (!opened) mate.move = { ...mate.move, pos: { x: 17, y: 0, z: 0 } };
      if (!opened && brain.noWayRound && m.tick - brain.noWayRound.tick >= 20) {
        opened = true;
        m.projectiles.splice(m.projectiles.indexOf(second), 1);
      }
    });
    expect(opened).toBe(true);
    expect(shots).toBe(0);
    expect(r.goneAt).toBe(Infinity);
    expect(r.there).toBeLessThan(50);
  });
  it('steps back out of the blast to the side when straight back is blocked, and then shoots', () => {
    const r = walk(1, 'foe', 12, (m) => {
      if (m.blocked) return;
      m.blocked = true;
      const real = m.nav.walkable.bind(m.nav);
      m.nav.walkable = (a: Vec3, b: Vec3) => !(b.x < a.x && Math.abs(b.z - a.z) < 0.5) && real(a, b);
    }, 1, 10.3);
    expect(r.goneAt).toBeGreaterThan(4);
    expect(r.there).toBeLessThan(12);
    expect(r.unhurt).toBe(true);
  });
  it('takes a mine at a ladder\'s foot for one on its way up it', () => {
    const b = scene().bots[0].bot;
    const mine = { id: 1, pos: { x: 0, y: 0, z: 4 }, reach: 2.2, blast: 4 };
    const on = (y: number) => b.proxOn([mine], { x: 0, y: 0, z: 0 }, { x: 0, y, z: 3 }, () => 2.8);
    expect(on(7)?.id).toBe(1);
    expect(on(0)?.id).toBe(1);
    // A floor above, and a gentle ramp that is well over it by then: not on the way.
    expect(b.proxOn([mine], { x: 0, y: 7, z: 0 }, { x: 0, y: 7, z: 8 }, () => 2.8)).toBeNull();
  });

  /**
   * Its goal is behind a locked door on its left; the button that opens it is at the far end of the lane on its right, with a
   * mine half way there. `way`: a second way past the mine, behind a wall beside the lane.
   */
  function toButton(whose: 'mate' | 'foe', way: boolean) {
    const cells: [number, number][] = [0, 1, 2, 3, 4, 5].map((x) => [x, 0]);
    if (way) cells.push([2, 1], [3, 1], [4, 1]);
    const doc = makeMap(cells.map(([x, z]) => ({ id: `y${x}_${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 as const })), [[8, 0, 0], [40, 0, 0]]);
    doc.entities.push(
      { id: 'door_1', kind: 'door', position: [4, 0, 0], yaw: EAST, startOpen: false, locked: true, auto: true },
      ...[-1, 1].map((s) => block(`wall_${s + 1}`, [4, 0, s * 2.75], { size: [0.4, 3, 2.5] })),
      ...(way ? [block('wall_way', [24, 0, 4], { size: [10, 3, 0.4] })] : []),
      button('button_1', [42, 0, 0]),
    );
    doc.logic.rules.push(rule({ when: { event: 'button_pressed', target: 'button_1' }, do: [act('door_unlock', { target: 'door_1' }), act('door_open', { target: 'door_1' })] }));
    const loaded = loadMap(doc);
    if (!loaded.ok) throw new Error(JSON.stringify(loaded.issues));
    const m: Any = new Match(loaded.map, { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2], scoreLimit: 0, timeLimitSeconds: 0 } as Any, 2);
    const foe: Any = m.addHuman('far');
    const team = m.teams.map((x: Any) => x.id).find((x: string) => x !== foe.faction);
    const bot = m.addBot('bot', CORE_BOT_PROFILES[3]!, BOT_DIFFICULTIES.normal, true, { team });
    const mate: Any = m.addHuman('mate', undefined, team);
    for (let i = 0; i < 3; i++) m.step();
    const def = getWeapon('core.rifle');
    bot.weapons.clear();
    bot.weapons.set(weaponCode(def), { def, mag: 30, reserve: 90, alt: 0 });
    bot.current = weaponCode(def);
    bot.move = { ...bot.move, pos: { x: 8, y: 0, z: 0 }, velY: 0 };
    const mine = plant(m, whose === 'mate' ? mate : foe, { x: 24, y: 0, z: 0 });
    const act0 = bot.bot.act;
    bot.bot.act = function (v: Any, ...r: Any[]) {
      const f = this.followPathTo;
      this.followPathTo = (vv: Any) => f.call(this, vv, { x: 0, y: 0, z: 0 }, false);
      try {
        return act0.call(this, { ...v, others: [] }, ...r);
      } finally {
        delete this.followPathTo;
      }
    };
    const out = { pressedAt: Infinity, near: Infinity, goneAt: Infinity, there: Infinity, shots: 0, hurt: 0 };
    const start = bot.health;
    for (let k = 0; k < 60 * 60 && out.there === Infinity; k++) {
      for (const o of [foe, mate]) o.move = { ...o.move, pos: { x: 32, y: 0, z: 90 } };
      const pressed = m.step().some((e: Any) => e.e === 'button' || e.e === 'button_pressed');
      if (out.pressedAt === Infinity && (pressed || (m.scenario.doorOpen('door_1') ?? 0) > 0)) out.pressedAt = k / 60;
      const d = Math.hypot(bot.move.pos.x - 24, bot.move.pos.z);
      if (m.projectiles.some((x: Any) => x.id === mine.id)) out.near = Math.min(out.near, d);
      else if (out.goneAt === Infinity) out.goneAt = d;
      if (bot.move.pos.x < 2) out.there = k / 60;
    }
    out.shots = bot.bot.proxPopped;
    out.hurt = start - bot.health;
    return out;
  }
  it('an enemy\'s mine on the way to the button that opens its door: round it, presses, and goes through', () => {
    const r = toButton('foe', true);
    expect(r.pressedAt).toBeLessThan(30);
    expect(r.there).toBeLessThan(60);
    expect(r.near).toBeGreaterThan(4);
    expect([r.shots, r.hurt, r.goneAt]).toEqual([0, 0, Infinity]);
  });
  it('its own side\'s mine on the way to the button: over it, and presses', () => {
    const r = toButton('mate', true);
    expect(r.pressedAt).toBeLessThan(15);
    expect(r.near).toBeLessThan(1);
    expect([r.shots, r.hurt, r.goneAt]).toEqual([0, 0, Infinity]);
    expect(r.there).toBeLessThan(30);
  });
  it('an enemy\'s mine on the only way to the button: shoots it from outside its blast, then presses', () => {
    const r = toButton('foe', false);
    expect(r.goneAt).toBeGreaterThan(4);
    expect(r.pressedAt).toBeLessThan(20);
    expect([r.shots, r.hurt]).toEqual([1, 0]);
    expect(r.there).toBeLessThan(35);
  });
});
