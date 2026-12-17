import { describe, expect, it } from 'vitest';
import type { GameEvent } from '@tiletrigger/shared';
import { PingBoard } from '../src/game/pings.ts';
import type { Hud } from '../src/game/hud.ts';

/**
 * HU04 (docs/audits/gpt/HUD.md): a team's ping is that team's. When the player who holds it changes team, or the enemy
 * it follows becomes their ally, it goes from both the view and the minimap at once (not when it times out 4 s later).
 * Same-team roster updates and a free-for-all player's own marks keep theirs.
 */
type Ev = Extract<GameEvent, { e: 'ping' }>;

/** A HUD whose teams the test changes (a roster update). */
function rosterHud(teams: Map<number, string | undefined>) {
  return {
    team: (slot: number) => {
      const id = teams.get(slot);
      return id ? { id, color: id === 'a' ? '#f00' : '#00f' } : undefined;
    },
    name: (s: number | null) => `P${s}`,
    say: () => {},
    size: () => ({ w: 1280, h: 720 }),
  } as unknown as Hud;
}

const enemyPing = (from: number, target: number, team: string | undefined): Ev => ({ e: 'ping', s: from, p: [0, 0, 10], t: target, k: 'enemy', ...(team ? { team } : {}) }) as Ev;
const goPing = (from: number, team: string | undefined): Ev => ({ e: 'ping', s: from, p: [5, 0, 5], k: 'go', ...(team ? { team } : {}) }) as Ev;
const poses = [0, 1, 2, 3, 4, 5].map((slot) => ({ slot, x: slot, y: 0, z: 10, alive: true }));
const view = (me: number, hud: Hud, now: number) => ({ me, hud, eye: { x: 0, y: 1.6, z: 0 }, yaw: 0, poses, project: () => ({ x: 640, y: 360 }), now });

describe('HU04: team pings follow the roster', () => {
  it('a player who changes team drops their old team\'s pings, from the view and the minimap', () => {
    // Alternating teams, as HU01's roster: slot 0 on A, then moved to B.
    const teams = new Map<number, string | undefined>([0, 1, 2, 3, 4, 5].map((s) => [s, s % 2 ? 'b' : 'a']));
    const hud = rosterHud(teams);
    const board = new PingBoard();
    board.event(enemyPing(2, 3, 'a'), 0, hud);
    board.event(goPing(4, 'a'), 0, hud);
    const now = performance.now();
    expect(board.markers(view(0, hud, now))).toHaveLength(2);
    expect(board.blips({ me: 0, hud, now })).toHaveLength(2);
    teams.set(0, 'b');
    expect(board.blips({ me: 0, hud, now: now + 1 })).toEqual([]);
    expect(board.markers(view(0, hud, now + 1))).toEqual([]);
  });

  it('an enemy ping goes once its target is on your team', () => {
    const teams = new Map<number, string | undefined>([0, 1, 2, 3, 4, 5].map((s) => [s, s % 2 ? 'b' : 'a']));
    const hud = rosterHud(teams);
    const board = new PingBoard();
    board.event(enemyPing(2, 3, 'a'), 0, hud);
    board.event(goPing(4, 'a'), 0, hud);
    teams.set(3, 'a');
    const now = performance.now();
    // The Go ping stays: only the call on a player now on your side goes.
    expect(board.blips({ me: 0, hud, now }).map((b) => b.color)).toEqual(['#4ad6ff']);
    expect(board.markers(view(0, hud, now)).map((m) => m.label.split(' · ')[0])).toEqual(['Go']);
  });

  it('a roster update that leaves your team as it was keeps its pings', () => {
    const teams = new Map<number, string | undefined>([0, 1, 2, 3, 4, 5].map((s) => [s, s % 2 ? 'b' : 'a']));
    const hud = rosterHud(teams);
    const board = new PingBoard();
    board.event(enemyPing(2, 3, 'a'), 0, hud);
    teams.set(5, 'a'); // someone else moves to your team
    const now = performance.now();
    expect(board.blips({ me: 0, hud, now })).toHaveLength(1);
    expect(board.markers(view(0, hud, now))).toHaveLength(1);
  });

  it('a free-for-all player\'s own marks stay (no team to leave)', () => {
    const hud = rosterHud(new Map());
    const board = new PingBoard();
    board.event(enemyPing(0, 3, undefined), 0, hud);
    board.event(goPing(1, undefined), 0, hud); // someone else's: not kept
    const now = performance.now();
    expect(board.blips({ me: 0, hud, now })).toHaveLength(1);
    expect(board.markers(view(0, hud, now))).toHaveLength(1);
  });

  it('the minimap drops a ping when it times out, as the view does', () => {
    const teams = new Map<number, string | undefined>([[0, 'a'], [2, 'a'], [3, 'b']]);
    const hud = rosterHud(teams);
    const board = new PingBoard();
    board.event(enemyPing(2, 3, 'a'), 0, hud);
    const now = performance.now();
    expect(board.blips({ me: 0, hud, now: now + 3990 })).toHaveLength(1);
    expect(board.blips({ me: 0, hud, now: now + 4010 })).toEqual([]);
  });
});
