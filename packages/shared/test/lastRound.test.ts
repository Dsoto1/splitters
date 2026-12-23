import { beforeAll, describe, expect, it } from 'vitest';
import { BOMB_PLANTED, BUTTON_USE, DEFAULT_RULES, DEFAULT_TEAMS, TICK_RATE, initPhysics, type Faction, type GameEvent, type MapDocument } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { BOMB_DEFUSE_SECONDS, BOMB_FUSE_SECONDS, BOMB_PLANT_SECONDS, BOMB_ROUND_SECONDS } from '../src/sim/modes/bomb.ts';
import { HOSTAGE_ROUND_SECONDS } from '../src/sim/modes/hostage.ts';
import { LAST_ROUND_TEXT } from '../src/sim/modes/roundStart.ts';
import { makeMap } from './helpers.ts';

/**
 * Owner, 2026-12-23: "let the last Bomb or Hostage round finish". The match clock running out mid-round doesn't cut the
 * round off: it plays to its own end, then the match ends on the rounds won (docs/GAME_MODES.md, "The last round").
 */
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const [A, B] = DEFAULT_TEAMS as [Faction, Faction];
type Mode = 'core.bomb' | 'core.hostage' | 'core.elim';
/** The match's time limit in these tests (s): well inside a round's own clock. */
const LIMIT = 10;

/** Three rooms in a row (x 0..16): team A spawns in the west room, B in the east; a bomb site, or a hostage and a rescue zone. */
function sidedMap(mode: Mode): MapDocument {
  const map = makeMap(
    [
      { id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 },
      { id: 'room_m', tile: 'core.room', x: 1, y: 0, z: 0, rotation: 0 },
      { id: 'room_b', tile: 'core.room', x: 2, y: 0, z: 0, rotation: 0 },
    ],
    [[-2, 0, -2], [-2, 0, 2], [18, 0, -2], [18, 0, 2]],
  );
  map.metadata.supportedModes = [mode];
  map.entities.forEach((e, i) => {
    if (e.kind === 'spawn') e.faction = i < 2 ? A.id : B.id;
  });
  if (mode === 'core.bomb') map.entities.push({ id: 'site_a', kind: 'bombsite', position: [8, 0, 0], label: 'A', radius: 3 } as MapDocument['entities'][number]);
  if (mode === 'core.hostage') {
    map.entities.push({ id: 'hostage_1', kind: 'hostage', position: [12, 0, 0], yaw: 0 } as MapDocument['entities'][number]);
    map.entities.push({ id: 'rescue_1', kind: 'rescue', position: [0, 0, 0], radius: 2 } as MapDocument['entities'][number]);
  }
  return map;
}

/** A 1 v 1 match, first to 4 rounds: `a` on team A (attacks first), `b` on team B. `resumed`: carried on by a new host. */
function setup(mode: Mode, timeLimitSeconds = LIMIT, resumed?: { timeLeft: number; wins: [number, number] }) {
  const match = new Match(sidedMap(mode), { ...DEFAULT_RULES[mode], scoreLimit: 4, timeLimitSeconds, teamSizes: [1, 1] });
  const p = match.addHuman('p')!;
  const q = match.addHuman('q')!;
  const a = p.faction === A.id ? p : q;
  const b = a === p ? q : p;
  if (resumed) match.resume('playing', resumed.timeLeft, [[A.id, resumed.wins[0]], [B.id, resumed.wins[1]]]);
  const events: GameEvent[] = [];
  let seq = 0;
  const steps = (n: number) => {
    for (let i = 0; i < n; i++) events.push(...match.step());
  };
  /** One press of Use (E), standing where they are. */
  const use = (c: Combatant) => match.queueInputs(c.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: BUTTON_USE }]);
  const put = (c: Combatant, x: number) => (c.move = { pos: { x, y: 0, z: 0 }, velY: 0, grounded: true });
  const kill = (c: Combatant) => (match as unknown as { kill(v: Combatant, k: Combatant | null, w: string): void }).kill(c, null, 'core.knife');
  const said = () => events.filter((e) => e.e === 'msg' && e.text === LAST_ROUND_TEXT).length;
  const starts = () => events.filter((e) => e.e === 'elim' && e.a === 'start').length;
  const wins = () => events.filter((e) => e.e === 'elim' && e.a === 'win').length;
  const winner = () => events.flatMap((e) => (e.e === 'round_end' ? [e.team] : []));
  const scores = () => [match.teamScores().get(A.id), match.teamScores().get(B.id)];
  return { match, a, b, steps, use, put, kill, said, starts, wins, winner, scores };
}

const secs = (n: number) => Math.round(n * TICK_RATE);

describe('Bomb and Hostage Rescue: the last round finishes when the match clock runs out', () => {
  for (const mode of ['core.bomb', 'core.hostage'] as const) {
    it(`${mode}: time up mid-round plays on, is said once, and the match ends on the tick the round is won, that round counted`, () => {
      const m = setup(mode);
      m.steps(secs(LIMIT + 20));
      expect(m.match.phase).toBe('playing');
      expect(m.match.timeLeftSeconds()).toBe(0);
      expect(m.said()).toBe(1);
      m.kill(m.b);
      m.steps(1);
      expect(m.match.phase).toBe('intermission');
      expect(m.scores()).toEqual([1, 0]);
      expect(m.winner()).toEqual([A.id]);
      m.steps(secs(1));
      expect(m.starts()).toBe(0);
    });

    it(`${mode}: the round's own clock still ends it (the defenders win)`, () => {
      const m = setup(mode);
      const own = mode === 'core.bomb' ? BOMB_ROUND_SECONDS : HOSTAGE_ROUND_SECONDS;
      m.steps(secs(own - 1));
      expect(m.match.phase).toBe('playing');
      m.steps(secs(1.5));
      expect(m.match.phase).toBe('intermission');
      expect(m.scores()).toEqual([0, 1]);
      expect(m.winner()).toEqual([B.id]);
    });

    it(`${mode}: time up in the break ends the match then: no new round`, () => {
      const m = setup(mode);
      m.steps(secs(LIMIT - 2));
      m.kill(m.b);
      m.steps(secs(1));
      expect(m.match.phase).toBe('playing');
      m.steps(secs(1) + 1);
      expect(m.match.phase).toBe('intermission');
      expect(m.starts()).toBe(0);
      expect(m.said()).toBe(0);
      expect(m.winner()).toEqual([A.id]);
    });

    it(`${mode}: time up on the very tick the next round would start ends the match too`, () => {
      const m = setup(mode);
      // Won so that the 4 s break and the match clock run out together.
      let guard = 0;
      while (m.match.timeLeftSeconds() > 4 && guard++ < secs(LIMIT)) m.steps(1);
      m.kill(m.b);
      m.steps(secs(5));
      expect(m.match.phase).toBe('intermission');
      expect(m.said()).toBe(0);
      expect(m.scores()).toEqual([1, 0]);
    });

    it(`${mode}: the last round can level the match: a draw`, () => {
      // 3-2: round 6, the sides swapped, team B attacks. B wins it.
      const m = setup(mode, 600, { timeLeft: 3, wins: [3, 2] });
      m.steps(secs(8));
      expect(m.match.phase).toBe('playing');
      m.kill(m.a);
      m.steps(1);
      expect(m.match.phase).toBe('intermission');
      expect(m.scores()).toEqual([3, 3]);
      expect(m.winner()).toEqual([null]);
    });

    it(`${mode}: a side with nobody left ends it at once, on the rounds won`, () => {
      const m = setup(mode, 600, { timeLeft: 3, wins: [1, 2] });
      m.steps(secs(8));
      expect(m.match.phase).toBe('playing');
      m.match.remove(m.a.slot);
      m.steps(2);
      expect(m.match.phase).toBe('intermission');
      expect(m.scores()).toEqual([1, 2]);
      expect(m.winner()).toEqual([B.id]);
    });

    it(`${mode}: a new host in the last round (0 s left) plays one more round, and no further`, () => {
      const m = setup(mode, 600, { timeLeft: 0, wins: [1, 1] });
      m.steps(secs(10));
      expect(m.match.phase).toBe('playing');
      expect(m.said()).toBe(1);
      m.kill(m.b);
      m.steps(1);
      expect(m.match.phase).toBe('intermission');
      expect(m.scores()).toEqual([2, 1]);
      expect(m.wins()).toBe(1);
    });

    it(`${mode}: without a time limit nothing changes`, () => {
      const m = setup(mode, 0);
      m.steps(secs(LIMIT + 5));
      m.kill(m.b);
      m.steps(secs(6));
      expect(m.match.phase).toBe('playing');
      expect(m.starts()).toBe(1);
      expect(m.said()).toBe(0);
    });
  }

  for (const end of ['blows', 'is defused'] as const) {
    it(`Bomb: planted as time runs out, it still ${end}`, () => {
      const m = setup('core.bomb');
      m.put(m.a, 8);
      m.steps(2);
      m.use(m.a);
      m.steps(secs(BOMB_PLANT_SECONDS) + 5);
      expect(m.match.snapshot([]).md?.bm?.[0]).toBe(BOMB_PLANTED);
      m.steps(secs(LIMIT));
      expect(m.match.phase).toBe('playing');
      if (end === 'is defused') {
        m.put(m.b, 8.5);
        m.steps(1);
        m.use(m.b);
        m.steps(secs(BOMB_DEFUSE_SECONDS) + 5);
      } else {
        // The rest of the fuse, and no further (the next match follows the intermission).
        m.steps(secs(BOMB_FUSE_SECONDS - LIMIT - 1));
        expect(m.match.phase).toBe('playing');
        m.steps(secs(1.5));
      }
      expect(m.match.phase).toBe('intermission');
      expect(m.winner()).toEqual([end === 'blows' ? A.id : B.id]);
      expect(m.wins()).toBe(1);
    });
  }

  it('Elimination still ends on the match clock', () => {
    const m = setup('core.elim');
    m.steps(secs(LIMIT + 1));
    expect(m.match.phase).toBe('intermission');
  });
});
