// Flat pictures in one plane (kit pieces): convex outlines cut out of others, so that two colours lie side by side and never one over the other. What lies
// in one plane cannot flicker against itself from afar, and a mark on the floor stays as thin as it is.

const EPS = 1e-9;
/** The part of the convex outline `poly` ([[u, v], …]) on the left of the line a → b. */
function left(poly, a, b) {
  const side = (p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  const out = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    const [s, t] = [side(p), side(q)];
    if (s >= -EPS) out.push(p);
    if ((s > EPS && t < -EPS) || (s < -EPS && t > EPS)) out.push([p[0] + ((q[0] - p[0]) * s) / (s - t), p[1] + ((q[1] - p[1]) * s) / (s - t)]);
  });
  return out;
}
const areaOf = (poly) => poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
/** The same outline, counter-clockwise. */
const turned = (poly) => (areaOf(poly) < 0 ? [...poly].reverse() : poly);

/** What is left of the convex outlines `polys` where none of the convex `holes` is, as convex outlines. */
export function without(polys, holes) {
  let rest = polys.map(turned);
  for (const h of holes.map(turned)) rest = rest.flatMap((poly) => {
    const out = [];
    let inner = poly;
    for (let i = 0; i < h.length && inner.length > 2; i++) {
      const [a, b] = [h[i], h[(i + 1) % h.length]];
      const off = left(inner, b, a);
      if (off.length > 2 && areaOf(off) > 1e-7) out.push(off);
      inner = left(inner, a, b);
    }
    // (Nothing of the hole in it: it stays whole.)
    return inner.length > 2 && areaOf(inner) > 1e-7 ? out : [poly];
  });
  return rest;
}
/** The part of the convex `poly` inside the convex `by`, or null. */
export function within(poly, by) {
  const h = turned(by);
  let inner = turned(poly);
  for (let i = 0; i < h.length && inner.length > 2; i++) inner = left(inner, h[i], h[(i + 1) % h.length]);
  return inner.length > 2 && areaOf(inner) > 1e-7 ? inner : null;
}

const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
/**
 * An outline with holes in it as triangles, on its own corners alone: what fills a hole has the same corners, so no speck of light shows between the two
 * (as it does where a corner of one lies on an edge of the other). `outer` and `holes`: outlines of any shape that don't cross ([[u, v], …]).
 */
export function triangles(outer, holes = []) {
  let ring = [...turned(outer)];
  // Each hole is joined to the outline round it at a corner it sees, the one farthest right first.
  const left = holes.map((h) => [...turned(h)].reverse()).sort((a, b) => Math.max(...b.map((p) => p[0])) - Math.max(...a.map((p) => p[0])));
  const crosses = (a, b, c, d) => turn(a, b, c) * turn(a, b, d) < -1e-15 && turn(c, d, a) * turn(c, d, b) < -1e-15;
  left.forEach((hole, k) => {
    const walls = [ring, ...left.slice(k)].flatMap((r) => r.map((p, i) => [p, r[(i + 1) % r.length]]));
    let best = null;
    hole.forEach((p, i) => ring.forEach((q, j) => {
      const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
      if (best && d >= best.d) return;
      // (From this corner of the outline the way leads inwards, and over no edge.)
      const [a, b] = [ring[(j + ring.length - 1) % ring.length], ring[(j + 1) % ring.length]];
      const inward = turn(a, q, b) >= 0 ? turn(a, q, p) > 0 && turn(q, b, p) > 0 : turn(a, q, p) > 0 || turn(q, b, p) > 0;
      if (inward && !walls.some(([c, e]) => crosses(p, q, c, e))) best = { d, i, j };
    }));
    if (!best) throw new Error('a hole that no corner of its outline sees');
    ring = [...ring.slice(0, best.j + 1), ...hole.slice(best.i), ...hole.slice(0, best.i + 1), ...ring.slice(best.j)];
  });
  const out = [];
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  while (ring.length > 3) {
    // The ear with the widest smallest corner goes first: no slivers.
    let ear = -1;
    let fair = 0;
    ring.forEach((b, i) => {
      const [a, c] = [ring[(i + ring.length - 1) % ring.length], ring[(i + 1) % ring.length]];
      const area = turn(a, b, c);
      if (area <= 1e-12) return;
      const longest = Math.max(...[[a, b], [b, c], [c, a]].map(([p, q]) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2));
      if (area / longest <= fair) return;
      if (ring.some((p) => !same(p, a) && !same(p, b) && !same(p, c) && turn(a, b, p) >= -1e-12 && turn(b, c, p) >= -1e-12 && turn(c, a, p) >= -1e-12)) return;
      [ear, fair] = [i, area / longest];
    });
    if (ear < 0) throw new Error('an outline that crosses itself');
    out.push([ring[(ear + ring.length - 1) % ring.length], ring[ear], ring[(ear + 1) % ring.length]]);
    ring.splice(ear, 1);
  }
  return [...out, ring];
}
