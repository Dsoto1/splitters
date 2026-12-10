// Weapon attachments (content/attachments.json; sim/attachments.ts): picks ride the optic picks, are made valid with
// them, and change a gun's gunplay a little (gunplayWith).
import { describe, expect, it } from 'vitest';
import { ATTACHMENT_KINDS, ATTACHMENTS_PER_GUN, WEAPON_ATTACHMENTS, attachmentRoom, bracedMods, fittedWeapon, attachmentChoices, attachmentKey, attachmentKeyOf, attachmentMods, attachmentsOn, cleanAttachmentPicks } from '../src/sim/attachments.ts';
import { chosenOptic, cleanOpticChoices } from '../src/sim/opticChoice.ts';
import { gunplayOf, gunplayWith } from '../src/sim/gunplay.ts';
import { getWeapon } from '../src/sim/weapons.ts';
import { opticShape } from '../src/net/clientMessages.ts';

describe('weapon attachments', () => {
  it('every kind has a model (or, a magazine, the gun\'s own drawn longer), a slot, small mods, and an id that fits the picks list', () => {
    for (const [id, k] of Object.entries(ATTACHMENT_KINDS)) {
      expect(id, id).toMatch(/^[a-z0-9]{1,12}$/);
      if (k.grow) {
        expect(k.slot, id).toBe('magazine');
        expect(k.model, id).toBeUndefined();
      } else {
        expect(k.model, id).toMatch(/^guns\/att_.+\.glb$/);
        expect(k.plain, id).toMatch(/_plain\.glb$/);
      }
      for (const [m, v] of Object.entries(k.mods)) if (m !== 'muffled') expect(v as number, `${id} ${m}`).toBeGreaterThanOrEqual(0);
      // Small and arcade: nothing moves a gun's numbers by more than a third (the flash aside, which is only a look).
      for (const m of ['climb', 'sway', 'ads', 'range'] as const) if (k.mods[m] !== undefined) expect(Math.abs(k.mods[m]! - 1), `${id} ${m}`).toBeLessThanOrEqual(1 / 3);
    }
    // The owner's call (2026-11-28): the suppressor costs a little range and a touch of aim speed, and is heard closer.
    const s = ATTACHMENT_KINDS.suppressor!.mods;
    expect(s.range).toBeLessThan(1);
    expect(s.ads).toBeGreaterThan(1);
    expect(s.heard).toBeLessThan(1);
    expect(s.muffled).toBe(true);
    expect(ATTACHMENT_KINDS.flashhider!.mods.flash).toBe(0);
  });

  it('the extended magazine has no model of its own: each gun that takes it draws its own magazine 30-40 % longer (owner, 2026-12-10)', () => {
    const ext = ATTACHMENT_KINDS.extmag!;
    expect(ext.model).toBeUndefined();
    expect(ext.mods.mag).toBe(1.5);
    for (const [id, g] of Object.entries(WEAPON_ATTACHMENTS)) {
      const m = g.magazine;
      if (!m) continue;
      // Every gun that takes it today has a magazine that can be cut out of its model cleanly.
      expect(m.stretch, id).toBeDefined();
      const s = m.stretch!;
      expect(s.from, id).toBeLessThan(s.to);
      expect(s.y, id).toBeLessThanOrEqual(m.at[1]);
      expect(s.k, id).toBeGreaterThan(1.3);
      expect(s.k, id).toBeLessThan(1.7);
    }
  });

  it('rifles, SMGs, pistols and snipers take a muzzle attachment; long guns with a handguard a foregrip; launchers and melee none', () => {
    for (const id of ['core.rifle', 'core.smg', 'core.pistol', 'core.sniper', 'core.marksman']) expect(WEAPON_ATTACHMENTS[id]?.muzzle, id).toBeDefined();
    for (const id of ['core.rifle', 'core.battle_rifle', 'core.marksman']) expect(WEAPON_ATTACHMENTS[id]?.underbarrel, id).toBeDefined();
    for (const id of ['core.rockets', 'core.knife', 'core.flamethrower', 'core.revolver']) expect(WEAPON_ATTACHMENTS[id], id).toBeUndefined();
    // Every anchor is on the gun: the muzzle its own point, the underbarrel under the barrel line and behind the muzzle.
    for (const [id, g] of Object.entries(WEAPON_ATTACHMENTS)) {
      const def = getWeapon(id);
      // On the barrel's middle as measured at the muzzle (tools/content/gun-top.mjs muzzleCentre): at the muzzle's
      // length, within 2 cm of the hand-set muzzle point.
      if (g.muzzle) {
        expect(g.muzzle.at[2], id).toBe(def.view.muzzleAt![2]);
        expect(Math.hypot(g.muzzle.at[0] - def.view.muzzleAt![0], g.muzzle.at[1] - def.view.muzzleAt![1]), id).toBeLessThan(0.02);
      }
      if (g.underbarrel) {
        expect(g.underbarrel.at[1], id).toBeLessThan(def.view.muzzleAt![1]);
        expect(g.underbarrel.at[2], id).toBeLessThan(def.view.muzzleAt![2]);
      }
    }
    expect(attachmentChoices('core.rifle').map((c) => c.slot)).toEqual(['muzzle', 'underbarrel', 'side', 'magazine']);
    expect(attachmentChoices('core.knife')).toEqual([]);
  });

  it('picks ride the optic picks: their keys and kinds fit the list, the host keeps the valid ones, at most a few a gun', () => {
    const key = attachmentKey('core.rifle', 'muzzle');
    expect(key).toBe('core.rifle-mz');
    expect(attachmentKeyOf(key)).toEqual({ weapon: 'core.rifle', slot: 'muzzle' });
    expect(attachmentKeyOf('core.rifle')).toBeNull();
    // The message's shape check lets them through (older hosts drop them as unknown guns).
    expect(opticShape({ [key]: 'suppressor', 'core.rifle-ub': 'foregrip', 'core.rifle': 'reddot' })).toEqual({ [key]: 'suppressor', 'core.rifle-ub': 'foregrip', 'core.rifle': 'reddot' });
    const clean = cleanOpticChoices({ [key]: 'suppressor', 'core.rifle-ub': 'brake', 'core.knife-mz': 'suppressor', 'core.pistol-mz': 'brake', 'core.rifle': 'reddot' });
    expect(clean).toEqual({ [key]: 'suppressor', 'core.rifle': 'reddot' });
    // The optic is still read from the same list.
    expect(chosenOptic('core.rifle', clean)).toBe('reddot');
    expect(ATTACHMENTS_PER_GUN).toBe(3);
    expect(Object.keys(cleanAttachmentPicks({ 'core.rifle-mz': 'compensator', 'core.rifle-ub': 'angledgrip' }))).toHaveLength(2);
  });

  it('change a gun a little: a compensator less climb, a foregrip steadier, a suppressor a shorter falloff and a slower aim', () => {
    const rifle = getWeapon('core.rifle');
    const base = gunplayOf(rifle);
    expect(gunplayWith(rifle, {})).toBe(base);
    expect(gunplayWith(rifle, attachmentMods('core.rifle', {}))).toBe(base);
    const comp = gunplayWith(rifle, attachmentMods('core.rifle', { 'core.rifle-mz': 'compensator' }));
    expect(comp.kick!.pitch[0]).toBeCloseTo(base.kick!.pitch[0]! * 0.8, 9);
    expect(comp.kick!.yaw).toEqual(base.kick!.yaw);
    const grip = gunplayWith(rifle, attachmentMods('core.rifle', { 'core.rifle-ub': 'foregrip' }));
    expect(Math.abs(grip.kick!.yaw[0]!)).toBeLessThan(Math.abs(base.kick!.yaw[0]!) || 1);
    const supp = gunplayWith(rifle, attachmentMods('core.rifle', { 'core.rifle-mz': 'suppressor' }));
    expect(supp.falloff!.start).toBeLessThan(base.falloff!.start);
    expect(supp.accuracy!.adsTicks).toBeGreaterThan(base.accuracy!.adsTicks);
    // Cached: the same object for the same weapon and mods.
    expect(gunplayWith(rifle, attachmentMods('core.rifle', { 'core.rifle-mz': 'suppressor' }))).toBe(supp);
    // Two attachments multiply; a kind a gun doesn't take changes nothing.
    expect(attachmentsOn('core.rifle', { 'core.rifle-mz': 'brake', 'core.rifle-ub': 'titangrip' }).underbarrel?.id).toBe('titangrip');
    expect(attachmentMods('core.rifle', { 'core.rifle-mz': 'brake', 'core.rifle-ub': 'titangrip' }).climb).toBeCloseTo(0.7 * 0.88, 9);
    expect(attachmentMods('core.pistol', { 'core.pistol-mz': 'brake' })).toEqual({});
  });

  it('round 2: a laser tightens hip-fire, a bipod steadies the gun crouched or prone, an extended magazine holds more and reloads slower', () => {
    const rifle = getWeapon('core.rifle');
    const base = gunplayOf(rifle);
    const laser = gunplayWith(rifle, attachmentMods('core.rifle', { 'core.rifle-sr': 'laser' }));
    expect(laser.accuracy!.base).toBeLessThanOrEqual(base.accuracy!.base);
    expect(laser.accuracy!.move).toBeLessThan(base.accuracy!.move);
    // The rail light is a look only.
    expect(attachmentMods('core.rifle', { 'core.rifle-sr': 'raillight' })).toEqual({});
    const bipod = attachmentMods('core.marksman', { 'core.marksman-ub': 'bipod' });
    expect(bracedMods(bipod, 0)).toBe(bipod);
    expect(bracedMods(bipod, 1).climb).toBeCloseTo(0.6, 9);
    expect(bracedMods(bipod, 2).sway).toBeCloseTo(0.6, 9);
    const ext = fittedWeapon(rifle, attachmentMods('core.rifle', { 'core.rifle-mg': 'extmag' }));
    expect(ext.id).toBe(rifle.id);
    expect(ext.magazine).toBe(Math.round(rifle.magazine * 1.5));
    expect(ext.reloadTicks).toBeGreaterThan(rifle.reloadTicks);
    expect(fittedWeapon(rifle, attachmentMods('core.rifle', { 'core.rifle-mg': 'extmag' }))).toBe(ext);
    expect(fittedWeapon(rifle, {})).toBe(rifle);
    // At most three on a gun: a fourth slot is refused, a change in a slot already used never is.
    const three = { 'core.rifle-mz': 'suppressor', 'core.rifle-ub': 'foregrip', 'core.rifle-sr': 'laser' };
    expect(attachmentRoom('core.rifle', 'magazine', 'extmag', three)).toBe(false);
    expect(attachmentRoom('core.rifle', 'muzzle', 'brake', three)).toBe(true);
    expect(attachmentRoom('core.rifle', 'magazine', '', three)).toBe(true);
    expect(Object.keys(cleanAttachmentPicks({ ...three, 'core.rifle-mg': 'extmag' }))).toHaveLength(3);
  });
});
