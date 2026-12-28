// The city's fronts for rooms (docs/CONTENT_PIPELINE.md, "City fronts"): brick, plaster and shop front, modelled and
// painted here in code; nothing is downloaded. tools/content/prepare-packs.mjs writes them to
// packages/client/public/packs/facades_city.glb with the packs' own fronts.
//
// One node a piece, by the names FACADE_SETS asks for (packages/shared/src/map/geometry.ts): a bay is 2.667 m wide, a
// storey 4 m, a band or a cornice 1.333 m tall; its origin at the bottom middle of the street face, facing +Z. Every
// panel is a closed body 31 cm deep (our wall stands 32 cm behind the face), so nobody looks in from beside, below or
// above. All pieces share one painted sheet and one material: a piece is one draw however many bays use it.
import { BRICK, HALF, IN, LAP, Piece, RED, STOREY, Sheet, blocks, bricksIn, clamp, flat, hex, norm, paintedDocument, pane, stone } from './painted.mjs';

const BAND = 4 / 3;
/** How far a panel goes back from its face. */
const BACK = -0.31;
/** The pale lines along the top of a brick front: a string course and the coping's stone. False: neither, the coping in the wall's brick (what stands in the way stays as it is). Then write the file again (prepare-packs.mjs). */
const STONE_LINES = true;

// ---------------------------------------------------------------- the sheet: one picture, a patch a surface

export const sheet = new Sheet();
const LIME = hex('#b9ae92');
const RENDER = hex('#beb497');
const P = {
  brick: sheet.patch([0, 0], 2 * HALF, STOREY, 192, bricksIn(RED), 16),
  column: sheet.patch([544, 0], 0.9, STOREY, 160, blocks(LIME, 0.9, STOREY, 21), 8),
  render: sheet.patch([704, 0], 2 * HALF, STOREY, 112, stone(RENDER, 2 * HALF, STOREY, 31, 0.3), 10),
  lime: sheet.patch([0, 800], 2 * HALF, 0.6, 192, stone(LIME, 2 * HALF, 0.6, 41), 8),
  shop: sheet.patch([704, 468], 2.2, 2.6, 128, (x, y) => pane(x / 2.2, y / 2.6), 8),
  pane: sheet.patch([544, 800], 1, 2, 96, (x, y) => pane(x, y / 2), 8),
};
const swatch = (n, base, salt) => sheet.swatch([660 + (n % 4) * 88, 826 + Math.floor(n / 4) * 96], base, salt);
Object.assign(P, {
  white: swatch(0, '#bdb7a6', 51),
  steel: swatch(1, '#46433f', 52),
  steelLight: swatch(2, '#5a5650', 53),
  green: swatch(3, '#3f5243', 54),
  greenLight: swatch(4, '#4b604e', 55),
  dark: swatch(5, '#1c1e20', 56),
  black: swatch(6, '#2a2825', 57),
  olive: swatch(7, '#a89d81', 58),
});

// ---------------------------------------------------------------- the pieces

const pieces = [];
class Front extends Piece {
  constructor(name) {
    super(name);
    pieces.push(this);
  }
  body(tall, skin, z = BACK, front = 0) {
    return super.body(tall, skin, z, front);
  }
}

const bricks = flat(P.brick);
const render = flat(P.render);
const DEEP = -0.16;

/** A sash window in its opening: a frame, the upper half a little before the lower one, a bar down the middle. */
function sash(p, [x0, x1, y0, y1], deep, paint, { bars = 1 } = {}) {
  const mid = (y0 + y1) / 2;
  const w = 0.06;
  p.frame([x0, x1, y0, y1], w, deep - 0.05, deep, paint);
  const [a, b, c, d] = [x0 + w, x1 - w, y0 + w, y1 - w];
  const whole = [a, b, c, d];
  p.glass([a, b, c, mid], deep - 0.05, P.pane, whole).glass([a, b, mid, d], deep - 0.03, P.pane, whole);
  p.box(a, b, mid - 0.035, mid + 0.035, deep - 0.05, deep - 0.005, paint, 'ftu');
  for (let i = 1; i <= bars; i++) {
    const x = a + ((b - a) * i) / (bars + 1);
    p.box(x - 0.016, x + 0.016, c, mid - 0.035, deep - 0.05, deep - 0.03, paint, 'flr');
    p.box(x - 0.016, x + 0.016, mid + 0.035, d, deep - 0.03, deep - 0.01, paint, 'flr');
  }
  return p;
}

// Brick.
new Front('Brick_Plain_3').wall(STOREY, bricks).body(STOREY, bricks);
new Front('Brick_Plain_1').wall(BAND, bricks).body(BAND, bricks);
// Beside the end of a facade: pieces drawn a third to half a metre wide, with bricks that are right at that width. The
// plate across an end is seen from both sides, the other goes on to a column that stands farther out.
const narrow = (patch, wide, oy = 0) => (x, y) => patch.uv(clamp(((x + HALF) / (2 * HALF)) * wide, 0, patch.w), clamp(y + oy, 0, patch.h));
const plate = (name, skin) => {
  const at = [[-HALF, 0], [HALF, 0], [HALF, BAND], [-HALF, BAND]];
  const p = new Front(name);
  for (const n of [1, -1]) p.face(at.map(([x, y]) => [x, y, 0]), [0, 0, n], at.map(([x, y]) => skin(x, y)));
};
plate('Brick_End', narrow(P.brick, 2 * BRICK));
new Front('Brick_Beside').wall(BAND, narrow(P.brick, 2 * BRICK)).body(BAND, narrow(P.brick, 2 * BRICK));
{
  const p = new Front('Brick_Window_Trim_Single');
  const hole = [-0.52, 0.52, 0.96, 2.96];
  p.wall(STOREY, bricks, hole).body(STOREY, bricks).reveal(hole, DEEP, 0, bricks);
  sash(p, hole, DEEP, P.white);
  // A stone sill (1 cm over the opening's lower edge, so no two faces lie in one plane), and over the opening a flat arch with its keystone.
  p.box(-0.68, 0.68, 0.83, 0.97, DEEP, 0.07, P.lime, 'flrtu');
  const wedge = (a, b, c, d, y0, y1, z) => {
    const s = (x, y) => P.lime.uv(clamp(x + HALF, 0, P.lime.w), clamp(y - y0, 0, P.lime.h));
    p.face([[a, y0, z], [b, y0, z], [d, y1, z], [c, y1, z]], [0, 0, 1], [s(a, y0), s(b, y0), s(d, y1), s(c, y1)]);
    for (const [x, x2, n] of [[a, c, -1], [b, d, 1]]) p.face([[x, y0, 0], [x, y0, z], [x2, y1, z], [x2, y1, 0]], norm([n * (y1 - y0), -(x2 - x) * n, 0]), [s(0, y0), s(z, y0), s(z, y1), s(0, y1)]);
    p.face([[c, y1, z], [d, y1, z], [d, y1, 0], [c, y1, 0]], [0, 1, 0], [s(c, y0), s(d, y0), s(d, y0 + z), s(c, y0 + z)]);
    p.face([[a, y0, 0], [b, y0, 0], [b, y0, z], [a, y0, z]], [0, -1, 0], [s(a, y0), s(b, y0), s(b, y0 + z), s(a, y0 + z)]);
  };
  wedge(-0.6, -0.1, -0.74, -0.14, 2.96, 3.24, 0.045);
  wedge(0.1, 0.6, 0.14, 0.74, 2.96, 3.24, 0.045);
  wedge(-0.1, 0.1, -0.15, 0.15, 2.93, 3.34, 0.07);
}
{
  // Upstairs over a shop: a wide window in a dark frame, plain stone over and under it.
  const p = new Front('Brick_Window_Square_Single');
  const hole = [-0.74, 0.74, 0.96, 2.72];
  p.wall(STOREY, bricks, hole).body(STOREY, bricks).reveal(hole, DEEP, 0, bricks);
  sash(p, hole, DEEP, P.black, { bars: 1 });
  p.box(-0.88, 0.88, 0.84, 0.97, DEEP, 0.07, P.lime, 'flrtu').box(-0.88, 0.88, 2.72, 2.95, 0, 0.045, P.lime, 'flrtu');
}
{
  // Between the windows of a ground floor: the wall goes on, with a low stone at its foot (as wide as a window with its stones).
  const p = new Front('Brick_BottomTrim');
  p.wall(STOREY, bricks).body(STOREY, bricks);
  p.box(-0.96, 0.96, 0, 0.32, 0, 0.05, P.lime, 'flrt');
}
{
  // The parapet: a wall 4 cm thick to the roof's side, a string course, a coping of stone that reaches back to our wall.
  const p = new Front('Cornice_Brick_Center');
  const L = HALF + LAP;
  p.wall(1.067, bricks).box(-L, L, 0, 1.067, -0.04, 0, bricks, 'blru');
  if (STONE_LINES) p.box(-L, L, 0.3, 0.42, 0, 0.05, P.lime, 'flrtu');
  p.box(-L, L, 0.95, 1.067, 0, 0.035, bricks, 'flrtu');
  p.box(-L, L, 1.067, 1.333, -0.533, 0.045, STONE_LINES ? P.lime : bricks, 'fblrtu');
}

// Shop fronts.
/** A shop's ground floor: posts, a low panel, tall panes with a light over them, a sign board and its moulding. */
function shop(name, paint, light, { panel, panes, head = 3.0, post = 0.16 }) {
  const p = new Front(name);
  const L = HALF + LAP;
  const skin = (x, y) => paint.uv(clamp((x + HALF) / 6, 0, 0.5), clamp(y / 9, 0, 0.5));
  const hole = [-HALF + post, HALF - post, panel, head];
  const deep = -0.2;
  p.wall(STOREY, skin, hole).body(STOREY, paint).reveal(hole, deep, 0, paint);
  // The panes, with bars between them and a rail under the light.
  const [x0, x1] = [hole[0], hole[1]];
  p.frame(hole, 0.05, deep, deep + 0.05, light);
  const [a, b, c, d] = [x0 + 0.05, x1 - 0.05, panel + 0.05, head - 0.05];
  p.glass([a, b, c, d], deep, P.shop);
  for (let i = 1; i < panes; i++) {
    const x = a + ((b - a) * i) / panes;
    p.box(x - 0.03, x + 0.03, c, d, deep, deep + 0.05, light, 'flr');
  }
  p.box(a, b, head - 0.62, head - 0.56, deep, deep + 0.045, light, 'ftu');
  // Under the panes: a sill, and a field in the panel.
  p.box(x0 - 0.05, x1 + 0.05, panel - 0.06, panel + 0.01, deep, 0.05, light, 'flrtu');
  if (panel > 0.5) p.box(x0 + 0.1, x1 - 0.1, 0.16, panel - 0.16, 0, 0.02, light, 'flrtu');
  // The sign board between two mouldings, along the whole row.
  p.box(-L, L, head + 0.12, head + 0.2, 0, 0.06, light, 'flrtu');
  p.box(-L, L, head + 0.2, STOREY - 0.14, 0, 0.03, light, 'flr');
  p.box(-L, L, STOREY - 0.14, STOREY, 0, 0.1, paint, 'flrtu');
  return p;
}
shop('Metal_FullWindow', P.steel, P.steelLight, { panel: 0.3, panes: 2 });
shop('Metal_FirstFloor_Window', P.steel, P.steelLight, { panel: 0.8, panes: 3 });
{
  const skin = (x, y) => P.steel.uv(clamp((x + HALF) / 6, 0, 0.5), clamp(y / 9, 0, 0.5));
  new Front('Metal_Plain_1').wall(BAND, skin).body(BAND, P.steel);
  plate('Metal_End', skin);
}

// Plaster.
new Front('Trim_Plain_3').wall(STOREY, render).body(STOREY, render);
new Front('Trim_Plain_1').wall(BAND, render).body(BAND, render);
plate('Trim_End', narrow(P.render, 0.45));
{
  const p = new Front('Trim_Window');
  const hole = [-0.6, 0.6, 0.92, 2.8];
  p.wall(STOREY, render, hole).body(STOREY, render).reveal(hole, DEEP, 0, render);
  sash(p, hole, DEEP, P.black, { bars: 1 });
  // A plain surround, a sill on it, a hood over it.
  for (const s of [-1, 1]) p.box(...(s < 0 ? [-0.76, -0.6] : [0.6, 0.76]), 0.92, 2.8, 0, 0.035, P.white, 'flr');
  p.box(-0.76, 0.76, 2.8, 2.98, 0, 0.035, P.white, 'flru');
  p.box(-0.84, 0.84, 2.98, 3.08, 0, 0.09, P.white, 'flrtu');
  p.box(-0.84, 0.84, 0.8, 0.93, DEEP, 0.09, P.white, 'flrtu');
}
{
  const p = new Front('Trim_FirstFloor_Wall');
  const L = HALF + LAP;
  p.wall(STOREY, render).body(STOREY, render);
  p.box(-L, L, 3.12, 3.2, 0, 0.06, P.greenLight, 'flrtu');
  p.box(-L, L, 3.2, STOREY - 0.14, 0, 0.03, P.greenLight, 'flr');
  p.box(-L, L, STOREY - 0.14, STOREY, 0, 0.1, P.green, 'flrtu');
  p.box(-L, L, 0.5, 0.6, 0, 0.05, P.greenLight, 'flrtu').box(-L, L, 0, 0.5, 0, 0.02, P.green, 'flrt');
  const field = [-0.95, 0.95, 0.85, 2.85];
  p.frame(field, 0.07, 0, 0.03, P.white);
  p.box(field[0], field[1], field[2], field[3], 0, 0.03, P.white, 'lrtu');
}
shop('Trim_FirstFloor_Window_001', P.green, P.greenLight, { panel: 0.6, panes: 2 });

// Cornices of the shop front and the plaster front, seen from the side (z, y), from the lower back round the front.
new Front('Cornice_Metal_Center').drawn([[-0.06, 0], [0.133, 0], [0.133, 0.11], [0.067, 0.15], [0.067, 1.18], [0.133, 1.22], [0.133, 1.333], [-0.133, 1.333], [-0.133, 0.8], [-0.06, 0.8]], -HALF - LAP, HALF + LAP, P.steel);
{
  const p = new Front('Cornice_Trim_Center');
  p.drawn([[-0.133, 0], [0.09, 0], [0.09, 0.6], [0.2, 0.64], [0.2, 0.8], [0.42, 0.84], [0.42, 0.97], [0.62, 1.02], [0.667, 1.1], [0.667, 1.331], [-0.133, 1.331]], -HALF - LAP, HALF + LAP, P.lime);
  // Its brackets hang under it.
  for (let i = 0; i < 4; i++) {
    const x = -HALF + ((i + 0.5) * 2 * HALF) / 4;
    p.drawn([[0.08, 0.26], [0.15, 0.3], [0.22, 0.52], [0.38, 0.68], [0.38, 0.85], [0.08, 0.85]], x - 0.09, x + 0.09, P.lime);
  }
}

// Corner columns: square, all four sides alike.
function column(name, r, skin) {
  const p = new Front(name);
  const round = [[-r, r], [r, r], [r, -r], [-r, -r]];
  round.forEach(([x, z], i) => {
    const [x2, z2] = round[(i + 1) % 4];
    p.face([[x, 0, z], [x2, 0, z2], [x2, STOREY, z2], [x, STOREY, z]], norm([(x + x2) / 2, 0, (z + z2) / 2]), [skin(0, 0), skin(2 * r, 0), skin(2 * r, STOREY), skin(0, STOREY)]);
  });
  for (const [y, n] of [[STOREY, 1], [0, -1]]) p.face(round.map(([x, z]) => [x, y, z]), [0, n, 0], round.map(([x, z]) => skin(x + r, z + r)));
}
column('Trim_Column_Center', 0.448, (x, y) => P.column.uv(clamp(x, 0, 0.9), y));
column('Metal_Column_Center', 0.332, (x, y) => P.steel.uv(clamp(x / 2, 0, 0.5), y / 8));

// ---------------------------------------------------------------- the file

/** Every piece as a node of one document, all in one material. */
export const cityFronts = (generator) => paintedDocument(pieces, sheet, { scene: 'facades', picture: 'city_fronts', material: 'CityFronts', generator });
