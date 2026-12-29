import type { MountDef, WeaponDefinition } from '@tiletrigger/shared';

/**
 * What a gun, a blade or a shield is drawn as while its own model can't be had (models.ts, `procedural/shape/<weapon>`):
 * a few plain boxes laid out by the weapon's own points (its grip, support, shoulder and muzzle), so the hands fit, the
 * flash leaves the barrel's end and the sights sit where the eye looks. Dark and neutral, and no bigger than the model
 * it stands for. Made in code: there is no second file that could fail as well.
 */
export interface ShapeBox {
  name: string;
  /** Width, height and length (x, y, z), and the middle, in the weapon's model space (+z the barrel, +y up). */
  size: [number, number, number];
  at: [number, number, number];
  tone: 'body' | 'metal' | 'grip' | 'hull' | 'dark';
  /** The part it turns with (a tank's gun): `at` is then from that part's own point. */
  on?: 'turret' | 'barrel';
  /** Turned about x (a raked grip, a stock's slope) and about z (a second box turned an eighth: a round tube). */
  tilt?: number;
  roll?: number;
}

export const SHAPE_TONES: Readonly<Record<ShapeBox['tone'], string>> = { body: '#3a3e44', metal: '#5a6068', grip: '#26282c', hull: '#8f959c', dark: '#30343a' };

/** How far above the muzzle's line the sights reach. */
const SIGHT = 0.022;

type P3 = readonly [number, number, number];
type Shaped = Pick<WeaponDefinition, 'category' | 'kind' | 'guard'> & { view: Pick<WeaponDefinition['view'], 'model' | 'hold' | 'muzzleAt' | 'modelScale'> };

/** A gun on a stand has no hands or muzzle to go by: how low, high, far back and far forward its own model reaches, and half its width (m). */
const STANDS: Readonly<Record<string, readonly [low: number, high: number, back: number, front: number, side: number]>> = {
  'guns/arc_cannon_turret.glb': [-0.61, 0.61, -0.59, 0.9, 0.41],
  'guns/sentry_turret.glb': [-0.31, 0.31, -0.74, 0.55, 0.37],
  'guns/tripod_mg.glb': [-0.32, 0.32, -0.47, 1.02, 0.5],
};

export function weaponShape(def: Shaped): ShapeBox[] {
  const { hold, muzzleAt, modelScale } = def.view;
  const out: ShapeBox[] = [];
  const add = (name: string, tone: ShapeBox['tone'], size: [number, number, number], at: [number, number, number], turn: { tilt?: number; roll?: number } = {}) => void out.push({ name, tone, size, at, ...turn });
  /** From one end to the other along the barrel, round enough from two boxes. */
  const tube = (name: string, tone: ShapeBox['tone'], width: number, y: number, from: number, to: number) => {
    const side = width * 0.92;
    for (const roll of [0, Math.PI / 4]) add(`${name}${roll ? '2' : ''}`, tone, [side, side * 0.72, to - from], [0, y, (from + to) / 2], { roll });
    add(`${name}3`, tone, [side * 0.72, side, to - from], [0, y, (from + to) / 2]);
  };
  const grip = hold.grip as P3;

  if (def.guard) {
    // A shield: its guard's own width and height (drawn scaled), its corners cut, a boss and a bar to hold it by.
    const [w, h] = [def.guard.size[0] / (modelScale?.[0] ?? 1), def.guard.size[1] / (modelScale?.[1] ?? 1)];
    add('face', 'body', [w * 0.98, h * 0.72, 0.022], [0, 0, 0.01]);
    add('faceTall', 'body', [w * 0.72, h * 0.98, 0.02], [0, 0, 0.01]);
    add('boss', 'metal', [w * 0.3, h * 0.2, 0.02], [0, 0, 0.025]);
    add('bar', 'grip', [0.12, 0.03, 0.025], [0, 0, grip[2] + 0.02]);
    return out;
  }
  if (hold.style === 'melee') {
    // Every blade is about as long before its middle as its handle is behind it.
    const end = Math.abs(grip[2]) + 0.07;
    const guard = Math.min(grip[2] + 0.09, end - 0.1);
    add('handle', 'grip', [0.024, 0.03, guard + end], [0, grip[1], (guard - end) / 2]);
    add('guard', 'metal', [0.03, 0.055, 0.014], [0, grip[1], guard]);
    add('blade', 'metal', [0.008, 0.042, end - guard - 0.03], [0, grip[1], (guard + end - 0.03) / 2]);
    add('tip', 'metal', [0.008, 0.022, 0.03], [0, grip[1], end - 0.015]);
    return out;
  }
  if (!muzzleAt) {
    // A gun on a stand (turrets, sentries).
    const [low, high, back, front, side] = STANDS[def.view.model] ?? [-0.3, 0.13, -0.3, 0.54, 0.15];
    const tall = high - low;
    const thick = tall * 0.38;
    const line = high - thick / 2;
    const nose = back + (front - back) * 0.6;
    add('body', 'body', [side * 0.8, thick, nose - back], [0, line, (nose + back) / 2]);
    tube('barrel', 'metal', thick * 0.36, line, nose - 0.02, front);
    add('post', 'metal', [side * 0.4, tall - thick, side * 0.4], [0, low + (tall - thick) / 2, 0]);
    add('foot', 'grip', [side * 1.8, tall * 0.08, Math.min(side * 1.8, -2 * back)], [0, low + tall * 0.04, 0]);
    return out;
  }
  const muzzle = muzzleAt as P3;
  const [, y, front] = muzzle;
  const handle = (height: number, width: number) => add('grip', 'grip', [width, height, 0.036], [0, grip[1] - 0.012, grip[2]], { tilt: 0.3 });
  const sights = (rear: number) => {
    add('sightFront', 'grip', [0.005, SIGHT, 0.008], [0, y + SIGHT / 2, front - 0.02]);
    for (const x of [-0.008, 0.008]) add(`sightRear${x < 0 ? 'L' : 'R'}`, 'grip', [0.005, SIGHT, 0.01], [x, y + SIGHT / 2, rear]);
  };

  if (hold.style === 'pistol') {
    const rear = Math.max(-front, grip[2] - 0.04);
    add('slide', 'metal', [0.022, 0.03, front - rear], [0, y - 0.005, (front + rear) / 2]);
    add('frame', 'body', [0.02, 0.018, (front - rear) * 0.8], [0, y - 0.028, rear + (front - rear) * 0.42]);
    const top = y - 0.02;
    const low = grip[1] - 0.018;
    add('grip', 'grip', [0.022, top - low, 0.036], [0, (top + low) / 2, grip[2]], { tilt: 0.16 });
    add('guard', 'body', [0.008, 0.006, 0.045], [0, y - 0.06, grip[2] + 0.05]);
    sights(rear + 0.015);
    return out;
  }

  const support = (hold.support ?? [0, 0, front / 2]) as P3;
  const shoulder = (hold.shoulder ?? [0, 0, -front]) as P3;
  if (def.category === 'explosive' && shoulder[2] > -front * 0.7) {
    // Carried on the shoulder: an open tube, wider at both ends.
    tube('tube', 'body', 0.07, y, -front + 0.05, front - 0.09);
    tube('mouth', 'metal', 0.09, y, front - 0.1, front);
    tube('vent', 'metal', 0.085, y, -front, -front + 0.07);
    handle(0.066, 0.03);
    add('foregrip', 'grip', [0.034, Math.max(0.04, y - support[1]), 0.05], [0, (y + support[1]) / 2 - 0.015, support[2]]);
    sights(grip[2]);
    return out;
  }
  const rear = Math.max(shoulder[2], -front) + 0.006;
  // The body between the hands, the forestock under the front one, and the barrel out of it.
  const back = Math.max(grip[2] - 0.05, rear + 0.03);
  const fore = Math.max(support[2] - 0.05, back + 0.08);
  const nose = Math.min(support[2] + 0.09, front - 0.04);
  const wide = def.category === 'explosive' || def.category === 'special';
  const bottom = Math.min(y - 0.05, grip[1] + 0.012);
  add('body', 'body', [wide ? 0.06 : 0.038, y + 0.008 - bottom, fore - back], [0, (y + 0.008 + bottom) / 2, (fore + back) / 2]);
  const under = Math.min(support[1], y - 0.03);
  add('fore', 'grip', [wide ? 0.054 : 0.04, y + 0.004 - under, Math.max(0.05, nose - fore)], [0, (y + 0.004 + under) / 2, (nose + fore) / 2]);
  tube('barrel', 'metal', wide ? 0.065 : def.category === 'shotgun' ? 0.034 : 0.022, y, nose - 0.01, front);
  if (def.category === 'shotgun') tube('tubeUnder', 'metal', 0.026, y - 0.032, nose - 0.01, front - 0.06);
  // The stock slopes from the body down to the shoulder.
  const high = y - 0.02;
  const reach = Math.max(0.02, back - rear);
  const drop = Math.atan2(high - shoulder[1], reach);
  add('stock', 'body', [0.03, 0.045, reach / Math.max(0.5, Math.cos(drop)) - 0.01], [0, (high + shoulder[1]) / 2, (back + rear) / 2], { tilt: -drop });
  add('butt', 'grip', [0.034, 0.09, 0.022], [0, shoulder[1], rear + 0.011]);
  handle(0.08, 0.03);
  if (def.category === 'rifle' || def.category === 'smg') {
    const low = Math.max(-0.095, grip[1] - 0.1);
    const z = Math.min(grip[2] + 0.11, fore - 0.02);
    add('magazine', 'metal', [0.024, bottom - low, 0.045], [0, (bottom + low) / 2, z], { tilt: -0.14 });
  }
  if (def.category === 'sniper') {
    tube('scope', 'grip', 0.028, y + 0.024, grip[2] + 0.04, grip[2] + 0.22);
  } else sights(back + 0.02);
  return out;
}

/** A vehicle's stand-in: its boxes, and where its turning gun turns (MountDef.turret). */
export interface HullShape {
  boxes: ShapeBox[];
  turret?: [number, number, number];
  /** From the turret's point. */
  barrel?: [number, number, number];
}

/**
 * What a vehicle is drawn as while its own model can't be had (`procedural/hull/<mount>`): a plain block hull the size
 * of its own box, its deck under the seats so whoever sits in it is seen and sees out, lighter than its trim so its
 * team's paint shows. The nose is lower than the rest and has two lamps: which way it faces reads from afar.
 */
export function mountShape(def: Pick<MountDef, 'half' | 'seats' | 'rideHeight' | 'vehicle' | 'scale' | 'turret'>): HullShape {
  const boxes: ShapeBox[] = [];
  const k = 1 / (def.scale ?? 1);
  const add = (name: string, tone: ShapeBox['tone'], size: [number, number, number], at: [number, number, number], more: Partial<ShapeBox> = {}) =>
    void boxes.push({ name, tone, size: size.map((v) => v * k) as [number, number, number], at: at.map((v) => v * k) as [number, number, number], ...more });
  const [hx, hy, hz] = def.half;
  // Stood on the ground by its lowest point, lifted by its ride height (mountVisuals.ts).
  const ride = def.rideHeight ?? (def.vehicle?.hover ? 0.35 : 0);
  const top = 2 * hy - ride;
  const seat = Math.min(...def.seats.map((s) => s.offset[1]), 2 * hy) - ride;
  const deck = Math.max(0.25, Math.min(top * 0.75, Math.max(top * 0.4, seat - 0.05)));
  const nose = deck * 0.72;
  const wide = 2 * hx * 0.94;
  add('hull', 'hull', [wide, deck, hz * 1.5], [0, deck / 2, -hz * 0.25]);
  add('nose', 'hull', [wide * 0.9, nose, hz * 0.5], [0, nose / 2, hz * 0.75]);
  add('skirt', 'dark', [2 * hx, deck * 0.3, hz * 1.9], [0, deck * 0.17, 0]);
  for (const side of [-1, 1]) add(`lamp${side}`, 'metal', [wide * 0.14, 0.1, 0.04], [side * wide * 0.33, nose * 0.8, hz - 0.01]);
  // A dark sill before the first seat: the front of the cab, below whoever sits there.
  const first = Math.max(...def.seats.map((s) => s.offset[2]), -hz) + 0.8;
  if (first < hz - 0.2) add('sill', 'dark', [wide * 0.72, 0.26, 0.16], [0, (first < hz / 2 ? deck : nose) + 0.12, first]);
  // A block behind the last seat, as high as the vehicle's box, where there is room for one.
  const last = Math.min(...def.seats.map((s) => s.offset[2]), hz) - 0.55;
  if (last + hz > 0.3 && !def.turret) add('tail', 'hull', [wide * 0.8, top - deck, last + hz - 0.05], [0, (top + deck) / 2, (last - hz) / 2]);
  if (def.vehicle?.fly) for (const side of [-1, 1]) add(`fin${side}`, 'dark', [0.08, top - deck + 0.3, hz * 0.4], [side * hx * 0.9, (top + deck + 0.3) / 2, -hz * 0.75]);
  if (!def.turret) return { boxes };
  add('turretBody', 'hull', [hx * 1.15, 0.6, hz * 0.75], [0, 0.32, 0], { on: 'turret' });
  add('gun', 'dark', [0.16, 0.16, hz * 0.95], [0, 0, hz * 0.475], { on: 'barrel' });
  return { boxes, turret: [0, deck * k, 0], barrel: [0, 0.34 * k, hz * 0.36 * k] };
}
