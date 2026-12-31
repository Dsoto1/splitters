// Whether somebody stands hidden in foliage is asked of every actor every tick: of the bushes at their place, not of all the map's (over 600 on St. Jasper's).
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, initPhysics, loadMap } from '../src/index.ts';
import { seededRandom } from '../src/map/catalog.ts';
import { Match, initNavigation } from '../src/match.ts';
import { Squares } from '../src/sim/squares.ts';

type Any = any;
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

describe('things of a map by square', () => {
  it('gives all that reach a place, in the order they were put in, on every side of a square’s edge and at one', () => {
    const random = seededRandom('squares');
    const s = new Squares<{ n: number; x: number; z: number; r: number }>();
    const all = Array.from({ length: 400 }, (_, n) => ({ n, x: random() * 120 - 60, z: random() * 120 - 60, r: random() * 6 }));
    all.push({ n: 400, x: 8, z: -8, r: 0 }, { n: 401, x: 0, z: 0, r: 8 });
    for (const a of all) s.add(a, a.x, a.z, a.r);
    let met = 0;
    for (let i = 0; i < 3000; i++) {
      const at = (v: number) => (i % 5 ? v : Math.round(v / 8) * 8);
      const [x, z] = [at(random() * 130 - 65), at(random() * 130 - 65)];
      const reach = (a: { x: number; z: number; r: number }) => Math.hypot(x - a.x, z - a.z) <= a.r;
      const want = all.filter(reach);
      expect((s.near(x, z) ?? []).filter(reach)).toEqual(want);
      met += want.length;
    }
    expect(met).toBeGreaterThan(1000);
    s.clear();
    expect(s.near(0, 0)).toBeUndefined();
  });
});

describe('hidden in foliage', () => {
  it("St. Jasper's: the same as asking every bush of the map, standing, crouched and lying, and a few asked, not all", { timeout: 60_000 }, () => {
    const r = loadMap(readFileSync(new URL('../../../maps/st_johns.json', import.meta.url), 'utf8'));
    if (!r.ok) throw new Error(JSON.stringify(r.issues).slice(0, 300));
    const m = new Match(r.map, DEFAULT_RULES['core.tdm'], 1) as Any;
    const c = m.addHuman('a', 'core.dale');
    m.step();
    const bushes = m.hides.all as Any[];
    expect(bushes.length).toBeGreaterThan(500);
    const random = seededRandom('bushes');
    let hidden = 0;
    let open = 0;
    let most = 0;
    for (let i = 0; i < 3000; i++) {
      const b = bushes[Math.floor(random() * bushes.length)];
      const pos = { x: b.x + (random() - 0.5) * b.r * 2.2, y: b.y0 + 0.3 + (random() - 0.5) * 0.8, z: b.z + (random() - 0.5) * b.r * 2.2 };
      c.move = { ...c.move, pos, crouch: i % 3 === 1, prone: i % 3 === 2 };
      const near = m.hides.near(pos.x, pos.z) ?? [];
      most = Math.max(most, near.length);
      const whole = { near: () => bushes };
      const [by, now] = [m.hides, m.concealed(c)];
      m.hides = whole;
      expect(m.concealed(c), JSON.stringify(pos)).toBe(now);
      m.hides = by;
      if (now) hidden++;
      else open++;
    }
    expect(hidden).toBeGreaterThan(100);
    expect(open).toBeGreaterThan(100);
    expect(most).toBeLessThan(bushes.length / 8);
    m.destroy();
  });
});
