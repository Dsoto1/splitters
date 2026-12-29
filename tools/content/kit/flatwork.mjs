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
