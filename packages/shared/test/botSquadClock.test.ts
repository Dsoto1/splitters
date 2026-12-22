// Bot review 2026-12-11, fix 2: squad members follow their leader on clocks of their own (docs/bots/2026-12-11-review.md).
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, initPhysics, loadMap, rulesForMode, type Vec3 } from '../src/index.ts';
import { BotBrain, Match, initNavigation } from '../src/match.ts';
import type { ClusterView } from '../src/bots/director.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const at = (x: number, z: number): Vec3 => ({ x, y: 0, z });
const cluster = (leaderPos: Vec3): ClusterView => ({ id: 1, leader: 0, leaderPos, goal: null, via: null, size: 4, leaderBusy: false, lagging: false, spacing: 3, route: null });
const view = (tick: number, me: Vec3, leader: Vec3 | null) => ({ tick, self: { slot: 1, pos: me, alive: true }, allies: leader ? [{ slot: 0, pos: leader, alive: true }] : [] }) as Any;

describe('squad members read their leader on their own clocks (fix 2)', () => {
  it('a member reads the leader about once a second, at times of its own, not on the director’s tick', () => {
    const reads: number[][] = [];
    for (let slot = 1; slot <= 6; slot++) {
      const b = new BotBrain(slot, CORE_BOT_PROFILES[slot % 4]!, BOT_DIFFICULTIES.normal, 42) as Any;
      const mine: number[] = [];
      let last: Vec3 | null = null;
      // The leader runs 9 m a second with the member 10 m behind: every read is a new spot (more than FOLLOW_MOVED + 15 % of 10 m).
      for (let t = 0; t < TICK_RATE * 20; t++) {
        const lead = at(10 + (t / TICK_RATE) * 9, 0);
        const p = b.followLeader(view(t, at(lead.x - 10, 0), lead), cluster(at(0, 0)));
        if (p !== last) mine.push(t);
        last = p;
      }
      reads.push(mine);
    }
    for (const r of reads) {
      // About once a second (between 2/3 and 4/3 s apart).
      const gaps = r.slice(1).map((t, i) => t - r[i]!);
      expect(Math.min(...gaps)).toBeGreaterThanOrEqual(Math.floor((TICK_RATE * 2) / 3) - 1);
      expect(Math.max(...gaps)).toBeLessThanOrEqual(Math.ceil((TICK_RATE * 4) / 3) + 1);
      expect(r.length).toBeGreaterThan(14);
    }
    // Not in step: after the first second, where in the second each member reads is spread out.
    const phases = new Set(reads.flatMap((r) => r.filter((t) => t > TICK_RATE).map((t) => Math.floor((t % TICK_RATE) / 6))));
    expect(phases.size).toBeGreaterThanOrEqual(8);
    // Members don't read on the same tick (a few may by chance; not most).
    const byTick = new Map<number, number>();
    for (const r of reads) for (const t of r) if (t > 0) byTick.set(t, (byTick.get(t) ?? 0) + 1);
    expect(Math.max(...byTick.values())).toBeLessThanOrEqual(3);
  });

  it('keeps its read until the leader has moved enough, more the further it is behind', () => {
    const b = new BotBrain(2, CORE_BOT_PROFILES[1]!, BOT_DIFFICULTIES.normal, 7) as Any;
    // 10 m behind: the leader moving 6 m (more than 3 + 1.5) is a new spot to go to.
    const first = b.followLeader(view(0, at(0, 0), at(10, 0)), cluster(at(10, 0)));
    const near = b.followLeader(view(TICK_RATE * 2, at(6, 0), at(16, 0)), cluster(at(10, 0)));
    expect(near).not.toBe(first);
    expect(near.x).toBeCloseTo(16);
    // 60-odd m behind: the same 6 m (under 3 + 15 % of 66) is not.
    const c = new BotBrain(3, CORE_BOT_PROFILES[1]!, BOT_DIFFICULTIES.normal, 7) as Any;
    const far0 = c.followLeader(view(0, at(0, 0), at(60, 0)), cluster(at(60, 0)));
    const far1 = c.followLeader(view(TICK_RATE * 2, at(0, 0), at(66, 0)), cluster(at(60, 0)));
    expect(far1).toBe(far0);
    // ...but 15 m is.
    expect(c.followLeader(view(TICK_RATE * 4, at(0, 0), at(75, 0)), cluster(at(60, 0))).x).toBeCloseTo(75);
    // No view of the leader (it isn't in the allies): the director's last update.
    const d = new BotBrain(4, CORE_BOT_PROFILES[1]!, BOT_DIFFICULTIES.normal, 7) as Any;
    expect(d.followLeader(view(0, at(0, 0), null), cluster(at(20, 5))).z).toBe(5);
  });

  it('in a big match, regroup re-routes no longer bunch on the director’s tick', () => {
    const r = loadMap(readFileSync(new URL('../../../maps/st_johns.json', import.meta.url), 'utf8'));
    if (!r.ok) throw new Error('st_johns failed to load');
    const m = r.map;
    const match = new Match(m, { ...rulesForMode(m, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0, teamSizes: [10, 10] }, 42);
    for (let i = 0; i < 20; i++) match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % 4]!, BOT_DIFFICULTIES.normal, true);
    const teams = (match as Any).teams as { id: string }[];
    const searches = new Map<number, number>();
    const refresh: number[] = [];
    const periods = new Set<number>();
    // Three minutes: one gives only 10 to 55 re-routes, too few for a share of them (and any edit of the map plays another match).
    for (let t = 0; t < TICK_RATE * 180; t++) {
      match.step();
      const tick = match.tick;
      for (const c of match.combatants()) {
        const b = c.bot as Any;
        if (!b) continue;
        periods.add(b.refreshAfter);
        const was = searches.get(c.slot) ?? b.pathSearches;
        searches.set(c.slot, b.pathSearches);
        if (b.pathSearches === was || b.doing !== 'regroup' || !c.alive) continue;
        const i = teams.findIndex((x) => x.id === c.faction);
        const phase = (((tick + i * 29) % TICK_RATE) + TICK_RATE) % TICK_RATE;
        refresh.push(phase);
      }
    }
    match.destroy();
    // A moving goal's route is refreshed each bot on a clock of its own: half a second give or take 0.1 s, drawn per search.
    expect(Math.min(...periods)).toBeGreaterThanOrEqual(TICK_RATE / 2 - 6);
    expect(Math.max(...periods)).toBeLessThanOrEqual(TICK_RATE / 2 + 6);
    expect(periods.size).toBeGreaterThan(8);
    // (Fewer since jobs by weapon, 2026-12-11: bots carrying a sniper's rifle play recon, out of the squads.)
    // Guards the sample: the shares below mean little on a few re-routes (nine three-minute matches gave 38 to 137).
    expect(refresh.length).toBeGreaterThan(30);
    // Evenly spread, the 3 ticks from the director's would hold 5 %; before the fix 40-48 % did, and as many half a second on.
    const onTick = refresh.filter((p) => p <= 2).length / refresh.length;
    const half = refresh.filter((p) => p >= 30 && p <= 32).length / refresh.length;
    expect(onTick).toBeLessThan(0.2);
    expect(half).toBeLessThan(0.2);
  }, 120_000);
});
