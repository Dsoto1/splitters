// Door leaves and their hardware (tools/content/kit/doors.mjs, kit.door.leaf_*, kit.hardware.*): what the doors put together from parts rely on
// (docs/design/2026-12-28-modular-doors.md).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KINDS } from '../kitprops.mjs';

const read = (file) => JSON.parse(readFileSync(new URL(`../../../content/kitprops/${file}.json`, import.meta.url), 'utf8')).props;
const leaves = read('door').filter((p) => p.generator.kind === 'doorleaf');
const hardware = read('hardware').flatMap((p) => [0, 1, 2].map((level) => ({ p, level, name: `${p.id} level ${level}`, m: KINDS.doorhardware(p.variants[0].seed, p.size, p.generator, p.variants[0].look, level) })));
// (Each leaf in its first look, and the dorm leaf with its frosted panes as well.)
const looks = (p) => p.variants.filter((v) => v.index === 0 || v.name === 'sand');
const made = leaves.flatMap((p) => looks(p).flatMap((v) => [0, 1, 2].map((level) => ({ p, v, level, name: `${p.id} ${v.name} level ${level}`, m: KINDS.doorleaf(v.seed, p.size, p.generator, v.look, level) }))));
const corners = (m) => Array.from({ length: m.vertexCount }, (_, i) => ({ at: m.P.slice(i * 3, i * 3 + 3), n: m.N.slice(i * 3, i * 3 + 3), c: m.C.slice(i * 3, i * 3 + 3) }));
const key = (v) => v.map((x) => (Math.round(x * 1e4) / 1e4 + 0).toFixed(4)).join(' ');

describe('door leaves', () => {
  it('there are seven, in the sizes the doors take', () => {
    expect(Object.fromEntries(leaves.map((p) => [p.id, p.size.slice(0, 2)]))).toEqual({
      'kit.door.leaf_dorm': [1.88, 2.54],
      'kit.door.leaf_entrance': [1.44, 2.94],
      'kit.door.leaf_chapel': [1.5, 3.2],
      'kit.door.leaf_gothic': [1.5, 3.2],
      'kit.door.leaf_gym': [1.44, 2.94],
      'kit.door.leaf_panel': [1.88, 2.54],
      'kit.door.leaf_utility': [1.88, 2.54],
    });
  });

  it('a frosted pane is drawn on the leaf: its body is the whole slab, with no hole to see or shoot through', () => {
    const [oak, frosted] = ['oak', 'sand'].map((n) => made.find((x) => x.p.id === 'kit.door.leaf_dorm' && x.v.name === n && x.level === 0).m);
    expect(frosted.boxes).toEqual(oak.boxes);
    // Covered from edge to edge on both sides: the area that looks out of each face is the slab's.
    const area = (m) => {
      let sum = 0;
      for (let i = 0; i < m.I.length; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => m.P.slice(m.I[i + k] * 3, m.I[i + k] * 3 + 3));
        // (The hinges and the kick plate lie on the wood: counted on both leaves alike.)
        sum += Math.max(0, ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2);
      }
      return sum;
    };
    expect(area(frosted)).toBeCloseTo(area(oak), 4);
  });

  it('nobody sees through the entrance’s joints: every look at a groove’s end meets a face turned to it', () => {
    const { m } = made.find((x) => x.p.id === 'kit.door.leaf_entrance' && x.level === 0);
    const at = (i) => m.P.slice(m.I[i] * 3, m.I[i] * 3 + 3);
    const sub = (p, q) => p.map((v, k) => v - q[k]);
    const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    const faces = Array.from({ length: m.I.length / 3 }, (_, i) => [at(i * 3), at(i * 3 + 1), at(i * 3 + 2)]);
    // (What the screen draws: the faces turned towards the eye. Backs are left out, so a look past them goes on through the leaf.)
    const met = (eye, dir) => faces.some(([a, b, c]) => {
      const [u, v] = [sub(b, a), sub(c, a)];
      const n = cross(u, v);
      const d = dot(n, dir);
      if (d >= -1e-12) return false;
      const t = dot(n, sub(a, eye)) / d;
      if (t < 0) return false;
      const q = sub(eye.map((e, k) => e + dir[k] * t), a);
      const [uu, uv, vv, qu, qv] = [dot(u, u), dot(u, v), dot(v, v), dot(q, u), dot(q, v)];
      const den = uu * vv - uv * uv;
      const [s, r] = [(vv * qu - uv * qv) / den, (uu * qv - uv * qu) / den];
      return s >= -1e-6 && r >= -1e-6 && s + r <= 1 + 1e-6;
    });
    const [w, h] = leaves.find((p) => p.id === 'kit.door.leaf_entrance').size;
    const [x0, x1] = [-w / 2 + 0.142, w / 2 - 0.142];
    const through = [];
    for (let j = 1; j < 6; j++)
      for (const [end, y] of [['top', h - 0.172], ['foot', 0.232]])
        for (const dy of [-0.006, -0.003, -0.001, 0.001, 0.003, 0.006])
          for (const dx of [-0.006, 0, 0.006])
            for (const slant of [-0.8, -0.4, 0, 0.4, 0.8]) {
              const dir = [dx * 10, slant, -1];
              const back = 1;
              const p = [x0 + ((x1 - x0) * j) / 6 + dx, y + dy, 0.018]; // (In the groove: the planks' faces lie at 0.024 m, its bottom at 0.012.)
              if (!met(p.map((v, k) => v - dir[k] * back), dir)) through.push(`${end} of joint ${j}, slant ${slant}`);
            }
    expect([...new Set(through)]).toEqual([]);
  });

  it('under paint the wood’s grain hardly shows; bare oak keeps all of it', () => {
    const extras = (name, colour) => {
      const glb = readFileSync(new URL(`../../../packages/client/public/kit/door.${name}.${colour}.glb`, import.meta.url));
      return JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString()).materials[0].extras;
    };
    for (const name of ['leaf_chapel', 'leaf_gothic']) {
      const oak = extras(name, 'oak');
      expect(oak.surface).toBe('wood');
      for (const colour of ['red', 'green']) {
        const { surface, detail } = extras(name, colour);
        expect(surface).toBe('wood');
        expect(detail[0], `${name} ${colour}`).toBeLessThan(oak.detail[0] / 3);
        expect(detail[2]).toBe(oak.detail[2]);
      }
    }
  });

  it('both faces are alike, so a leaf turned half round is the other hand’s', () => {
    for (const { m, name } of [...made, ...hardware]) {
      const all = corners(m);
      const seen = new Set(all.map((v) => `${key(v.at)}|${key(v.n)}|${key(v.c)}`));
      const odd = all.filter(({ at: [x, y, z], n: [a, b, c], c: col }) => !seen.has(`${key([x, y, -z])}|${key([a, b, -c])}|${key(col)}`));
      expect(odd.length, name).toBe(0);
    }
  });

  it('every triangle faces the way its corners say', () => {
    for (const { m, name } of [...made, ...hardware]) {
      let wrong = 0;
      for (let i = 0; i < m.I.length; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => m.P.slice(m.I[i + k] * 3, m.I[i + k] * 3 + 3));
        const n = m.N.slice(m.I[i] * 3, m.I[i] * 3 + 3);
        const [u, v] = [b.map((x, k) => x - a[k]), c.map((x, k) => x - a[k])];
        const f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        if (f[0] * n[0] + f[1] * n[1] + f[2] * n[2] <= 0) wrong++;
      }
      expect(wrong, name).toBe(0);
    }
  });

  it('nothing sticks out past the hinge edge, the latch edge or the foot', () => {
    for (const { m, p, name } of made) {
      const [lo, hi] = m.bounds();
      expect(lo[0], name).toBeCloseTo(-p.size[0] / 2, 6);
      expect(hi[0], name).toBeCloseTo(p.size[0] / 2, 6);
      expect(lo[1], name).toBe(0);
      expect(hi[1], name).toBeCloseTo(p.size[1], 6);
    }
  });

  it('the chapel leaf’s top lies on the arch it hangs in: 1.7 m at the hinge, 3.2 m in the middle, never over the curve', () => {
    for (const { m, p, level, name } of made.filter((q) => q.p.id === 'kit.door.leaf_chapel')) {
      const [w] = p.size;
      const arch = (x) => 1.7 + Math.sqrt(Math.max(0, w * w - (w / 2 - x) ** 2));
      const tops = corners(m).filter(({ at: [x, y] }) => y > 1.7 - 1e-9 && y > arch(x) - 1e-6);
      for (const { at: [x, y] } of corners(m)) expect(y, `${name} at ${x}`).toBeLessThanOrEqual(arch(x) + 1e-6);
      // The corners on the curve: close enough together that the edge between two stays within 1.2 cm of it close up.
      const xs = [...new Set(tops.map(({ at }) => at[0].toFixed(6)))].map(Number).sort((a, b) => a - b);
      expect(xs[0], name).toBeCloseTo(-w / 2, 6);
      expect(xs.at(-1), name).toBeCloseTo(w / 2, 6);
      const angle = (x) => Math.acos(Math.min(1, (w / 2 - x) / w));
      const sag = Math.max(...xs.slice(1).map((x, i) => w * (1 - Math.cos((angle(x) - angle(xs[i])) / 2))));
      expect(sag, name).toBeLessThan([0.012, 0.03, 0.06][level]);
    }
  });

  it('the pointed leaf’s top lies on its arch: 1 m at the hinge, 3.2 m at the point, an arc of 2.36 m, never over the curve', () => {
    const r = (1.5 ** 2 + 2.2 ** 2) / 3;
    const arch = (x) => 1 + Math.sqrt(Math.max(0, r ** 2 - (r - 0.75 - x) ** 2));
    const pointed = made.filter((q) => q.p.id === 'kit.door.leaf_gothic');
    expect(pointed.length).toBe(3);
    for (const { m, name } of pointed) {
      const all = corners(m).map(({ at }) => at);
      for (const [x, y] of all) expect(y, `${name} at ${x}`).toBeLessThanOrEqual(arch(x) + 1e-6);
      const xs = [...new Set(all.filter(([x, y]) => y > arch(x) - 1e-6).map(([x]) => x.toFixed(6)))].map(Number).sort((a, b) => a - b);
      expect(xs[0], name).toBeCloseTo(-0.75, 6);
      expect(xs.at(-1), name).toBeCloseTo(0.75, 6);
    }
    // Its uprights stay within a third of a metre of the curve.
    for (const [x0, , , , y1] of pointed[0].m.boxes) expect(y1 - arch(x0)).toBeLessThan(0.33);
  });

  it('it collides as its slab, the chapel one up to its curve and at most 30 cm over it', () => {
    for (const { m, p, name } of made.filter((q) => q.level === 0)) {
      expect(m.boxes[0][0], name).toBeCloseTo(-p.size[0] / 2, 6);
      expect(m.boxes.at(-1)[3], name).toBeCloseTo(p.size[0] / 2, 6);
      for (const [x0, y0, z0, , y1, z1] of m.boxes) {
        expect([y0, z0, z1], name).toEqual([0, -0.04, 0.04]);
        if (p.generator.leaf !== 'chapel') expect(y1).toBe(p.size[1]);
        else if (p.id === 'kit.door.leaf_chapel') expect(y1 - (1.7 + Math.sqrt(Math.max(0, 1.5 ** 2 - (0.75 - x0) ** 2)))).toBeLessThan(0.301);
      }
    }
  });

  it('a dorm or painted leaf’s rail from 1.68 to 1.86 m is plain between its stiles: the room’s number goes there', () => {
    for (const { m, name } of made.filter((q) => q.p.generator.leaf === 'dorm' && q.level < 2)) {
      const inside = corners(m).filter(({ at: [x, y, z] }) => Math.abs(x) < 0.76 && y > 1.681 && y < 1.859 && Math.abs(z) > 0.01);
      expect(inside.length, name).toBe(0);
    }
  });

  it('the hardware sits on an 8 cm leaf: on its face, not in it, from the hinge edge inward or from the latch edge', () => {
    expect(hardware.length).toBe(24);
    for (const { m, p, name } of hardware) {
      const [lo, hi] = m.bounds();
      const inward = p.generator.part.startsWith('straps');
      if (inward) expect(lo[0], name).toBeCloseTo(p.generator.part === 'straps' ? 0 : 0.016, 2);
      else expect(hi[0], name).toBeLessThan(0);
      expect(inward ? hi[0] : -lo[0], name).toBeLessThan(1.44);
      // Every corner on the face or over it, and no more than a hand over it.
      for (const { at: [, y, z] } of corners(m)) {
        expect(Math.abs(z), name).toBeGreaterThanOrEqual(0.04 - 1e-9);
        expect(Math.abs(z), name).toBeLessThan(0.115);
        expect(y, name).toBeGreaterThan(0.25);
        expect(y, name).toBeLessThan(2.3);
      }
    }
  });

  it('the scrolled straps lie on the wood of the leaf under the arch they are made for', () => {
    for (const [leaf, part] of [['leaf_chapel', 'straps_chapel'], ['leaf_gothic', 'straps_gothic']]) {
      const [{ p }] = made.filter((q) => q.p.id === `kit.door.${leaf}`);
      const [w, h] = p.size;
      const spring = p.generator.spring ?? h - w;
      const r = (w * w + (h - spring) ** 2) / (2 * w);
      for (const { m, name } of hardware.filter((q) => q.p.generator.part === part)) {
        for (const { at: [x, y] } of corners(m)) if (y > spring) expect(y, `${name} at ${x}`).toBeLessThan(spring + Math.sqrt(Math.max(0, r * r - (r - x) ** 2)));
      }
    }
  });

  it('knob, lever, ring, pull and bar are where a hand reaches', () => {
    for (const { m, p, name } of hardware.filter((q) => !q.p.generator.part.startsWith('straps'))) {
      const [lo, hi] = m.bounds();
      expect(lo[1], name).toBeGreaterThan(0.84);
      expect(hi[1], name).toBeLessThan(1.4);
    }
  });
});
