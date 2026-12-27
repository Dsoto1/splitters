/**
 * Rounds that nearly got you (sound pass 3; docs/AUDIO.md "Near misses"): a rifle's cracks past your head, a pistol's
 * whizzes, as long after the shot as it takes to you and louder the closer; one that lands beside you snaps or thups
 * and now and then sings off (audio/nearMiss.ts); all of it is "Shots nearby" on screen.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { CORE_WEAPONS, getWeapon, type GameEvent, type Vec3 } from '@tiletrigger/shared';
import { CRACK_FROM, CRACK_NEAR, NearMiss, PASS_APART, RICOCHET_APART, SNAP_APART, WHIZZ_NEAR, grazeOf, lineClear, passOf, type Head } from '../src/audio/nearMiss.ts';
import { SOUNDS, type PlayOptions } from '../src/audio/audio.ts';
import { CAPTION_RULES, captionRule } from '../src/game/soundCaptions.ts';

type Shot = Extract<GameEvent, { e: 'shot' }>;
type P3 = [number, number, number];
const EYE = 1.6;
const rifle = getWeapon('core.rifle');
const pistol = getWeapon('core.pistol');
const shotgun = getWeapon('core.shotgun');
const railgun = getWeapon('core.railgun');
/** You: slot 0, standing at (x, 0, z). */
const you = (x = 0, z = 0, slot = 0): Head => ({ slot, x, y: EYE, z, feet: 0 });
const shot = (from: P3, to: P3[], more: Partial<Shot> = {}): Shot => ({ e: 'shot', s: 7, w: 'core.rifle', from, to, hit: to.map(() => null), ...more }) as Shot;

let played: { id: string; opts: PlayOptions & { at: Vec3 }; same: object }[] = [];
let walls = false;
let flat = 1;
let dice = 0;
let rays = 0;
const near = () =>
  new NearMiss(
    { play: (id: string, opts: PlayOptions) => void played.push({ id, opts: { ...opts, at: { ...opts.at! } }, same: opts }) } as never,
    () => (rays++, !walls),
    () => (rays++, flat),
    () => dice,
  );
beforeEach(() => {
  played = [];
  walls = false;
  flat = 1;
  dice = 0;
  rays = 0;
});

describe('how a gun\'s rounds go by', () => {
  it('faster than sound it cracks, slower it whizzes, a beam whizzes higher; blades, launchers and the grapple don\'t', () => {
    const of = (id: string) => passOf(CORE_WEAPONS[id]!);
    for (const id of ['core.rifle', 'core.burst_rifle', 'core.battle_rifle', 'core.marksman', 'core.sniper', 'core.lmg', 'core.anti_materiel', 'core.mount_mg']) expect(of(id)?.sound, id).toBe('bullet.crack');
    for (const id of ['core.pistol', 'core.smg', 'core.machine_pistol', 'core.hand_cannon', 'core.shotgun', 'core.auto_shotgun', 'core.gilded_pistol', 'core.sentry_gun']) expect(of(id), id).toMatchObject({ sound: 'bullet.flyby', bullet: true });
    for (const id of ['core.railgun', 'core.laser_rifle', 'core.nova6']) expect(of(id), id).toMatchObject({ sound: 'bullet.flyby', bullet: false, speed: 0 });
    for (const id of ['core.knife', 'core.katana', 'core.grapple', 'core.launcher', 'core.rockets', 'core.crossbow']) expect(of(id), id).toBeNull();
    // (But the Battle Axe has a blunderbuss in its haft.)
    expect(of('core.battle_axe')).toBeNull();
    expect(passOf(CORE_WEAPONS['core.battle_axe']!, true)).toMatchObject({ sound: 'bullet.flyby', bullet: true });
    expect(passOf(CORE_WEAPONS['core.spear']!, true)).toBeNull();
    // Every gun with rounds that fly, by their speed alone.
    for (const def of Object.values(CORE_WEAPONS)) {
      const p = passOf(def);
      if (p?.speed) expect(p.sound === 'bullet.crack', def.id).toBe(p.speed >= CRACK_FROM);
    }
    // The heaviest go by lower.
    expect(of('core.anti_materiel')!.rate).toBeLessThan(of('core.sniper')!.rate);
  });

  it('has several takes of each, close by only', () => {
    for (const [id, least] of [['bullet.crack', 4], ['bullet.flyby', 4], ['bullet.snap', 3], ['bullet.ricochet', 3], ['bullet.thup', 2]] as const) {
      const s = SOUNDS[id]!;
      expect(Array.isArray(s.variants) ? s.variants.length : 0, id).toBeGreaterThanOrEqual(least);
      expect(['near', 'mid'], id).toContain(s.range);
    }
  });
});

describe('a round going by', () => {
  it('sounds where it passes your head, as long after the shot as it flies, louder the closer', () => {
    const n = near();
    n.shot(shot([1, EYE, -41], [[1, EYE, 40]]), rifle, [you()], 1, 0);
    expect(played).toHaveLength(1);
    expect(played[0]).toMatchObject({ id: 'bullet.crack', opts: { at: { x: 1, y: EYE, z: 0 } } });
    expect(played[0]!.opts.delay).toBeCloseTo(41 / 820);
    n.shot(shot([3, EYE, -41], [[3, EYE, 40]]), rifle, [you()], 1, 100);
    expect(played).toHaveLength(2);
    expect(played[1]!.opts.gain!).toBeLessThan(played[0]!.opts.gain!);
    // A rifle's crack is heard at three metres, a pistol's round only within two and a half, and as a whizz.
    n.shot(shot([-3, EYE, -41], [[-3, EYE, 40]]), pistol, [you()], 1, 200);
    expect(played).toHaveLength(2);
    n.shot(shot([-2, EYE, -41], [[-2, EYE, 40]]), pistol, [you()], 1, 300);
    expect(played[2]!.id).toBe('bullet.flyby');
    expect(played[2]!.opts.delay).toBeCloseTo(41 / 375);
    expect(CRACK_NEAR).toBeGreaterThan(WHIZZ_NEAR);
  });

  it('is silent when it goes wide, ends short of you, passes right by the gun, is yours or hit you', () => {
    const n = near();
    n.shot(shot([4, EYE, -40], [[4, EYE, 40]]), rifle, [you()], 1, 0);
    n.shot(shot([1, EYE, -40], [[1, EYE, -10]]), rifle, [you()], 1, 100);
    n.shot(shot([1, EYE, -2], [[1, EYE, 40]]), rifle, [you()], 1, 200);
    n.shot(shot([1, EYE, -40], [[1, EYE, 40]], { s: 0 }), rifle, [you()], 1, 300);
    n.shot(shot([0.2, EYE, -40], [[0, EYE, 0]], { hit: [0] }), rifle, [you()], 1, 400);
    n.shot(shot([1, EYE, -40], []), rifle, [you()], 1, 500);
    n.shot(shot([1, EYE, -40], [[1, EYE, 40]]), rifle, [you()], 0, 600);
    expect(played).toEqual([]);
    expect(rays).toBe(0);
  });

  it('is one a shot, the nearest pellet\'s, and on a shared screen by whoever it comes nearest to', () => {
    const n = near();
    const pellets: P3[] = [-6, -3, 1.5, 5].map((x) => [x, EYE, 20]);
    n.shot(shot([0, EYE, -10], pellets), shotgun, [you()], 1, 0);
    expect(played).toHaveLength(1);
    expect(played[0]!.opts.at.x).toBeCloseTo(0.5, 1);
    n.shot(shot([20.5, EYE, -40], [[20.5, EYE, 40]]), rifle, [you(), you(20, 0, 3)], 2, 100);
    expect(played[1]!.opts.at.x).toBeCloseTo(20.5);
  });

  it('keeps a machine gun\'s burst apart round by round, and a crowd\'s fire from a buzz', () => {
    const n = near();
    // 900 rounds a minute: one every 67 ms.
    for (let i = 0; i < 6; i++) n.shot(shot([1, EYE, -40], [[1, EYE, 40]]), rifle, [you()], 1, i * 67);
    expect(played).toHaveLength(6);
    played = [];
    // Ten guns in the same tenth of a second.
    for (let i = 0; i < 10; i++) n.shot(shot([1, EYE, -40], [[1, EYE, 40]], { s: 10 + i }), rifle, [you()], 1, 1000 + i * 10);
    expect(played.length).toBeLessThanOrEqual(Math.ceil(100 / PASS_APART));
    // The options are one object, used again.
    expect(new Set(played.map((p) => p.same)).size).toBe(1);
  });

  it('follows a round still in the air on to you, with its drop, but not through a wall or through your body', () => {
    const n = near();
    // 200 m off: after this tick the round is 14 m out.
    const far = (x: number, more: Partial<Shot> = {}) => shot([x, EYE, -200], [[x, EYE, -186]], { fl: [0], v: 820, g: 9.81, ...more });
    n.shot(far(1), rifle, [you()], 1, 0);
    expect(played).toHaveLength(1);
    expect(played[0]!.opts.delay).toBeCloseTo(200 / 820);
    expect(played[0]!.opts.at.y).toBeCloseTo(EYE - 0.5 * 9.81 * (200 / 820) ** 2, 3);
    expect(rays).toBe(1);
    walls = true;
    n.shot(far(1), rifle, [you()], 1, 1000);
    expect(played).toHaveLength(1);
    expect(n.stats.blocked).toBe(1);
    walls = false;
    // Through your chest: its own hit tells that.
    n.shot(far(0.2), rifle, [you()], 1, 2000);
    expect(played).toHaveLength(1);
    // Not in the air any more (it struck something 14 m out), or past the gun's reach.
    n.shot(far(1, { fl: undefined }), rifle, [you()], 1, 3000);
    n.shot(shot([1, EYE, -rifle.range - 5], [[1, EYE, -rifle.range + 9]], { fl: [0] }), rifle, [you()], 1, 4000);
    expect(played).toHaveLength(1);
  });

  it('is over your head when you lie down', () => {
    const n = near();
    const lying: Head = { slot: 0, x: 0, y: 0.45, z: 0, feet: 0 };
    n.shot(shot([0, 1.4, -200], [[0, 1.4, -186]], { fl: [0], v: 820, g: 0 }), rifle, [lying], 1, 0);
    expect(played).toHaveLength(1);
    n.shot(shot([0, 1.4, -200], [[0, 1.4, -186]], { fl: [0], v: 820, g: 0 }), rifle, [you()], 1, 1000);
    expect(played).toHaveLength(1);
  });
});

describe('a round landing beside you', () => {
  const land = (n: NearMiss, surface: string, at: P3, now: number, o: { by?: number; def?: typeof rifle; heads?: Head[] } = {}) => {
    const heads = o.heads ?? [you()];
    n.landed(surface, o.by ?? 7, [20, EYE, 0], at, o.def ?? rifle, heads, heads.length, now);
  };

  it('snaps on hard ground, pitched by what it is, and thups in soft; farther off only the surface\'s own sound is heard', () => {
    dice = 0.99;
    const n = near();
    land(n, 'impact.stone', [1, 0, 0], 0);
    land(n, 'impact.metal', [1, 0, 0], 100);
    land(n, 'impact.wood', [1, 0, 0], 200);
    land(n, 'impact.soft', [1, 0, 0], 300);
    expect(played.map((p) => p.id)).toEqual(['bullet.snap', 'bullet.snap', 'bullet.snap', 'bullet.thup']);
    expect(played[1]!.opts.rate!).toBeGreaterThan(played[0]!.opts.rate!);
    expect(played[2]!.opts.rate!).toBeLessThan(played[0]!.opts.rate!);
    expect(played[0]!.opts.at).toEqual({ x: 1, y: 0, z: 0 });
    played = [];
    land(n, 'impact.stone', [8, 0, 0], 400);
    land(n, 'impact.water', [1, 0, 0], 500);
    land(n, 'impact.stone', [1, 0, 0], 600, { by: 0 });
    land(n, 'impact.stone', [1, 0, 0], 700, { def: railgun });
    expect(played).toEqual([]);
    // (Your own round beside your neighbour is theirs to hear.)
    land(n, 'impact.stone', [21, 0, 0], 800, { by: 0, heads: [you(), you(20, 0, 3)] });
    expect(played).toHaveLength(1);
  });

  it('sings off metal and stone, more often the flatter it came in, never off wood or earth, and not all at once', () => {
    const sung = (surface: string, d: number, f: number) => {
      played = [];
      dice = d;
      flat = f;
      land(near(), surface, [3, 0, 0], 0);
      return played.some((p) => p.id === 'bullet.ricochet');
    };
    expect(sung('impact.metal', 0.5, 1)).toBe(true);
    expect(sung('impact.metal', 0.5, 0)).toBe(false);
    expect(sung('impact.stone', 0.05, 0)).toBe(true);
    expect(sung('impact.stone', 0.6, 1)).toBe(false);
    expect(sung('impact.wood', 0, 1)).toBe(false);
    expect(sung('impact.soft', 0, 1)).toBe(false);
    played = [];
    dice = 0;
    const n = near();
    for (let i = 0; i < 20; i++) land(n, 'impact.metal', [3, 0, 0], i * 10);
    expect(played.filter((p) => p.id === 'bullet.snap').length).toBeLessThanOrEqual(1 + Math.floor(190 / SNAP_APART));
    expect(played.filter((p) => p.id === 'bullet.ricochet').length).toBeLessThanOrEqual(1 + Math.floor(190 / RICOCHET_APART));
  });
});

describe('on screen', () => {
  it('all of it is "Shots nearby", one line for a round\'s snap and its ricochet', () => {
    for (const id of ['bullet.crack', 'bullet.flyby', 'bullet.snap', 'bullet.thup', 'bullet.ricochet']) expect(CAPTION_RULES[captionRule(id)]?.text, id).toBe('Shots nearby');
    const n = near();
    n.landed('impact.metal', 7, [20, EYE, 0], [1, 0, 0], rifle, [you()], 1, 0);
    expect(played.map((p) => p.id)).toEqual(['bullet.snap', 'bullet.ricochet']);
    const said = (p: (typeof played)[number]) => CAPTION_RULES[captionRule(p.opts.caption ?? p.id)]?.text ?? null;
    expect(played.map(said)).toEqual(['Shots nearby', null]);
    n.landed('impact.metal', 7, [20, EYE, 0], [1, 0, 0], rifle, [you()], 1, 500);
    expect(said(played[2]!)).toBe('Shots nearby');
  });
});

describe('the two questions to the level', () => {
  /** A wall at x = 10, facing you. */
  const cast = (from: Vec3, dir: Vec3, max: number) => {
    const d = (10 - from.x) / dir.x;
    return d > 0 && d <= max ? { dist: d, normal: { x: -1, y: 0, z: 0 } } : null;
  };
  it('whether anything stands between, and how flat a round came in', () => {
    expect(lineClear(cast, { x: 0, y: 1, z: 0 }, { x: 9, y: 1, z: 0 })).toBe(true);
    expect(lineClear(cast, { x: 0, y: 1, z: 0 }, { x: 12, y: 1, z: 0 })).toBe(false);
    expect(lineClear(cast, { x: 3, y: 1, z: 0 }, { x: 3, y: 1, z: 0 })).toBe(true);
    expect(grazeOf(cast, { x: 0, y: 1, z: 0 }, { x: 10, y: 1, z: 0 })).toBeCloseTo(0);
    expect(grazeOf(cast, { x: 9, y: 1, z: -10 }, { x: 10, y: 1, z: 0 })).toBeGreaterThan(0.85);
    // Something else than the level (a crate, a door): neither.
    expect(grazeOf(cast, { x: 0, y: 1, z: 0 }, { x: 5, y: 1, z: 0 })).toBe(0.5);
  });
});
