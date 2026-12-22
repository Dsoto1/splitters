import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CLASS_SCALE, EYE_NEAREST, OPTICS_TS, blockedAt, buildOptics, fitMount, sightScale, magOf, nearShows, opticsSource, pictureAt, readOpticsFile, surfacePoints } from '../optics.mjs';
import { modelTriangles, readWeapons } from '../sight-fit.mjs';

const MODELS = join(resolve(dirname(fileURLToPath(import.meta.url)), '../../..'), 'packages/client/public/models');

/** A box as triangles: [x0, x1], [y0, y1], [z0, z1] (metres; +Z the barrel, +Y up). */
function box([x0, x1], [y0, y1], [z0, z1]) {
  const p = (i) => [i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0];
  const quads = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
  return quads.flatMap(([a, b, c, d]) => [[p(a), p(b), p(c)], [p(a), p(c), p(d)]]);
}
const GLASS = { rise: 0.034, half: [0.017, 0.017], length: 0.058 };
const HOLD = { grip: [0, 0, -0.1], muzzle: [0, 0.03, 0.375], glass: GLASS };

// The table built from the files as they are, once for the whole file: a build measures every gun's model (about
// 5 s, twice that on a busy CI runner), and the tests below only read what it returns. A test that changes the data
// builds its own; one that checks a few guns or a kind passes just those guns (`only`): the kind and feel checks come
// before the guns, and each gun's checks read only its own entry.
let table;
const asItIs = () => (table ??= buildOptics());
const only = (...ids) => readWeapons().filter((w) => ids.includes(w.id));

describe('optics by gun: the table and the mounts', () => {
  it('a housing stands on the rearmost flat stretch of the top, from the hand forward, sized to the top under it', () => {
    // A 0.75 m gun with a flat top 26 mm wide at 0.05: a red dot's tube 1.5 times that, so scale 1.
    const m = fitMount(box([-0.013, 0.013], [0, 0.05], [-0.375, 0.375]), HOLD);
    expect(m.scale).toBeCloseTo(1, 1);
    expect(m.blocked).toBeUndefined();
    expect(m.at[1]).toBeCloseTo(0.05, 3);
    expect(m.at[2]).toBeCloseTo(-0.1, 2);
    // A narrower top carries a smaller housing, within the class's range (a long gun's, a handgun's).
    expect(fitMount(box([-0.006, 0.006], [0, 0.05], [-0.375, 0.375]), HOLD).scale).toBe(CLASS_SCALE.long[0]);
    expect(fitMount(box([-0.006, 0.006], [0, 0.05], [-0.2, 0.2]), { ...HOLD, muzzle: [0, 0.03, 0.2], long: false }).scale).toBe(CLASS_SCALE.handgun[0]);
    expect(fitMount(box([-0.04, 0.04], [0, 0.05], [-0.375, 0.375]), HOLD).scale).toBe(CLASS_SCALE.long[1]);
    expect(sightScale(0.017, true)).toBeCloseTo(0.65, 2);
  });

  it("a housing is centred on the top's middle and seated on it, not on a nub or off its side", () => {
    // The top's middle 6 mm left of the bore line: the sight follows it.
    const off = fitMount(box([-0.019, 0.007], [0, 0.05], [-0.375, 0.375]), HOLD);
    expect(off.at[0]).toBeCloseTo(-0.006, 3);
    // A 4 mm nub on the top: the foot isn't stood on it in the air (under half of it would touch).
    const nub = fitMount([...box([-0.013, 0.013], [0, 0.05], [-0.375, 0.375]), ...box([-0.002, 0.002], [0.05, 0.058], [-0.12, -0.08])], HOLD);
    expect(nub.at[1]).toBeCloseTo(0.05, 3);
    expect(Math.abs(nub.at[2] + 0.1)).toBeGreaterThan(0.03);
  });

  it('it moves forward onto a higher part of the gun that would stand in its window', () => {
    // The top steps up 4 cm from z = 0.05: a housing behind the step would look at it.
    const m = fitMount([...box([-0.02, 0.02], [0, 0.05], [-0.375, 0.375]), ...box([-0.02, 0.02], [0.05, 0.09], [0.05, 0.375])], HOLD);
    expect(m.blocked).toBeUndefined();
    expect(m.at[1]).toBeCloseTo(0.09, 3);
    expect(m.at[2]).toBeGreaterThan(0.05);
  });

  it('the table is up to date and the data has no problems', async () => {
    const result = await asItIs();
    expect(result.problems).toEqual([]);
    expect(opticsSource(result)).toBe(readFileSync(OPTICS_TS, 'utf8'));
  }, 90000);

  it('a new weapon without an entry fails with a message that says what to do', async () => {
    const file = readOpticsFile();
    delete file.weapons['core.pistol'];
    // Every gun: the entry that is missing is the only thing wrong.
    const { problems } = await buildOptics(file);
    expect(problems.length).toBe(1);
    expect(problems[0]).toMatch(/^core\.pistol \(Pistol\) has no optic: give it one in content\/optics\.json/);
    expect(problems[0]).toContain('sight sheet');
  }, 90000);

  it('a zoom outside its kind, a missing sight fit and a stray entry are named', async () => {
    const file = readOpticsFile();
    file.weapons['core.marksman'] = { default: 'sniper', allowed: ['sniper'] };
    file.weapons['core.lmg'] = { default: 'irons', allowed: ['irons'] };
    delete file.none['core.lmg'];
    file.none['core.knife'] = 'a knife has no sights at all';
    const { problems } = await buildOptics(file, only('core.marksman', 'core.lmg', 'core.knife'));
    expect(problems.some((p) => /core\.marksman: its zoom \(2\.19x\) is outside a sniper's/.test(p))).toBe(true);
    expect(problems.some((p) => /core\.lmg: iron sights need a sight fit/.test(p))).toBe(true);
    expect(problems.some((p) => /core\.knife needs no entry/.test(p))).toBe(true);
  });

  it('a scope\'s zoom is the weapon file\'s own', async () => {
    const { weapons } = await asItIs();
    for (const w of readWeapons()) {
      if (w.view?.zoomFov) expect(weapons[w.id].mag).toBeCloseTo(magOf(w.view.zoomFov), 2);
      if (w.view?.optic) expect(weapons[w.id].mag).toBe(w.view.optic.mag);
    }
  });

  it('zoom steps and scope feel are checked: the first step is the gun\'s own zoom, the model\'s tube has one', async () => {
    const good = await asItIs();
    expect(good.weapons['core.marksman'].steps).toEqual([1, 0.45]);
    expect(good.weapons['core.sniper'].steps).toBeUndefined();
    expect(good.kinds.sniper.steps).toEqual([1, 0.45]);
    expect(opticsSource(good)).toContain('export const SCOPE_FEEL = { sway: 0.0035, swayHeld: 0.12, swaySpent: 2.2, settle: 0.15, breathSeconds: 3.5, recoverSeconds: 4, readyAt: 0.5 } as const;');
    const file = readOpticsFile();
    file.weapons['core.sniper'].steps = [0.8, 0.45];
    file.weapons['core.railgun'].steps = [1, 0.5, 0.6];
    file.weapons['core.battle_rifle'].steps = [1, 0.5];
    file.weapons['core.pistol'].steps = [1];
    file.kinds.irons.steps = [1];
    file.feel.breathSeconds = 0;
    delete file.feel.sway;
    const { problems } = await buildOptics(file, only('core.sniper', 'core.railgun', 'core.battle_rifle', 'core.pistol'));
    expect(problems.some((p) => /core\.sniper: `steps` are its zoom steps/.test(p))).toBe(true);
    expect(problems.some((p) => /core\.railgun: `steps` are its zoom steps/.test(p))).toBe(true);
    expect(problems.some((p) => /core\.battle_rifle: the model's own tube has one zoom/.test(p))).toBe(true);
    expect(problems.some((p) => /core\.pistol: only a magnified optic has zoom steps/.test(p))).toBe(true);
    expect(problems.some((p) => /kind irons: only a magnified optic has zoom steps/.test(p))).toBe(true);
    expect(problems.some((p) => /feel\.breathSeconds must be a number from 0\.5 to 30/.test(p))).toBe(true);
    expect(problems.some((p) => /feel\.sway must be a number/.test(p))).toBe(true);
  });

  it('the 2x optic is a magnifying tube built in code: its zoom is its `power`, its reticle the HUD\'s, one zoom', async () => {
    const good = await asItIs();
    expect(good.kinds.x2).toMatchObject({ housing: 'magtube', power: 2, reticle: 'chevron', steps: [1] });
    expect(good.weapons['core.rifle'].allowed).toContain('x2');
    // Snipers and guns with a zoom of their own keep that optic only.
    for (const id of ['core.sniper', 'core.railgun', 'core.marksman', 'core.battle_rifle']) expect(good.weapons[id].allowed).toHaveLength(1);
    const file = readOpticsFile();
    file.kinds.x2 = { ...file.kinds.x2, power: 9, steps: [1, 0.5], mark: { dot: 0.004 } };
    const { problems } = await buildOptics(file, only('core.rifle'));
    expect(problems.some((p) => /kind x2: a magnified optic built in code gives `power`/.test(p))).toBe(true);
    expect(problems.some((p) => /kind x2: a magnified optic built in code has one zoom/.test(p))).toBe(true);
    expect(problems.some((p) => /kind x2: a magnified optic built in code draws the HUD's reticle/.test(p))).toBe(true);
  });

  it('a gun whose model has a sight of its own gets no housing built on it (owner, 2026-11-27, "two sights stacked")', async () => {
    const good = await asItIs();
    expect(good.problems).toEqual([]);
    const file = readOpticsFile();
    // The Arc Caster as it was: a holographic box built on top of its own scope tube.
    const { window: _w, ...bare } = file.weapons['core.arc_caster'];
    file.weapons['core.arc_caster'] = bare;
    // The Woodland SMG as it was, but marked as the model having an optic of its own: a red dot would stand on it.
    file.weapons['core.blaster_x42'] = { ...file.weapons['core.blaster_x42'], allowed: ['reddot', 'holo', 'x2'] };
    const { problems } = await buildOptics(file, only('core.arc_caster', 'core.blaster_x42'));
    expect(problems.some((p) => /core\.arc_caster: its model has a sight of its own \(hasSight "optic"\), so it cannot also carry a code-built holo/.test(p))).toBe(true);
    expect(problems.some((p) => /core\.blaster_x42: its model has a sight of its own \(hasSight "optic"\), so it cannot also carry a code-built x2/.test(p))).toBe(true);
    // Every gun says what its model has; a window or the model's own tube is an optic of its own.
    const unmarked = readOpticsFile();
    delete unmarked.weapons['core.flak'].hasSight;
    unmarked.weapons['core.twin_rifle'].hasSight = 'irons';
    unmarked.weapons['core.rifle'].hasSight = false;
    const more = (await buildOptics(unmarked, only('core.flak', 'core.twin_rifle', 'core.rifle'))).problems;
    expect(more.some((p) => /core\.flak needs `hasSight`/.test(p))).toBe(true);
    expect(more.some((p) => /core\.twin_rifle: a `window` is the model's own sight: mark it hasSight "optic"/.test(p))).toBe(true);
    expect(more.some((p) => /core\.rifle: it has a sight fit/.test(p))).toBe(true);
  }, 90000);

  it('every built housing a gun may carry stands on one mount, and must clear the gun there', async () => {
    const file = readOpticsFile();
    const { weapons } = await buildOptics(file, only('core.burst_rifle'));
    // A front sight stands in a window set low just behind it (the Burst Rifle's, a red dot 9.5 cm up at 25 cm ahead);
    // at the Burst Rifle's own mount, on its flat top, it stands clear (its new model since 2026-11-28: a red dot or a
    // holographic sight is offered on it now).
    const rifle = await modelTriangles(join(MODELS, 'guns/desert_storm_rifle.glb'));
    expect(blockedAt(rifle, { at: [0, 0.095, 0.25], scale: 1 }, file.kinds.reddot.glass)).toBe(true);
    for (const id of ['reddot', 'holo']) expect(blockedAt(rifle, weapons['core.burst_rifle'].mount, file.kinds[id].glass), id).toBe(false);
    // The gun behind a housing counts too: the Amarillo's rear block stands in a holographic sight's window.
    file.weapons['core.amarillo'] = { default: 'irons', allowed: ['irons', 'holo', 'x2'] };
    const behind = await buildOptics(file, only('core.amarillo'));
    expect(behind.problems.some((p) => /core\.amarillo: the gun behind a holo stands in its window/.test(p))).toBe(true);
    // And built by itself, its mount is the one the whole table keeps.
    const kept = (await asItIs()).weapons['core.burst_rifle'].mount;
    expect({ at: kept.at, scale: kept.scale }).toEqual({ at: weapons['core.burst_rifle'].mount.at, scale: weapons['core.burst_rifle'].mount.scale });
  }, 90000);

  it('the eye comes to a long gun\'s red dot or holographic sight, as near as nothing of the gun near it shows', async () => {
    // (Owner, 2026-11-23, "that scope tho": the Woodland SMG's red dot drawn three times its size, 0.55 m off.)
    const { weapons } = await asItIs();
    const all = readWeapons();
    const file = readOpticsFile();
    let fitted = 0;
    for (const [id, row] of Object.entries(weapons)) {
      const w = all.find((x) => x.id === id);
      const ones = row.allowed.filter((a) => ['tube', 'frame'].includes(file.kinds[a].housing));
      if (!ones.length || row.window) continue;
      if (w.view.hold?.style !== 'long') {
        expect(row.mount.eye, `${id}: a handgun is held out`).toBeUndefined();
        continue;
      }
      expect(row.mount.eye, id).toBeTypeOf('number');
      const depth = row.mount.at[2] - row.mount.eye;
      expect(depth, `${id}: the glass's distance from the eye`).toBeGreaterThanOrEqual(EYE_NEAREST - 1e-9);
      const tris = await modelTriangles(join(MODELS, w.view.model));
      const pts = surfacePoints(tris);
      for (const k of ones) {
        const g = file.kinds[k].glass;
        const y = row.mount.at[1] + g.rise * row.mount.scale;
        expect(nearShows(pts, row.mount.at[0], y, row.mount.eye, pictureAt(g.half[1] * row.mount.scale, depth)), `${id} ${k}: nothing near the eye shows`).toBe(false);
      }
      fitted++;
    }
    expect(fitted).toBeGreaterThan(12);
    // Nearer than the fit, the Assault Rifle's receiver would show cut open by the near plane (the Woodland SMG's did,
    // before it went to its own iron sights).
    const wood = weapons['core.rifle'];
    const tris = await modelTriangles(join(MODELS, all.find((x) => x.id === 'core.rifle').view.model));
    const g = file.kinds.reddot.glass;
    expect(nearShows(surfacePoints(tris), 0, wood.mount.at[1] + g.rise * wood.mount.scale, wood.mount.at[2] - 0.2, pictureAt(g.half[1] * wood.mount.scale, 0.2))).toBe(true);
  }, 90000);
});
