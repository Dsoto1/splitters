import { describe, expect, it } from 'vitest';
import { EDGE, GUN, RAIL, RAIL_CELLS, RAIL_MET, RAIL_NUMBERS, RAIL_TEXELS, RailPlaces, RailSway, RailTurns, SHEET_POINTS, SHEET_TIMES, beamAcross, beamAlong, beamAt, beamFrame, castGrid, nearGain, netFor, seenAt, sheetOf, sheetShade, type Laid, type RailCast, type V3 } from '../src/game/railLightPlan.ts';

/** A box between two corners, for rays. */
type Box = readonly [V3, V3];
const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => [{ x: x0, y: y0, z: z0 }, { x: x1, y: y1, z: z1 }];
const rays = (boxes: readonly Box[]): RailCast => (o, d, max, normal) => {
  let best = Infinity;
  let face: 'x' | 'y' | 'z' = 'y';
  for (const [a, b] of boxes) {
    let t0 = 0;
    let t1 = Infinity;
    let on: 'x' | 'y' | 'z' = 'y';
    for (const k of ['x', 'y', 'z'] as const) {
      const p = (a[k] - o[k]) / d[k];
      const q = (b[k] - o[k]) / d[k];
      if (Number.isNaN(p) || Number.isNaN(q)) continue;
      if (Math.min(p, q) > t0) {
        t0 = Math.min(p, q);
        on = k;
      }
      t1 = Math.min(t1, Math.max(p, q));
    }
    if (t0 <= t1 && t0 < best) {
      best = t0;
      face = on;
    }
  }
  if (best > max) return null;
  if (normal) Object.assign(normal, { x: 0, y: 0, z: 0, [face]: -Math.sign(d[face]) });
  return best;
};
const GROUND = box(-50, -1, -50, 50, 0, 50);
/** A wall 3 m ahead with a doorway 1 m wide and 2.1 m high, and the next room's far wall at 7 m. */
const DOORWAY = [GROUND, box(-20, 0, 3, -0.5, 4, 3.2), box(0.5, 0, 3, 20, 4, 3.2), box(-0.5, 2.1, 3, 0.5, 4, 3.2), box(-20, 0, 7, 20, 6, 7.2)];
const beam = (o: V3, d: V3, boxes: readonly Box[]) => {
  const f = beamFrame(o, d);
  const cells = grid(f, boxes);
  return { f, cells, at: (x: number, y: number, z: number) => seenAt(f, cells, { x, y, z }) };
};
const grid = (f: ReturnType<typeof beamFrame>, boxes: readonly Box[], exact = false, met = new Float32Array(RAIL_MET)) => {
  const cells = new Float32Array(RAIL_NUMBERS);
  castGrid(f, rays(boxes), met, cells, 0, exact);
  return cells;
};

describe('RAIL-LIGHT: what a rail light lights and what stops it', () => {
  it('a wall is lit all over, straight on and at a slant, and nothing behind it', () => {
    // A 20 cm wall 5 m ahead, and one that runs away at 60 degrees' slant (many small boxes would do; a big turned one here: the ground, seen flat).
    const { at } = beam({ x: 0, y: 1.4, z: 0 }, { x: 0, y: 0, z: 1 }, [GROUND, box(-20, 0, 5, 20, 6, 5.2)]);
    for (let x = -2; x <= 2; x += 0.37) for (let y = 0.2; y <= 3; y += 0.41) expect(at(x, y, 5)).toBeCloseTo(x * x + (y - 1.4) ** 2 < (5 * Math.tan(RAIL.half)) ** 2 * 0.98 ? 1 : at(x, y, 5), 5);
    for (let x = -3; x <= 3; x += 0.5) for (const z of [5.6, 6, 8, 12]) for (const y of [0, 1.4, 2.5]) expect(at(x, y, z)).toBe(0);
  });

  it('the inside of a shut door is dark to whoever looks from the other side (its two wings meet with a hair\'s breadth between them)', () => {
    // A door 20 cm thick, 2.5 m off and 8 m off; its near face as the match has it, and as drawn, 6 cm further back.
    for (const [far, deep] of [[2.5, 0.12], [8, 0.19]] as const) {
      const { f, cells } = beam({ x: 0, y: 1.4, z: 0 }, { x: 0, y: 0, z: 1 }, [GROUND, box(-20, 0, far, 20, 4, far + 0.2)]);
      const lit = (z: number, beyond: number) => seenAt(f, cells, { x: 0.02, y: 1.5, z }, 0, beyond);
      expect(lit(far + 0.06, 0)).toBe(1);
      expect(lit(far, 1)).toBe(1);
      for (let z = far + deep; z <= far + 0.2; z += 0.01) expect(lit(z, 1), `${far} m, ${(z - far).toFixed(2)} m in`).toBeLessThan(0.05);
    }
  });

  it('the floor in front is lit without gaps, near and far', () => {
    const { at } = beam({ x: 0, y: 1.4, z: 0 }, { x: 0, y: -0.12, z: 1 }, [GROUND]);
    for (let z = 4; z <= 22; z += 0.31) expect(at(0, 0, z)).toBeGreaterThan(0.99);
  });

  it('through an open window or door it goes on; beside the opening the wall stops it', () => {
    // A wall 3 m ahead with an opening 1.2 m wide and 1.2 m high in the middle.
    const wall = [box(-10, 0, 3, -0.6, 4, 3.2), box(0.6, 0, 3, 10, 4, 3.2), box(-0.6, 0, 3, 0.6, 0.9, 3.2), box(-0.6, 2.1, 3, 0.6, 4, 3.2)];
    const { at } = beam({ x: 0, y: 1.5, z: 0 }, { x: 0, y: 0, z: 1 }, [GROUND, ...wall, box(-10, 0, 8, 10, 6, 8.2)]);
    // On the far wall, 8 m off: the opening's picture is 3.2 m wide there; its middle is lit, a metre outside it is dark.
    expect(at(0, 1.5, 8)).toBe(1);
    expect(at(0.8, 1.5, 8)).toBe(1);
    expect(at(2.7, 1.5, 8)).toBe(0);
    expect(at(-2.7, 1.5, 8)).toBe(0);
    // A closed door in it: nothing behind.
    const shut = beam({ x: 0, y: 1.5, z: 0 }, { x: 0, y: 0, z: 1 }, [GROUND, ...wall, box(-0.6, 0.9, 3.05, 0.6, 2.1, 3.1), box(-10, 0, 8, 10, 6, 8.2)]);
    for (let x = -3; x <= 3; x += 0.2) expect(shut.at(x, 1.5, 8)).toBe(0);
  });

  it('a floor over the gun keeps the storey above dark', () => {
    const { at } = beam({ x: 0, y: 1.4, z: 0 }, { x: 0, y: 0.6, z: 1 }, [GROUND, box(-20, 3, -20, 20, 3.3, 20)]);
    for (let z = 1; z < 10; z += 0.5) for (let x = -3; x <= 3; x += 0.6) for (const y of [3.7, 4.4, 5.5]) expect(at(x, y, z)).toBe(0);
    expect(at(0, 3, 2.6)).toBeGreaterThan(0.99);
  });

  it('behind a crate it is dark, beside the crate the wall is lit', () => {
    const { at } = beam({ x: 0, y: 1.4, z: 0 }, { x: 0, y: 0, z: 1 }, [GROUND, box(-0.5, 0, 2, 0.5, 1.2, 3), box(-20, 0, 7, 20, 6, 7.2)]);
    expect(at(0, 0.5, 7)).toBe(0);
    expect(at(0, 2.4, 7)).toBe(1);
    expect(at(2.6, 1.4, 7)).toBe(1);
  });

  it('bright in the middle, soft at the edge, weaker with distance, out at its reach, held back at the gun itself', () => {
    const across = [0, 0.2, 0.4, 0.6, 0.8, 0.95].map(beamAcross);
    expect(across).toEqual([...across].sort((a, b) => b - a));
    expect(across[0]).toBeCloseTo(1, 5);
    expect(beamAcross(0.95)).toBeLessThan(0.02);
    expect(beamAcross(1)).toBe(0);
    const along = [1, 3, 6, 12, 20, RAIL.reach].map(beamAlong);
    expect(along).toEqual([...along].sort((a, b) => b - a));
    expect(beamAlong(RAIL.reach)).toBe(0);
    expect(beamAlong(0.15)).toBe(0);
    // Straight up or down has a frame too.
    for (const y of [1, -1]) {
      const f = beamFrame({ x: 0, y: 0, z: 0 }, { x: 0, y, z: 0 });
      expect([Math.hypot(f.r.x, f.r.y, f.r.z), Math.hypot(f.u.x, f.u.y, f.u.z), f.r.x * f.u.x + f.r.y * f.u.y + f.r.z * f.u.z]).toEqual([1, 1, 0]);
    }
  });

  it('no dark line where a floor, two walls and a ceiling meet, seen straight or askew', () => {
    const room = [GROUND, box(-20, 0, 6, 20, 3, 6.2), box(2, 0, -5, 2.2, 3, 6.2), box(-20, 3, -20, 20, 3.2, 20)];
    for (const yaw of [0, 0.2, 0.45]) {
      const { at } = beam({ x: 0, y: 1.4, z: 0 }, { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }, room);
      const lit = (x: number, y: number, z: number) => {
        const d = { x: x * Math.cos(yaw) - z * Math.sin(yaw), z: x * Math.sin(yaw) + z * Math.cos(yaw) };
        return Math.hypot(d.x, y - 1.4) < d.z * Math.tan(RAIL.half) * 0.93;
      };
      for (let k = -0.6; k <= 0.6; k += 0.05) {
        // Along the floor's edge at the far wall, up the corner of the two walls, along the ceiling's edge.
        for (const p of [[k * 3, Math.max(0, k * 0.3), k < 0 ? 6 + k * 0.5 : 6], [k > 0 ? 2 : 2 + k * 0.5, 1.4, k > 0 ? 6 - k * 0.5 : 6], [k * 3, k < 0 ? 3 : 3 - k * 0.3, k < 0 ? 6 + k * 0.5 : 6]] as const) {
          if (lit(p[0], p[1], p[2])) expect(at(p[0], p[1], p[2]), `${yaw} ${p.join(' ')}`).toBeGreaterThan(0.9);
        }
      }
    }
  });

  it('a pole throws a soft shadow of its own, and no more', () => {
    const { at } = beam({ x: 0, y: 1.4, z: 0 }, { x: 0, y: 0, z: 1 }, [GROUND, box(-0.15, 0, 3, 0.15, 4, 3.3), box(-20, 0, 8, 20, 6, 8.2)]);
    expect(at(0, 1.4, 8)).toBeLessThan(0.05);
    expect(at(1.4, 1.4, 8)).toBe(1);
    expect(at(-1.4, 1.4, 8)).toBe(1);
  });

  it('light through a doorway has straight sides where they belong, wherever the gun is and looks', () => {
    for (const x of [-0.9, -0.3, 0, 0.42, 1.1])
      for (const yaw of [-0.31, -0.1, 0.02, 0.17, 0.33]) {
        const o = { x, y: 1.4, z: 0.2 };
        const { f, at } = beam(o, { x: Math.sin(yaw), y: 0.03, z: Math.cos(yaw) }, DOORWAY);
        const inside = (px: number, py: number) => {
          const d = { x: px - x, y: py - 1.4, z: 6.8 };
          const z = d.x * f.d.x + d.y * f.d.y + d.z * f.d.z;
          return Math.sqrt(d.x ** 2 + d.y ** 2 + d.z ** 2 - z * z) < z * Math.tan(RAIL.half) * 0.8;
        };
        // The doorway's sides on the far wall, seen from the gun: past the wall's near corner or its far one, whichever is in the way.
        const past = (from: number, edge: number) => [3, 3.2].map((z) => from + ((edge - from) * 6.8) / (z - 0.2));
        const left = Math.max(...past(x, -0.5));
        const right = Math.min(...past(x, 0.5));
        const top = Math.min(...past(1.4, 2.1));
        for (const y of [0.4, 1.2, 2, 2.6]) {
          for (const [px, lit] of [[left + 0.12, 1], [left - 0.12, 0], [right - 0.12, 1], [right + 0.12, 0]] as const) if (inside(px, y) && y < top - 0.1) expect(Math.abs(at(px, y, 7) - lit), `gun at ${x}, looking ${yaw}, wall at ${px.toFixed(2)}, ${y}`).toBeLessThan(0.1);
        }
      }
  });

  it('turning the gun moves no shadow: the rays keep their directions in the world', () => {
    const room = [...DOORWAY, box(-0.1, 0, 5, 0.02, 3, 5.12), box(0.2, 0.7, 4.5, 1.4, 0.76, 5.4)];
    const o = { x: 0.3, y: 1.45, z: 0 };
    const spots: V3[] = [];
    for (let x = -2.4; x <= 2.4; x += 0.11) for (let y = 0.1; y < 3; y += 0.13) spots.push({ x, y, z: 7 }, { x, y: 0, z: 3.4 + y });
    let last: (number | null)[] | null = null;
    let seen = 0;
    for (let k = 0; k < 90; k++) {
      const yaw = -0.4 + k * 0.009;
      const pitch = -0.05 + 0.12 * Math.sin(k / 9);
      const f = beamFrame(o, { x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) });
      const cells = grid(f, room);
      const now: (number | null)[] = spots.map((p) => {
        const d = { x: p.x - o.x, y: p.y - o.y, z: p.z - o.z };
        const z = d.x * f.d.x + d.y * f.d.y + d.z * f.d.z;
        return z > 0.1 && Math.sqrt(Math.max(0, d.x ** 2 + d.y ** 2 + d.z ** 2 - z * z)) < z * Math.tan(RAIL.half) * 0.75 ? seenAt(f, cells, p) : null;
      });
      if (last) now.forEach((v, i) => (v !== null && last![i] !== null ? (seen++, expect(Math.abs(v - last![i]!), `frame ${k}, ${JSON.stringify(spots[i])}`).toBeLessThan(0.02)) : undefined));
      last = now;
    }
    expect(seen).toBeGreaterThan(5000);
  });

  it('a thing narrower than the rays are apart throws no shadow, so none comes and goes as you walk by', () => {
    for (const wide of [0.05, 0.1, 0.16]) for (let x = -0.5; x <= 0.5; x += 0.02) {
      const { at } = beam({ x, y: 1.4, z: 0 }, { x: 0, y: 0, z: 1 }, [GROUND, box(-wide / 2, 0, 3, wide / 2, 4, 3.02), box(-20, 0, 7, 20, 6, 7.2)]);
      for (let px = -0.6; px <= 0.6; px += 0.1) for (const y of [1, 1.4, 2]) expect(at(px, y, 7), `${wide} m wide, gun at ${x.toFixed(2)}, wall at ${px.toFixed(1)}`).toBeGreaterThan(0.9);
    }
  });

  it('looking steeply up or down the rays go with the gun; else their net stays put and only moves on by whole steps', () => {
    const net = (yaw: number, pitch: number) => netFor(beamFrame({ x: 0, y: 0, z: 0 }, { x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) }));
    /** How far a number is from the nearest whole one and a half (twelve rays: the middle is between two). */
    const offStep = (v: number) => Math.abs(v - 0.5 - Math.round(v - 0.5));
    expect([net(1, 0.9).yaw, net(1, -0.9).yaw, net(0, Math.PI / 2).yaw]).toEqual([GUN, GUN, GUN]);
    for (let k = 0; k < 200; k++) {
      const yaw = -Math.PI + 0.0314 * k;
      const n = net(yaw, 0.1 * Math.sin(k));
      // Its rays: whole steps round the circle, and the middle no more than half a step from where the gun looks.
      expect(offStep(n.yaw / n.turn)).toBeLessThan(1e-6);
      expect(offStep((2 * Math.PI) / n.turn - 0.5)).toBeLessThan(1e-6);
      expect(Math.abs(n.yaw - yaw)).toBeLessThanOrEqual(n.turn * 0.5 + 1e-9);
      expect(offStep(n.rise / n.climb)).toBeLessThan(1e-6);
    }
  });

  it('a square between four rays: their four numbers; at an edge a mark, the line, and the surface on either side of it', () => {
    const n = RAIL.grid;
    const { f, cells } = beam({ x: 0, y: 1.4, z: 0 }, { x: 0, y: 0, z: 1 }, [box(-20, -5, 5, 20, 9, 5.2)]);
    const net = netFor(f);
    const k = (5 * n + 5) * RAIL_TEXELS * 4;
    // A flat wall 5 m ahead: 1 / how far out along each heading.
    for (const [i, dx] of [[0, -0.5], [1, 0.5], [2, -0.5], [3, 0.5]] as const) expect(cells[k + i]).toBeCloseTo(Math.cos(net.yaw + dx * net.turn) / 5, 5);
    expect([...cells.slice(-4)].map((v) => +v.toFixed(5))).toEqual([net.yaw, net.rise, net.turn, net.climb].map((v) => +v.toFixed(5)));
    // Something nearer over the right half: in that row only the square it begins in has an edge, upright, where its far corner is.
    const half = beam({ x: 0, y: 1.4, z: 0 }, { x: 0, y: 0, z: 1 }, [box(0.03, -5, 3, 20, 9, 3.2), box(-20, -5, 5, 20, 9, 5.2)]).cells;
    const row = Array.from({ length: n - 1 }, (_, x) => half[(5 * n + x) * RAIL_TEXELS * 4]!);
    expect(row.map((v) => v < 0)).toEqual(row.map((_, x) => x === 5));
    const [mark, angle, distance, , near, , , , far] = half.slice(k, k + 12) as unknown as number[];
    expect(mark).toBe(EDGE);
    expect(Math.abs(angle!)).toBeCloseTo(Math.PI, 5);
    expect(distance).toBeCloseTo((Math.atan2(0.03, 3.2) - net.yaw) / net.turn + 0.5, 1);
    expect(near).toBeCloseTo(1 / 5, 2);
    expect(far).toBeCloseTo(1 / 3, 1);
  });

  it('where a floor and a wall meet it is lit to the corner, and nothing behind either', () => {
    const { at } = beam({ x: 0, y: 1.4, z: 0 }, { x: 0.2, y: -0.15, z: 1 }, [box(-20, -0.2, -5, 20, 0, 5), box(-20, 0, 5, 20, 6, 5.12)]);
    for (let x = -0.5; x <= 2.5; x += 0.11) {
      for (let k = 0; k <= 0.4; k += 0.05) for (const p of [[x, 0, 5 - k], [x, k, 5]] as const) expect(at(p[0], p[1], p[2]), p.join(' ')).toBeGreaterThan(0.9);
      for (const p of [[x, -0.5, 5], [x, -0.6, 5.5], [x, 0.3, 5.6], [x, 0.05, 5.7]] as const) expect(at(p[0], p[1], p[2]), p.join(' ')).toBe(0);
    }
  });

  it('a window seen at a slant: the light on the wall inside has the window\'s shape as somebody walks by outside, and none falls beside it', () => {
    // The street wall at z 0 with a window from x -3.4 to -1.8, 0.9 to 2.2 m high; the wall it falls on at x 0; a floor, a ceiling, a back wall.
    const t = 0.12;
    const room = [box(-40, -0.5, -40, 40, 0, 40), box(-20, 0, -t, -3.4, 3, t), box(-1.8, 0, -t, 20, 3, t), box(-3.4, 0, -t, -1.8, 0.9, t), box(-3.4, 2.2, -t, -1.8, 3, t), box(-t, 0, t, t, 3, 9), box(-20, 3, -t, 20, 3.25, 9), box(-20, 0, 9, 20, 3, 9.2)];
    const exact = rays(room);
    let checked = 0;
    const wrong: string[] = [];
    for (let gx = -9; gx <= -3; gx += 0.13) {
      const o = { x: gx, y: 1.42, z: -4.5 };
      const { f, at } = beam(o, { x: -2.6 - gx, y: 0.1, z: 5 }, room);
      /** Whether the gun sees the wall there. */
      const sees = (y: number, z: number) => {
        const d = { x: -t - o.x, y: y - o.y, z: z - o.z };
        const l = Math.hypot(d.x, d.y, d.z);
        return exact(o, { x: d.x / l, y: d.y / l, z: d.z / l }, l * 1.01)! > l * 0.995;
      };
      for (let z = 0.4; z < 8.6; z += 0.23)
        for (let y = 0.15; y < 2.9; y += 0.21) {
          const d = { x: -t - o.x, y: y - o.y, z: z - o.z };
          const along = d.x * f.d.x + d.y * f.d.y + d.z * f.d.z;
          if (along < 1 || Math.sqrt(Math.hypot(d.x, d.y, d.z) ** 2 - along * along) > along * Math.tan(RAIL.half) * 0.8) continue;
          // (Not near the shape's own edge: that is soft. By as much as its width there: a slanting wall draws it out.)
          const soft = 0.35 + z * 0.09;
          const about = [sees(y, z), sees(y + 0.3, z), sees(y - 0.3, z), sees(y, z + soft), sees(y, z - soft)];
          if (about.some((v) => v !== about[0])) continue;
          checked++;
          const got = at(-t, y, z);
          if (Math.abs(got - (about[0] ? 1 : 0)) > 0.35) wrong.push(`gun at ${gx.toFixed(2)}, wall at ${y.toFixed(2)} ${z.toFixed(2)}: ${got.toFixed(2)}`);
        }
    }
    expect(checked).toBeGreaterThan(3000);
    // (Three points in ten thousand: where a ray grazes a sill and one square holds three things apart.)
    expect(wrong.length / checked, wrong.join('\n')).toBeLessThan(3e-4);
  });

  it('for phones: pieces that lie on what the light meets, the two sides of a doorway\'s edge too', () => {
    const f = beamFrame({ x: 0.2, y: 1.4, z: 0 }, { x: 0.1, y: -0.06, z: 1 });
    const cast = rays(DOORWAY);
    const pos = new Float32Array(SHEET_POINTS * 3);
    const col = new Float32Array(SHEET_POINTS * 4).fill(1);
    const index = new Uint16Array(SHEET_POINTS * 3);
    const met = new Float32Array(RAIL_MET);
    const used = sheetOf(f, grid(f, DOORWAY, true, met), 0, 1, 47, pos, col, index, met);
    expect(used).toBeGreaterThan(300);
    const p = (i: number): V3 => ({ x: pos[i * 3]! - f.o.x, y: pos[i * 3 + 1]! - f.o.y, z: pos[i * 3 + 2]! - f.o.z });
    /** How far along `d` the sheet is, or null. */
    const sheet = (d: V3): number | null => {
      let best: number | null = null;
      for (let i = 0; i < used; i += 3) {
        const [a, b, c] = [p(index[i]!), p(index[i + 1]!), p(index[i + 2]!)];
        const [e, g] = [{ x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z }];
        const h = { x: d.y * g.z - d.z * g.y, y: d.z * g.x - d.x * g.z, z: d.x * g.y - d.y * g.x };
        const det = e.x * h.x + e.y * h.y + e.z * h.z;
        if (Math.abs(det) < 1e-12) continue;
        const u = -(a.x * h.x + a.y * h.y + a.z * h.z) / det;
        const q = { x: -(a.y * e.z - a.z * e.y), y: -(a.z * e.x - a.x * e.z), z: -(a.x * e.y - a.y * e.x) };
        const v = (d.x * q.x + d.y * q.y + d.z * q.z) / det;
        if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
        const t = (g.x * q.x + g.y * q.y + g.z * q.z) / det;
        if (t > 0 && (best === null || t < best)) best = t;
      }
      return best;
    };
    let on = 0;
    let all = 0;
    for (let i = 0; i < 40; i++)
      for (let j = 0; j < 40; j++) {
        const [a, b] = [((i + 0.5) / 40 - 0.5) * 1.4 * Math.tan(RAIL.half), ((j + 0.5) / 40 - 0.5) * 1.4 * Math.tan(RAIL.half)];
        const d = { x: f.d.x + a * f.r.x + b * f.u.x, y: f.d.y + a * f.r.y + b * f.u.y, z: f.d.z + a * f.r.z + b * f.u.z };
        const l = Math.hypot(d.x, d.y, d.z);
        const way = { x: d.x / l, y: d.y / l, z: d.z / l };
        const true_ = cast(f.o, way, 40)!;
        const got = sheet(way);
        all++;
        // (Where a floor meets a wall the piece goes straight from one to the other, a hand's breadth or two off the corner.)
        if (got !== null && Math.abs(got - true_) < 0.08 * true_) on++;
      }
    expect(on / all).toBeGreaterThan(0.99);
    // Bright in the middle, nothing outside the round beam.
    let most = 0;
    for (let i = 0; i < used; i++) most = Math.max(most, col[index[i]! * 4]!);
    expect(most).toBeGreaterThan(0.5);
  });

  it('for phones: as much brighter as a wall in the real light; furniture, which the sky lights more and a lamp less, only a little', () => {
    // A wall 4 m off, a cupboard before its right half.
    const cast = rays([GROUND, box(-20, 0, 4, 20, 4, 4.2), box(0, 0, 3.4, 3, 4, 3.9)]);
    const f = beamFrame({ x: 0, y: 1.4, z: 0 }, { x: 0, y: 0, z: 1 });
    const brighter = (strong: number, linear: boolean, cupboard: boolean) => {
      const [pos, col] = [new Float32Array(SHEET_POINTS * 3), new Float32Array(SHEET_POINTS * 4)];
      const [index, met, cells] = [new Uint16Array(SHEET_POINTS * 3), new Float32Array(RAIL_MET), new Float32Array(RAIL_NUMBERS)];
      castGrid(f, (o, d, max, n) => {
        const t = cast(o, d, max, n);
        if (n) n.prop = cupboard && t !== null && n.z < 0 && t * d.z < 3.5;
        return t;
      }, met, cells, 0, true);
      const used = sheetOf(f, cells, 0, 1, strong, pos, col, index, met, linear);
      const most = { wall: 0, cupboard: 0 };
      for (let i = 0; i < used; i++) {
        const k = index[i]!;
        const on = pos[k * 3 + 2]! > 3.7 ? 'wall' : 'cupboard';
        if (pos[k * 3 + 1]! > 0.2) most[on] = Math.max(most[on], (1 + col[k * 4]!) ** SHEET_TIMES);
      }
      return most;
    };
    // (Screen colours added up and made light of at the end, as the wall's own shader does it.)
    const lit = beamAcross(0.15) * beamAlong(4);
    expect(brighter(5, true, true).wall / (1 + 5 * lit) ** 2.2).toBeCloseTo(1, 0);
    expect(brighter(5, true, false).cupboard).toBeGreaterThan(brighter(5, true, false).wall * 0.9);
    expect(brighter(5, true, true).cupboard).toBeLessThan(brighter(5, true, true).wall * 0.4);
    // Drawn on the finished picture: at most eight times what is there.
    expect(brighter(50, false, false).wall).toBeCloseTo(8, 5);
    // A little light is seen by day too.
    expect(brighter(1, false, false).wall).toBeGreaterThan(1.5);
  });

  it('for phones: two lights on one wall add up, they don\'t multiply each other', () => {
    const f = beamFrame({ x: 0, y: 1.4, z: 0 }, { x: 0, y: 0, z: 1 });
    const met = new Float32Array(RAIL_MET);
    const cells = grid(f, [GROUND, box(-20, 0, 4, 20, 4, 4.2)], true, met);
    const most = (strong: number, under: readonly Laid[] = []): number => {
      const col = new Float32Array(SHEET_POINTS * 4);
      const index = new Uint16Array(SHEET_POINTS * 3);
      const used = sheetOf(f, cells, 0, 1, strong, new Float32Array(SHEET_POINTS * 3), col, index, met, true, under);
      return Math.max(...[...index.subarray(0, used)].map((i) => (1 + col[i * 4]!) ** SHEET_TIMES));
    };
    const both = most(3) * most(3, [{ f, at: 0, strong: 3 }]);
    expect(both / most(6)).toBeCloseTo(1, 1);
    expect(most(3) ** 2 / most(6)).toBeGreaterThan(1.5);
  });

  it('for phones: neighbouring pieces meet on a wall at a slant (an overlap would be a bright line)', () => {
    // From the street through a window onto a wall that runs away from it.
    const t = 0.12;
    const house = [GROUND, box(-20, 0, -t, -3.4, 3, t), box(-1.8, 0, -t, 20, 3, t), box(-3.4, 0, -t, -1.8, 0.9, t), box(-3.4, 2.2, -t, -1.8, 3, t), box(-t, 0, t, t, 3, 9), box(-20, 0, 9, 20, 3, 9.2)];
    let once = 0;
    let twice = 0;
    for (const [x, z, ahead] of [
      [-5.4, -4.2, 3.4],
      [-3.95, -4.05, 1.8],
    ] as const) {
      const f = beamFrame({ x, y: 1.42, z }, { x: ahead, y: 0.1, z: 5 });
      const pos = new Float32Array(SHEET_POINTS * 3);
      const index = new Uint16Array(SHEET_POINTS * 3);
      const met = new Float32Array(RAIL_MET);
      const used = sheetOf(f, grid(f, house, true, met), 0, 1, 47, pos, new Float32Array(SHEET_POINTS * 4), index, met);
      // The triangles on that wall (they stand a little off it), seen along it: z to the right, y up.
      const on: [number, number][][] = [];
      for (let i = 0; i < used; i += 3) {
        const p = [index[i]!, index[i + 1]!, index[i + 2]!];
        if (p.every((k) => Math.abs(pos[k * 3]! + t) < 0.1)) on.push(p.map((k) => [pos[k * 3 + 2]!, pos[k * 3 + 1]!]));
      }
      for (let y = 0.05; y < 3; y += 0.04)
        for (let z = 0.3; z < 8.8; z += 0.004) {
          const n = on.filter((c) => {
            const [a, b, d] = [0, 1, 2].map((i) => (c[(i + 1) % 3]![0] - c[i]![0]) * (y - c[i]![1]) - (c[(i + 1) % 3]![1] - c[i]![1]) * (z - c[i]![0])) as [number, number, number];
            return (a > 0 && b > 0 && d > 0) || (a < 0 && b < 0 && d < 0);
          }).length;
          if (n === 1) once++;
          if (n > 1) twice++;
        }
    }
    expect(once).toBeGreaterThan(50000);
    expect(twice / once).toBeLessThan(0.0005);
  });

  it('for phones: through a window at a wall with an open doorway in it, the wall is lit as far as the light gets and no further, and the doorway holds no pane of light', () => {
    // The window's two edges, the wall that runs away behind it, and 6.3 m along that wall the doorway, 1 m wide.
    const t = 0.12;
    const wall = [box(-t, 0, t, t, 3, 6.4), box(-t, 0, 7.4, t, 3, 9), box(-t, 2.2, 6.4, t, 3, 7.4)];
    const house = [GROUND, box(-20, 0, -t, -3.4, 3, t), box(-1.8, 0, -t, 20, 3, t), box(-3.4, 0, -t, -1.8, 0.9, t), box(-3.4, 2.2, -t, -1.8, 3, t), ...wall, box(-20, 0, 9, 20, 3, 9.2), box(6, 0, 0, 6.2, 3, 9)];
    const pos = new Float32Array(SHEET_POINTS * 3);
    const index = new Uint16Array(SHEET_POINTS * 3);
    const met = new Float32Array(RAIL_MET);
    const lit = { wall: 0, open: 0, wrong: 0, missing: 0 };
    let turned = 0;
    let most = 0;
    const cast = rays(house);
    for (let x = -7.4; x <= -1.8; x += 0.1) {
      const f = beamFrame({ x, y: 1.42, z: -4.4 }, { x: -2.6 - x, y: 0.1, z: 5 });
      const used = sheetOf(f, grid(f, house, true, met), 0, 1, 47, pos, new Float32Array(SHEET_POINTS * 4), index, met);
      // The triangles on that wall (they stand a little off it), seen along it: z to the right, y up; 5 cm squares.
      const on: [number, number][][] = [];
      for (let i = 0; i < used; i += 3) {
        const p = [index[i]!, index[i + 1]!, index[i + 2]!];
        const [a, c, d] = p.map((k) => ({ x: pos[k * 3]! - f.o.x, y: pos[k * 3 + 1]! - f.o.y, z: pos[k * 3 + 2]! - f.o.z })) as [V3, V3, V3];
        const front = a.x * (c.y * d.z - c.z * d.y) + a.y * (c.z * d.x - c.x * d.z) + a.z * (c.x * d.y - c.y * d.x);
        // (But for hairs a few millimetres thin at a wall's foot.)
        if (front < -0.01 * Math.hypot(a.x, a.y, a.z) * Math.hypot(c.x - a.x, c.y - a.y, c.z - a.z)) turned++;
        if (p.every((k) => Math.abs(pos[k * 3]! + t) < 0.1)) on.push(p.map((k) => [pos[k * 3 + 2]!, pos[k * 3 + 1]!]));
      }
      let open = 0;
      for (let y = 0.05; y < 2.1; y += 0.05)
        for (let z = 0.4; z < 8.8; z += 0.05) {
          const covered = on.some((c) => {
            const [a, b, d] = [0, 1, 2].map((i) => (c[(i + 1) % 3]![0] - c[i]![0]) * (y - c[i]![1]) - (c[(i + 1) % 3]![1] - c[i]![1]) * (z - c[i]![0])) as [number, number, number];
            return (a > 0 && b > 0 && d > 0) || (a < 0 && b < 0 && d < 0);
          });
          if (z > 6.35 && z < 7.4) {
            if (covered && z > 6.4 && z < 7.3) open++;
            continue;
          }
          // (Within the round beam, with a hand's breadth to spare at its edge.)
          const d = { x: -t - f.o.x, y: y - f.o.y, z: z - f.o.z };
          const l = Math.hypot(d.x, d.y, d.z);
          if ((d.x * f.d.x + d.y * f.d.y + d.z * f.d.z) / l < Math.cos(RAIL.half * 0.9)) continue;
          const there = (cast(f.o, { x: d.x / l, y: d.y / l, z: d.z / l }, 60) ?? 60) > l - 0.03;
          if (covered) lit[there ? 'wall' : 'wrong']++;
          else if (there) lit.missing++;
        }
      lit.open += open;
      most = Math.max(most, open * 0.05 ** 2);
    }
    expect(lit.wall).toBeGreaterThan(90000);
    // Too far; not far enough (a wall no ray of the net met: a strip between the doorway and the room's corner, a corner of the window's light).
    expect(lit.wrong / lit.wall).toBeLessThan(0.02);
    expect(lit.missing / (lit.wall + lit.missing)).toBeLessThan(0.08);
    // (Without looking for doorways a tenth of it lies in the doorway, from some places in the whole of it, 1.9 m².)
    expect(lit.open / lit.wall).toBeLessThan(0.01);
    expect(most).toBeLessThan(0.7);
    // Every piece shows its front to the gun: seen from behind, at the window's edge, none is drawn.
    expect(turned).toBe(0);
  });

  it('for phones: a doorway far off that falls between two rays holds no pane of light', () => {
    // A wall 13 m off: its rays meet it about a metre apart, one straight ahead and the next at 1.02 m; the doorway is between them.
    const wall = [GROUND, box(-20, 0, 13, 0.08, 4, 13.2), box(0.94, 0, 13, 20, 4, 13.2), box(0.08, 2.1, 13, 0.94, 4, 13.2), box(-20, 0, 19, 20, 6, 19.2)];
    const f = beamFrame({ x: 0, y: 1.4, z: 0 }, { x: 0, y: 0, z: 1 });
    const pos = new Float32Array(SHEET_POINTS * 3);
    const index = new Uint16Array(SHEET_POINTS * 3);
    const met = new Float32Array(RAIL_MET);
    const used = sheetOf(f, grid(f, wall, true, met), 0, 1, 47, pos, new Float32Array(SHEET_POINTS * 4), index, met);
    /** Whether a piece on that wall lies where the gun sees it at x, y. */
    const on = (x: number, y: number): boolean => {
      for (let i = 0; i < used; i += 3) {
        const p = [index[i]!, index[i + 1]!, index[i + 2]!].map((k) => [pos[k * 3]! / pos[k * 3 + 2]! - x / 13, (pos[k * 3 + 1]! - 1.4) / pos[k * 3 + 2]! - (y - 1.4) / 13, pos[k * 3 + 2]!] as const);
        if (p.some((c) => Math.abs(c[2] - 13) > 0.5)) continue;
        const [a, b, c] = [0, 1, 2].map((k) => p[k]![0] * p[(k + 1) % 3]![1] - p[k]![1] * p[(k + 1) % 3]![0]) as [number, number, number];
        if ((a > 0 && b > 0 && c > 0) || (a < 0 && b < 0 && c < 0)) return true;
      }
      return false;
    };
    for (const y of [0.6, 1.2, 1.6]) for (const x of [0.2, 0.5, 0.8]) expect(on(x, y), `in the doorway at ${x}, ${y}`).toBe(false);
    for (const y of [0.6, 1.2, 1.6, 2.6]) for (const x of [-1.3, -0.3, 1.2, 2.3]) expect(on(x, y), `on the wall at ${x}, ${y}`).toBe(true);
  });

  it('for phones: in a furnished room the pieces lie on the things, none stands before them in the air, and furniture is never lit as strongly as a wall', () => {
    // A room with a cupboard, a desk and a chair (the furniture), and a light that is swept over it, level and at the floor.
    const t = 0.12;
    const house = [GROUND, box(-20, 0, -t, -3.4, 3, t), box(-1.8, 0, -t, 20, 3, t), box(-3.4, 0, -t, -1.8, 0.9, t), box(-3.4, 2.2, -t, -1.8, 3, t), box(-6.2, 0, 0, -6, 3, 9), box(-t, 0, 0, t, 3, 9), box(-20, 0, 9, 20, 3, 9.2), box(-20, 3, -t, 20, 3.2, 9)];
    const things = [box(-5.9, 0, 6.2, -5.3, 2, 8.2), box(-3.8, 0, 5, -2.2, 0.8, 5.8), box(-3.3, 0, 6.1, -2.7, 1.26, 6.7)];
    const [walls, all] = [rays(house), rays([...house, ...things])];
    const cast: RailCast = (o, d, max, n) => {
      const hit = all(o, d, max, n);
      if (n) n.prop = hit !== null && hit < (walls(o, d, 100) ?? 100) - 1e-6;
      return hit;
    };
    const [pos, col] = [new Float32Array(SHEET_POINTS * 3), new Float32Array(SHEET_POINTS * 4)];
    const [index, met, cells] = [new Uint16Array(SHEET_POINTS * 3), new Float32Array(RAIL_MET), new Float32Array(RAIL_NUMBERS)];
    const strong = 6.5;
    let on = 0;
    const wrong: string[] = [];
    // How much light there is on the pieces (how large it looks from the gun, times how bright), and how much of it is on what hangs.
    const light = { all: 0, hangs: 0 };
    for (const down of [-0.04, -0.35])
      for (let yaw = 0.1; yaw > -1.2; yaw -= 0.02) {
        const f = beamFrame({ x: -0.8, y: 1.5, z: 1 }, { x: Math.sin(yaw), y: down, z: Math.cos(yaw) });
        castGrid(f, cast, met, cells, 0, true);
        const used = sheetOf(f, cells, 0, 1, strong, pos, col, index, met);
        for (let i = 0; i < used; i += 3) {
          const p = [index[i]!, index[i + 1]!, index[i + 2]!].map((k) => ({ x: pos[k * 3]! - f.o.x, y: pos[k * 3 + 1]! - f.o.y, z: pos[k * 3 + 2]! - f.o.z, lit: col[k * 4]! }));
          const [a, b, c] = [p[0]!, p[1]!, p[2]!];
          const mid = { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3, z: (a.z + b.z + c.z) / 3 };
          const l = Math.hypot(mid.x, mid.y, mid.z);
          const face: V3 & { prop?: boolean } = { x: 0, y: 0, z: 0 };
          /** How far behind a point what the light meets there is (m). */
          const behind = (q: V3): number => {
            const far = Math.hypot(q.x, q.y, q.z);
            return cast(f.o, { x: q.x / far, y: q.y / far, z: q.z / far }, 60, face)! - far;
          };
          const share = (Math.abs(a.x * (b.y * c.z - b.z * c.y) + a.y * (b.z * c.x - b.x * c.z) + a.z * (b.x * c.y - b.y * c.x)) / l ** 3) * p.reduce((s, q) => s + q.lit, 0);
          light.all += share;
          if (behind(mid) > 0.3) light.hangs += share;
          // (On furniture with all of it, not a bit of floor that runs up to its foot.)
          if (!p.every((q) => Math.abs(behind({ x: mid.x + 0.8 * (q.x - mid.x), y: mid.y + 0.8 * (q.y - mid.y), z: mid.z + 0.8 * (q.z - mid.z) })) < 0.05 && face.prop)) continue;
          on++;
          // The most furniture may take at its corners, were it faced straight on.
          const may = Math.max(...p.map((q) => {
            const z = q.x * f.d.x + q.y * f.d.y + q.z * f.d.z;
            return sheetShade(beamAcross(Math.sqrt(Math.max(0, q.x ** 2 + q.y ** 2 + q.z ** 2 - z * z)) / (z * Math.tan(RAIL.half))) * beamAlong(z), strong * RAIL.prop);
          }));
          if (Math.max(...p.map((q) => q.lit)) > may + 0.01) wrong.push(`at ${yaw.toFixed(2)}: ${(mid.x + f.o.x).toFixed(2)}, ${(mid.y + f.o.y).toFixed(2)}, ${(mid.z + f.o.z).toFixed(2)}`);
        }
      }
    expect(on).toBeGreaterThan(800);
    expect(wrong.length, wrong.slice(0, 12).join('\n')).toBe(0);
    expect(light.hangs / light.all).toBeLessThan(0.002);
  });

  it('turning with the gun, what it lights changes little from one frame to the next', () => {
    const room = [GROUND, box(-0.5, 0, 2, 0.5, 1.2, 3), box(-20, 0, 7, 20, 6, 7.2), box(2, 0, 4, 2.4, 3, 4.4)];
    let last: number[][] | null = null;
    let worst = 0;
    for (let k = 0; k < 60; k++) {
      const a = (k * Math.PI) / 1800;
      const f = beamFrame({ x: 0, y: 1.4, z: 0 }, { x: Math.sin(a), y: 0, z: Math.cos(a) });
      const cells = grid(f, room);
      const now: number[] = [];
      for (let x = -2.5; x <= 2.5; x += 0.25) for (let y = 0.25; y < 3; y += 0.25) now.push(beamAt(f, cells, { x, y, z: 7 }));
      // The same beam with nothing in its way but the wall: what turning alone changes.
      const open = grid(f, [GROUND, room[2]!]);
      const free: number[] = [];
      for (let x = -2.5; x <= 2.5; x += 0.25) for (let y = 0.25; y < 3; y += 0.25) free.push(beamAt(f, open, { x, y, z: 7 }));
      const change = (a: number[], b: number[]) => a.reduce((s, v, i) => s + Math.abs(v - b[i]!), 0) / a.length;
      if (last) worst = Math.max(worst, change(now, last[0]!) - change(free, last[1]!));
      last = [now, free];
    }
    // A tenth of a degree a frame: a crate's and a pole's shadows move with it, no jump of more than a hundredth of the middle.
    expect(worst).toBeLessThan(0.01);
  });
});

describe('RAIL-LIGHT: whose light gets a place', () => {
  const run = (p: RailPlaces, asks: { key: string; own?: boolean; distance: number }[], n: number, seconds: number) => {
    for (let t = 0; t < seconds; t += 1 / 60) p.update(asks.map((a) => ({ own: false, ...a })), n, 1 / 60);
    return p.places.filter((x) => x.level > 0).map((x) => x.key).sort();
  };

  it('your own first, then the nearest, never more than the places there are', () => {
    const p = new RailPlaces();
    const all = [{ key: 'far', distance: 30 }, { key: 'near', distance: 4 }, { key: 'mid', distance: 12 }, { key: 'me', own: true, distance: 0 }, { key: 'gone', distance: 200 }];
    expect(run(p, all, 2, 1)).toEqual(['me', 'near']);
    expect(run(p, all, 4, 1)).toEqual(['far', 'me', 'mid', 'near']);
  });

  it('comes up and goes out over a moment, and a place changes hands only when its light is out', () => {
    const p = new RailPlaces();
    p.update([{ key: 'a', own: false, distance: 5 }], 1, 1 / 60);
    p.update([{ key: 'a', own: false, distance: 5 }], 1, 1 / 60);
    expect(p.places[0]!.level).toBeGreaterThan(0);
    expect(p.places[0]!.level).toBeLessThan(0.1);
    run(p, [{ key: 'a', distance: 5 }], 1, 1);
    expect(p.places[0]).toEqual({ key: 'a', on: true, level: 1 });
    p.update([{ key: 'a', own: false, distance: 5 }, { key: 'b', own: false, distance: 2 }], 1, 0.1);
    expect(p.places[0]!.key).toBe('a');
    expect(p.places[0]!.level).toBeLessThan(1);
    expect(run(p, [{ key: 'a', distance: 5 }, { key: 'b', distance: 2 }], 1, 1)).toEqual(['b']);
  });

  it('two at about the same distance do not swap to and fro', () => {
    const p = new RailPlaces();
    run(p, [{ key: 'a', distance: 5 }, { key: 'b', distance: 5.2 }], 1, 1);
    for (let k = 0; k < 40; k++) p.update([{ key: 'a', own: false, distance: 5 + (k % 2) * 0.6 }, { key: 'b', own: false, distance: 5.2 }], 1, 1 / 60);
    expect(p.places[0]).toEqual({ key: 'a', on: true, level: 1 });
  });

  it('turns itself down at a wall in your face, further with Reduce flashing', () => {
    expect(nearGain(0.5, false)).toBe(RAIL.near.dim);
    expect(nearGain(20, false)).toBe(1);
    expect(nearGain(0.5, true)).toBeLessThan(nearGain(0.5, false));
  });

  it('off is off at once, also right after it came on', () => {
    const p = new RailPlaces();
    const me = [{ key: 'me', own: true, distance: 0 }];
    for (let k = 0; k < 24; k++) p.update(me, 1, 1 / 60);
    expect(p.places[0]!.level).toBe(1);
    p.update([], 1, 1 / 60);
    expect(p.places[0]!.level).toBeLessThan(1);
    for (let k = 0; k < 15; k++) p.update([], 1, 1 / 60);
    expect(p.places[0]).toEqual({ key: null, on: false, level: 0 });
  });

  it('a switch pressed as fast as one can does not flash: the lights together come on at most three times in two seconds, once a second with Reduce flashing', () => {
    for (const [ease, hold, most] of [[RAIL.ease, RAIL.hold, 2], [RAIL.calm.ease, RAIL.calm.hold, 1]] as const) {
      const p = new RailPlaces();
      const came: number[] = [];
      let was = [false, false];
      for (let k = 0; k < 600; k++) {
        // Two players at their switches, ten and seven times a second, and a third who walks up and away again.
        const asks = [{ key: 'a', on: Math.floor(k / 3) % 2 === 0, distance: 3 }, { key: 'b', on: Math.floor(k / 4.3) % 2 === 0, distance: 4 }, { key: 'c', on: true, distance: 2 + 3 * Math.sin(k / 9) ** 2 }];
        p.update(asks.filter((x) => x.on).map(({ key, distance }) => ({ key, own: false, distance })), 2, 1 / 60, ease, hold);
        if (p.places.some((x, i) => x.on && !was[i])) came.push(k / 60);
        was = p.places.map((x) => x.on);
      }
      expect(came.length).toBeGreaterThan(4);
      for (const t of came) expect(came.filter((u) => u >= t && u < t + 0.99).length).toBeLessThanOrEqual(most);
    }
  });
});

describe('RAIL-LIGHT: a light shaken at a wall', () => {
  /** What a light's gain comes to over `seconds` as its gun moves: `at(t)` where it is, `yaw(t)` where it looks. */
  const swayed = (yaw: (t: number) => number, seconds = 2, x: (t: number) => number = () => 0, fps = 60) => {
    const s = new RailSway();
    const out: number[] = [];
    for (let k = 0; k < seconds * fps; k++) {
      const t = k / fps;
      out.push(s.step(beamFrame({ x: x(t), y: 1.4, z: 0 }, { x: Math.sin(yaw(t)), y: 0, z: Math.cos(yaw(t)) }), 10 + t, 1 / fps));
    }
    return { gain: out, at: (t: number) => out[Math.min(out.length - 1, Math.round(t * fps))]! };
  };

  it('aimed, turned round or swept once or twice a second it keeps all its strength', () => {
    const calm: [string, (t: number) => number][] = [
      ['a hand that trembles', (t) => 0.012 * Math.sin(t * 2 * Math.PI * 8)],
      ['a quick turn round', (t) => Math.min(1, t / 0.15) * Math.PI],
      ['a corner cleared', (t) => 0.6 * Math.sin(t * 2 * Math.PI)],
      ['an automatic gun', (t) => 0.02 * (Math.floor(t * 12) % 2)],
      ['a flick that goes too far and is put right', (t) => (t < 0.15 ? 5 * t : t < 0.3 ? 0.75 - 0.6 * (t - 0.15) : t < 0.4 ? 0.66 + 0.25 * (t - 0.3) : 0.685)],
    ];
    for (const [name, yaw] of calm) expect(Math.min(...swayed(yaw).gain), name).toBe(1);
  });

  it('shaken it goes down as it turns back the second time, and comes back once it is steady', () => {
    const { at, gain } = swayed((t) => (t < 2 ? 0.6 * Math.sin(t * 2 * Math.PI * 4) : 0), 4);
    expect(at(0.17)).toBe(1);
    expect(at(0.3)).toBeCloseTo(RAIL.sway.floor, 5);
    expect(Math.max(...gain.slice(18, 120))).toBeCloseTo(RAIL.sway.floor, 5);
    const slow = swayed((t) => 0.6 * Math.sin(t * 2 * Math.PI * 1.3), 2);
    expect(slow.at(0.55)).toBe(1);
    expect(slow.at(0.75)).toBeCloseTo(RAIL.sway.floor, 5);
    expect(at(2.4)).toBeLessThan(0.3);
    expect(at(3.6)).toBe(1);
    // While the view of somebody who looks on is shaken, one that sweeps goes down at once; one held still stays.
    const shaken = new RailTurns();
    for (let k = 0; k < 24; k++) shaken.look({ x: Math.sin(k / 3) / 2, y: 0, z: 0 }, 10 + k / 60);
    for (const [turn, gain] of [[2, RAIL.sway.floor], [0.5, 1]] as const) {
      const s = new RailSway();
      for (let k = 24; k < 34; k++) s.step(beamFrame({ x: 0, y: 1.4, z: 0 }, { x: Math.sin((k / 60) * turn), y: 0, z: Math.cos((k / 60) * turn) }), 10 + k / 60, 1 / 60, [shaken]);
      expect(s.gain, `${turn} radians a second`).toBeCloseTo(gain, 5);
    }
    // (At the end of its swing it stands still for a moment: it is being swung all the same.)
    const swung = new RailSway();
    const swing = (k: number): number => 0.6 * Math.cos((k / 60) * 2 * Math.PI * 1.6);
    for (let k = 0; k < 22; k++) swung.step(beamFrame({ x: 0, y: 1.4, z: 0 }, { x: Math.sin(swing(k)), y: 0, z: Math.cos(swing(k)) }), 10.1 + k / 60, 1 / 60, k < 18 ? [] : [shaken]);
    expect(swung.gain, 'at the end of its swing').toBeLessThan(0.2);
    // Someone who steps from side to side four times a second moves it over the wall as much.
    expect(swayed(() => 0, 2, (t) => 0.3 * Math.sin(t * 2 * Math.PI * 4)).at(1)).toBeCloseTo(RAIL.sway.floor, 5);
  });
});
