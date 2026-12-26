// BOT-CRAWL-STUCK: a bot that lies down or creeps on purpose isn't stuck for being slow. Before, "stuck" was under 0.6 m in a second for everyone, and a sniper crawls back
// to its post at 0.57 m/s: every second counted, its route was thrown away, and after three it gave the post up for two minutes.
// And back to a post it holds it goes by its route where a wall stands between them, or from far off (before: straight at it).
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, STANCES, PLAYER, TICK_RATE, initPhysics, loadMap, rulesForMode, type Stance, type Vec3 } from '../src/index.ts';
import { BotBrain, Match, initNavigation } from '../src/match.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

beforeAll(async () => {
  await initPhysics();
  await initNavigation();
});

/**
 * A sniper with its scope on Bunker Cross, nobody to fight, sent back to a post it holds: from 3 m off over open, level
 * ground ('open'), from round a wall ('wall') or from 12 m off ('far'). `pinned`: something holds it where it lies. How
 * often it called itself stuck, whether it still has the post, how far from it it ended and whether it tried to back off.
 */
function backToPost(seconds: number, where: 'open' | 'wall' | 'far', pinned = false): { stuck: number; kept: boolean; off: number; prone: number; backedOff: boolean } {
  const r = loadMap(readFileSync(new URL('../../../maps/bunker_cross.json', import.meta.url), 'utf8'));
  if (!r.ok) throw new Error('map');
  const m = new Match(r.map, { ...rulesForMode(r.map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, 1) as Any;
  try {
    for (let i = 0; i < 12; i++) m.addBot(`bot${i}`, CORE_BOT_PROFILES[i % 4]!, BOT_DIFFICULTIES.normal, false, { look: 'core.dale' });
    m.step();
    const board = m.director.vantage;
    while (!board.ready('sniper', 1)) board.step();
    // A post with a place like that to one side of it.
    const dist = where === 'far' ? 12 : 3;
    let from: Vec3 | null = null;
    let at = -1;
    board.spots.forEach((s: Any, i: number) => {
      if (from || s.kind !== 'sniper' || s.parkour) return;
      for (let k = 0; k < 8 && !from; k++) {
        const u = { x: Math.sin((k * Math.PI) / 4), z: Math.cos((k * Math.PI) / 4) };
        const floor = (d: number) => m.physics.raycastWorld({ x: s.pos.x + u.x * d, y: s.pos.y + 1, z: s.pos.z + u.z * d }, { x: 0, y: -1, z: 0 }, 3);
        const flat = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].every((d) => Math.abs((floor(d) ?? 9) - (floor(0) ?? 0)) < 0.03);
        const p = { x: s.pos.x + u.x * dist, y: s.pos.y, z: s.pos.z + u.z * dist };
        if (where !== 'open') {
          const near = m.nav.closestPoint(p);
          const way = near && Math.hypot(near.x - p.x, near.z - p.z) < 0.2 && Math.abs(near.y - p.y) < 0.3 ? m.nav.findPath(near, s.pos) : null;
          let long = 0;
          way?.forEach((c: Vec3, n: number) => n && (long += Math.hypot(c.x - way[n - 1].x, c.z - way[n - 1].z)));
          if (long > 0 && long < 20 && (where === 'far' || !m.nav.walkable(near, s.pos))) [from, at] = [near, i];
          continue;
        }
        const clear = [0.3, 0.7, 1.4].every((h) => m.physics.lineOfSight({ x: p.x + u.x * 0.6, y: p.y + h, z: p.z + u.z * 0.6 }, { x: s.pos.x - u.x * 0.6, y: s.pos.y + h, z: s.pos.z - u.z * 0.6 }));
        if (flat && clear) [from, at] = [p, i];
      }
    });
    expect(at, 'a post with open ground beside it').toBeGreaterThanOrEqual(0);
    const bots = m.combatants().filter((c: Any) => c.bot);
    const c = bots[0];
    for (const o of bots.slice(1)) m.remove(o.slot);
    const b = c.bot as BotBrain & Any;
    const start = from!;
    b.heldDef = () => ({ kind: 'hitscan', botRange: [0, 120], magazine: 5, range: 200, view: { zoomFov: 0.4 } });
    Object.assign(c.move.pos, start);
    board.claim(at, c.slot, m.tick + TICK_RATE * 60, c.faction);
    b.post = { board, spot: at, kind: 'sniper', arrived: m.tick, hold: TICK_RATE * 60, until: m.tick + TICK_RATE * 60, quiet: TICK_RATE * 60, most: TICK_RATE * 90, seen: m.tick, shots: 0, moving: false };
    const n0 = b.stuckCount;
    let prone = 0;
    let backedOff = false;
    for (let i = 0; i < seconds * TICK_RATE; i++) {
      m.step();
      if (c.move.stance === 2) prone++;
      if (b.unwedge) backedOff = true;
      if (pinned) Object.assign(c.move.pos, { x: start.x, z: start.z });
    }
    const spot = board.spots[at].pos;
    return { stuck: b.stuckCount - n0, kept: b.post?.spot === at, off: Math.hypot(c.move.pos.x - spot.x, c.move.pos.z - spot.z), prone: prone / (seconds * TICK_RATE), backedOff };
  } finally {
    m.destroy();
  }
}

describe('a bot that creeps on purpose', () => {
  it('a sniper crawls 3 m back to its post, never calls itself stuck, and keeps the post', () => {
    const r = backToPost(7, 'open');
    expect(r.prone, 'it lay down').toBeGreaterThan(0.8);
    expect(r.stuck).toBe(0);
    expect(r.kept).toBe(true);
    expect(r.off).toBeLessThan(0.8);
  });

  for (const [where, words] of [['wall', 'with a wall between them'], ['far', 'from 12 m off']] as const) {
    it(`${words}, it walks back by its route and lies down there`, () => {
      const r = backToPost(9, where);
      expect(r.kept).toBe(true);
      expect(r.stuck).toBe(0);
      expect(r.off).toBeLessThan(0.8);
      expect(r.prone).toBeGreaterThan(0.2);
    });
  }

  it('one really held where it lies is still found: it backs off, or gives the post up', () => {
    const r = backToPost(7, 'open', true);
    expect(r.stuck).toBeGreaterThanOrEqual(3);
    expect(r.backedOff || !r.kept).toBe(true);
  });
});

describe('how slow is stuck', () => {
  /** Whether a bot moving at `speed` (m/s) in `stance`, its keys pushed by `push`, calls itself stuck after a second. */
  function called(speed: number, stance: Stance, push: number): boolean {
    const b = new BotBrain(3, CORE_BOT_PROFILES[1]!, BOT_DIFFICULTIES.normal, 42) as Any;
    let stuck = false;
    for (let i = 0; i <= TICK_RATE; i++) {
      const pos = { x: (speed * i) / TICK_RATE, y: 0, z: 0 };
      stuck ||= b.checkStuck({ tick: 600 + i, self: { slot: 3, pos, alive: true, stance }, nav: { goneVersion: 0 }, physics: {}, others: [], inventory: [], pickups: [] }, true, STANCES[stance].speed * PLAYER.runSpeed * push);
    }
    return stuck;
  }

  it('on its feet: under 0.6 m in a second, as before, at whatever pace', () => {
    for (const push of [1, 0.5, 0.2]) {
      expect(called(0.58, 0, push), `push ${push}`).toBe(true);
      expect(called(0.62, 0, push), `push ${push}`).toBe(false);
    }
  });

  it('lying down or crouched: under a quarter of the pace it means to go, and never more than 0.6 m', () => {
    // Lying, at half pace: 0.57 m/s.
    expect(called(0.55, 2, 0.5)).toBe(false);
    expect(called(0.2, 2, 0.5)).toBe(false);
    expect(called(0.1, 2, 0.5)).toBe(true);
    // Crouched, at half pace: 1.25 m/s; at full pace 2.5, a quarter of which is over 0.6.
    expect(called(0.4, 1, 0.5)).toBe(false);
    expect(called(0.25, 1, 0.5)).toBe(true);
    expect(called(0.58, 1, 1)).toBe(true);
    expect(called(0.64, 1, 1)).toBe(false);
    for (const s of [0, 1, 2] as const) expect(called(0, s, 0.5), `held, stance ${s}`).toBe(true);
  });
});
