/**
 * Long melee weapons in first person (game/meleeView.ts; owner, 2026-11-22: the Katana, Scimitar, Baseball Bat and
 * Battle Axe showed only the blade, the hands below the frame). Every long melee weapon's hand points land inside
 * the view at rest, for any length it could measure (a blade's and a polearm's); the swing and the draw end where they
 * started. The hands drawn on them are checked in the browser (e2e `characters2`, `__grips.handsOnScreen`).
 */
import { describe, expect, it } from 'vitest';
import { CORE_WEAPONS, type WeaponDefinition } from '@tiletrigger/shared';
import { DEFAULT_FOV } from '../src/game/view.ts';
import { POLE_REACH, edgeAlongY, firstPersonHold, gunFirst, isLongMelee, isPolearm, meleePlacement, placedPoint, swingSeconds } from '../src/game/meleeView.ts';

const all = Object.values(CORE_WEAPONS) as WeaponDefinition[];
const long = all.filter((d) => isLongMelee(d));
/** On screen at 16:9 with the game's field of view (vertical): normalised device coordinates. */
const ndc = ([x, y, z]: [number, number, number]) => {
  const t = Math.tan(DEFAULT_FOV / 2);
  return { x: x / z / (t * (16 / 9)), y: y / z / t, z };
};

describe('long melee weapons in first person', () => {
  it('are the long blades, the bat, the axe and the spear (by their grip), not the knife or the tools', () => {
    const ids = long.map((d) => d.id).sort();
    for (const id of ['core.katana', 'core.scimitar', 'core.baseball_bat', 'core.battle_axe', 'core.spear']) expect(ids).toContain(id);
    for (const id of ['core.knife', 'core.builder', 'core.space_shield', 'core.medkit', 'core.rifle']) expect(ids).not.toContain(id);
  });

  it('keep the third-person grip; blades, bats and axes one-handed in first person, a polearm and a gun-first weapon two-handed', () => {
    for (const d of long) {
      const fp = firstPersonHold(d, 0.5);
      expect(fp.grip).toEqual(d.view.hold.grip);
      // (Owner, 2026-11-30, "Melee weapons held like guns": one-handed blades and axes, not both hands on it.)
      if (gunFirst(d)) {
        expect(fp.style).toBe('long');
        expect(fp.support![2]).toBeGreaterThan(d.view.hold.grip[2]);
      } else expect(fp.support).toBeUndefined();
      // A polearm: the support hand ahead of the grip along the shaft.
      const pole = firstPersonHold(d, d.view.hold.grip[2] + POLE_REACH + 0.5);
      expect(pole.style).toBe('long');
      expect(pole.support![2]).toBeGreaterThan(d.view.hold.grip[2]);
    }
    const knife = CORE_WEAPONS['core.knife']!;
    expect(firstPersonHold(knife)).toBe(knife.view.hold);
  });

  it('show both hand points inside the view at rest, whatever their length', () => {
    for (const d of long) {
      for (const reach of [0.4, 0.6, 0.9, 1.5, 2]) {
        const tipZ = d.view.hold.grip[2] + reach;
        const p = meleePlacement(d, { tipZ });
        const hold = firstPersonHold(d, tipZ);
        for (const point of [hold.grip, ...(hold.support ? [hold.support] : [])]) {
          const s = ndc(placedPoint(p, point));
          expect(s.z, `${d.id} ${reach}`).toBeGreaterThan(0.2);
          expect(Math.abs(s.x), `${d.id} ${reach} x`).toBeLessThan(0.8);
          // (A blade's hand at the bottom edge of the view, barely shown: owner's reference, 2026-12-03.)
          expect(s.y, `${d.id} ${reach} y`).toBeGreaterThan(-0.9);
          expect(s.y, `${d.id} ${reach} y`).toBeLessThan(0);
        }
        // The grip sits in the lower right (the middle of the view clear for the crosshair).
        const g = ndc(placedPoint(p, hold.grip));
        expect(g.x).toBeGreaterThan(0.15);
        const tip = placedPoint(p, [0, 0, tipZ]);
        const grip = placedPoint(p, hold.grip);
        if (isPolearm(d, tipZ)) expect(tip[2] - grip[2]).toBeGreaterThan(reach * 0.9);
        else expect(tip[1] - grip[1]).toBeGreaterThan(reach * 0.5);
      }
    }
  });

  it('hold a one-handed blade upright in the right hand (owner, 2026-12-03: "upright", not pointed out like a poke)', () => {
    for (const d of long.filter((x) => !gunFirst(x))) {
      const tipZ = d.view.hold.grip[2] + 0.7;
      const p = meleePlacement(d, { tipZ });
      const grip = placedPoint(p, d.view.hold.grip);
      const tip = placedPoint(p, [0, 0, tipZ]);
      const along = [tip[0] - grip[0], tip[1] - grip[1], tip[2] - grip[2]].map((v) => v / 0.7);
      // Nearly upright: more than 70 degrees above level, leaning a little in toward the middle, barely away.
      expect(Math.asin(along[1]!), d.id).toBeGreaterThan(1.2);
      expect(along[0]!, d.id).toBeLessThan(0);
      expect(Math.abs(along[2]!), d.id).toBeLessThan(0.2);
      // The hand low at the right, the top of the blade high in the view, both right of the middle.
      const g = ndc(grip);
      const t = ndc(tip);
      expect(g.x).toBeGreaterThan(0.3);
      expect(g.y).toBeLessThan(-0.7);
      expect(t.y).toBeGreaterThan(0.3);
      expect(t.x).toBeGreaterThan(0.1);
      // A model with its edge along y is turned a quarter about its length: the same upright line.
      const q = meleePlacement(d, { tipZ, edgeY: true });
      const tq = placedPoint(q, [0, 0, tipZ]);
      for (let i = 0; i < 3; i++) expect(tq[i]).toBeCloseTo(tip[i]!, 6);
      expect(Math.abs(q.roll - p.roll) + Math.abs(q.yaw - p.yaw) + Math.abs(q.pitch - p.pitch)).toBeGreaterThan(0.5);
    }
    expect(edgeAlongY({ x: 0.04, y: 0.12 })).toBe(true);
    expect(edgeAlongY({ x: 0.12, y: 0.04 })).toBe(false);
  });

  it('hold the Spear low with both hands, the shaft forward and a little up, its head ahead in view', () => {
    const spear = CORE_WEAPONS['core.spear']!;
    const tipZ = spear.view.hold.grip[2] + 1.4;
    const p = meleePlacement(spear, { tipZ });
    const hold = firstPersonHold(spear, tipZ);
    const rear = ndc(placedPoint(p, hold.grip));
    const front = ndc(placedPoint(p, hold.support!));
    const head = ndc(placedPoint(p, [0, 0, tipZ]));
    expect(rear.x).toBeGreaterThan(front.x);
    expect(rear.y).toBeLessThan(front.y);
    expect(front.z - rear.z).toBeGreaterThan(0.25);
    for (const s of [rear, front, head]) {
      expect(Math.abs(s.x)).toBeLessThan(0.8);
      expect(Math.abs(s.y)).toBeLessThan(0.9);
    }
    expect(head.y).toBeGreaterThan(front.y);
  });

  it('swing from rest and back, and draw up from below', () => {
    for (const d of long) {
      const rest = meleePlacement(d, { tipZ: 0.5 });
      expect(meleePlacement(d, { tipZ: 0.5, swing: 0 })).toEqual(rest);
      const end = meleePlacement(d, { tipZ: 0.5, swing: 1 });
      for (const k of ['x', 'y', 'z', 'pitch', 'yaw', 'roll'] as const) expect(end[k]).toBeCloseTo(rest[k], 9);
      // Mid-swing the weapon has moved well away from rest.
      const mid = meleePlacement(d, { tipZ: 0.5, swing: 0.45 });
      expect(Math.abs(mid.yaw - rest.yaw) + Math.abs(mid.pitch - rest.pitch)).toBeGreaterThan(0.5);
      // Just switched to: the grip starts lower than at rest.
      const drawn = meleePlacement(d, { tipZ: 0.5, raise: 1 });
      expect(placedPoint(drawn, d.view.hold.grip)[1]).toBeLessThan(placedPoint(rest, d.view.hold.grip)[1] - 0.2);
      expect(swingSeconds(d)).toBeGreaterThan(0.2);
      expect(swingSeconds(d)).toBeLessThanOrEqual(0.5);
    }
  });

  it('come level to the aim when the barrel goes off (the Battle Axe)', () => {
    const axe = CORE_WEAPONS['core.battle_axe']!;
    const p = meleePlacement(axe, { tipZ: 0.4, level: 1 });
    expect(p.pitch).toBeCloseTo(0, 9);
    expect(p.yaw).toBeCloseTo(0, 9);
    expect(p.roll).toBeCloseTo(0, 9);
  });

  it('hold the Battle Axe two-handed (owner, 2026-12-03: by its end alone it read as a stick), the head shown above the hands; the swing comes back there', () => {
    const axe = CORE_WEAPONS['core.battle_axe']!;
    expect(gunFirst(axe)).toBe(true);
    expect(long.filter((d) => gunFirst(d)).map((d) => d.id)).toEqual(['core.battle_axe']);
    const tipZ = 0.4;
    const rest = meleePlacement(axe, { tipZ });
    const hold = firstPersonHold(axe, tipZ, -0.4);
    expect(hold.style).toBe('long');
    expect(hold.support![2]).toBeGreaterThan(hold.grip[2]);
    const right = ndc(placedPoint(rest, hold.grip));
    const left = ndc(placedPoint(rest, hold.support!));
    const head = ndc(placedPoint(rest, [0, 0, tipZ]));
    expect(left.y).toBeGreaterThan(right.y);
    expect(head.y).toBeGreaterThan(left.y + 0.3);
    expect(head.y).toBeLessThan(0.9);
    expect(head.x).toBeGreaterThan(0.05);
    // (The edge-along-y turn is a blade's only.)
    expect(meleePlacement(axe, { tipZ, edgeY: true })).toEqual(rest);
    const end = meleePlacement(axe, { tipZ, swing: 1 });
    expect(end.pitch).toBeCloseTo(rest.pitch, 6);
    expect(end.y).toBeCloseTo(rest.y, 6);
    expect(Math.abs(meleePlacement(axe, { tipZ, swing: 0.5 }).pitch - rest.pitch)).toBeGreaterThan(0.5);
  });
});
