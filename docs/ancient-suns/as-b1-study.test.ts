// AS-B1 study (Ancient Suns, lane B; GPT ANCIENT-SUNS.md "Lane B"; the lead's order 21:38 UTC 2026-12-20). A real passage
// (the doorway between two rooms) with a standalone barricade present, broken and reset, against a permanently open
// passage, and a broken tile wall as the negative control. Headless sim; a unit fixture (no map file). Not a test of the
// suite: run it by hand (copied into packages/shared/test/), it writes its rows to ASB1_OUT.
import { beforeAll, it } from 'vitest';
import { appendFileSync } from 'node:fs';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_RULES, TICK_RATE, initPhysics, loadMap, type MapDocument, type MatchRules, type Vec3 } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

const OUT = process.env.ASB1_OUT ?? '/tmp/asb1.log';
const log = (...a: unknown[]) => appendFileSync(OUT, a.map(String).join(' ') + '\n');
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

// Two 8 m rooms (core.room), cells 0 and 1: x -4..4 and 4..12, z -4..4. The wall between them (x 4) has the room's
// doorway, z -1.25..1.25 (2.5 m), unless set to a solid wall. Spawns (-2, 0, 0) in room A and (10, 0, 0) in room B.
type Variant = 'open' | 'boards' | 'planks' | 'tilewall';
const LABEL: Record<Variant, string> = {
  open: 'open doorway (control)',
  boards: 'Board barricade (destructible, model boards) in the doorway',
  planks: 'Breakable Planks (block, behaviour breakable, 0.3 x 3 x 3 m, 120 health, back after 8 s) in the doorway',
  tilewall: 'no doorway: the shared wall solid and breakable (tile breakWalls, 200 health, shots too)',
};
function fixture(v: Variant): MapDocument {
  const solid = v === 'tilewall';
  const map = makeMap(
    [
      { id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0, ...(solid ? { edges: { '0,0,0:E': 'wall' }, breakWalls: { sides: ['0,0,0:E'], health: 200, shots: true } } : {}) },
      { id: 'room_b', tile: 'core.room', x: 1, y: 0, z: 0, rotation: 0, ...(solid ? { edges: { '0,0,0:W': 'wall' } } : {}) },
    ] as Any,
    [[-2, 0, 0], [10, 0, 0]],
  );
  if (v === 'boards') map.entities.push({ id: 'barricade', kind: 'destructible', model: 'boards', position: [4, 0, 0], yaw: Math.PI / 2, health: null, explosiveOnly: false } as Any);
  if (v === 'planks') map.entities.push({ id: 'barricade', kind: 'block', position: [4, 0, 0], size: [0.3, 3, 3], yaw: 0, material: null, tint: null, behaviour: 'breakable', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 } as Any);
  return map;
}

function start(v: Variant, seed = 3, withBot = true) {
  const r = loadMap(fixture(v));
  if (!r.ok) throw new Error(`${v}: ${JSON.stringify(r.issues).slice(0, 400)}`);
  const rules: MatchRules = { ...DEFAULT_RULES['core.tdm'], teamSizes: [1, 1], scoreLimit: 0, timeLimitSeconds: 0, ...(withBot ? {} : { fillBots: false }) } as MatchRules;
  const match = new Match(r.map, rules, seed);
  const enemy = match.addHuman('enemy')!;
  const own = (match as Any).teams.map((t: { id: string }) => t.id).find((t: string) => t !== enemy.faction)!;
  const bot = !withBot ? (null as unknown as Combatant) : match.addBot('bot', { ...CORE_BOT_PROFILES[3]!, accuracy: 70, tacticalAwareness: 90, tags: [] }, BOT_DIFFICULTIES.normal, false, { team: own })!;
  match.step();
  const ent = r.map.entities.findIndex((e) => e.id === 'barricade');
  return { match, enemy, bot, map: r.map, own, ent };
}
type S = ReturnType<typeof start>;
const place = (c: Combatant, p: Vec3, yaw = 0) => {
  c.move = { ...c.move, pos: { ...p }, velY: 0, grounded: true };
  c.yaw = yaw;
};
let seq = 0;
const hold = (m: Match, c: Combatant) => m.queueInputs(c.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: c.yaw, pitch: 0, buttons: 0 }]);
const f = (n: number) => n.toFixed(1);
const sc = (s: S) => s.match.scenario as Any;
const barricade = (s: S) => (s.ent < 0 ? null : sc(s).destructibles.get(s.ent));
/** The tile wall's section (a scenario body after the map's entities and panes). */
const wallSection = (s: S) => [...sc(s).destructibles.values()].find((d: Any) => d.b.wall);
const target = (s: S) => barricade(s) ?? wallSection(s);

/** Along +x at height y from room A (x 1) to room B (x 7): clear, or what stops it. */
function ray(s: S, y: number, z = 0): string {
  const hit = s.match.physics.raycastHit({ x: 1, y, z }, { x: 1, y: 0, z: 0 }, 6) as Any;
  if (!hit) return 'clear';
  const i = sc(s).bodies?.entityAt?.(hit.handle);
  const d = i === undefined ? undefined : sc(s).destructibles.get(i);
  return d ? (d.b.wall ? 'the wall section' : 'the barricade') : 'level geometry';
}
function route(s: S): string {
  const p = (s.match as Any).nav.findPath({ x: -2, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }, s.match.scenario.openingsShut(s.own)) as Vec3[] | null;
  if (!p) return 'no route';
  let len = 0;
  for (let i = 1; i < p.length; i++) len += Math.hypot(p[i]!.x - p[i - 1]!.x, p[i]!.z - p[i - 1]!.z);
  return `route ${f(len)} m`;
}
const stranded = (s: S) => {
  const nav = (s.match as Any).nav;
  return `play area: room A ${nav.stranded({ x: -2, y: 0, z: 0 }) ? 'OUTSIDE' : 'in'}, room B ${nav.stranded({ x: 10, y: 0, z: 0 }) ? 'OUTSIDE' : 'in'}`;
};
function breakIt(s: S): void {
  const t = target(s);
  if (!t) return;
  if (barricade(s)) {
    const hit = s.match.physics.raycastHit({ x: 1, y: 1.2, z: 0 }, { x: 1, y: 0, z: 0 }, 6)!;
    for (let n = 0; n < 20 && t.alive; n++) sc(s).damageBody(hit.handle, 100, null);
  } else for (let n = 0; n < 6 && t.alive; n++) sc(s).splash({ x: 3, y: 1, z: 2.5 }, 4, 100, 20, null, s.match.physics);
  s.match.step();
}
function state(s: S, what: string): void {
  const t = target(s);
  log(`| ${what} | ${t ? (t.alive ? `standing (${Math.round(t.health)}/${t.max})` : 'broken') : 'no barricade'} | ${ray(s, 1.6)} | ${ray(s, 1.0)} | ${ray(s, 0.4)} | ${route(s)} | ${stranded(s)} |`);
}

/**
 * A bot in room A, its enemy (a human, held still, never hurt) in room B beside the wall at (5, 3.4): out of sight
 * through the doorway, so the bot has to come through. Each tick: a jump over 2 m is the play area's return (not a walk).
 */
function walk(v: Variant, seed: number, prep: (s: S) => void, seconds = 20) {
  const s = start(v, seed);
  place(s.bot, { x: -2, y: 0, z: 0 }, -Math.PI / 2);
  place(s.enemy, { x: 5, y: 0, z: 3.4 }, Math.PI / 2);
  prep(s);
  const brain = (s.bot as Any).bot;
  let crossed = -1;
  let returned = -1;
  let enemyReturned = -1;
  let hurt = 0;
  let aimed = 0;
  let maxX = -99;
  const t0 = target(s);
  const h0 = t0?.health;
  let prev = { ...s.bot.move.pos };
  let prevE = { ...s.enemy.move.pos };
  for (let t = 0; t < TICK_RATE * seconds; t++) {
    s.enemy.health = 100;
    hold(s.match, s.enemy);
    s.match.step();
    const p = s.bot.move.pos;
    if (Math.hypot(p.x - prev.x, p.z - prev.z) > 2 && returned < 0) returned = t;
    if (Math.hypot(s.enemy.move.pos.x - prevE.x, s.enemy.move.pos.z - prevE.z) > 2 && enemyReturned < 0) enemyReturned = t;
    prev = { ...p };
    prevE = { ...s.enemy.move.pos };
    if (s.enemy.health < 100) hurt++;
    if (brain?.target != null) aimed++;
    if (returned < 0) maxX = Math.max(maxX, p.x);
    if (crossed < 0 && returned < 0 && p.x > 4.6) crossed = t;
    if (crossed >= 0 || returned >= 0) break;
  }
  const t1 = target(s);
  const sec = (t: number) => (t / TICK_RATE).toFixed(2);
  return {
    crossed: crossed >= 0 ? +sec(crossed) : null,
    text: `${crossed >= 0 ? `walked through at ${sec(crossed)} s` : returned >= 0 ? `MOVED to room B by the play area's return at ${sec(returned)} s (walked no further than x ${f(maxX)})` : `not through in ${seconds} s (got to x ${f(maxX)})`}${enemyReturned >= 0 ? `; the enemy (room B) moved by the return at ${sec(enemyReturned)} s` : ''}; shots that hit the enemy ${hurt}; ticks with a target ${aimed}${t0 ? `; barricade ${t1?.alive ? `standing ${Math.round(h0)}→${Math.round(t1.health)}` : 'broken'}` : ''}`,
  };
}

it('AS-B1', () => {
  log(`\n=== AS-B1 study ${new Date().toISOString()}`);
  for (const v of ['open', 'boards', 'planks', 'tilewall'] as const) {
    const s = start(v);
    log(`\n### ${LABEL[v]}\n`);
    log('| state | barricade | sight 1.6 m (eye) | 1.0 m (crouched eye) | 0.4 m (legs) | bot route A→B | play area |');
    log('|---|---|---|---|---|---|---|');
    state(s, 'present');
    if (v !== 'open') {
      breakIt(s);
      state(s, 'broken');
      if (v === 'planks') {
        for (let t = 0; t < TICK_RATE * 8.5; t++) s.match.step();
        state(s, 'broken + 8.5 s (its own respawn)');
        breakIt(s);
      }
      s.match.scenario.reset();
      s.match.step();
      state(s, 'next round (scenario.reset)');
    }
    log('');
    for (const [what, prep] of [['present', () => {}], ...(v === 'open' ? [] : [['broken at the start', (x: S) => breakIt(x)]])] as [string, (s: S) => void][]) {
      const runs = [1, 2, 3].map((seed) => walk(v, seed, prep));
      log(`- bot walk, ${what} (seeds 1-3): ${runs.map((r, i) => `**${i + 1}**: ${r.text}`).join(' · ')}`);
    }
  }

  // A body in the doorway when the barricade comes back: one player, no bot (nobody else moves them). The barricade's
  // plane is x 4 (planks 3.85..4.15); a body is 0.4 m round, so at x 4.55 or more it is clear of it.
  log('\n### A body in the doorway when the barricade comes back (one player, no bot)\n');
  const overlap = (x: number) => (Math.abs(x - 4) < 0.15 + 0.4 ? `overlapping it by ${(0.55 - Math.abs(x - 4)).toFixed(2)} m` : 'clear of it');
  for (const at of [4.0, 4.3, 4.5, 4.6, 4.8]) {
    const s = start('planks', 3, false);
    breakIt(s);
    place(s.enemy, { x: at, y: 0, z: 0 }, Math.PI / 2);
    const b = barricade(s);
    let back = -1;
    let where = 0;
    for (let t = 0; t < TICK_RATE * 12; t++) {
      hold(s.match, s.enemy);
      s.match.step();
      if (b.alive && back < 0) (back = t), (where = s.enemy.move.pos.x);
    }
    let freed = '';
    if (back < 0) {
      place(s.enemy, { x: 6, y: 0, z: 0 });
      for (let t = 0; t < TICK_RATE; t++) {
        hold(s.match, s.enemy);
        s.match.step();
        if (b.alive) {
          freed = `; back ${(t / TICK_RATE).toFixed(2)} s after they stepped away`;
          break;
        }
      }
    }
    const end = s.enemy.move.pos;
    log(`- Planks (back after 8 s), a player standing at x ${at} (${overlap(at)}): ${back >= 0 ? `back at ${(back / TICK_RATE).toFixed(2)} s with the player at x ${where.toFixed(2)} (${overlap(where)}); the player ends at x ${f(end.x)}` : `stayed down for the 12 s they stood there${freed}`}`);
  }
  for (const at of [4.0, 4.3, 4.6]) {
    const s = start('boards', 3, false);
    breakIt(s);
    place(s.enemy, { x: at, y: 0, z: 0 }, Math.PI / 2);
    for (let t = 0; t < TICK_RATE * 2; t++) {
      hold(s.match, s.enemy);
      s.match.step();
    }
    s.match.scenario.reset();
    s.match.step();
    const p = { ...s.enemy.move.pos };
    const tryWalk = (yaw: number) => {
      place(s.enemy, p, yaw);
      s.match.scenario.reset();
      for (let t = 0; t < TICK_RATE; t++) {
        s.match.queueInputs(s.enemy.slot, [{ seq: ++seq, forward: 1, right: 0, yaw, pitch: 0, buttons: 0 }]);
        s.match.step();
      }
      return s.enemy.move.pos.x;
    };
    // yaw: facing +x is -PI/2 or PI/2 depending on the convention; both directions are tried.
    const a = tryWalk(Math.PI / 2);
    const c = tryWalk(-Math.PI / 2);
    log(`- Board barricade, broken, a player standing at x ${at}, then the barricade back (scenario.reset, as at a new round but without the round's respawn): standing ${barricade(s).alive}; the player at x ${f(p.x)}; walking 1 s one way ends at x ${f(a)}, the other way at x ${f(c)}`);
  }
});
