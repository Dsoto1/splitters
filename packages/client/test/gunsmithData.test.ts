import { afterEach, describe, expect, it, vi } from 'vitest';
import { CORE_WEAPONS, GUN_ITEMS, getWeapon } from '@tiletrigger/shared';
import { ATTACHMENT_KINDS, attachmentChoices, attachmentKey } from '@tiletrigger/shared/attachments';
import { cleanPiecePicks, gunPieceKey } from '@tiletrigger/shared/gunPieces';
import { cleanOpticChoices } from '@tiletrigger/shared/opticChoice';
import { opticChoices } from '../src/game/optics.ts';
import { resetOpticPrefsCache } from '../src/opticPrefs.ts';
import { gunsmithPick, gunsmithSlots, gunsmithStats, gunsmithWeapon, hasGunsmith } from '../src/frontend/gunsmithData.ts';

/** The Gunsmith (docs/ARSENAL.md, "Gunsmith"): a gun's slots, its picks and its stats with them on. */
describe('Gunsmith data', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetOpticPrefsCache();
  });

  it('with the gun items switched on: a stock, a charm and a finish where a gun takes one, the compact scope beside the 2x, no camo to come', () => {
    vi.stubGlobal('location', { search: '?gunitems=1' });
    resetOpticPrefsCache();
    const of = (id: string) => Object.fromEntries(gunsmithSlots(getWeapon(id)).map((s) => [s.id, s.choices.map((c) => c.id)]));
    const rifle = of('core.rifle');
    expect(Object.keys(rifle).slice(-2)).toEqual(['stock', 'finish']);
    expect(rifle.stock).toEqual(['', 'lightstock', 'heavystock']);
    expect(rifle.sights!.indexOf('compact')).toBe(rifle.sights!.indexOf('x2') + 1);
    expect(of('core.machine_pistol').stock).toEqual(['', 'lightstock']);
    expect(of('core.smg').charm).toEqual(['', 'tile', 'die', 'bell', 'tower', 'lantern', 'idol']);
    expect(gunsmithSlots(getWeapon('core.knife'))).toEqual([]);
    const seen = new Set<string>();
    for (const d of Object.values(CORE_WEAPONS)) {
      for (const s of gunsmithSlots(d)) {
        expect(s.later, `${d.id} ${s.id}`).toBeUndefined();
        for (const c of s.choices.slice(1)) {
          seen.add(c.id);
          // Every pick it offers is one a match keeps, shows as picked and calls by its name.
          const list = { [s.key!]: c.id };
          expect(cleanOpticChoices(list), `${d.id} ${c.id}`).toEqual(list);
          expect(gunsmithPick(d, s, list), `${d.id} ${c.id}`).toBe(c.id);
          expect(c.name).not.toBe(c.id);
        }
      }
    }
    expect(GUN_ITEMS.map((i) => i.id).filter((id) => !seen.has(id))).toEqual([]);
    expect(cleanPiecePicks({ [gunPieceKey('core.rifle', 'stock')]: 'heavystock' })).not.toEqual({});
  });

  it("a gun's slots: its sights where it has a choice, each attachment slot it has, then camo to come", () => {
    for (const d of Object.values(CORE_WEAPONS)) {
      const slots = gunsmithSlots(d);
      const att = attachmentChoices(d.id);
      expect(slots.filter((s) => s.id === 'sights').length, d.id).toBe(opticChoices(d).length ? 1 : 0);
      expect(slots.filter((s) => !s.later && s.id !== 'sights').map((s) => s.id), d.id).toEqual(att.map((a) => a.slot));
      for (const s of slots.filter((x) => !x.later && x.id !== 'sights')) {
        expect(s.choices[0]!.id, `${d.id} ${s.id}: none first`).toBe('');
        for (const c of s.choices.slice(1)) expect(ATTACHMENT_KINDS[c.id], c.id).toBeDefined();
        for (const c of s.choices) expect(c.effect.length).toBeGreaterThan(0);
      }
      if (slots.some((s) => s.later)) expect(slots[slots.length - 1]!.id).toBe('camo');
      expect(hasGunsmith(d)).toBe(slots.some((s) => !s.later));
    }
    expect(hasGunsmith(getWeapon('core.rifle'))).toBe(true);
    expect(hasGunsmith(getWeapon('core.knife'))).toBe(false);
    expect(gunsmithWeapon('core.knife')).toBeNull();
    expect(gunsmithWeapon('core.nothing')).toBeNull();
    expect(gunsmithWeapon('core.rifle')?.id).toBe('core.rifle');
  });

  it("the picks are the loadout's: the sights' carried optic, an attachment by its key, none for anything else", () => {
    const rifle = getWeapon('core.rifle');
    const slots = gunsmithSlots(rifle);
    const sights = slots.find((s) => s.id === 'sights')!;
    expect(gunsmithPick(rifle, sights, {})).toBe(sights.choices[0]!.id);
    const other = sights.choices[1]!.id;
    expect(gunsmithPick(rifle, sights, { [rifle.id]: other })).toBe(other);
    const muzzle = slots.find((s) => s.id === 'muzzle');
    if (muzzle) {
      const k = muzzle.choices[1]!.id;
      expect(gunsmithPick(rifle, muzzle, { [attachmentKey(rifle.id, 'muzzle')]: k })).toBe(k);
      expect(gunsmithPick(rifle, muzzle, { [attachmentKey(rifle.id, 'muzzle')]: 'nonsense' })).toBe('');
    }
    const camo = slots.find((s) => s.id === 'camo')!;
    expect(gunsmithPick(rifle, camo, {})).toBe('');
  });

  it('stats with attachments: an extended magazine shows more rounds and a slower reload against the gun as it comes', () => {
    const gun = Object.values(CORE_WEAPONS).find((d) => attachmentChoices(d.id).some((a) => a.slot === 'magazine'));
    expect(gun).toBeDefined();
    const mag = attachmentChoices(gun!.id).find((a) => a.slot === 'magazine')!.kinds[0]!.id;
    const plain = gunsmithStats(gun!, {});
    expect(plain.every((s) => s.change === 0)).toBe(true);
    const fitted = gunsmithStats(gun!, { [attachmentKey(gun!.id, 'magazine')]: mag });
    const m = fitted.find((s) => s.key === 'magazine')!;
    expect(Number(m.text)).toBeGreaterThan(Number(m.base.text));
    expect(m.change).toBe(1);
    expect(fitted.find((s) => s.key === 'reload')!.change).toBe(-1);
  });
});
