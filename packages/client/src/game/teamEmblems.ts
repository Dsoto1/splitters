/**
 * The team identities' emblems (shared content/teamIdentities.ts; owner, 2026-12-14: "the emblems redrawn in-house as
 * simple vector icons"): our own drawings, guided by the owner's reference picture (docs/reference/
 * team-names-owner-2026-12-14.jpg) but not traced from it. Each is one flat silhouette in a 100 × 100 box (y down):
 * filled paths (holes by the even-odd rule) and a few thick round-capped strokes, in one colour, so it reads at the
 * size of a letter on the HUD and the minimap like the plain team symbols it stands in for (teamSymbols.ts), in either
 * theme and with any Colour vision setting (the shape tells the teams apart where the colour can't).
 * One geometry for both: inline SVG in the HUD and the menu, a Path2D on the minimap's canvas.
 */

export interface EmblemArt {
  /** Filled outline(s), SVG path data. */
  fill?: string;
  /** How holes are cut: 'evenodd' (a hole is any shape inside another), else overlapping parts join. */
  rule?: 'evenodd' | 'nonzero';
  /** Strokes (round caps and joins), SVG path data, and their width. */
  stroke?: string;
  w?: number;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const at = (cx: number, cy: number, r: number, deg: number): [number, number] => [r1(cx + r * Math.cos((deg * Math.PI) / 180)), r1(cy + r * Math.sin((deg * Math.PI) / 180))];
const pt = (cx: number, cy: number, r: number, deg: number) => at(cx, cy, r, deg).join(' ');
/** A full circle as a path (clockwise). */
const circle = (cx: number, cy: number, r: number) => `M${r1(cx - r)} ${cy}A${r} ${r} 0 1 1 ${r1(cx + r)} ${cy}A${r} ${r} 0 1 1 ${r1(cx - r)} ${cy}Z`;
/** An arc from angle a to b (degrees, y down: 0 right, 90 down), drawn the way the angles go. */
const arc = (cx: number, cy: number, r: number, a: number, b: number) => `M${pt(cx, cy, r, a)}A${r} ${r} 0 ${Math.abs(b - a) > 180 ? 1 : 0} ${b > a ? 1 : 0} ${pt(cx, cy, r, b)}`;
const poly = (...p: number[]) => `M${p.slice(0, 2).join(' ')}${Array.from({ length: p.length / 2 - 1 }, (_, i) => `L${p[i * 2 + 2]} ${p[i * 2 + 3]}`).join('')}Z`;
const turn = (p: readonly number[], deg: number, cx = 50, cy = 50): number[] => {
  const a = (deg * Math.PI) / 180;
  const out: number[] = [];
  for (let i = 0; i < p.length; i += 2) {
    const x = p[i]! - cx;
    const y = p[i + 1]! - cy;
    out.push(r1(cx + x * Math.cos(a) - y * Math.sin(a)), r1(cy + x * Math.sin(a) + y * Math.cos(a)));
  }
  return out;
};

/** A snowflake: six arms, each with a pair of branches (strokes join where they cross). */
const snowflake = (): string => {
  const parts: string[] = [];
  for (let k = 0; k < 6; k++) {
    const a = k * 60 - 90;
    parts.push(`M50 50L${pt(50, 50, 44, a)}`);
    for (const [d, len] of [[22, 14], [34, 10]] as const) {
      const [bx, by] = at(50, 50, d, a);
      parts.push(`M${bx} ${by}L${pt(bx, by, len, a - 50)}M${bx} ${by}L${pt(bx, by, len, a + 50)}`);
    }
  }
  return parts.join('');
};

/** A jagged burst: uneven spikes round a centre. */
const burst = (): string => {
  const radii = [46, 22, 36, 20, 48, 24, 34, 18, 44, 22, 38, 20, 46, 24, 30, 19];
  const p: number[] = [];
  radii.forEach((r, i) => {
    p.push(...at(50, 54, r, -90 + (i * 360) / radii.length + (i % 2 ? 0 : i % 4 ? 5 : -4)));
  });
  return poly(...p);
};

/** A three-armed swirl: each arm a band along a spiral, thick at the centre, thinning to a point. */
const swirl = (): string =>
  [0, 120, 240]
    .map((k) => {
      const outer: number[] = [];
      const inner: number[] = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const r = 12 + 34 * t;
        const w = 18 * (1 - t) + 1;
        outer.push(...at(50, 50, r + w / 2, k + 150 * t));
        inner.unshift(...at(50, 50, r - w / 2, k + 150 * t));
      }
      return poly(...outer, ...inner);
    })
    .join('') + circle(50, 50, 10);

/**
 * A leaf from its base (22, 78) to its tip (90, 10), bowed a little to the upper left: the blade wide near its base and
 * pointed at the tip, then its midrib and two pairs of side veins as one cut (one outline, so no two cuts overlap: an
 * even-odd overlap would fill back in), each vein angled towards the tip and stopping short of the edge.
 */
const leaf = (): string => {
  const [bx, by, tx, ty] = [22, 78, 90, 10];
  const len = Math.hypot(tx - bx, ty - by);
  const [ax, ay] = [(tx - bx) / len, (ty - by) / len];
  const [nx, ny] = [-ay, ax];
  // Half the blade's width, s from base (0) to tip (1): widest about a third of the way up, 24 there.
  const half = (s: number) => (24 * s ** 0.6 * (1 - s) ** 1.1) / 0.331;
  const p = (s: number, v: number): number[] => {
    const off = v - 4 * Math.sin(Math.PI * s);
    return [r1(bx + ax * s * len + nx * off), r1(by + ay * s * len + ny * off)];
  };
  const blade: number[] = [];
  for (let i = 0; i <= 32; i++) blade.push(...p(i / 32, half(i / 32)));
  for (let i = 31; i >= 1; i--) blade.push(...p(i / 32, -half(i / 32)));
  // The midrib's half-width, 2.6 at its foot narrowing to 0.8; the veins' roots and ends along the leaf.
  const rib = (s: number) => 2.6 - (1.8 * (s - 0.08)) / 0.78;
  const veins = [[0.3, 0.46], [0.56, 0.68]] as const;
  const w = 2.2 / len;
  const side = (k: 1 | -1): number[][] => [
    p(0.08, k * rib(0.08)),
    ...veins.flatMap(([r, e]) => [p(r - w, k * rib(r - w)), p(e, k * (half(e) - 6)), p(r + w, k * rib(r + w))]),
    p(0.86, k * rib(0.86)),
  ];
  const cut = [p(0.05, 0), ...side(1), p(0.9, 0), ...side(-1).reverse()].flat();
  return poly(...blade) + poly(...cut);
};

export const TEAM_EMBLEM_ART: Readonly<Record<string, EmblemArt>> = {
  // A wave curling into a bird's head: three nested arcs of water sweep up and over into the head at the crest (an
  // eye, a beak to the right).
  tide: {
    // The head: a rounded crown, a hooked beak to the right, an eye.
    fill: 'M38 24C40 12 54 4 70 5C84 6 94 14 97 26C99 34 98 42 94 48C92 42 88 38 82 37C74 40 64 41 54 39C44 37 38 31 38 24Z' + poly(58, 14, 78, 12, 72, 19) + circle(70, 21, 4),
    rule: 'evenodd',
    // The wave: three bands sweeping down from the nape and round into a curl.
    stroke: `${arc(54, 56, 37, 238, 40)}${arc(54, 56, 25, 230, 30)}${arc(56, 58, 12, 200, 20)}`,
    w: 9,
  },
  // A flame with its hot heart cut out.
  ember: {
    fill: 'M50 4C60 22 80 34 80 60C80 81 66 96 50 96C34 96 20 81 20 62C20 46 30 38 34 24C40 34 42 40 46 44C48 30 54 18 50 4Z M50 56C57 64 63 72 61 81C59 88 54 90 50 90C46 90 40 87 40 80C40 71 47 66 50 56Z',
    rule: 'evenodd',
  },
  havoc: { fill: burst(), rule: 'nonzero' },
  frost: { stroke: snowflake(), w: 8 },
  // A faceted gem: four facets with fine gaps between them.
  onyx: {
    fill: poly(48, 6, 48, 44, 20, 40) + poly(52, 6, 80, 40, 52, 44) + poly(20, 45, 48, 49, 48, 96) + poly(52, 49, 80, 45, 52, 96),
    rule: 'nonzero',
  },
  // A coiled snake, its head raised: a wide head with open jaws and an eye above, its body coiling down beneath it.
  viper: {
    // The head raised, jaws open to strike, an eye and a fang.
    fill: 'M24 26C24 14 36 6 52 6L84 8C93 9 97 13 95 18L72 24L94 34C93 40 86 41 80 40L60 36C50 41 38 41 31 37C26 34 24 30 24 26Z' + circle(50, 16, 4) + poly(74, 25, 79, 33, 82, 26),
    rule: 'evenodd',
    // The neck down into a coil lying at its foot.
    stroke: 'M34 42C28 52 30 62 42 66C58 71 86 70 86 82C86 94 30 96 18 86C10 78 24 70 46 74',
    w: 12,
  },
  // A ring broken by a slash.
  rift: { stroke: `${arc(50, 50, 32, -31, 121)}${arc(50, 50, 32, 149, 301)}M16 84L84 16`, w: 10 },
  // A mountain peak with a jagged snow line.
  apex: {
    fill: poly(50, 8, 96, 90, 4, 90) + poly(33, 47, 41, 42, 50, 51, 59, 42, 67, 47, 66, 52, 59, 48, 50, 58, 41, 48, 34, 52),
    rule: 'evenodd',
  },
  // A dot and three sound waves.
  echo: { fill: circle(22, 78, 10), rule: 'nonzero', stroke: `${arc(22, 78, 28, -84, -6)}${arc(22, 78, 48, -86, -4)}${arc(22, 78, 68, -87, -3)}`, w: 10 },
  volt: { fill: poly(54, 4, 74, 4, 58, 40, 84, 40, 36, 97, 46, 58, 18, 58), rule: 'nonzero' },
  vortex: { fill: swirl(), rule: 'nonzero' },
  // A hood with a face in shadow and two eyes.
  phantom: {
    fill: 'M50 4C66 18 82 32 83 56C84 74 90 86 95 95L5 95C10 86 16 74 17 56C18 32 34 18 50 4Z M50 34C64 34 71 46 71 59C71 73 61 84 50 91C39 84 29 73 29 59C29 46 36 34 50 34Z' + poly(34, 56, 47, 61, 45, 67, 37, 64) + poly(66, 56, 53, 61, 55, 67, 63, 64),
    rule: 'evenodd',
  },
  // Struck flint: a long sharp shard, two broken chips beside it, and sparks off its point.
  flint: {
    fill: poly(8, 96, 20, 64, 40, 46, 50, 22, 66, 8, 60, 34, 48, 58, 30, 82) + poly(36, 96, 46, 78, 64, 64, 84, 58, 66, 76, 56, 92) + poly(60, 52, 70, 38, 88, 30, 76, 46) + poly(82, 4, 85, 15, 96, 18, 85, 21, 82, 32, 79, 21, 68, 18, 79, 15) + poly(91, 46, 93, 51, 98, 53, 93, 55, 91, 60, 89, 55, 84, 53, 89, 51),
    rule: 'nonzero',
  },
  // A hawk's head facing right: a hooked beak, a fierce brow over the eye, feathers streaming back from the nape.
  talon: {
    fill: 'M6 40L28 36C38 18 56 10 74 12C88 14 96 24 97 38C98 48 95 56 90 62C89 54 86 48 80 46C76 52 70 56 64 60C58 68 56 80 56 96L44 82L36 94L32 76L18 84L24 66L6 70L18 54L2 54Z' + poly(58, 24, 82, 22, 74, 30) + circle(70, 32, 4) + 'M80 46L88 40L90 46Z',
    rule: 'evenodd',
  },
  // A curling wave stroke: a swoosh rising to a hooked crest.
  surge: { fill: 'M6 90C30 82 48 62 60 40C68 26 80 14 96 10C86 22 80 32 78 44C88 40 95 46 97 56C84 52 72 58 62 68C46 82 30 90 6 90Z', rule: 'nonzero' },
  // A skull mask: slanted eyes, a nose, a split jaw.
  wraith: {
    fill: 'M50 4C75 4 91 20 91 42C91 56 85 64 79 70L75 92L62 97L50 93L38 97L25 92L21 70C15 64 9 56 9 42C9 20 25 4 50 4Z' + poly(22, 42, 44, 49, 42, 61, 27, 58) + poly(78, 42, 56, 49, 58, 61, 73, 58) + poly(50, 62, 56, 74, 44, 74) + poly(48.5, 78, 51.5, 78, 51.5, 90, 48.5, 90),
    rule: 'evenodd',
  },
  // A flame burnt down to cracked coals.
  cinder: {
    fill: 'M52 4C58 18 64 22 70 30C72 24 72 20 70 14C82 26 88 42 86 62C84 82 70 96 50 96C30 96 16 82 15 64C14 50 22 40 28 32C30 40 32 44 36 46C36 30 44 16 52 4Z' + poly(36, 58, 50, 66, 62, 58, 66, 61, 52, 70, 52, 86, 48, 86, 48, 70, 33, 61) + poly(44, 40, 52, 50, 49, 52, 42, 43),
    rule: 'evenodd',
  },
  // A cloud.
  stratus: { fill: circle(30, 62, 17) + circle(54, 46, 24) + circle(76, 62, 17) + poly(30, 79, 30, 56, 76, 56, 76, 79), rule: 'nonzero' },
  // A crown: three points over a band.
  reign: { fill: poly(6, 26, 30, 52, 50, 10, 70, 52, 94, 26, 86, 74, 14, 74) + poly(14, 80, 86, 80, 84, 92, 16, 92), rule: 'nonzero' },
  // A castle tower: battlements, a window slit, a gate.
  rook: {
    fill: poly(16, 6, 32, 6, 32, 18, 42, 18, 42, 6, 58, 6, 58, 18, 68, 18, 68, 6, 84, 6, 84, 34, 74, 42, 76, 80, 86, 94, 14, 94, 24, 80, 26, 42, 16, 34) + 'M42 82L42 68A8 8 0 0 1 58 68L58 82Z' + poly(46.5, 46, 53.5, 46, 53.5, 58, 46.5, 58),
    rule: 'evenodd',
  },
  // A leaf on its stem, tip to the upper right: a pointed blade with its midrib and two pairs of side veins cut out.
  grove: { fill: leaf(), rule: 'evenodd', stroke: 'M23 77C18 81 13 87 9 93', w: 9 },
  // A branching coral on a rock: thick round-tipped branches spreading up from one trunk.
  coral: {
    fill: 'M24 96C24 86 36 82 50 82C64 82 76 86 76 96Z' + circle(26, 16, 7) + circle(11, 30, 6) + circle(50, 22, 7) + circle(75, 12, 7) + circle(89, 30, 6),
    rule: 'nonzero',
    stroke: 'M50 86C50 74 48 66 50 58C50 46 46 36 50 22M50 68C38 62 30 56 29 44C28 36 30 28 26 16M29 50C20 48 14 42 11 30M50 62C60 54 70 50 72 38C73 30 71 22 75 12M71 46C80 44 86 40 89 30',
    w: 10,
  },
};

/** Inner markup of an emblem in `color` (no <svg> around it). */
export function teamEmblemBody(id: string, color = 'currentColor'): string {
  const a = TEAM_EMBLEM_ART[id];
  if (!a) return '';
  const fill = a.fill ? `<path d="${a.fill}" fill="${color}" fill-rule="${a.rule ?? 'nonzero'}"/>` : '';
  const stroke = a.stroke ? `<path d="${a.stroke}" fill="none" stroke="${color}" stroke-width="${a.w ?? 8}" stroke-linecap="round" stroke-linejoin="round"/>` : '';
  return fill + stroke;
}

const paths = new Map<string, { fill: Path2D | null; stroke: Path2D | null }>();

/** Draw emblem `id` on a canvas centred at (x, y), `r` from the centre to the box's edge, in the current fill. */
export function drawTeamEmblem(g: CanvasRenderingContext2D, id: string, x: number, y: number, r: number): boolean {
  const a = TEAM_EMBLEM_ART[id];
  if (!a || typeof Path2D === 'undefined') return false;
  let p = paths.get(id);
  if (!p) paths.set(id, (p = { fill: a.fill ? new Path2D(a.fill) : null, stroke: a.stroke ? new Path2D(a.stroke) : null }));
  g.save();
  g.translate(x - r, y - r);
  g.scale(r / 50, r / 50);
  if (p.fill) g.fill(p.fill, a.rule ?? 'nonzero');
  if (p.stroke) {
    g.strokeStyle = g.fillStyle;
    g.lineWidth = a.w ?? 8;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.stroke(p.stroke);
  }
  g.restore();
  return true;
}
