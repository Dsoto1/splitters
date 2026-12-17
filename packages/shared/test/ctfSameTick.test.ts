import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_CTF_RULES, DEFAULT_TEAMS, TICK_RATE, initPhysics, type Faction, type GameEvent, type MapDocument } from '../src/index.ts';
import { CtfMode, Match, initNavigation, type Combatant } from '../src/match.ts';
import { FLAG_CARRIED, FLAG_DROPPED, FLAG_HOME } from '../src/protocol.ts';
import { makeMap } from './helpers.ts';

/**
 * CTF, same-tick touches at a deadline (GPT audit, docs/audits/gpt/MATCH-ENDINGS.md ME02; owner's rule, 2026-12-15):
 * in a tick, flag returns and thefts happen before any capture is checked, then the clock and the tie-break. So the
 * slot order never decides: a teammate returning your flag as you reach base lets the capture count; an opponent
 * taking your flag from its base as you arrive stops it. Mirrored: either team carrying, carrier in either slot.
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const [E, T] = DEFAULT_TEAMS as [Faction, Faction];

/** Three rooms in a row: Embers' flag at (-1, 0, 0), Tide's at (17, 0, 0). */
function rooms(): MapDocument {
  const map = makeMap(
    [
      { id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 },
      { id: 'room_m', tile: 'core.room', x: 1, y: 0, z: 0, rotation: 0 },
      { id: 'room_b', tile: 'core.room', x: 2, y: 0, z: 0, rotation: 0 },
    ],
    [[-2, 0, -2], [-2, 0, 2], [18, 0, -2], [18, 0, 2]],
  );
  map.metadata.supportedModes = ['core.ctf'];
  map.entities.forEach((e, i) => {
    if (e.kind === 'spawn') e.faction = i < 2 ? E.id : T.id;
  });
  map.entities.push({ id: 'flag_a', kind: 'flag', position: [-1, 0, 0], yaw: 0, team: E.id }, { id: 'flag_b', kind: 'flag', position: [17, 0, 0], yaw: 0, team: T.id });
  return map;
}
const BASE: Record<string, number> = { [E.id]: -1, [T.id]: 17 };

const place = (c: Combatant, x: number, z = 0) => {
  c.move = { pos: { x, y: 0, z }, velY: 0, grounded: true };
};
const run = (m: Match, n: number): GameEvent[] => {
  const out: GameEvent[] = [];
  for (let i = 0; i < n; i++) out.push(...m.step());
  return out;
};
const roundEnds = (ev: GameEvent[]) => ev.filter((e): e is Extract<GameEvent, { e: 'round_end' }> => e.e === 'round_end');
type Inner = { kill(v: Combatant, k: Combatant | null, w: string): void; phaseEndTick: number };
const inner = (m: Match) => m as unknown as Inner;

/**
 * Four people, slots 0-3 Embers, Tide, Embers, Tide. `side` carries; their carrier sits in the side's first slot
 * (`carrierFirst`) or its second, and the other player of each role (their teammate; the opponent challenging) in the
 * slot that comes before or after the carrier accordingly.
 */
function setup(side: Faction, carrierFirst: boolean) {
  const m = new Match(rooms(), { ...DEFAULT_CTF_RULES, timeLimitSeconds: 900 }, 5);
  const p = [E, T, E, T].map((t, i) => m.addHuman(`P${i}`, undefined, t.id)!);
  const other = side === E ? T : E;
  const mine = p.filter((c) => c.faction === side.id);
  const theirs = p.filter((c) => c.faction === other.id);
  // Carrier first in slot order: the carrier in its side's lower slot, the others after it; else the reverse.
  const carrier = carrierFirst ? mine[0]! : mine[1]!;
  const mate = carrierFirst ? mine[1]! : mine[0]!;
  const opp = carrierFirst ? theirs.find((c) => c.slot > carrier.slot)! : theirs.find((c) => c.slot < carrier.slot)!;
  const spare = theirs.find((c) => c !== opp)!;
  if (carrierFirst) expect(carrier.slot).toBeLessThan(Math.min(mate.slot, opp.slot));
  else expect(carrier.slot).toBeGreaterThan(Math.max(mate.slot, opp.slot));
  // Everyone in the middle room, apart, away from both flags.
  p.forEach((c, i) => place(c, 6 + i, 3));
  run(m, 2);
  const ctf = m.mode as unknown as CtfMode;
  // The carrier takes the enemy flag at its base.
  place(carrier, BASE[other.id]!, 0);
  run(m, 1);
  expect(ctf.carried(carrier)?.team).toBe(other.id);
  place(carrier, 8, -3);
  return { m, ctf, side, other, carrier, mate, opp, spare };
}

describe('ME02: same-tick returns and thefts come before captures', () => {
  for (const carrying of [E, T]) {
    for (const carrierFirst of [true, false]) {
      const label = `${carrying.name} carrying, carrier ${carrierFirst ? 'first' : 'last'} in slot order`;

      it(`regulation's last tick, trailing 0-1: the teammate returns the dropped flag as the carrier reaches base: 1-1, overtime (${label})`, () => {
        const { m, ctf, side, other, carrier, mate, opp } = setup(carrying, carrierFirst);
        ctf.captures.set(other.id, 1);
        // The opponent takes our flag, then dies with it at (8, 0, 0): it lies there.
        place(opp, BASE[side.id]!, 0);
        run(m, 1);
        expect(ctf.carried(opp)?.team).toBe(side.id);
        place(opp, 8, 0);
        run(m, 1);
        inner(m).kill(opp, null, 'core.fire');
        run(m, 1);
        expect(ctf.flagOf(side.id)!.state).toBe(FLAG_DROPPED);
        // The deadline: the carrier at home base, the teammate at the dropped flag, in the same tick.
        inner(m).phaseEndTick = m.tick + 1;
        place(carrier, BASE[side.id]! + (side === E ? 0.4 : -0.4), 0);
        place(mate, 8, 0);
        const ev = run(m, 1);
        expect(ev).toContainEqual(expect.objectContaining({ e: 'flag', a: 'return', team: side.id, s: mate.slot }));
        expect(ev).toContainEqual(expect.objectContaining({ e: 'flag', a: 'capture', s: carrier.slot }));
        expect([ctf.captures.get(side.id), ctf.captures.get(other.id)]).toEqual([1, 1]);
        expect(roundEnds(ev)).toHaveLength(0);
        expect(ctf.overtimeEnd).not.toBeNull();
      });

      it(`overtime's last tick, 0-0: an opponent takes our flag from its base as the carrier arrives: no capture, the opponent wins on flag time (${label})`, () => {
        const { m, ctf, side, other, carrier, opp } = setup(carrying, carrierFirst);
        // Regulation runs out level: overtime.
        inner(m).phaseEndTick = m.tick + 1;
        run(m, 1);
        expect(ctf.overtimeEnd).not.toBeNull();
        ctf.carryTicks.set(other.id, 2 * TICK_RATE);
        ctf.carryTicks.set(side.id, 10);
        ctf.overtimeEnd = m.tick + 1;
        place(carrier, BASE[side.id]! + (side === E ? 0.4 : -0.4), 0);
        place(opp, BASE[side.id]! + (side === E ? -0.4 : 0.4), 0);
        const ev = run(m, 1);
        expect(ev).toContainEqual(expect.objectContaining({ e: 'flag', a: 'take', team: side.id, s: opp.slot }));
        expect(ev.some((e) => e.e === 'flag' && e.a === 'capture')).toBe(false);
        expect(roundEnds(ev)).toEqual([expect.objectContaining({ team: other.id, why: 'flag' })]);
      });
    }
  }

  describe('controls (unchanged by the rule)', () => {
    it('an automatic return due that tick lets the capture count; one due a tick later does not', () => {
      for (const late of [0, 1]) {
        const { m, ctf, side, other, carrier, opp } = setup(E, true);
        ctf.captures.set(other.id, 1);
        place(opp, BASE[side.id]!, 0);
        run(m, 1);
        place(opp, 8, 0);
        run(m, 1);
        inner(m).kill(opp, null, 'core.fire');
        place(opp, 12, 3);
        run(m, 1);
        const flag = ctf.flagOf(side.id)!;
        inner(m).phaseEndTick = m.tick + 1;
        flag.returnAt = m.tick + 1 + late;
        place(carrier, BASE[side.id]! + 0.4, 0);
        const ev = run(m, 1);
        if (!late) {
          expect([ctf.captures.get(side.id), ctf.captures.get(other.id)]).toEqual([1, 1]);
          expect(roundEnds(ev)).toHaveLength(0);
        } else {
          expect(flag.state).toBe(FLAG_DROPPED);
          expect(roundEnds(ev)).toEqual([expect.objectContaining({ team: other.id })]);
        }
      }
    });

    it('with nobody challenging, the capture on overtime’s last tick wins', () => {
      for (const carrierFirst of [true, false]) {
        const { m, ctf, side, other, carrier } = setup(T, carrierFirst);
        inner(m).phaseEndTick = m.tick + 1;
        run(m, 1);
        ctf.carryTicks.set(other.id, 2 * TICK_RATE);
        ctf.overtimeEnd = m.tick + 1;
        place(carrier, BASE[side.id]! - 0.4, 0);
        expect(ctf.flagOf(side.id)!.state).toBe(FLAG_HOME);
        expect(roundEnds(run(m, 1))).toEqual([expect.objectContaining({ team: side.id })]);
      }
    });

    it('a theft a tick earlier stops the capture', () => {
      const { m, ctf, side, other, carrier, opp } = setup(E, true);
      inner(m).phaseEndTick = m.tick + 1;
      run(m, 1);
      ctf.carryTicks.set(other.id, 2 * TICK_RATE);
      place(opp, BASE[side.id]! - 0.4, 0);
      run(m, 1);
      expect(ctf.flagOf(side.id)!.state).toBe(FLAG_CARRIED);
      ctf.overtimeEnd = m.tick + 1;
      place(carrier, BASE[side.id]! + 0.4, 0);
      const ev = run(m, 1);
      expect(ev.some((e) => e.e === 'flag' && e.a === 'capture')).toBe(false);
      expect(roundEnds(ev)).toEqual([expect.objectContaining({ team: other.id, why: 'flag' })]);
    });
  });
});
