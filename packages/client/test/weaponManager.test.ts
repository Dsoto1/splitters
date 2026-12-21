import { describe, expect, it } from 'vitest';
import { CORE_WEAPONS, THROWABLE_DEFS, getWeapon, gunplayOf } from '@tiletrigger/shared';
import { STAT_FIELDS, statProblems } from '../../../tools/content/weapon-edits-format.mjs';
import { hideBlockers as repoBlockers } from '../../../tools/content/weapons.mjs';
import { ROUND_PROFILES, applicableStats, changeSet, impactLabel, roundNow, currentSound, currentStat, editedDef, hideBlockers, infoOf, loadEdits, saveEdits, setsOf, slotSoundLabel, soundGroups, soundLabel, soundSlots, STORAGE_KEY, throwableList, tidy, tidyThrowable } from '../src/tools/weaponManagerData.ts';
import { damageAt, recoilPath } from '../src/tools/weaponTuningData.ts';

/** The Weapon Manager's state (tools/weaponManagerData.ts; docs/FEATURES.md, "Weapon Manager"). */
describe('weapon manager data', () => {
  const smg = getWeapon('core.smg');

  it('every weapon\'s current stats are in range, so the page never starts out of bounds', () => {
    const bad: string[] = [];
    for (const def of Object.values(CORE_WEAPONS)) {
      for (const f of applicableStats(infoOf(def))) {
        const v = currentStat(def, f.path);
        if (v === undefined) bad.push(`${def.id} ${f.path}: none`);
        else bad.push(...statProblems(f.path, v, infoOf(def)).map((p) => `${def.id}: ${p}`));
      }
    }
    expect(bad).toEqual([]);
    expect(STAT_FIELDS.length).toBeGreaterThan(20);
  });

  it('an edited copy changes what the comparisons draw; the game\'s weapon is untouched', () => {
    const e = { stats: { damage: 30, 'kick.pitch': (currentStat(smg, 'kick.pitch') as number[]).map((x) => x * 2), 'falloff.start': 40 } };
    const d = editedDef(smg, e);
    expect(d).not.toBe(smg);
    expect(d.damage).toBe(30);
    expect(smg.damage).toBe(15);
    expect(gunplayOf(d).falloff!.start).toBe(40);
    expect(gunplayOf(d).falloff!.curve).toBe(gunplayOf(smg).falloff!.curve);
    expect(damageAt(d, 1, 'arcade')).toBeGreaterThan(damageAt(smg, 1, 'arcade'));
    expect(recoilPath(d, 0, 10)[9]!.pitch).toBeGreaterThan(recoilPath(smg, 0, 10)[9]!.pitch * 1.5);
    expect(editedDef(smg, undefined)).toBe(smg);
    expect(editedDef(smg, { name: 'Buzzsaw', hidden: true, sounds: { fire: 'fire.rifle', reload: 'reload.end' } })).toMatchObject({ displayName: 'Buzzsaw', hidden: true, view: { sound: 'fire.rifle', reloadSound: 'reload.end' } });
  });

  it('tidy drops what equals the game, so "edited" means different', () => {
    expect(tidy(smg, { name: smg.displayName, stats: { damage: 15 }, sounds: { fire: currentSound(smg, 'fire')! }, hidden: false, note: '  ' })).toBeUndefined();
    expect(tidy(smg, { name: 'Buzzsaw', stats: { damage: 15, range: 90 } })).toEqual({ name: 'Buzzsaw', stats: { range: 90 } });
    const military = setsOf(smg, undefined).find((m) => m.id === 'military')!;
    expect(tidy(smg, { sets: { military: military.member } })).toBeUndefined();
  });

  it('sets: lists are editable, a spawn gun is locked, Standard and Mixed bag aren\'t lists', () => {
    const m = setsOf(getWeapon('core.marksman'), undefined);
    expect(m.find((s) => s.id === 'military')).toMatchObject({ member: true, editable: false, locked: expect.any(String) });
    expect(m.find((s) => s.id === 'standard')!.editable).toBe(false);
    expect(m.find((s) => s.id === 'mixed')!.editable).toBe(false);
    expect(setsOf(smg, { sets: { scifi: true } }).find((s) => s.id === 'scifi')!.member).toBe(true);
  });

  it('who can be hidden: the same rules as the repo tool', () => {
    for (const id of Object.keys(CORE_WEAPONS)) expect(hideBlockers(id).length > 0, id).toBe(repoBlockers(id).length > 0);
    expect(hideBlockers('core.smg')).toEqual([]);
    expect(hideBlockers('core.pistol').length).toBeGreaterThan(0);
  });

  it('the change set: versioned, with what the page saw, checked like the repo checks it', () => {
    const { set, problems } = changeSet({ 'core.smg': { name: 'Buzzsaw', hidden: true, stats: { damage: 19 }, note: 'louder' } }, 'now');
    expect(problems).toEqual([]);
    expect(set).toMatchObject({ format: 'tiletrigger.weapon-edits', version: 1, created: 'now' });
    expect(set.weapons['core.smg']).toMatchObject({ name: 'Buzzsaw', hidden: true, stats: { damage: 19 }, note: 'louder', was: { name: 'Submachine Gun', hidden: false, stats: { damage: 15 } } });
    expect(changeSet({ 'core.pistol': { hidden: true } }).problems.join()).toMatch(/can't be hidden/);
    expect(changeSet({ 'core.smg': { stats: { damage: 5000 } } }).problems.join()).toMatch(/outside/);
  });

  it('explosion and impact slots: explosion only on what blows up, both none until picked (owner, 2026-11-24)', () => {
    const launcher = CORE_WEAPONS['core.launcher']!;
    const rifle = CORE_WEAPONS['core.smg']!;
    expect(soundSlots(launcher)).toEqual(expect.arrayContaining(['fire', 'reload', 'explosion', 'impact']));
    expect(soundSlots(rifle)).not.toContain('explosion');
    expect(soundSlots(rifle)).toContain('impact');
    expect(currentSound(launcher, 'explosion')).toBe('none');
    expect(slotSoundLabel('explosion', 'none')).toMatch(/shared explosion/);
    const edited = editedDef(launcher, { sounds: { explosion: 'explosion.vehicle', impact: 'impact.metal' } });
    expect(edited.view).toMatchObject({ explosionSound: 'explosion.vehicle', impactSound: 'impact.metal' });
    // Back to none is no edit.
    expect(tidy(launcher, { sounds: { explosion: 'none' } })).toBeUndefined();
    const { set, problems } = changeSet({ 'core.launcher': { sounds: { explosion: 'explosion.vehicle' } } }, 'now', { frag: { sounds: { explosion: 'explosion.vehicle' } } });
    expect(problems).toEqual([]);
    expect(set.weapons['core.launcher']!.was).toEqual({ sounds: { explosion: 'none' } });
    expect(set.throwables).toEqual({ frag: { sounds: { explosion: 'explosion.vehicle' }, was: { sounds: { explosion: 'none' } } } });
    // A throwable that doesn't blow up keeps no sound edit.
    expect(tidyThrowable(THROWABLE_DEFS.smoke, { sounds: { explosion: 'explosion.vehicle' } })).toBeUndefined();
    expect(throwableList().map((t) => t.kind)).toContain('frag');
  });

  it('the sound picker offers the whole library, guns first, by readable names', () => {
    const g = soundGroups();
    const by = Object.fromEntries(g.map((x) => [x.label, x.ids]));
    expect(g[0]!.label).toBe('Guns');
    expect(by['Guns']).toContain('fire.rifle');
    expect(by['Guns']).toContain('fire.rifle.famas');
    expect(by['Sci-fi and energy']).toContain('fire.plasma');
    expect(by['Launchers and rockets']).toContain('fire.rockets');
    expect(by['Synthesised weapon sounds']).toContain('fire.plasma.synth');
    expect(by['Reload and handling']).toContain('reload.revolver');
    expect(g.flatMap((x) => x.ids)).toContain('reload.start');
    expect(soundLabel('fire.rifle')).toBe('Rifle: HK416 close');
    // Sonniss pass 4: the rest of the owner's bundle files, each in its slot's group and by name.
    expect(by['Guns']).toContain('fire.rifle.1');
    expect(by['Impacts and explosions']).toEqual(expect.arrayContaining(['impact.melee.1', 'explosion.alt.1', 'bounce.casing.1']));
    expect(by['Loops: fires, hisses, fields, engines, ambience']).toEqual(expect.arrayContaining(['loop.fire.1', 'vehicle.engine.tank.1', 'ambience.rain.1']));
    expect(by['Doors, foley and water']).toEqual(expect.arrayContaining(['door.open', 'door.alt.1', 'foley.1']));
    expect(by['Voices and creatures']).toEqual(expect.arrayContaining(['voice.1', 'creature.1']));
    expect(by['Sci-fi, magic and UI']).toEqual(expect.arrayContaining(['fx.1', 'ui.alt.1']));
    for (const id of g.flatMap((x) => x.ids)) if (/\.\d+$/.test(id)) expect(soundLabel(id), id).not.toBe(id);
    // Every weapon sound (fire, reload, handling) has a name in the picker, not a raw id.
    for (const id of [...by['Guns']!, ...by['Sci-fi and energy']!, ...by['Launchers and rockets']!, ...by['Synthesised weapon sounds']!, ...by['Reload and handling']!.filter((x) => x.startsWith('reload.'))])
      expect(soundLabel(id), id).not.toBe(id);
  });

  it('ballistics (owner, 2026-11-27): the edited copy flies the chosen round and lands with the look; sent and checked', () => {
    expect(ROUND_PROFILES).not.toContain('shotgun');
    expect(roundNow(smg)).toBe('family');
    const d = editedDef(smg, { ballistics: { round: 'precision', impact: 'frost' } });
    expect(gunplayOf(d).ballistic?.velocity).toBe(950);
    expect(gunplayOf(d).ballistic?.gravityScale).toBe(2.5);
    expect(d.view.impact).toBe('frost');
    expect(smg.view.impact).toBeUndefined();
    expect(roundNow(d)).toBe('precision');
    // Hitscan takes the bullet speed off the stats it shows.
    const h = editedDef(smg, { ballistics: { round: 'hitscan' } });
    expect(gunplayOf(h).ballistic).toBeNull();
    expect(applicableStats(infoOf(h)).map((f) => f.path)).not.toContain('ballistic.velocity');
    // Choosing what it already has is no edit.
    expect(tidy(smg, { ballistics: { round: 'family', impact: 'round' } })).toBeUndefined();
    const { set, problems } = changeSet({ 'core.smg': { ballistics: { round: 'precision', impact: 'frost' } } });
    expect(problems).toEqual([]);
    expect(set.weapons['core.smg']!.ballistics).toEqual({ round: 'precision', impact: 'frost' });
    expect(changeSet({ 'core.smg': { ballistics: { impact: 'rocket' } } }).problems.join()).toMatch(/not an impact look/);
    expect(impactLabel('round')).toMatch(/surface's own/);
  });

  it('edits are kept in storage, and broken or blocked storage is survived', () => {
    const mem = new Map<string, string>();
    const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
    saveEdits({ 'core.smg': { name: 'Buzzsaw' } }, store);
    expect(loadEdits(store)).toEqual({ 'core.smg': { name: 'Buzzsaw' } });
    mem.set(STORAGE_KEY, JSON.stringify({ 'core.nope': { name: 'x' }, 'core.smg': { name: 'Y' } }));
    expect(loadEdits(store)).toEqual({ 'core.smg': { name: 'Y' } });
    mem.set(STORAGE_KEY, '{not json');
    expect(loadEdits(store)).toEqual({});
    saveEdits({}, store);
    expect(mem.has(STORAGE_KEY)).toBe(false);
    const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => { throw new Error('blocked'); } };
    expect(loadEdits(broken)).toEqual({});
    expect(() => saveEdits({ 'core.smg': { name: 'Z' } }, broken)).not.toThrow();
  });
});
