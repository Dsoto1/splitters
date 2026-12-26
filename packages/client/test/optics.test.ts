import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CORE_WEAPONS, getWeapon, gunplayOf, holdoverMarks, flightTo } from '@tiletrigger/shared';
import { OPTIC_KINDS, OPTIC_NONE, WEAPON_OPTICS, type OpticKindId } from '@tiletrigger/shared/optics';
import { SIGHT_FITS } from '@tiletrigger/shared/sightFit';
import { GLASS_SHARE, HIP_FOV, IRONS_DEPTH, IRONS_MAX, MARK_COLOUR, MARK_GAIN, MARK_GAIN_CALM, PICTURE_MAX, RING_TICK, aimedFov, builtHousing, eyepieceOf, glassAt, glassCentre, glassHalf, hasGlass, onMark, opticChoices, opticFor, opticNone, opticOf, opticsVersion, pictureScale, seatPicks, setRosterOptics, sightPicks } from '../src/game/optics.ts';
import { ADS_FOV, SIGHT_TOLERANCE_DEG, aimPlacement, offAxis, placed, sightPicture } from '../src/game/sightPose.ts';
import { LENS_SHARE, opticFrame } from '../src/game/opticView.ts';
import { HOLDOVER_DISTANCES, holdoverFor } from '../src/game/holdover.ts';

/**
 * Which gun carries which optic, by name (content/optics.json; docs/GUNPLAY_SPEC.md §15, "Optics by gun"). A change is
 * made here too, after a look at the gun on the sight sheet (`?mode=sights`).
 */
const CARRIES: Record<OpticKindId, string[]> = {
  // The Woodland SMG down its own iron sights (owner, 2026-11-27: a red dot stood on its rear sight, "two sights stacked").
  irons: ['core.amarillo', 'core.apc9', 'core.auto_shotgun', 'core.bamboo_rockets', 'core.blunderbuss', 'core.bubble_blaster', 'core.compact_carbine', 'core.covert_pistol', 'core.disc_launcher', 'core.duty_pistol', 'core.flintlock_pistol', 'core.freeze_ray', 'core.frost_bore', 'core.gilded_pistol', 'core.hand_cannon', 'core.harpoon_bolter', 'core.hunting_rifle', 'core.laser_blaster', 'core.m1_garand', 'core.machine_pistol', 'core.nailgun', 'core.obsidian_rifle', 'core.pistol', 'core.pulse_pistol', 'core.revolver', 'core.revolving_rifle', 'core.rifle', 'core.runebreaker', 'core.scorpio_carbine', 'core.shotgun', 'core.siege_culverin', 'core.smg', 'core.squad_rifle', 'core.woodland_smg'],
  // The weapons intake's guns (owner, 2026-11-22, "2a"): in their models' own sights.
  reddot: ['core.blaster_x42', 'core.burst_rifle', 'core.desert_carbine', 'core.dragon_pistol', 'core.flechette_launcher', 'core.goo_gun', 'core.jungle_carbine', 'core.laser_cutter', 'core.laser_rifle', 'core.lumen', 'core.micro_uzi', 'core.net_scattergun', 'core.p90', 'core.sawed_off', 'core.scorpion_evo', 'core.singularity', 'core.twin_rifle', 'core.volley_carbine'],
  holo: ['core.arc_caster', 'core.arena_disc', 'core.flak', 'core.plasma'],
  scope: ['core.nova6'],
  sniper: [],
  // Built for the loadout's choice (step 4): no gun carries it by default.
  x2: [],
  // The owner's scope models on the rails of the scoped guns whose new models have none (weapon replacements batch 3).
  // The plain scope on the lever-action and crossbow too (owner, 2026-11-28: the Brass Sentinel stood out too far).
  rifle_scope: ['core.battle_rifle', 'core.crossbow', 'core.lever_action', 'core.marksman'],
  long_scope: ['core.anti_materiel', 'core.railgun', 'core.sniper', 'core.vector_ssg'],
  sentinel: [],
};
/**
 * The choice each gun offers in the loadout (docs/GUNPLAY_SPEC.md §15, "Optic choice"), its default first. Guns not named
 * offer none: snipers, the guns with a scope or a sight box of their own, the flintlock, and the guns with no optic.
 */
const CHOICES: Record<string, OpticKindId[]> = {
  'core.rifle': ['irons', 'reddot', 'holo', 'x2'],
  'core.smg': ['irons', 'reddot', 'holo', 'x2'],
  'core.compact_carbine': ['irons', 'reddot', 'holo', 'x2'],
  'core.amarillo': ['irons', 'x2'],
  'core.burst_rifle': ['reddot', 'irons', 'holo', 'x2'],
  'core.laser_rifle': ['reddot', 'holo', 'x2'],
  'core.shotgun': ['irons', 'reddot', 'holo'],
  'core.auto_shotgun': ['irons', 'reddot', 'holo'],
  'core.runebreaker': ['irons', 'reddot', 'holo'],
  'core.nailgun': ['irons', 'reddot', 'holo'],
  'core.freeze_ray': ['irons', 'reddot', 'holo'],
  'core.bubble_blaster': ['irons', 'reddot', 'holo'],
  'core.pistol': ['irons', 'reddot'],
  'core.gilded_pistol': ['irons', 'reddot'],
  'core.revolver': ['irons', 'reddot'],
  'core.hand_cannon': ['irons', 'reddot'],
  'core.pulse_pistol': ['irons', 'reddot'],
  'core.machine_pistol': ['irons', 'reddot'],
  'core.laser_blaster': ['irons', 'reddot'],
  'core.goo_gun': ['reddot', 'holo'],
  'core.singularity': ['reddot', 'holo'],
  'core.flak': ['holo', 'reddot'],
  'core.plasma': ['holo', 'reddot'],
  'core.arena_disc': ['holo', 'reddot'],
  // In the model's own sight (its window): the mark changes, nothing is built.
  'core.arc_caster': ['holo', 'reddot'],
  'core.desert_carbine': ['reddot', 'holo'],
  'core.twin_rifle': ['reddot', 'holo'],
  'core.blaster_x42': ['reddot', 'holo'],
  // The first nine new guns (owner, 2026-11-27; docs/WEAPONS_INTAKE_1127.md #28-#36): as their families' guns; the four
  // whose sights didn't fit carry a red dot and offer no irons.
  'core.covert_pistol': ['irons', 'reddot'],
  'core.duty_pistol': ['irons', 'reddot'],
  'core.apc9': ['irons', 'reddot', 'holo', 'x2'],
  'core.m1_garand': ['irons', 'reddot', 'holo', 'x2'],
  'core.squad_rifle': ['irons', 'reddot', 'holo', 'x2'],
  'core.jungle_carbine': ['reddot', 'holo', 'x2'],
  'core.scorpion_evo': ['reddot', 'holo', 'x2'],
  'core.p90': ['reddot', 'holo', 'x2'],
  // The other sixteen new guns (owner, 2026-12-13; docs/WEAPONS_INTAKE_1127.md): as their families' guns; the four whose
  // sights didn't fit carry a red dot and offer no irons, the Laser Cutter its own reflex sight (its window), the
  // Hunting Rifle (no rail) its irons alone and the Dragon Pistol its red dot alone (no choice).
  'core.flechette_launcher': ['reddot', 'holo', 'x2'],
  'core.net_scattergun': ['reddot', 'holo'],
  'core.laser_cutter': ['reddot', 'holo'],
  'core.revolving_rifle': ['irons', 'reddot', 'holo', 'x2'],
  'core.blunderbuss': ['irons', 'reddot'],
  'core.volley_carbine': ['reddot', 'holo'],
  'core.siege_culverin': ['irons', 'reddot', 'holo'],
  'core.scorpio_carbine': ['irons', 'reddot', 'holo'],
  'core.harpoon_bolter': ['irons', 'reddot'],
  'core.obsidian_rifle': ['irons', 'reddot', 'holo', 'x2'],
  'core.bamboo_rockets': ['irons', 'reddot', 'holo'],
  'core.frost_bore': ['irons', 'reddot', 'holo'],
};
/** The hand-held guns that keep the aim they had (no sights, no optic), each with its reason in content/optics.json `none`. */
const KEEP_THEIR_AIM = ['core.barrier_foam', 'core.blast_rockets', 'core.emp', 'core.flare_gun', 'core.guided', 'core.heart_taser', 'core.heat_rpg', 'core.hornet', 'core.launcher', 'core.lmg', 'core.oil_slicker', 'core.repulsion', 'core.rockets', 'core.stormvolt', 'core.swarm'];
/**
 * Every weapon's aimed magnification over the hip view. A zoom is a feel and balance number: the optics pass changed
 * none of them (the sights' 0.72 of the hip field of view is 1.52x), and a change here is the owner's to approve.
 */
const SIGHTS = Math.tan(1.35 / 2) / Math.tan((1.35 * 0.72) / 2);
const ZOOM: Record<string, number> = {
  ...Object.fromEntries([...CARRIES.irons, ...CARRIES.reddot, ...CARRIES.holo].map((id) => [id, SIGHTS])),
  'core.battle_rifle': 3.5,
  'core.marksman': Math.tan(1.35 / 2) / Math.tan(0.7 / 2),
  // The weapons intake of 2026-11-18's scopes (new guns: their zoom is their own, not a change).
  'core.nova6': Math.tan(1.35 / 2) / Math.tan(0.65 / 2),
  'core.lever_action': Math.tan(1.35 / 2) / Math.tan(0.6 / 2),
  'core.crossbow': Math.tan(1.35 / 2) / Math.tan(0.7 / 2),
  'core.sniper': Math.tan(1.35 / 2) / Math.tan(0.4 / 2),
  'core.railgun': Math.tan(1.35 / 2) / Math.tan(0.5 / 2),
  // The other sixteen new guns' scopes (new guns: their zoom is their own, not a change).
  'core.vector_ssg': Math.tan(1.35 / 2) / Math.tan(0.5 / 2),
  'core.anti_materiel': Math.tan(1.35 / 2) / Math.tan(0.35 / 2),
};
const deg = (tan: number) => (Math.atan(tan) * 180) / Math.PI;
/** A gun's bounds as view.ts measures them, near enough for the placement's depth (the test has no models). */
// A handgun's bounds (its rear end ~0.1-0.2 m behind the grip, so viewOffset's 0.42 m puts it): the window sizes the
// sight fitting checks (tools/content/optics.mjs eyeSuits) are a handgun held where the game holds it, not farther.
const BOUNDS = { sightTop: 0.15, stockZ: -0.2 };

describe('optics by gun (docs/GUNPLAY_SPEC.md §15)', () => {
  it('every weapon carries an optic or has a stated reason for none', () => {
    for (const def of Object.values(CORE_WEAPONS)) {
      const has = def.id in WEAPON_OPTICS;
      const none = def.id in OPTIC_NONE;
      expect(has || none, `${def.id} (${def.displayName}) has no optic and no reason for none: give it one in content/optics.json ("weapons": { "default": kind, "allowed": [kinds] }, or a reason under "none"), run node tools/content/optics.mjs, look at it on the sight sheet (?mode=sights), then name it in this test (docs/GUNPLAY_SPEC.md §15, "Optics by gun")`).toBe(true);
      expect(has && none, `${def.id} both carries an optic and has a reason for none`).toBe(false);
      if (none) expect(opticOf(def), def.id).toBeNull();
      else expect(opticNone(def), def.id).toBeUndefined();
    }
    for (const id of [...Object.keys(WEAPON_OPTICS), ...Object.keys(OPTIC_NONE)]) expect(CORE_WEAPONS[id], `the optics table names ${id}, which is not a weapon`).toBeDefined();
  });

  it('the guns carry the optics named here, and each allows its default', () => {
    for (const kind of Object.keys(OPTIC_KINDS) as OpticKindId[]) {
      expect(Object.keys(WEAPON_OPTICS).filter((id) => WEAPON_OPTICS[id]!.default === kind).sort(), `the guns that carry a ${kind}`).toEqual(CARRIES[kind]);
    }
    for (const [id, w] of Object.entries(WEAPON_OPTICS)) {
      expect(w.allowed, id).toContain(w.default);
      for (const k of w.allowed) expect(OPTIC_KINDS[k], `${id}: ${k}`).toBeDefined();
    }
    const byNature = Object.keys(OPTIC_NONE).filter((id) => getWeapon(id).slot === 0 || getWeapon(id).kind === 'melee');
    expect(Object.keys(OPTIC_NONE).filter((id) => !byNature.includes(id)).sort(), 'the hand-held guns without an optic').toEqual(KEEP_THEIR_AIM);
    for (const id of KEEP_THEIR_AIM) expect(OPTIC_NONE[id]!.length, `${id}'s reason`).toBeGreaterThan(12);
  });

  it('each kind is drawn the way its gun allows', () => {
    for (const [id, w] of Object.entries(WEAPON_OPTICS)) {
      const def = getWeapon(id);
      for (const k of w.allowed) {
        const kind = OPTIC_KINDS[k];
        if (kind.housing === 'none') expect(SIGHT_FITS[id], `${id}: iron sights need a sight fit`).toBeDefined();
        if (kind.housing === 'overlay') expect(def.view.zoomFov, `${id}: a scope overlay needs view.zoomFov`).toBeGreaterThan(0);
        if (kind.housing === 'model') expect(!!def.view.optic || !!def.view.zoomFov, `${id}: a 2-3x optic needs the model's own (view.optic) or a scope (view.zoomFov)`).toBe(true);
        if (kind.housing === 'tube' || kind.housing === 'frame' || kind.housing === 'magtube') {
          expect(!!w.mount || !!w.window, `${id}: a ${k} needs a mount or the model's own window`).toBe(true);
          expect(def.view.zoomFov ?? def.view.optic, id).toBeUndefined();
        }
      }
      // The model's own optic draws the reticle its kind names.
      if (def.view.optic) expect(def.view.optic.reticle, id).toBe(OPTIC_KINDS[w.default].reticle);
    }
  });

  it('a gun shows its own sight or an added one, never both (owner, 2026-11-27, "two sights stacked")', () => {
    // content/optics.json's `hasSight`: what each gun's model has of its own, read off it on the sight sheet.
    const file = JSON.parse(readFileSync(new URL('../../../content/optics.json', import.meta.url), 'utf8')) as { weapons: Record<string, { hasSight?: string | false }> };
    const built = (k: OpticKindId) => ['tube', 'frame', 'magtube'].includes(OPTIC_KINDS[k].housing);
    const own = Object.keys(file.weapons).filter((id) => file.weapons[id]!.hasSight === 'optic').sort();
    // (The Battle Rifle, Marksman, Sniper, Railgun, Lever-Action and Crossbow's new models have no scope: ours stands on their rails; the Plasma Rifle's has no sight box: a holographic sight stands on its rail.)
    expect(own).toEqual(['core.arc_caster', 'core.blaster_x42', 'core.desert_carbine', 'core.laser_cutter', 'core.lumen', 'core.nova6', 'core.twin_rifle']);
    for (const [id, e] of Object.entries(file.weapons)) {
      expect(['optic', 'irons', false], `${id}: hasSight`).toContain(e.hasSight);
      const w = WEAPON_OPTICS[id]!;
      if (e.hasSight !== 'optic') {
        expect(w.window, `${id}: a window is the model's own sight`).toBeUndefined();
        continue;
      }
      for (const k of w.allowed) {
        // Its own sight takes a red dot's or a holographic mark in its window; nothing is built on the gun.
        if (built(k)) expect(!!w.window && OPTIC_KINDS[k].housing !== 'magtube', `${id}: a code-built ${k} on a gun with its own sight`).toBe(true);
        const o = opticOf(getWeapon(id), k)!;
        expect(builtHousing(o) && !o.window, `${id} ${k}: a housing would be built`).toBe(false);
      }
    }
    // The two the owner saw: the Woodland SMG down its iron sights only, the Arc Caster through its own scope tube.
    expect(WEAPON_OPTICS['core.woodland_smg']).toMatchObject({ default: 'irons', allowed: ['irons'] });
    expect(WEAPON_OPTICS['core.arc_caster']!.window).toBeDefined();
    expect(WEAPON_OPTICS['core.arc_caster']!.mount).toBeUndefined();
  });

  it('a saved pick a gun no longer offers falls back to its default', () => {
    // A player who picked the Woodland SMG's red dot before 2026-11-27 aims down its iron sights; nothing is built.
    expect(opticOf(getWeapon('core.woodland_smg'), 'reddot')!.id).toBe('irons');
    expect(opticOf(getWeapon('core.woodland_smg'), 'x2')!.id).toBe('irons');
    expect(opticChoices(getWeapon('core.woodland_smg'))).toEqual([]);
    // The Arc Caster's red dot is its mark in the model's tube.
    const arc = opticOf(getWeapon('core.arc_caster'), 'reddot')!;
    expect(arc.id).toBe('reddot');
    expect(arc.window).toBeDefined();
    expect(arc.mount).toBeUndefined();
  });

  it('no gun\'s aimed zoom changed: each optic matches the zoom its gun already had', () => {
    expect(readFileSync(new URL('../src/game/view.ts', import.meta.url), 'utf8'), 'view.ts DEFAULT_FOV is optics.ts HIP_FOV').toContain(`export const DEFAULT_FOV = ${HIP_FOV};`);
    expect(ADS_FOV).toBe(0.72);
    expect(Object.keys(ZOOM).sort()).toEqual(Object.keys(WEAPON_OPTICS).sort());
    for (const [id, zoom] of Object.entries(ZOOM)) {
      const def = getWeapon(id);
      const o = opticOf(def)!;
      const fov = aimedFov(o)!;
      expect(Math.tan(HIP_FOV / 2) / Math.tan(fov / 2), `${id}'s aimed magnification`).toBeCloseTo(zoom, 2);
      // And the view the game draws is the weapon's own: its scope's field of view, its optic's power, or the sights'.
      if (def.view.zoomFov) expect(fov, id).toBeCloseTo(def.view.zoomFov, 2);
      else if (def.view.optic) expect(opticFrame(def.view.optic, HIP_FOV * ADS_FOV, HIP_FOV, 1).mag, id).toBeCloseTo(zoom, 6);
      else expect(fov, id).toBeCloseTo(HIP_FOV * ADS_FOV, 9);
      if (o.kind.mag) {
        expect(zoom, `${id}: inside a ${o.id}'s range`).toBeGreaterThanOrEqual(o.kind.mag[0]);
        expect(zoom, id).toBeLessThanOrEqual(o.kind.mag[1]);
      }
    }
  });

  it(`a glass's mark is on the aim (within ${SIGHT_TOLERANCE_DEG}°), inside its window, at a usable size`, () => {
    const glassed = Object.keys(WEAPON_OPTICS).filter((id) => WEAPON_OPTICS[id]!.allowed.some((k) => OPTIC_KINDS[k].housing === 'tube' || OPTIC_KINDS[k].housing === 'frame'));
    expect(glassed.sort()).toEqual([...new Set([...CARRIES.reddot, ...CARRIES.holo, ...Object.keys(CHOICES).filter((id) => CHOICES[id]!.some((k) => k === 'reddot' || k === 'holo'))])].sort());
    for (const id of glassed) {
      const def = getWeapon(id);
      for (const k of WEAPON_OPTICS[id]!.allowed) {
        if (OPTIC_KINDS[k].housing !== 'tube' && OPTIC_KINDS[k].housing !== 'frame') continue;
        const o = opticOf(def, k)!;
        expect(hasGlass(o), `${id} ${k}`).toBe(true);
        const at = aimPlacement(def, BOUNDS, true, o);
        // The gun is level along the view and the glass's middle is on the view's axis: the aim passes through it.
        expect(Math.abs(at.pitch) + Math.abs(at.yaw), id).toBe(0);
        const c = placed(glassCentre(o), at);
        expect(offAxis(c), `${id} ${k}: the glass's middle off the aim`).toBeLessThan(SIGHT_TOLERANCE_DEG);
        expect(c[2], `${id} ${k}: the glass is beyond the camera's near plane`).toBeGreaterThan(0.15);
        // The mark is drawn about the view's axis itself (the shader's own test): its middle is the aim, and it is
        // the same either side of it, so its centre is 0° off.
        const kind = o.kind;
        expect(onMark(kind, [0, 0]), `${id} ${k}: the aim point is on the mark`).toBe(true);
        const reach = kind.reticle === 'ring' ? kind.mark!.ring! * RING_TICK : kind.mark!.dot;
        for (const t of [[reach * 0.99, 0], [0, reach * 0.99], [kind.mark!.dot * 0.7, kind.mark!.dot * 0.7]] as const) {
          expect(onMark(kind, t), `${id} ${k}`).toBe(onMark(kind, [-t[0], -t[1]]));
          expect(onMark(kind, [t[0], -t[1]]), `${id} ${k}`).toBe(onMark(kind, [-t[0], t[1]]));
        }
        expect(onMark(kind, [reach * 1.2, 0]), `${id} ${k}: nothing past the mark's reach`).toBe(false);
        expect(deg(kind.mark!.dot), `${id} ${k}: a dot under a quarter of a degree`).toBeLessThan(0.25);
        // A red dot reads at 720p: five to six pixels across at the sights' field of view, the same share of any screen.
        if (kind.reticle === 'dot') expect((2 * kind.mark!.dot) / ((2 * Math.tan((HIP_FOV * ADS_FOV) / 2)) / 720), `${id} ${k}: the dot's width in pixels at 720p`).toBeGreaterThan(5);
        // The whole mark shows inside the window at full aim, as large as the sight picture draws it.
        const picture = pictureScale(o, c[2], HIP_FOV * ADS_FOV);
        expect(picture, `${id} ${k}`).toBeGreaterThanOrEqual(1);
        expect(picture, `${id} ${k}`).toBeLessThanOrEqual(PICTURE_MAX);
        const [hw, hh] = glassHalf(o);
        expect((Math.min(hw, hh) * picture) / c[2], `${id} ${k}: the mark fits its window`).toBeGreaterThan(reach * 1.3);
        const share = (hh * picture) / c[2] / Math.tan((HIP_FOV * ADS_FOV) / 2);
        expect(share, `${id} ${k}: the window's half-height as a share of the screen's`).toBeGreaterThan(0.1);
        // (Drawn larger only up to GLASS_SHARE; a model's own wide eyepiece, near the eye, is larger drawn plainly.)
        if (picture > 1) expect(share, `${id} ${k}`).toBeLessThanOrEqual(GLASS_SHARE + 1e-9);
      }
    }
  });

  it('the lens lines up with the aim: every glass and eyepiece a gun offers, as drawn, its housing level along the view', () => {
    // (Owner, 2026-11-23, "that scope tho": the view through a glass must be the view along the aim, the mark on the
    // glass's middle.) The glass mesh where opticHousing.ts puts it, the housing's tube ends, the 2x optic's eyepiece.
    let checked = 0;
    for (const id of Object.keys(WEAPON_OPTICS)) {
      const def = getWeapon(id);
      for (const k of WEAPON_OPTICS[id]!.allowed) {
        const o = opticOf(def, k)!;
        if (!builtHousing(o)) continue;
        const at = aimPlacement(def, BOUNDS, true, o);
        const eye = eyepieceOf(def, o);
        const points: [string, readonly [number, number, number]][] = eye ? [['eyepiece', eye.eye]] : [['glass as drawn', glassAt(o)], ['window', glassCentre(o)]];
        if (o.mount && !o.window) {
          const g = o.kind.glass!;
          const y = o.mount.at[1] + g.rise * o.mount.scale;
          for (const end of [-0.5, 0.5]) points.push([`housing's ${end < 0 ? 'rear' : 'front'} end`, [o.mount.at[0], y, o.mount.at[2] + g.length * o.mount.scale * end]]);
        }
        for (const [what, p] of points) {
          const c = placed(p, at);
          expect(c[2], `${id} ${k}: the ${what} is ahead of the eye`).toBeGreaterThan(0.1);
          expect(offAxis(c), `${id} ${k}: the ${what} off the aim (degrees)`).toBeLessThan(SIGHT_TOLERANCE_DEG);
        }
        // Drawn larger about the view axis (the sight picture) keeps a point on the axis on it.
        const picture = sightPicture(def, at, o);
        const g = placed(eye ? eye.eye : glassAt(o), at);
        expect(offAxis([g[0] * picture, g[1] * picture, g[2]]), `${id} ${k}: in the sight picture`).toBeLessThan(SIGHT_TOLERANCE_DEG);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(40);
  });

  it('the eye comes to a long gun\'s glass: the housing a sensible size, the gun drawn at most twice as large', () => {
    // (Owner, 2026-11-23: a red dot drawn three times its size, the receiver behind it a big black shape.) A long gun
    // carrying a red dot or a holographic sight on its top has its eye measured from its model (tools/content/optics.mjs
    // fitEye): the glass 0.3-0.45 m off, nothing of the gun near the eye in the view; a handgun is held out as before.
    for (const id of Object.keys(WEAPON_OPTICS)) {
      const def = getWeapon(id);
      const w = WEAPON_OPTICS[id]!;
      const ones = w.allowed.filter((k) => OPTIC_KINDS[k].housing === 'tube' || OPTIC_KINDS[k].housing === 'frame');
      if (!ones.length || w.window) continue;
      const long = def.view.hold?.style === 'long';
      expect(w.mount?.eye !== undefined, `${id}: ${long ? 'a long gun gets an eye fitted' : 'a handgun is held out at arm\'s length'}`).toBe(long);
      for (const k of ones) {
        const o = opticOf(def, k)!;
        const at = aimPlacement(def, BOUNDS, true, o);
        const depth = placed(glassCentre(o), at)[2];
        if (long) {
          expect(depth, `${id} ${k}: the glass's distance from the eye (m)`).toBeGreaterThanOrEqual(0.3 - 1e-6);
          expect(depth, `${id} ${k}`).toBeLessThan(0.45);
        }
        const picture = sightPicture(def, at, o);
        expect(picture, `${id} ${k}: how much larger the gun is drawn`).toBeLessThanOrEqual(PICTURE_MAX);
        expect(PICTURE_MAX).toBeLessThanOrEqual(2);
        const share = (glassHalf(o)[1] * picture) / depth / Math.tan((HIP_FOV * ADS_FOV) / 2);
        expect(share, `${id} ${k}: the window's half-height as a share of the screen's`).toBeLessThanOrEqual(GLASS_SHARE + 1e-9);
        expect(GLASS_SHARE).toBeLessThanOrEqual(0.15);
      }
    }
  });

  it('the sight picture: long guns\' irons are drawn larger about the aim, handguns\' and scopes plainly, the sights still on the aim', () => {
    for (const id of CARRIES.irons) {
      const def = getWeapon(id);
      const at = aimPlacement(def, BOUNDS);
      const rear = placed(SIGHT_FITS[id]!.rear, at);
      const k = sightPicture(def, at);
      expect(k, id).toBeGreaterThanOrEqual(1);
      expect(k, id).toBeLessThanOrEqual(IRONS_MAX);
      expect(k, id).toBeCloseTo(Math.max(1, Math.min(IRONS_MAX, rear[2] / IRONS_DEPTH)), 9);
      // Drawn larger across the view axis only: a point on the axis stays on it, so the sights stay on the aim.
      expect(offAxis([rear[0] * k, rear[1] * k, rear[2]]), id).toBeLessThan(SIGHT_TOLERANCE_DEG);
    }
    // Handguns are near enough already (all but unchanged), and so is the SMG since its short MP5K (2026-11-28: its rear
    // sight sits at the eye's end of a gun with no stock); rifles and shotguns are not.
    for (const id of ['core.pistol', 'core.revolver', 'core.hand_cannon', 'core.pulse_pistol', 'core.smg']) expect(sightPicture(getWeapon(id), aimPlacement(getWeapon(id), BOUNDS)), id).toBeLessThan(1.12);
    for (const id of ['core.rifle', 'core.burst_rifle', 'core.shotgun']) expect(sightPicture(getWeapon(id), aimPlacement(getWeapon(id), BOUNDS)), id).toBeGreaterThan(1.2);
    for (const id of [...CARRIES.scope, ...CARRIES.sniper, ...CARRIES.rifle_scope, ...CARRIES.long_scope, ...CARRIES.sentinel, ...KEEP_THEIR_AIM]) expect(sightPicture(getWeapon(id), aimPlacement(getWeapon(id), BOUNDS)), id).toBe(1);
  });

  it('iron sights and the guns without an optic draw no glass', () => {
    for (const id of [...CARRIES.irons, ...CARRIES.scope, ...CARRIES.sniper, ...CARRIES.rifle_scope, ...CARRIES.long_scope, ...CARRIES.sentinel]) expect(hasGlass(opticOf(getWeapon(id))), id).toBe(false);
    expect(pictureScale(opticOf(getWeapon('core.rifle')), 0.5, 1)).toBe(1);
    expect(pictureScale(null, 0.5, 1)).toBe(1);
  });

  it('a mark is steady and capped: under full brightness, dimmer with Reduce flashing, a red that High\'s bloom leaves alone', () => {
    expect(MARK_GAIN).toBeLessThan(1);
    expect(MARK_GAIN_CALM).toBeLessThan(MARK_GAIN);
    for (const c of MARK_COLOUR) expect(c).toBeLessThanOrEqual(1);
    // Luma under the bloom threshold (atmosphere.ts: 0.82).
    expect(0.2126 * MARK_COLOUR[0] + 0.7152 * MARK_COLOUR[1] + 0.0722 * MARK_COLOUR[2]).toBeLessThan(0.5);
  });

  it('holdover marks match the ballistics at each magnified optic\'s field of view, at both zooms', () => {
    const magnified = [...CARRIES.scope, ...CARRIES.sniper, ...CARRIES.rifle_scope, ...CARRIES.long_scope, ...CARRIES.sentinel];
    let marked = 0;
    for (const id of magnified) {
      const def = getWeapon(id);
      const b = gunplayOf(def).ballistic;
      for (const rules of [{}, { ballistics: 'arcade' as const }, { ballistics: 'advanced' as const }]) {
        // The half-angle the reticle's edge (100 units) spans: a scope's own half field of view (a 16:9 screen: its
        // short side), at its first and second zoom; a model optic's world half-angle over its glass's share.
        const spans = def.view.zoomFov ? [Math.tan(def.view.zoomFov / 2), Math.tan((def.view.zoomFov * 0.45) / 2)] : [Math.tan(opticFrame(def.view.optic!, HIP_FOV * ADS_FOV, HIP_FOV, 1).worldFov / 2) * opticFrame(def.view.optic!, HIP_FOV * ADS_FOV, HIP_FOV, 1).lens];
        for (const tanHalf of spans) {
          const marks = holdoverFor(def, rules, tanHalf);
          if (!b) {
            expect(marks, `${id}: no drop, no marks`).toEqual([]);
            continue;
          }
          const drops = holdoverMarks(b, rules, HOLDOVER_DISTANCES.filter((d) => d <= def.range));
          for (const m of marks) {
            marked++;
            const dist = Number(m.label) * 100;
            const drop = drops.find((d) => d.dist === dist)!;
            expect(drop, `${id}: a mark for ${dist} m`).toBeDefined();
            // On the reticle, the mark sits the drop's angle below the centre at this field of view...
            expect(m.y, `${id} ${dist} m`).toBeCloseTo((100 * Math.tan(drop.angle)) / tanHalf, 9);
            // ...and that angle is the round's own fall at that distance (the sim's flight).
            expect(Math.tan(drop.angle), `${id} ${dist} m`).toBeCloseTo(flightTo(b, dist, rules).drop / dist, 9);
            expect(m.y).toBeGreaterThan(0);
            expect(m.y).toBeLessThanOrEqual(60);
          }
        }
      }
    }
    expect(marked, 'some scope shows marks').toBeGreaterThan(8);
    // The optic's glass is the share of the screen the frame says.
    expect(opticFrame(getWeapon('core.battle_rifle').view.optic!, HIP_FOV * ADS_FOV, HIP_FOV, 1).lens).toBeCloseTo(LENS_SHARE, 9);
  });
});

describe('optic choice in the loadout (docs/GUNPLAY_SPEC.md §15, "Optic choice")', () => {
  it('the scoped guns whose models have none carry one of our scope models on their rails (weapon replacements batch 3)', () => {
    for (const id of [...CARRIES.rifle_scope, ...CARRIES.long_scope, ...CARRIES.sentinel]) {
      const def = getWeapon(id);
      const o = opticOf(def)!;
      const sm = o.kind.scopeModel!;
      expect(sm, id).toBeDefined();
      expect(o.mount, `${id}: its scope's foot on the rail`).toBeDefined();
      // Never a housing built in code beside it, and aimed as before: through the full-screen scope or its tube.
      expect(builtHousing(o), id).toBe(false);
      expect(!!def.view.zoomFov || !!def.view.optic, id).toBe(true);
      expect(sm.held, `${id}: a sharper copy for your own hands`).toBeDefined();
      if (def.view.optic) {
        // Looked through: the weapon's eyepiece is the scope model's, where it stands on the gun.
        const m = o.mount!;
        const eye = [0, 1, 2].map((i) => m.at[i]! + (sm.eye![i]! - sm.foot[i]!) * m.scale);
        for (let i = 0; i < 3; i++) expect(eyepieceOf(def, o)!.eye[i], `${id} eye ${i}`).toBeCloseTo(eye[i]!, 3);
        expect(eyepieceOf(def, o)!.radius, id).toBeCloseTo(sm.radius! * m.scale, 3);
      }
    }
    expect(OPTIC_KINDS.sentinel.scopeModel!.model).toBe('guns/scope_sentinel.glb');
    expect(OPTIC_KINDS.rifle_scope.scopeModel!.model).toBe(OPTIC_KINDS.long_scope.scopeModel!.model);
  });

  it('each gun offers the choice named here, its default first; the rest offer none', () => {
    const offered = Object.fromEntries(Object.values(CORE_WEAPONS).map((d) => [d.id, opticChoices(d).map((c) => c.id)] as const).filter(([, c]) => c.length));
    expect(offered).toEqual(CHOICES);
    for (const [id, kinds] of Object.entries(CHOICES)) expect(kinds[0], `${id}: its default first`).toBe(WEAPON_OPTICS[id]!.default);
    // Snipers and the guns with a scope of their own keep it: a pick for them is ignored.
    for (const id of [...CARRIES.scope, ...CARRIES.sniper, ...CARRIES.rifle_scope, ...CARRIES.long_scope, ...CARRIES.sentinel, 'core.flintlock_pistol']) {
      expect(opticChoices(getWeapon(id)), id).toEqual([]);
      for (const k of ['reddot', 'holo', 'x2', 'irons']) expect(opticOf(getWeapon(id), k)!.id, `${id} given ${k}`).toBe(WEAPON_OPTICS[id]!.default);
    }
    // Anything not allowed is the default; nonsense too.
    expect(opticOf(getWeapon('core.amarillo'), 'reddot')!.id).toBe('irons');
    expect(opticOf(getWeapon('core.rifle'), 'banana')!.id).toBe('irons');
  });

  it('the 2x optic: a tube on the gun\'s top, looked through at twice the hip view, the eyepiece on the aim', () => {
    const x2 = OPTIC_KINDS.x2;
    expect(x2.housing).toBe('magtube');
    expect(x2.reticle).toBe('chevron');
    expect(x2.power).toBe(2);
    for (const id of Object.keys(CHOICES).filter((i) => CHOICES[i]!.includes('x2'))) {
      const def = getWeapon(id);
      const o = opticOf(def, 'x2')!;
      expect(o.mag, id).toBe(2);
      expect(hasGlass(o), `${id}: no glass of its own (the HUD draws its reticle)`).toBe(false);
      expect(builtHousing(o), `${id}: built on its mount`).toBe(true);
      const eye = eyepieceOf(def, o)!;
      expect(eye, id).toBeDefined();
      // The eyepiece is the tube's rear end, on its glass's line, at the usual relief in front of the eye.
      const at = aimPlacement(def, BOUNDS, true, o);
      const e = placed(eye.eye, at);
      expect(offAxis([e[0], e[1], e[2] || 1e-9]), id).toBeLessThan(SIGHT_TOLERANCE_DEG);
      expect(e[2], id).toBeCloseTo(eye.relief!, 9);
      expect(sightPicture(def, at, o), `${id}: the optic's own frame, not the sight picture`).toBe(1);
      // Through it the world is twice the hip view, and its glass fills the share every model tube's does.
      const f = opticFrame(eye, HIP_FOV * ADS_FOV, HIP_FOV, 1);
      expect(f.mag, id).toBeCloseTo(2, 9);
      expect(f.lens, id).toBeCloseTo(LENS_SHARE, 9);
      // Its own iron sights or red dot otherwise: no eyepiece.
      expect(eyepieceOf(def, opticOf(def)), id).toBeUndefined();
    }
  });

  it('holdover marks on the 2x optic follow the round, as on every magnified optic', () => {
    const def = getWeapon('core.rifle');
    const o = opticOf(def, 'x2')!;
    const f = opticFrame(eyepieceOf(def, o)!, HIP_FOV * ADS_FOV, HIP_FOV, 1);
    const tanHalf = Math.tan(f.worldFov / 2) * f.lens;
    const b = gunplayOf(def).ballistic!;
    for (const m of holdoverFor(def, {}, tanHalf, 3.6)) {
      const dist = Number(m.label) * 100;
      expect(m.y, `${dist} m`).toBeCloseTo((100 * (flightTo(b, dist, {}).drop / dist)) / tanHalf, 6);
    }
  });

  it("each player's choice comes from the roster (yours from your loadout); bots and older hosts: every gun's default", () => {
    const rifle = getWeapon('core.rifle');
    expect(setRosterOptics([{ slot: 3, op: { 'core.rifle': 'holo' } }, { slot: 4 }, { slot: 5, op: { 'core.rifle': 'sniper' } }], 0)).toBe(true);
    const v = opticsVersion();
    expect(opticFor(rifle, 3)!.id).toBe('holo');
    expect(opticFor(rifle, 4)!.id).toBe('irons');
    expect(opticFor(rifle, 5)!.id, 'a kind it may not carry: its default').toBe('irons');
    expect(opticFor(rifle, 9)!.id, 'nobody in the roster').toBe('irons');
    // The same roster again changes nothing (the view rebuilds no gun).
    expect(setRosterOptics([{ slot: 3, op: { 'core.rifle': 'holo' } }, { slot: 4 }, { slot: 5, op: { 'core.rifle': 'sniper' } }], 0)).toBe(false);
    expect(opticsVersion()).toBe(v);
    expect(setRosterOptics([{ slot: 3, op: { 'core.rifle': 'x2' } }, { slot: 4 }], 0)).toBe(true);
    expect(opticsVersion()).toBe(v + 1);
    expect(opticFor(rifle, 3)!.id).toBe('x2');
  });

  it("a split-screen guest's sights: that optic on every gun that may take it (not where it's the gun's own), Player 1's picks, or none", () => {
    const holo = sightPicks('holo', {})!;
    const takes = Object.entries(WEAPON_OPTICS).filter(([, w]) => w.default !== 'holo' && (w.allowed as readonly string[]).includes('holo')).map(([id]) => id);
    expect(takes.length).toBeGreaterThan(0);
    expect(Object.keys(holo).sort()).toEqual(takes.sort());
    expect(Object.values(holo).every((k) => k === 'holo')).toBe(true);
    expect(sightPicks('p1', { 'core.m4': 'reddot' })).toEqual({ 'core.m4': 'reddot' });
    expect(sightPicks('p1', {})).toBeUndefined();
    expect(sightPicks(undefined, { 'core.m4': 'reddot' })).toBeUndefined();
    // Nothing takes a kind no gun lists.
    expect(sightPicks('laser', {})).toBeUndefined();
  });

  it("a guest's picks for the match: their Sights line's, their own per gun over it, none a gun can't carry or its own", () => {
    const [id, w] = Object.entries(WEAPON_OPTICS).find(([, x]) => x.allowed.length > 2)!;
    const other = w.allowed.find((k) => k !== w.default)!;
    expect(seatPicks(undefined, { [id]: other }, {})).toEqual({ [id]: other });
    expect(seatPicks(undefined, { [id]: w.default }, {})).toBeUndefined();
    expect(seatPicks(undefined, { [id]: 'laser' }, {})).toBeUndefined();
    expect(seatPicks(undefined, { 'core.nothing': 'reddot' }, {})).toBeUndefined();
    const line = seatPicks('holo', undefined, {});
    expect(line).toEqual(sightPicks('holo', {}));
    const over = seatPicks('holo', { [id]: other }, {})!;
    expect(over[id]).toBe(other);
    // An attachment's pick (`<gun>-<slot>`) is the host's to check; a key that is neither is left out.
    expect(seatPicks(undefined, { [`${id}-mz`]: 'supp', junk: 'x' }, {})).toEqual({ [`${id}-mz`]: 'supp' });
  });
});
