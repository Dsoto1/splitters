// Bot review 2026-12-11, fix 9: hold/engage hysteresis for bots holding a place (CTF defenders)
// (docs/bots/2026-12-11-review.md; docs/bots/2026-12-11-fixes3.md).
import { describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, type Vec3 } from '../src/index.ts';
import { BOT_SWITCHES, BotBrain, type OrderGoal } from '../src/match.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const at = (x: number, z: number): Vec3 => ({ x, y: 0, z });
const defend: OrderGoal = { pos: at(0, 0), radius: 9, watch: at(80, 0) };
const attack: OrderGoal = { pos: at(60, 0), radius: 0.5, push: true };

function fighting(profile = CORE_BOT_PROFILES[3]!): Any {
  const b = new BotBrain(4, { ...profile, tags: [] }, BOT_DIFFICULTIES.normal, 42) as Any;
  b.state = 'engage';
  b.lastTargetTick = 1000;
  return b;
}

describe('hold/engage hysteresis (fix 9)', () => {
  it('a defender that loses sight of its target stays in the fight about a second, then goes back to its station', () => {
    const b = fighting();
    expect(b.keepEngaged(defend, 1000 + Math.round(TICK_RATE * 0.5))).toBe(true);
    expect(b.keepEngaged(defend, 1000 + Math.round(TICK_RATE * 1.05))).toBe(true);
    expect(b.keepEngaged(defend, 1000 + TICK_RATE * 2)).toBe(false);
    // In cover too.
    b.state = 'cover';
    expect(b.keepEngaged(defend, 1000 + TICK_RATE / 2)).toBe(true);
  });

  it('tactical bots hold the angle a little longer', () => {
    const calm = fighting({ ...CORE_BOT_PROFILES[0]!, tacticalAwareness: 0 });
    const sharp = fighting({ ...CORE_BOT_PROFILES[0]!, tacticalAwareness: 100 });
    const t = 1000 + Math.round(TICK_RATE * 1.3);
    expect(calm.keepEngaged(defend, t)).toBe(false);
    expect(sharp.keepEngaged(defend, t)).toBe(true);
  });

  it('an attacker on its way stays in the fight too; not a carrier, one with no goal, or one not fighting', () => {
    const b = fighting();
    const t = 1000 + TICK_RATE / 2;
    expect(b.keepEngaged(attack, t)).toBe(true);
    // Half as long as a defender, and not from cover (it would hold up the push).
    expect(b.keepEngaged(attack, 1000 + TICK_RATE)).toBe(false);
    expect(b.keepEngaged(defend, 1000 + TICK_RATE)).toBe(true);
    b.state = 'cover';
    expect(b.keepEngaged(attack, t)).toBe(false);
    b.state = 'engage';
    expect(b.keepEngaged({ ...attack, run: true, push: false }, t)).toBe(false);
    expect(b.keepEngaged(null, t)).toBe(false);
    b.state = 'hold';
    expect(b.keepEngaged(defend, t)).toBe(false);
  });

  it('a map\'s NPCs (slots from 1000) fight as their encounter tells them: no hysteresis', () => {
    const b = new BotBrain(1000, { ...CORE_BOT_PROFILES[3]!, tags: [] }, BOT_DIFFICULTIES.normal, 42) as Any;
    b.state = 'engage';
    b.lastTargetTick = 1000;
    expect(b.keepEngaged(defend, 1000 + TICK_RATE / 2)).toBe(false);
  });

  it('switches off for measuring (BOT_OFF=engageKeep)', () => {
    const b = fighting();
    BOT_SWITCHES.engageKeep = false;
    try {
      expect(b.keepEngaged(defend, 1000 + TICK_RATE / 2)).toBe(false);
    } finally {
      BOT_SWITCHES.engageKeep = true;
    }
  });
});
