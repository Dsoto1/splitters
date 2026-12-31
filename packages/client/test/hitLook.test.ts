import { describe, expect, it, vi } from 'vitest';
import { CORE_WEAPONS, FX_PROTECTED, SHIELD_ZONE, type WeaponDefinition } from '@tiletrigger/shared';
import { cuts, drawnZone } from '../src/game/hitLook.ts';
import { hitKind } from '../src/game/hitKind.ts';
import { protectedSlots } from '../src/game/hitMarks.ts';
import { GameView } from '../src/game/view.ts';

// PROTECTED-HIT (2026-12-27): a hit on somebody under spawn protection looks as one on a raised shield: the strike, no blood.
const guarded = (...slots: number[]) => (slot: number) => slots.includes(slot);
const from = { x: 0, y: 1.6, z: 0 };
const to = { x: 0, y: 1.6, z: 10 };

/** A view with nobody in it, that notes what a landing draws. */
function drawing() {
  const blood = vi.fn();
  const strike = vi.fn();
  const puff = vi.fn();
  const view = Object.create(GameView.prototype) as GameView;
  Object.assign(view, {
    physics: null, movingRagdolls: () => [], restingBodyOnRay: () => null, avatars: new Map(), seats: [{}], bloodKind: () => null, accent: () => {}, landsDrawn: 0,
    blood: { hit: blood }, impacts: { wallImpact: strike, puff },
  });
  return { view, blood, strike, puff };
}

describe('what a hit is drawn as', () => {
  it('on somebody protected: on a shield, wherever it struck; on anybody else: as the match says', () => {
    for (const zone of [0, 1, 2, SHIELD_ZONE]) expect(drawnZone(3, zone, guarded(3))).toBe(SHIELD_ZONE);
    for (const zone of [0, 1, 2]) expect(drawnZone(3, zone, guarded(4))).toBe(zone);
    expect(drawnZone(3, SHIELD_ZONE, guarded())).toBe(SHIELD_ZONE);
    expect(drawnZone(null, 0, guarded(0))).toBe(0);
  });
  it('mixed pellets: each by whom it struck, and the marker still says what got past', () => {
    const hits = [3, 3, 5, null, 5];
    const zones = [0, 1, 0, 0, SHIELD_ZONE];
    expect(hits.map((h, i) => drawnZone(h, zones[i]!, guarded(3)))).toEqual([SHIELD_ZONE, SHIELD_ZONE, 0, 0, SHIELD_ZONE]);
    expect(hitKind(hits, zones, false, guarded(3))).toBe('body');
  });
  it('split screen: the first player of the screen too, for a neighbour who shoots them', () => {
    const now = protectedSlots([{ s: 0, fx: FX_PROTECTED }, { s: 1 }]);
    expect(drawnZone(0, 0, (s) => now.has(s))).toBe(SHIELD_ZONE);
    expect(drawnZone(1, 0, (s) => now.has(s))).toBe(0);
  });
  it('a blade draws blood on a body only: not on a shield, not under protection, and a fist never', () => {
    expect(cuts({ hit: 3 }, guarded())).toBe(true);
    expect(cuts({ hit: 3 }, guarded(3))).toBe(false);
    expect(cuts({ hit: 3, bl: 1 }, guarded())).toBe(false);
    expect(cuts({ hit: 3, u: 1 }, guarded())).toBe(false);
    expect(cuts({ hit: null }, guarded())).toBe(false);
  });
});

describe('what is drawn', () => {
  const smg = CORE_WEAPONS['core.smg']!;
  const bolt = { ...smg, view: { ...smg.view, impact: 'nail' } } as WeaponDefinition;
  it('a round on a shield: the strike and no blood; on a body: blood and no strike', () => {
    for (const def of [smg, bolt]) {
      const a = drawing();
      a.view.landRound({ eye: from, to, victim: 3, zone: SHIELD_ZONE, strength: 1, def });
      expect([a.blood.mock.calls.length, a.strike.mock.calls.length], def.view.impact ?? 'round').toEqual([0, 1]);
      const b = drawing();
      b.view.landRound({ eye: from, to, victim: 3, zone: 0, strength: 1, def });
      expect([b.blood.mock.calls.length, b.strike.mock.calls.length], def.view.impact ?? 'round').toEqual([1, 0]);
    }
  });
  it("a projectile that lands: the strike in its blood's place; one that draws no blood keeps its own puff alone", () => {
    for (const look of ['nail', 'arrow', 'disc', 'blasterBolt'] as const) {
      const a = drawing();
      a.view.projectileLand({ look, from, to, victim: 3, shield: true });
      expect([a.blood.mock.calls.length, a.strike.mock.calls.length], look).toEqual([0, 1]);
      const b = drawing();
      b.view.projectileLand({ look, from, to, victim: 3 });
      expect([b.blood.mock.calls.length, b.strike.mock.calls.length], look).toEqual([1, 0]);
      expect(a.puff.mock.calls.length, look).toBe(b.puff.mock.calls.length);
    }
    const volt = drawing();
    volt.view.projectileLand({ look: 'voltBolt', from, to, victim: 3, shield: true });
    expect([volt.blood.mock.calls.length, volt.strike.mock.calls.length, volt.puff.mock.calls.length]).toEqual([0, 0, 1]);
  });
});
