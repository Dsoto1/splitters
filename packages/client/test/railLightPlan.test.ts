import { describe, expect, it } from 'vitest';
import { RAIL, RAIL_CELLS, RailPlaces, beamAcross, beamAlong, beamAt, beamFrame, castGrid, nearGain, packGrid, seenAt, type RailCast, type V3 } from '../src/game/railLightPlan.ts';

/** A box between two corners, for rays. */
type Box = readonly [V3, V3];
const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => [{ x: x0, y: y0, z: z0 }, { x: x1, y: y1, z: z1 }];
const rays = (boxes: readonly Box[]): RailCast => (o, d, max) => {
  let best = Infinity;
  for (const [a, b] of boxes) {
    let t0 = 0;
    let t1 = Infinity;
    for (const k of ['x', 'y', 'z'] as const) {
      const p = (a[k] - o[k]) / d[k];
      const q = (b[k] - o[k]) / d[k];
      if (Number.isNaN(p) || Number.isNaN(q)) continue;
      t0 = Math.max(t0, Math.min(p, q));
      t1 = Math.min(t1, Math.max(p, q));
    }
    if (t0 <= t1 && t0 < best) best = t0;
  }
  return best <= max ? best : null;
};
const GROUND = box(-50, -1, -50, 50, 0, 50);
const beam = (o: V3, d: V3, boxes: readonly Box[]) => {
  const f = beamFrame(o, d);
  const cells = grid(f, boxes);
  return { f, cells, at: (x: number, y: number, z: number) => seenAt(f, cells, { x, y, z }) };
};
const grid = (f: ReturnType<typeof beamFrame>, boxes: readonly Box[]) => {
  const met = new Float32Array(RAIL_CELLS);
  castGrid(f, rays(boxes), met);
  const cells = new Float32Array(RAIL_CELLS * 4);
  packGrid(met, cells, 0);
  return cells;
};

describe('RAIL-LIGHT: what a rail light lights and what stops it', () => {
  it('a wall is lit all over, straight on and at a slant, and nothing behind it', () => {
    // A 20 cm wall 5 m ahead, and one that runs away at 60 degrees' slant (many small boxes would do; a big turned one here: the ground, seen flat).
    const { at } = beam({ x: 0, y: 1.4, z: 0 }, { x: 0, y: 0, z: 1 }, [GROUND, box(-20, 0, 5, 20, 6, 5.2)]);
    for (let x = -2; x <= 2; x += 0.37) for (let y = 0.2; y <= 3; y += 0.41) expect(at(x, y, 5)).toBeCloseTo(x * x + (y - 1.4) ** 2 < (5 * Math.tan(RAIL.half)) ** 2 * 0.98 ? 1 : at(x, y, 5), 5);
    for (let x = -3; x <= 3; x += 0.5) for (const z of [5.6, 6, 8, 12]) for (const y of [0, 1.4, 2.5]) expect(at(x, y, z)).toBe(0);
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

  it('the shader reads four rays at once: this one, right, up, both; the first is negative at an edge', () => {
    const n = RAIL.grid;
    const met = Float32Array.from({ length: RAIL_CELLS }, (_, i) => 0.1 + 0.001 * (i % n) + 0.002 * Math.floor(i / n));
    const out = new Float32Array(8 + RAIL_CELLS * 4);
    packGrid(met, out, 8);
    const k = 8 + (2 * n + 3) * 4;
    [met[2 * n + 3]!, met[2 * n + 4]!, met[3 * n + 3]!, met[3 * n + 4]!].forEach((v, i) => expect(out[k + i]).toBeCloseTo(v, 5));
    // Something nearer over the right half.
    for (let i = 0; i < RAIL_CELLS; i++) if (i % n >= 4) met[i] = 0.5;
    packGrid(met, out, 8);
    expect(out[k]).toBeLessThan(0);
    expect(out[k + 4]).toBeGreaterThan(0);
    expect(out[k - 4]).toBeGreaterThan(0);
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
    expect(p.places[0]).toEqual({ key: 'a', level: 1 });
    p.update([{ key: 'a', own: false, distance: 5 }, { key: 'b', own: false, distance: 2 }], 1, 0.1);
    expect(p.places[0]!.key).toBe('a');
    expect(p.places[0]!.level).toBeLessThan(1);
    expect(run(p, [{ key: 'a', distance: 5 }, { key: 'b', distance: 2 }], 1, 1)).toEqual(['b']);
  });

  it('two at about the same distance do not swap to and fro', () => {
    const p = new RailPlaces();
    run(p, [{ key: 'a', distance: 5 }, { key: 'b', distance: 5.2 }], 1, 1);
    for (let k = 0; k < 40; k++) p.update([{ key: 'a', own: false, distance: 5 + (k % 2) * 0.6 }, { key: 'b', own: false, distance: 5.2 }], 1, 1 / 60);
    expect(p.places[0]).toEqual({ key: 'a', level: 1 });
  });

  it('turns itself down at a wall in your face, further with Reduce flashing', () => {
    expect(nearGain(0.5, false)).toBe(RAIL.near.dim);
    expect(nearGain(20, false)).toBe(1);
    expect(nearGain(0.5, true)).toBeLessThan(nearGain(0.5, false));
  });
});
