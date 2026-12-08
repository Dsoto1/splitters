import { w as wheelCategoryOf, W as WHEEL_CATEGORIES, a as WHEEL_CATEGORY_LABELS } from "./wheelCategories-Dyqfisne.js";
import { q as slotColor, r as stepScopeFade, E as EYE_BOX, t as eyeBoxShade, N as NIGHT_CUE_LOOKS } from "./view-CQeC93VO.js";
import { dh as RANK_KILL_POINTS, di as keyFor, dj as emblemSvg, dk as readSquad, dl as ease, dm as readRankPoints, dn as applyCrosshair, dp as applyHitmarker, dq as showLoadingScreen, cW as CLASS_IDS, cP as CLASS_DEFS, dr as ranksOn, ds as NPC_ID_BASE, at as reduceFlashing, bF as lookBranch, dt as hintKey, aH as TICK_RATE, bu as weaponIcon, du as setLoadingCard, dv as setLoadingProgress, dw as isTouchDevice } from "./index-ooCRoUEi.js";
import { a as powerupLine } from "./weatherVisuals-Cidbrl9O.js";
import { a as drawTerrainPlan, b as buriedTiles, f as fillBox, c as drawBuriedPassages } from "./mapPlan-DIoAc7_K.js";
import { b as buildMapGeometry } from "./settle-CKvnYytC.js";
import { r as rankGroup, d as rankInsignia, n as nameWithoutTitle, R as RANK_TITLES, I as INSIGNIA_SHAPES, e as INSIGNIA_CUTS, f as INSIGNIA_LABELS, g as nameWithoutRank, p as powerupSeconds, E as EXTRA_POWERUPS } from "./insignia-BiG4vjX1.js";
import { w as weaponByCode, C as CORE_WEAPONS } from "./weaponTable-qFRFmUA6.js";
import { g as gunplayOf, h as holdoverMarks } from "./gunplay-BPBINJUg.js";
const RANK_STEP_POINTS = [0, 100, 250, 500, 900, 1500, 2400, 3600, 5e3];
const RANK_POINTS = { kill: RANK_KILL_POINTS, assist: 5, objective: 30, wave: 30 };
function matchRankPoints(s) {
  const plays = Math.max(0, s.k) * RANK_POINTS.kill + Math.max(0, s.a ?? 0) * RANK_POINTS.assist + Math.max(0, s.o ?? 0) * RANK_POINTS.objective;
  return Math.max(plays, Math.max(0, s.p ?? 0));
}
function rankStep(points, floor = 1) {
  let n = 1;
  for (let i = 1; i < RANK_STEP_POINTS.length; i++) if (points >= RANK_STEP_POINTS[i]) n = i + 1;
  return Math.max(n, Math.min(9, floor));
}
const rankTitle = (group, step) => RANK_TITLES[group][Math.max(1, Math.min(9, step)) - 1];
function rankedName(name, group, step) {
  return `${rankTitle(group, step)} ${nameWithoutTitle(name)}`;
}
function shownRank(look, name, step) {
  const group = rankGroup(look);
  return { group, step, ins: rankInsignia(group, step), name: rankedName(name, group, step) };
}
const PARTY_COLOR = "#3ad1ff";
function ffaPartyMate(roster, self, slot) {
  if (slot === self) return false;
  const me = roster.get(self);
  const them = roster.get(slot);
  return !!me?.py && !me.bot && !me.team && !!them && !them.bot && !them.team && them.py === me.py;
}
function plantHintFor(held, o) {
  if (!held?.deploy || !o.alive || o.seated) return null;
  return { ready: o.carried > 1 };
}
function plantHintText(h) {
  return h.ready ? { text: "Plant as cover", title: "Sets the shield down in front of you as cover; Use beside it takes it back." } : { text: "Plant: carry another weapon", title: "A planted shield leaves your hands, so you need another weapon to hold first." };
}
const TEAM_SYMBOLS = ["▲", "●", "■", "✚", "⬢", "✖", "○", "▼"];
const TEAM_SYMBOL_NAMES = ["triangle", "circle", "square", "cross", "hexagon", "x", "ring", "down"];
const hex = Array.from({ length: 6 }, (_, i) => [Math.cos(Math.PI / 3 * i), Math.sin(Math.PI / 3 * i)]);
const PLUS = [[-0.3, -0.95], [0.3, -0.95], [0.3, -0.3], [0.95, -0.3], [0.95, 0.3], [0.3, 0.3], [0.3, 0.95], [-0.3, 0.95], [-0.3, 0.3], [-0.95, 0.3], [-0.95, -0.3], [-0.3, -0.3]];
const turn = (p, a) => p.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);
const SHAPES = [
  { poly: [[0, -0.95], [0.95, 0.7], [-0.95, 0.7]] },
  { circle: 0.85 },
  { poly: [[-0.78, -0.78], [0.78, -0.78], [0.78, 0.78], [-0.78, 0.78]] },
  { poly: PLUS },
  { poly: hex.map(([x, y]) => [x * 0.95, y * 0.95]) },
  { poly: turn(PLUS, Math.PI / 4) },
  { circle: 0.75, ring: true },
  { poly: [[0, 0.95], [0.95, -0.7], [-0.95, -0.7]] }
];
const at = (team) => (team % SHAPES.length + SHAPES.length) % SHAPES.length;
const shapeOf = (team) => SHAPES[at(team)];
const teamSymbol = (team) => TEAM_SYMBOLS[at(team)];
const f = (n) => String(Math.round(n * 100) / 100);
function teamSymbolSvg(team, color = "currentColor") {
  if (team < 0) return "";
  const s = shapeOf(team);
  const body = "poly" in s ? `<polygon points="${s.poly.map(([x, y]) => `${f(x)},${f(y)}`).join(" ")}" fill="${color}"/>` : s.ring ? `<circle r="${s.circle}" fill="none" stroke="${color}" stroke-width="0.4"/>` : `<circle r="${s.circle}" fill="${color}"/>`;
  return `<svg class="tsym" viewBox="-1 -1 2 2" data-sym="${teamSymbol(team)}" role="img" aria-label="${TEAM_SYMBOL_NAMES[at(team)]}">${body}</svg>`;
}
function drawTeamSymbol(g, team, x, y, r) {
  const s = shapeOf(team);
  g.beginPath();
  if ("poly" in s) {
    s.poly.forEach(([px, py], i) => i ? g.lineTo(x + px * r, y + py * r) : g.moveTo(x + px * r, y + py * r));
    g.closePath();
    g.fill();
  } else if (s.ring) {
    g.arc(x, y, s.circle * r, 0, Math.PI * 2);
    const w = g.lineWidth;
    const st = g.strokeStyle;
    g.lineWidth = 0.4 * r;
    g.strokeStyle = g.fillStyle;
    g.stroke();
    g.lineWidth = w;
    g.strokeStyle = st;
  } else {
    g.arc(x, y, s.circle * r, 0, Math.PI * 2);
    g.fill();
  }
}
const PX_PER_M = 5;
const RANGE_M = 26;
class Minimap {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext("2d");
  }
  canvas;
  plan = null;
  /** The plan as an image bitmap once made (immutable, kept on the GPU: drawing it is a texture draw, not a copy). */
  planImage = null;
  /** What the last draw showed (redrawn only when it would differ). */
  last = "";
  /** The same for the whole-map view (drawWhole). */
  lastWhole = "";
  origin = { x: 0, z: 0, h: 0 };
  /** The play area, in world metres: what the whole-map view fits (setMap). */
  focus = { x0: 0, z0: 0, x1: 1, z1: 1 };
  g;
  setMap(map) {
    const boxes = buildMapGeometry(map);
    let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const b of boxes) {
      x0 = Math.min(x0, b.min[0]);
      z0 = Math.min(z0, b.min[2]);
      x1 = Math.max(x1, b.max[0]);
      z1 = Math.max(z1, b.max[2]);
    }
    const plan = document.createElement("canvas");
    plan.width = Math.ceil((x1 - x0) * PX_PER_M);
    plan.height = Math.ceil((z1 - z0) * PX_PER_M);
    const g = plan.getContext("2d");
    const h = plan.height;
    const px = (x) => (x - x0) * PX_PER_M;
    const py = (z) => h - (z - z0) * PX_PER_M;
    if (map.terrain) {
      g.globalAlpha = 0.85;
      drawTerrainPlan(g, map.terrain, px, py, PX_PER_M);
      g.globalAlpha = 1;
    }
    const buried = buriedTiles(map);
    const seen = (b) => !buried.has(b.sourceId);
    g.fillStyle = "rgba(42, 58, 85, 0.95)";
    for (const b of boxes) if (b.kind === "floor" && b.max[1] < 1 && seen(b)) fillBox(g, b, px, py);
    g.fillStyle = "rgba(138, 106, 63, 0.9)";
    for (const b of boxes) if ((b.kind === "solid" || b.kind === "prop") && b.min[1] < 1 && seen(b)) fillBox(g, b, px, py);
    g.fillStyle = "#9fb6d8";
    for (const b of boxes) if (b.kind === "wall" && b.min[1] < 1 && seen(b)) fillBox(g, b, px, py);
    drawBuriedPassages(g, map, px, py, Math.max(1, PX_PER_M * 0.25));
    this.plan = plan;
    this.planImage?.close();
    this.planImage = null;
    this.last = "";
    this.lastWhole = "";
    this.origin = { x: x0, z: z0, h };
    let [fx0, fz0, fx1, fz1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const e of map.entities) {
      if (e.kind !== "spawn" && e.kind !== "flag" && e.kind !== "hill" && e.kind !== "pickup" && e.kind !== "mount") continue;
      fx0 = Math.min(fx0, e.position[0]);
      fz0 = Math.min(fz0, e.position[2]);
      fx1 = Math.max(fx1, e.position[0]);
      fz1 = Math.max(fz1, e.position[2]);
    }
    const pad = 16;
    this.focus = fx1 > fx0 && fz1 > fz0 ? { x0: Math.max(x0, fx0 - pad), z0: Math.max(z0, fz0 - pad), x1: Math.min(x1, fx1 + pad), z1: Math.min(z1, fz1 + pad) } : { x0, z0, x1, z1 };
    if (typeof createImageBitmap === "function") {
      void createImageBitmap(plan).then(
        (bmp) => {
          if (this.plan === plan) {
            this.planImage = bmp;
            this.last = "";
            this.lastWhole = "";
          } else bmp.close();
        },
        () => void 0
      );
    }
  }
  /**
   * The whole map at once on a larger canvas (M in a match): north up, the plan fitted to the canvas, you as an arrow
   * turned the way you face, teammates as dots and objectives as labelled squares where they are.
   */
  drawWhole(canvas, x, z, yaw, blips) {
    const g = canvas.getContext("2d");
    const src = this.planImage ?? this.plan;
    if (!g || !src) return;
    let key = `${canvas.width}x${canvas.height},${Math.round(x)},${Math.round(z)},${Math.round(yaw * 20)}`;
    for (const b of blips) key += `|${Math.round(b.x)},${Math.round(b.z)},${b.color},${b.label ?? ""},${b.sym ?? ""}`;
    if (key === this.lastWhole) return;
    this.lastWhole = key;
    const pad = 14;
    const f2 = this.focus;
    const sx = (f2.x0 - this.origin.x) * PX_PER_M;
    const sy = this.origin.h - (f2.z1 - this.origin.z) * PX_PER_M;
    const sw = (f2.x1 - f2.x0) * PX_PER_M;
    const sh = (f2.z1 - f2.z0) * PX_PER_M;
    const scale = Math.min((canvas.width - pad * 2) / sw, (canvas.height - pad * 2) / sh);
    const ox = (canvas.width - sw * scale) / 2 - sx * scale;
    const oy = (canvas.height - sh * scale) / 2 - sy * scale;
    const at2 = (wx, wz) => [ox + (wx - this.origin.x) * PX_PER_M * scale, oy + (this.origin.h - (wz - this.origin.z) * PX_PER_M) * scale];
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = "rgba(11, 15, 26, 0.88)";
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.imageSmoothingEnabled = true;
    g.save();
    g.beginPath();
    g.rect(pad / 2, pad / 2, canvas.width - pad, canvas.height - pad);
    g.clip();
    g.drawImage(src, ox, oy, src.width * scale, src.height * scale);
    g.restore();
    for (const b of blips) {
      const [bx, by] = at2(b.x, b.z);
      g.fillStyle = b.color;
      if (b.label !== void 0) {
        g.fillRect(bx - 9, by - 9, 18, 18);
        g.fillStyle = "#0b0f1a";
        g.font = "bold 11px sans-serif";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(b.label.slice(0, 2), bx, by + 0.5);
        continue;
      }
      if (b.sym !== void 0 && b.sym >= 0 && !b.ring) {
        drawTeamSymbol(g, b.sym, bx, by, 5.5);
        continue;
      }
      g.beginPath();
      g.arc(bx, by, b.ring ? 6 : 4.5, 0, Math.PI * 2);
      g.fill();
      if (b.ring) {
        g.strokeStyle = "#0b0f1a";
        g.lineWidth = 2;
        g.stroke();
      }
    }
    const [mx, my] = at2(x, z);
    g.save();
    g.translate(mx, my);
    g.rotate(yaw);
    g.fillStyle = "#00d1ff";
    g.strokeStyle = "#0b0f1a";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, -11);
    g.lineTo(7, 8);
    g.lineTo(0, 4);
    g.lineTo(-7, 8);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }
  update(x, z, yaw, blips) {
    const g = this.g;
    if (!g || !this.plan) return;
    let key = `${Math.round(x * PX_PER_M)},${Math.round(z * PX_PER_M)},${Math.round(yaw * 200)}`;
    for (const b of blips) key += `|${Math.round(b.x * 2)},${Math.round(b.z * 2)},${b.color},${b.label ?? ""},${b.ring ? 1 : 0},${b.sym ?? ""}`;
    if (key === this.last) return;
    this.last = key;
    const size = this.canvas.width;
    const r = size / 2;
    const scale = r / (RANGE_M * PX_PER_M);
    const toPlan = (wx, wz) => [(wx - this.origin.x) * PX_PER_M, this.origin.h - (wz - this.origin.z) * PX_PER_M];
    g.clearRect(0, 0, size, size);
    g.save();
    g.beginPath();
    g.arc(r, r, r - 1, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = "rgba(11, 15, 26, 0.82)";
    g.fillRect(0, 0, size, size);
    g.translate(r, r);
    g.rotate(-yaw);
    g.scale(scale, scale);
    const [px, py] = toPlan(x, z);
    g.translate(-px, -py);
    const src = this.planImage ?? this.plan;
    const reach = Math.ceil(RANGE_M * PX_PER_M * Math.SQRT2) + 2;
    const sx = Math.max(0, Math.floor(px - reach));
    const sy = Math.max(0, Math.floor(py - reach));
    const sw = Math.min(src.width, Math.ceil(px + reach)) - sx;
    const sh = Math.min(src.height, Math.ceil(py + reach)) - sy;
    if (sw > 0 && sh > 0) g.drawImage(src, sx, sy, sw, sh, sx, sy, sw, sh);
    for (const b of blips) {
      if (b.label !== void 0) continue;
      const [bx, by] = toPlan(b.x, b.z);
      g.fillStyle = b.color;
      if (b.sym !== void 0 && b.sym >= 0 && !b.ring) {
        g.save();
        g.translate(bx, by);
        g.rotate(yaw);
        drawTeamSymbol(g, b.sym, 0, 0, 5.5 / scale);
        g.restore();
        continue;
      }
      g.beginPath();
      g.arc(bx, by, (b.ring ? 5.5 : 4.5) / scale, 0, Math.PI * 2);
      g.fill();
      if (b.ring) {
        g.strokeStyle = "#0b0f1a";
        g.lineWidth = 2 / scale;
        g.stroke();
      }
    }
    g.restore();
    for (const b of blips) {
      if (b.label === void 0) continue;
      const dx = b.x - x;
      const dz = b.z - z;
      const ahead = dx * Math.sin(yaw) + dz * Math.cos(yaw);
      const right = dx * Math.cos(yaw) - dz * Math.sin(yaw);
      const px2 = PX_PER_M * scale;
      let sx2 = right * px2;
      let sy2 = -ahead * px2;
      const d = Math.hypot(sx2, sy2);
      const rim = r - 10;
      if (d > rim) {
        sx2 = sx2 / d * rim;
        sy2 = sy2 / d * rim;
      }
      g.fillStyle = b.color;
      g.fillRect(r + sx2 - 7, r + sy2 - 7, 14, 14);
      g.fillStyle = "#0b0f1a";
      g.font = "bold 9px sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(b.label.slice(0, 2), r + sx2, r + sy2 + 0.5);
    }
    g.fillStyle = "#00d1ff";
    g.beginPath();
    g.moveTo(r, r - 9);
    g.lineTo(r + 6, r + 7);
    g.lineTo(r, r + 3);
    g.lineTo(r - 6, r + 7);
    g.closePath();
    g.fill();
    g.strokeStyle = "rgba(0, 209, 255, 0.55)";
    g.lineWidth = 2;
    g.beginPath();
    g.arc(r, r, r - 1.5, 0, Math.PI * 2);
    g.stroke();
  }
}
const cache = /* @__PURE__ */ new Map();
function insigniaSvg(id) {
  let s = cache.get(id);
  if (!s) {
    const draw = (list) => list.map((p) => `<polygon points="${p.map(([x, y]) => `${x},${-y}`).join(" ")}"/>`).join("");
    const polys = draw(INSIGNIA_SHAPES[id]);
    const cuts = INSIGNIA_CUTS[id].length ? `<g fill="rgba(6,9,16,0.9)">${draw(INSIGNIA_CUTS[id])}</g>` : "";
    const label = INSIGNIA_LABELS[id];
    s = `<svg class="ins ins-${id}" viewBox="-1.2 -1.2 2.4 2.4" role="img" aria-label="${label}"><title>${label}</title><g fill="rgba(6,9,16,0.85)" stroke="rgba(6,9,16,0.85)" stroke-width="0.2" stroke-linejoin="round">${polys}</g><g fill="currentColor" stroke="currentColor" stroke-width="0.03">${polys}</g>${cuts}</svg>`;
    cache.set(id, s);
  }
  return s;
}
const BOARD_COL_MIN = 230;
function boardLayout(data, width) {
  const players = data.groups.reduce((n2, g) => n2 + g.rows.length, 0);
  const fit = Math.max(1, Math.floor(width / BOARD_COL_MIN));
  const dense = players > 24 || data.groups.some((g) => g.rows.length > 12);
  if (data.kind === "coop") return { name: "coop", cols: 1, dense: players > 16, tall: -1 };
  if (data.kind === "ffa") {
    const want = players <= 12 ? 1 : players <= 36 ? 2 : 3;
    const cols = Math.max(1, Math.min(want, fit));
    return { name: "ffa", cols, dense: Math.ceil(players / cols) > 12, tall: -1 };
  }
  const n = data.groups.length;
  if (n <= 2) return { name: "t2", cols: 2, dense, tall: -1 };
  const tall = tallTeam(data.groups);
  if (n <= 4) return { name: "t4", cols: 2, dense: dense || n > 2, tall };
  return { name: "tn", cols: Math.max(2, Math.min(4, n, Math.floor(width / 190))), dense: true, tall };
}
function tallTeam(groups) {
  if (groups.length < 3) return -1;
  let big = -1;
  let next = 0;
  groups.forEach((g, i) => {
    const n = g.rows.length;
    if (big < 0 || n > groups[big].rows.length) {
      if (big >= 0) next = Math.max(next, groups[big].rows.length);
      big = i;
    } else next = Math.max(next, n);
  });
  const size = groups[big].rows.length;
  return size > 6 && size >= next * 2 ? big : -1;
}
function ffaColumns(rows, cols) {
  const per = Math.max(1, Math.ceil(rows.length / cols));
  const out = [];
  for (let i = 0; i < rows.length; i += per) out.push(rows.slice(i, i + per));
  return out.length ? out : [[]];
}
const make = (tag, cls, text = "") => {
  const e = document.createElement(tag);
  e.className = cls;
  if (text) e.textContent = text;
  return e;
};
class ScoreBoard {
  /**
   * `maxWidth`: the most room the board may take (px); it uses less when the
   * window is narrower. `sizeSelf`: set its own width from the layout (the HUD
   * overlay), else fill the container (pause menu).
   */
  constructor(root, opts) {
    this.root = root;
    this.opts = opts;
  }
  root;
  opts;
  head = null;
  note = null;
  body = null;
  groups = [];
  rows = /* @__PURE__ */ new Map();
  /** Fireteams' squad lines, by `team:squad`. */
  squadEls = /* @__PURE__ */ new Map();
  shape = "";
  /** Switch team: a team header's Join button was clicked (the pause menu's board; the Tab board shows the key). */
  onJoin = null;
  /** A player's row was clicked: their card (game/playerCard.ts). Rows look clickable once it's set. */
  onRow = null;
  /** Which optional cells the rows have (set with the layout). */
  cells = { rank: false, cls: false, obj: false, ping: false, pts: false };
  /** Forget the DOM (the container was emptied, or a new match starts). */
  clear() {
    this.root.replaceChildren();
    this.head = this.note = this.body = null;
    this.groups = [];
    this.rows.clear();
    this.squadEls.clear();
    this.shape = "";
  }
  render(data) {
    const width = Math.min(this.opts.maxWidth, (window.innerWidth || this.opts.maxWidth) * 0.96 - 24);
    const layout = boardLayout(data, width);
    const columns = data.kind === "ffa" ? ffaColumns(data.groups[0]?.rows ?? [], layout.cols) : data.groups.map((g) => g.rows);
    const flags = `${data.cls ? 1 : 0}${data.obj ?? "-"}${data.ping ? 1 : 0}${data.pts ? 1 : 0}`;
    const shape = `${layout.name}|${layout.cols}|${layout.dense}|${layout.tall}|${flags}|${data.kind === "ffa" ? columns.length : data.groups.map((g) => g.id).join(",")}`;
    if (shape !== this.shape || !this.body || this.body.parentNode !== this.root) this.build(data, layout, columns.length, shape);
    if (this.head.textContent !== data.head) this.head.textContent = data.head;
    const note = data.note ?? "";
    if (this.note.textContent !== note) this.note.textContent = note;
    this.note.hidden = !note;
    if (data.kind === "teams") {
      data.groups.forEach((g, i) => {
        const ge = this.groups[i];
        const nameKey = `${g.sym ?? -1}|${g.name}`;
        if (ge.name.dataset.key !== nameKey) {
          ge.name.dataset.key = nameKey;
          ge.name.innerHTML = teamSymbolSvg(g.sym ?? -1);
          ge.name.append(g.name);
        }
        const score = String(g.score);
        if (ge.score.textContent !== score) ge.score.textContent = score;
        ge.score.classList.toggle("lead", g.lead && data.groups.length > 1);
        const join = ge.join;
        join.hidden = !g.join;
        const label = g.join === "pending" ? "Joining" : "Join";
        if (join.textContent !== label) join.textContent = label;
        join.classList.toggle("pending", g.join === "pending");
        join.title = g.join === "pending" ? `You move to ${g.name} at your next respawn (${keyFor("switchTeam")} or click to stay)` : `Switch to ${g.name} at your next respawn (${keyFor("switchTeam")})`;
      });
    }
    const seen = /* @__PURE__ */ new Set();
    let rank = 0;
    const squadsSeen = /* @__PURE__ */ new Set();
    columns.forEach((rows, i) => {
      const ge = this.groups[i];
      const want = [ge.hd];
      const squads = data.kind === "teams" ? data.groups[i]?.squads : void 0;
      const add = (r) => {
        rank++;
        seen.add(r.slot);
        want.push(this.row(r, data.kind === "ffa" ? rank : 0).el);
      };
      if (squads) {
        for (const q of squads) {
          const key = `${data.groups[i].id}:${q.id}`;
          squadsSeen.add(key);
          want.push(this.squadLine(key, q).el);
          for (const r of q.rows) add(r);
        }
      } else for (const r of rows) add(r);
      const have = ge.list.children;
      let same = have.length === want.length;
      for (let j = 0; same && j < want.length; j++) same = have[j] === want[j];
      if (!same) ge.list.replaceChildren(...want);
    });
    for (const [slot, r] of this.rows) {
      if (seen.has(slot)) continue;
      r.el.remove();
      this.rows.delete(slot);
    }
    for (const [key, q] of this.squadEls) {
      if (squadsSeen.has(key)) continue;
      q.el.remove();
      this.squadEls.delete(key);
    }
  }
  /** A squad's line (Fireteams): its name, its MVP at the end, its points; patched in place. */
  squadLine(key, q) {
    let e = this.squadEls.get(key);
    if (!e) {
      const el = make("div", "sb-squad");
      el.dataset.squad = String(q.id);
      e = { el, name: make("span", "sb-sqname"), mvp: make("span", "sb-sqmvp"), points: make("b", "sb-sqpts"), key: "" };
      el.append(e.name, e.mvp, e.points);
      this.squadEls.set(key, e);
    }
    const k = `${q.name}|${q.points}|${q.mvp}|${q.best ? 1 : 0}|${q.mine ? 1 : 0}`;
    if (k === e.key) return e;
    e.key = k;
    e.name.textContent = q.name;
    e.name.title = q.id >= 0 ? `${q.name}'s squad` : "Joining a squad";
    e.mvp.textContent = q.mvp ? `MVP ${q.mvp}` : "";
    e.mvp.title = q.mvp ? `Squad MVP: ${q.mvp}` : "";
    e.mvp.hidden = !q.mvp;
    e.points.textContent = String(q.points);
    e.points.title = "Squad points: a kill 10, an assist 5, an objective 30, a second on the hill 1";
    e.el.classList.toggle("best", q.best);
    e.el.classList.toggle("mine", q.mine);
    e.el.title = q.best ? "Best Squad" : "";
    return e;
  }
  build(data, layout, count, shape) {
    this.root.replaceChildren();
    this.rows.clear();
    this.shape = shape;
    this.cells = { rank: data.kind === "ffa", cls: data.cls, obj: !!data.obj, ping: data.ping, pts: !!data.pts };
    this.squadEls.clear();
    this.root.classList.remove("sb-t2", "sb-t4", "sb-tn", "sb-ffa", "sb-coop", "sb-dense");
    this.root.classList.add("sb", `sb-${layout.name}`);
    this.root.classList.toggle("sb-dense", layout.dense);
    this.root.style.setProperty("--sb-cols", String(layout.cols));
    const tpl = [data.kind === "ffa" ? "2.1em" : "", "minmax(0, 1fr)", data.cls ? "minmax(0, 5.6em)" : "", "2.3em", "2.1em", "2.3em", data.obj ? "3.1em" : "", data.pts ? "2.9em" : "", data.ping ? "2.9em" : ""].filter(Boolean).join(" ");
    this.root.style.setProperty("--sb-tpl", tpl);
    if (this.opts.sizeSelf) this.root.style.width = `min(${Math.round(layout.cols * (layout.name === "tn" ? 270 : 330) + 32)}px, 96vw)`;
    this.head = make("div", "sb-head");
    this.note = make("div", "sb-note");
    this.body = make("div", "sb-body");
    this.groups = [];
    for (let i = 0; i < count; i++) {
      const g = data.kind === "teams" ? data.groups[i] : null;
      const el = make("section", g ? "sb-group" : "sb-group sb-col");
      el.dataset.group = g?.id ?? `col${i}`;
      let name = null;
      let score = null;
      let join = null;
      if (g && i === layout.tall) {
        el.style.gridColumn = String(layout.cols);
        el.style.gridRow = `1 / span ${Math.max(1, Math.ceil((count - 1) / (layout.cols - 1)))}`;
      }
      if (g) {
        el.style.setProperty("--team", g.color);
        const top = make("header", "sb-ghead");
        name = make("span", "sb-gname");
        score = make("b", "sb-gscore");
        join = make("button", "sb-join");
        join.type = "button";
        join.hidden = true;
        join.dataset.team = String(i);
        join.addEventListener("click", () => this.onJoin?.(i));
        top.append(name, join, score);
        el.append(top);
      }
      const list = make("div", "sb-list");
      const hd = make("div", "sb-row sb-hd");
      const th = (cls, text, title = "") => {
        const c = make("span", cls, text);
        if (title) c.title = title;
        hd.append(c);
      };
      if (data.kind === "ffa") th("sb-rank", "#", "Rank");
      th("sb-name", data.kind === "teams" ? "Player" : data.kind === "coop" ? "Squad" : "Player");
      if (data.cls) th("sb-cls", "Class");
      th("sb-n", "K", "Kills");
      th("sb-n sb-a", "A", "Assists: enemies you hurt that someone else downed (your own score, not the team's)");
      th("sb-n", "D", "Deaths");
      if (data.obj) th("sb-n", data.obj);
      if (data.pts) th("sb-n", "Pts", "Squad points: a kill 10, an assist 5, an objective 30, a second on the hill 1");
      if (data.ping) th("sb-n", "Ping", "Round trip (ms)");
      list.append(hd);
      el.append(list);
      this.body.append(el);
      this.groups.push({ el, name, score, join, list, hd });
    }
    this.root.append(this.head, this.note, this.body);
    if (this.extra) this.root.append(this.extra);
  }
  /** A strip under the board (your profile card: game/profileCard.ts), kept there across rebuilds; null removes it. */
  setExtra(el) {
    if (this.extra && this.extra !== el) this.extra.remove();
    this.extra = el;
    if (el && this.body && el.parentNode !== this.root) this.root.append(el);
  }
  extra = null;
  /** The row for a player, patched to `r` (only the cells that changed). */
  row(r, rank) {
    let e = this.rows.get(r.slot);
    if (!e) {
      const el = make("div", "sb-row");
      el.dataset.slot = String(r.slot);
      const rk = make("span", "sb-rank");
      const nameCell = make("span", "sb-name");
      const mark = make("i", "sb-mark");
      const ins = make("i", "sb-ins");
      ins.hidden = true;
      const name = make("span", "sb-nm");
      const em = make("i", "sb-em");
      em.hidden = true;
      nameCell.append(mark, ins, name, em);
      if (this.onRow) {
        el.classList.add("sb-click");
        el.addEventListener("click", () => this.onRow?.(r.slot, el));
      }
      e = { el, rank: rk, mark, ins, name, em, cls: make("span", "sb-cls"), k: make("span", "sb-n"), a: make("span", "sb-n sb-a"), d: make("span", "sb-n"), obj: make("span", "sb-n"), ping: make("span", "sb-n sb-ping"), pts: make("span", "sb-n sb-pts"), key: "" };
      const f2 = this.cells;
      if (f2.rank) el.append(rk);
      el.append(nameCell);
      if (f2.cls) el.append(e.cls);
      el.append(e.k, e.a, e.d);
      if (f2.obj) el.append(e.obj);
      if (f2.pts) el.append(e.pts);
      if (f2.ping) el.append(e.ping);
      this.rows.set(r.slot, e);
    }
    const key = `${rank}|${r.ins ?? ""}|${r.em ?? ""}|${r.name}|${r.bot}|${r.who ?? ""}|${r.color}|${r.sym ?? -1}|${r.cls}|${r.k}|${r.a}|${r.d}|${r.obj}|${r.ping}|${r.pts ?? ""}|${r.squadLead ? 1 : 0}|${r.leader}|${r.dead}|${r.me}|${r.party ? 1 : 0}|${r.muted ? 1 : 0}`;
    if (key === e.key) return e;
    e.key = key;
    const set = (el, text) => {
      if (el.textContent !== text) el.textContent = text;
    };
    set(e.rank, rank ? String(rank) : "");
    set(e.name, r.name);
    e.name.classList.toggle("bot", r.bot);
    e.name.classList.toggle("acct", r.who === "acct");
    e.name.classList.toggle("guest", r.who === "guest");
    e.name.classList.toggle("party", !!r.party);
    e.name.classList.toggle("muted", !!r.muted);
    e.name.title = [r.party ? "In your party" : "", r.muted ? "Muted in chat (on this device)" : "", r.who === "acct" ? "Signed in: a verified account" : r.who === "guest" ? "Guest: not signed in, so the name is just what they typed" : ""].filter(Boolean).join(" · ");
    const sym = !r.leader && !r.squadLead && (r.sym ?? -1) >= 0 ? r.sym : -1;
    if (sym >= 0) {
      if (e.mark.dataset.sym !== String(sym)) {
        e.mark.dataset.sym = String(sym);
        e.mark.innerHTML = teamSymbolSvg(sym);
      }
    } else {
      delete e.mark.dataset.sym;
      set(e.mark, r.leader ? "★" : r.squadLead ? "◆" : "●");
    }
    if ((e.ins.dataset.ins ?? "") !== (r.ins ?? "")) {
      e.ins.dataset.ins = r.ins ?? "";
      e.ins.innerHTML = r.ins ? insigniaSvg(r.ins) : "";
      e.ins.hidden = !r.ins;
    }
    e.ins.style.color = r.color;
    if ((e.em.dataset.em ?? "") !== (r.em ?? "")) {
      e.em.dataset.em = r.em ?? "";
      e.em.innerHTML = emblemSvg(r.em);
      e.em.hidden = !e.em.innerHTML;
    }
    e.mark.style.color = r.leader ? "" : r.color;
    e.mark.classList.toggle("leader", r.leader);
    e.mark.title = r.leader ? "Team leader" : r.squadLead ? "Squad leader" : "";
    set(e.pts, r.pts ?? "");
    set(e.cls, r.cls);
    set(e.k, String(r.k));
    set(e.a, String(r.a));
    set(e.d, String(r.d));
    set(e.obj, r.obj);
    set(e.ping, r.ping);
    e.el.classList.toggle("me", r.me);
    e.el.classList.toggle("dead", r.dead);
    return e;
  }
}
function squadHonours(aw) {
  const out = { mvp: /* @__PURE__ */ new Map(), best: null };
  for (const a of aw) {
    if (a[0] === "squadmvp") out.mvp.set(a[3], { slot: a[1], points: a[2] });
    else if (a[0] === "bestsquad") out.best = a[3];
  }
  return out;
}
function readSquads(fs) {
  return fs ? fs.map(readSquad) : [];
}
function squadGroups(rows, squads, team, me, honours, name) {
  const bySlot = new Map(rows.map((r) => [r.slot, r]));
  const used = /* @__PURE__ */ new Set();
  const pts = (r) => Number(r.pts) || 0;
  const order = (a, b) => pts(b) - pts(a) || b.k - a.k || a.d - b.d || a.slot - b.slot;
  const out = [];
  for (const q of [...squads].filter((s) => s.team === team).sort((a, b) => Number(b.members.includes(me)) - Number(a.members.includes(me)) || b.points - a.points || a.id - b.id)) {
    const list = q.members.map((m) => bySlot.get(m)).filter((r) => !!r && !used.has(r.slot));
    if (!list.length) continue;
    for (const r of list) used.add(r.slot);
    const lead = q.leader >= 0 ? q.leader : null;
    const mvp = honours.mvp.get(q.id);
    out.push({
      id: q.id,
      name: lead !== null ? name(lead) : "Squad",
      points: q.points,
      mvp: mvp ? name(mvp.slot) : "",
      best: honours.best === q.id,
      mine: q.members.includes(me),
      rows: list.map((r) => r.slot === lead ? { ...r, squadLead: true } : r).sort(order)
    });
  }
  const loose = rows.filter((r) => !used.has(r.slot));
  if (loose.length) out.push({ id: -1, name: "Joining", points: 0, mvp: "", best: false, mine: loose.some((r) => r.slot === me), rows: [...loose].sort(order) });
  return out;
}
const HURT_LOOKS = {
  classic: { inner: 0.55, color: [200, 0, 0], alpha: 0.55 },
  calm: { inner: 0.62, color: [118, 50, 44], alpha: 0.5 }
};
const CALM_HURT = { peak: 0.75, rise: 0.15, hold: 0.35, fall: 0.8 };
const CLASSIC_HOLD = 0.09;
const CLASSIC_FADE = 0.6;
class HurtFade {
  level = 0;
  peak = 0;
  lastHit = -Infinity;
  at = 0;
  /** A hit of `amount` (health and armour lost) at `now` (ms). */
  hit(amount, now) {
    const strength = Math.min(1, 0.45 + amount / 40);
    this.peak = now - this.lastHit < CALM_HURT.hold * 1e3 ? Math.max(this.peak, strength) : strength;
    this.lastHit = now;
    this.sinceHit = strength;
  }
  /** The newest hit's own strength (classic). */
  sinceHit = 0;
  /** The strength at `now` (ms), `calm` with Reduce flashing on. */
  update(now, calm) {
    const dt = Math.min(0.1, Math.max(0, (now - (this.at || now)) / 1e3));
    this.at = now;
    const t = (now - this.lastHit) / 1e3;
    if (calm) {
      const want = t < CALM_HURT.hold ? this.peak * CALM_HURT.peak : 0;
      this.level = ease(this.level, want, dt, 1 / CALM_HURT.rise, 1 / CALM_HURT.fall);
    } else if (t < CLASSIC_HOLD) this.level = this.sinceHit;
    else {
      const x = Math.min(1, (t - CLASSIC_HOLD) / CLASSIC_FADE);
      this.level = this.sinceHit * (1 - x) * (1 - x);
    }
    return this.level;
  }
}
function paintVignette(look, size = 256) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  const mid = size / 2;
  const g = ctx.createRadialGradient(mid, mid, 0, mid, mid, mid * Math.SQRT2);
  const [r, gr, b] = look.color;
  g.addColorStop(0, `rgba(${r}, ${gr}, ${b}, 0)`);
  g.addColorStop(look.inner, `rgba(${r}, ${gr}, ${b}, 0)`);
  g.addColorStop(1, `rgba(${r}, ${gr}, ${b}, ${look.alpha})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}
const HEAVY_LOOK = { inner: 0.42, color: [34, 22, 12], alpha: 0.82 };
const CALM_HEAVY = { peak: 0.6, rise: 0.15, hold: 0.1, fall: 0.8 };
const HEAVY_FADE = 0.45;
class HeavyFade {
  level = 0;
  lastHit = -Infinity;
  at = 0;
  strength = 0;
  /** A heavy hit of `amount` damage at `now` (ms). */
  hit(amount, now) {
    this.strength = Math.min(1, 0.55 + amount / 200);
    this.lastHit = now;
  }
  update(now, calm) {
    const dt = Math.min(0.1, Math.max(0, (now - (this.at || now)) / 1e3));
    this.at = now;
    const t = (now - this.lastHit) / 1e3;
    if (calm) this.level = ease(this.level, t < CALM_HEAVY.hold ? this.strength * CALM_HEAVY.peak : 0, dt, 1 / CALM_HEAVY.rise, 1 / CALM_HEAVY.fall);
    else this.level = t < HEAVY_FADE ? this.strength * (1 - t / HEAVY_FADE) ** 2 : 0;
    return this.level;
  }
}
const LOW_HEALTH = {
  /** Share of full health below which it starts, and where it is at its strongest. */
  start: 0.35,
  worst: 0.05,
  /** Its strength as it starts (so it is visible at once), 0..1. */
  floor: 0.3,
  /** Seconds between two heartbeats as it starts and at its worst (never under 1: at most once a second). */
  beatSlow: 1.35,
  beatFast: 1,
  /** How fast it comes and goes (s); Reduce flashing on: slower in. */
  rise: 0.6,
  calmRise: 1.2,
  fall: 1,
  /** How much colour the world loses at full strength (Babylon's colour curves, -100..100). */
  desaturate: 45,
  /** The edge's opacity at full strength. */
  edge: 0.95
};
const LOW_HEALTH_LOOK = { inner: 0.3, color: [6, 8, 12], alpha: 0.92 };
function lowHealthTarget(share) {
  if (!(share < LOW_HEALTH.start) || share <= 0) return 0;
  const k = Math.min(1, (LOW_HEALTH.start - share) / (LOW_HEALTH.start - LOW_HEALTH.worst));
  return LOW_HEALTH.floor + (1 - LOW_HEALTH.floor) * k;
}
const beatPeriod = (level) => Math.max(1, LOW_HEALTH.beatSlow + (LOW_HEALTH.beatFast - LOW_HEALTH.beatSlow) * Math.max(0, Math.min(1, level)));
class LowHealthWarning {
  level = 0;
  at = 0;
  /** Seconds into the current beat (NaN: no beat running). */
  phase = Number.NaN;
  /** The frame at `now` (ms), at `share` of full health; `calm` with Reduce flashing on. */
  update(now, share, alive, calm) {
    const dt = Math.min(0.1, Math.max(0, (now - (this.at || now)) / 1e3));
    this.at = now;
    const want = alive ? lowHealthTarget(share) : 0;
    this.level = !alive ? 0 : ease(this.level, want, dt, 1 / (calm ? LOW_HEALTH.calmRise : LOW_HEALTH.rise), 1 / LOW_HEALTH.fall);
    if (this.level < 0.01) {
      this.phase = Number.NaN;
      return { level: this.level, edge: this.level * LOW_HEALTH.edge, saturation: -this.level * LOW_HEALTH.desaturate, pulse: 0, beat: false };
    }
    const period = beatPeriod(this.level);
    let beat = false;
    if (Number.isNaN(this.phase) || this.phase + dt >= period) {
      this.phase = Number.isNaN(this.phase) ? 0 : this.phase + dt - period;
      beat = want > 0;
    } else this.phase += dt;
    const k = this.phase / 0.4;
    const bump = k < 1 ? Math.sin(Math.PI * k) ** 2 : 0;
    const pulse = bump * this.level * (calm ? 0.6 : 1);
    return { level: this.level, edge: this.level * LOW_HEALTH.edge, saturation: -this.level * LOW_HEALTH.desaturate, pulse, beat };
  }
}
const FEED_LINES = 5;
const SHORT_FEED_LINES = 3;
const SHORT_SCREEN = 480;
function feedLines(touch, height) {
  return touch && height <= SHORT_SCREEN ? SHORT_FEED_LINES : FEED_LINES;
}
const carried = /* @__PURE__ */ new Map();
const CARRIED_MAX = 2e3;
function carry(key, points) {
  if ((carried.get(key) ?? -1) >= points) return;
  carried.delete(key);
  carried.set(key, points);
  if (carried.size > CARRIED_MAX) carried.delete(carried.keys().next().value);
}
const rankKey = (p) => p.bot ? `b:${nameWithoutRank(p.name)}` : `p:${p.name}`;
class RankBook {
  /** `myPoints`: your career's rank points now (careerStats.ts), read as a match starts for you. */
  constructor(myPoints) {
    this.myPoints = myPoints;
  }
  myPoints;
  bySlot = /* @__PURE__ */ new Map();
  /**
   * The scoreboard changed: everyone's points again. `leader(slot)`: 'team', 'squad' or null. Returns the slots that
   * ranked up from points just now (not someone first seen, not a leader's floor).
   */
  update(roster, scores, me, leader) {
    const up = [];
    for (const s of scores) {
      const p = roster.get(s.s);
      if (!p || p.sp) continue;
      const key = s.s === me ? "me" : rankKey(p);
      const match = matchRankPoints(s);
      let e = this.bySlot.get(s.s);
      if (!e || e.key !== key || match < e.match) {
        const base = key === "me" ? this.myPoints() : Math.max(carried.get(key) ?? 0, p.bot ? 0 : readRankPoints(p.rx) ?? 0);
        e = { key, base, match, earned: rankStep(base + match), step: 0 };
        this.bySlot.set(s.s, e);
      }
      e.match = match;
      const total = e.base + match;
      if (key !== "me") carry(key, total);
      const earned = rankStep(total);
      const l = leader(s.s);
      const step = rankStep(total, l === "team" ? 4 : l === "squad" ? 3 : 1);
      if (e.step > 0 && earned > e.earned && step > e.step) up.push(s.s);
      e.earned = earned;
      e.step = step;
    }
    return up;
  }
  /** A slot's step as shown (1 to 9), or null before their first scoreboard line. */
  step(slot) {
    return this.bySlot.get(slot)?.step || null;
  }
  /** A slot left: forget them here (the session's tally keeps what they earned). */
  forget(slot) {
    this.bySlot.delete(slot);
  }
}
const HOLD_RING_R = 26;
const HOLD_RING_LEN = 2 * Math.PI * HOLD_RING_R;
const $ = (id) => document.getElementById(id);
const hpColor = (pct) => pct > 55 ? "var(--success)" : pct > 25 ? "#f0b429" : "var(--danger)";
const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const HAZARD_DEATHS = {
  "core.trap_spikes": "was impaled",
  "core.trap_flames": "was burned",
  "core.trap_crusher": "was crushed",
  "core.trap_mine": "stepped on a mine",
  "core.trap_laser": "was sliced by a laser",
  "core.trap_shock": "was electrocuted",
  "core.barrel": "was caught in a barrel blast",
  "core.fall": "fell",
  "core.fallback": "was left behind the line",
  "core.respawn": "respawned",
  "core.lava": "melted in lava",
  "core.acid": "dissolved in acid",
  "core.drown": "drowned",
  "core.wreck": "went up with a vehicle",
  "core.roadkill": "was run over"
};
const OTHER_LABELS = { "core.overdrive": "Overdrive", "core.barrel": "Barrel", "core.wreck": "✹ Wreck", "core.roadkill": "Roadkill", "core.punch": "Punch", "core.kick": "Kick" };
const weaponLabel = (id) => CORE_WEAPONS[id]?.displayName ?? OTHER_LABELS[id] ?? "✕";
const deathCause = (id) => {
  const h = HAZARD_DEATHS[id];
  return h ? `${h[0].toUpperCase()}${h.slice(1)}` : weaponLabel(id);
};
class Hud {
  root = $("hud");
  health = $("health");
  timer = $("timer");
  countdown = $("countdown");
  loading = $("loading-screen");
  countdownInfo = $("countdown-info");
  goUntil = 0;
  modeLabel = $("mode-label");
  sbLeft = $("sb-left");
  sbRight = $("sb-right");
  healthBar = $("health-bar");
  armorBar = $("armor-bar");
  ammoReserve = $("ammo-reserve");
  portrait = $("hud-portrait");
  target = $("target");
  targetTimer;
  minimap = new Minimap($("minimap"));
  /** The two sides in Team Deathmatch; null in other modes. */
  teams = null;
  /** Objective modes: team scores (captures, hill seconds, rounds) in team order, replacing kill totals. */
  modeScores = null;
  modeStatus = $("mode-status");
  modeMarkers = $("mode-markers");
  lastModeStatus = "";
  lastTeamScore = "";
  feed = $("feed");
  banner = $("banner");
  scoreboard = $("scoreboard");
  board = new ScoreBoard(this.scoreboard, { maxWidth: 1240, sizeSelf: true });
  boardRows = this.board.onRow = (slot, row) => this.onPlayerCard?.(slot, row);
  pauseBoard = null;
  /** Scoreboard facts from snapshots: who is alive, team leaders, online pings. */
  alive = /* @__PURE__ */ new Map();
  leaders = /* @__PURE__ */ new Set();
  pings = /* @__PURE__ */ new Map();
  /** The mode's per-player objective stat ('Caps', 'Bomb', 'Saves'), or null. */
  objLabel = null;
  /** Co-op and Zombies: everyone on one side, one list. */
  coop = false;
  perf = $("perf");
  hitmarker = $("hitmarker");
  armor = $("armor");
  weaponName = $("weapon-name");
  ammoCount = $("ammo-count");
  altEl = $("ammo-alt");
  throwEl = $("throwable");
  weaponBar = $("weapon-bar");
  /** The weapon category keys as shown on the weapon bar (Options → Controls). */
  categoryKeys = ["1", "2", "3", "4", "5", "6", "7", "8"];
  powerups = $("powerups");
  pickupMsg = $("pickup-msg");
  scope = $("scope");
  objectives = $("objectives");
  message = $("message");
  prompt = $("prompt");
  scTimers = $("sc-timers");
  marker = $("marker");
  messageTimer;
  lastObjectives = "";
  lastPrompt = "";
  lastTimers = "";
  pickupTimer;
  lastWeaponBar = "";
  roster = /* @__PURE__ */ new Map();
  /** Hosting online: shown in the Tab scoreboard under its title (listed or code only, players, the join code). */
  onlineNote = "";
  /** At the end of a match: where the map rotation goes next ("Next map: Diamond Park (Capture the Flag)"), on the scoreboard. */
  nextMap = "";
  hitTimer;
  /** Classes: each player's class (CLASS_IDS index), from snapshots; and lines about your own class and power disc. */
  classes = /* @__PURE__ */ new Map();
  statusLines = [];
  lastClassMenu = "";
  show() {
    applyCrosshair();
    applyHitmarker();
    this.root.classList.remove("only-loading");
    this.root.hidden = false;
  }
  hide() {
    this.root.classList.remove("only-loading", "ls-staged");
    this.root.hidden = true;
    this.countdownInfo.hidden = true;
  }
  /**
   * Before the match has let us in: the loading screen alone (show() brings the rest of the HUD), with the map's card
   * when it is known (Start match already showed it from the click: loadingScreen.ts).
   */
  showLoading(card, progress = 0) {
    showLoadingScreen(card, progress);
  }
  /** Clear per-match state left over from a previous session. */
  reset() {
    this.feed.replaceChildren();
    this.banner.textContent = "";
    this.timer.textContent = "";
    this.modeLabel.textContent = "";
    this.sbLeft.innerHTML = "";
    this.sbRight.innerHTML = "";
    this.lastTeamScore = "";
    this.showScorebar(true);
    this.portrait.removeAttribute("src");
    this.target.hidden = true;
    this.teams = null;
    this.modeScores = null;
    this.setModeStatus("");
    this.setModeMarkers([]);
    this.health.textContent = "";
    this.armor.textContent = "";
    this.weaponBar.innerHTML = "";
    this.lastWeaponBar = "";
    this.ammoCount.textContent = "";
    this.weaponName.textContent = "";
    this.powerups.innerHTML = "";
    this.scope.hidden = true;
    this.scopeLevel = 0;
    this.optic.hidden = true;
    this.scoreboard.hidden = true;
    this.scoreboard.parentElement?.classList.remove("sb-up");
    this.board.clear();
    this.boardOpen = false;
    this.pauseBoard?.clear();
    this.alive.clear();
    this.leaders.clear();
    this.pings.clear();
    this.objLabel = null;
    this.coop = false;
    this.objectives.replaceChildren();
    this.lastObjectives = "";
    this.message.classList.remove("on");
    this.setPrompt(null);
    this.setTimers([]);
    this.marker.hidden = true;
    this.roster.clear();
    this.classes.clear();
    this.statusLines = [];
    this.setClassMenu(false, null);
    this.setSpectating(null);
    this.setKillCam(null);
    this.setWatching(false);
  }
  /** The match's mode, for the scoreboard: its objective column, and co-op as one list. */
  setBoardMode(mode) {
    this.objLabel = mode === "core.ctf" || mode === "core.forts" ? "Caps" : mode === "core.bomb" ? "Bomb" : mode === "core.hostage" ? "Saves" : mode === "core.breakthrough" ? "Obj" : null;
    this.coop = mode === "core.coop" || mode === "core.zombies" || mode === "core.horde";
  }
  /** Who is alive (from a snapshot; players a big match leaves out keep their last state). */
  setLife(players) {
    for (const p of players) this.alive.set(p.s, p.alive === 1);
  }
  /** Team leaders (rules.leaders), or none. */
  setLeaders(slots) {
    if (!slots?.length && !this.leaders.size) return;
    this.leaders = new Set((slots ?? []).filter((s) => s >= 0));
  }
  /** Online: each human's round trip, as flat [slot, ms, …]. */
  setPings(flat) {
    this.pings.clear();
    for (let i = 0; i + 1 < flat.length; i += 2) this.pings.set(flat[i], flat[i + 1]);
  }
  /** Classes: who plays what (for the scoreboard). */
  setClasses(players) {
    this.classes.clear();
    for (const p of players) if (p.cl !== void 0) this.classes.set(p.s, p.cl);
  }
  /** Lines over the vitals about your class's ability or a power disc (shown with the powerups). */
  setStatusLines(lines) {
    this.statusLines = lines;
  }
  /**
   * The class screen (Classes): every class with its keys, health and what it
   * does; your class and the one you asked for marked, full ones dimmed.
   * Clicking one picks it (when the pointer is free); so does its number key.
   */
  setClassMenu(open, menu) {
    let el = document.getElementById("class-menu");
    if (!open || !menu) {
      if (el) el.hidden = true;
      this.lastClassMenu = "";
      return;
    }
    const key = `${menu.current}|${menu.next}|${menu.fav ?? -1}|${menu.full.join()}`;
    if (!el) {
      el = document.createElement("div");
      el.id = "class-menu";
      this.root.append(el);
    }
    el.hidden = false;
    if (key === this.lastClassMenu) return;
    this.lastClassMenu = key;
    const grid = document.createElement("div");
    grid.className = "grid";
    CLASS_IDS.forEach((id, i) => {
      const def = CLASS_DEFS[id];
      const b = document.createElement("button");
      b.className = [i === menu.current ? "on" : "", i === menu.next && menu.next !== menu.current ? "next" : "", menu.full[i] ? "full" : ""].filter(Boolean).join(" ");
      b.innerHTML = `<kbd>${i + 1}</kbd><b>${escapeHtml(def.name)}</b>${i === menu.fav ? ' <span class="fav" title="Your favourite class (Profile)">★</span>' : ""} · ${def.role} · ${def.health} HP${i === menu.current ? " · <em>playing</em>" : i === menu.next ? " · <em>next</em>" : menu.full[i] ? " · full" : ""}<small>${escapeHtml(def.blurb)}</small>`;
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        menu.pick(i);
      });
      grid.append(b);
    });
    el.replaceChildren(Object.assign(document.createElement("b"), { textContent: "Choose your class" }), grid, Object.assign(document.createElement("small"), { textContent: "Number keys or click · L or , opens and closes this · a new class starts at your next spawn (straight away if you have only just spawned)" }));
  }
  /** Your own slot (the session sets it at the welcome): free-for-all parties' names (ffaParty.ts). */
  self = -1;
  /** The friendly colour your party's names wear in a free-for-all. */
  partyColor = PARTY_COLOR;
  /** A player's name colour: their team's, else (free-for-all) the friendly colour for your party, else their slot's. */
  nameColor(slot, self = this.self) {
    return this.team(slot)?.color ?? (ffaPartyMate(this.roster, self, slot) ? this.partyColor : slotColor(slot));
  }
  /** Free-for-all: whether `slot` is in your party (friendly name and marker). */
  partyMate(slot, self = this.self) {
    return ffaPartyMate(this.roster, self, slot);
  }
  /**
   * A player's rank as shown (Options → Ranks & badges; shared content/ranks.ts, rankBook.ts): their title, badge and
   * ranked name. Null with the switch off, and for NPCs and anyone not on the roster.
   */
  rank(slot) {
    if (!ranksOn() || slot >= NPC_ID_BASE) return null;
    const p = this.roster.get(slot);
    if (!p) return null;
    const step = this.ranks?.step(slot) ?? this.leaderStep(slot);
    const hit = this.rankCache.get(slot);
    if (hit && hit.look === p.look && hit.name === p.name && hit.r.step === step) return hit.r;
    const r = shownRank(p.look, p.name, step);
    this.rankCache.set(slot, { look: p.look, name: p.name, r });
    return r;
  }
  /** A player's rank badge (Options → Ranks & badges), else null: the plain arrow over their head and no badge by their name. */
  insignia(slot) {
    return this.rank(slot)?.ins ?? null;
  }
  rankCache = /* @__PURE__ */ new Map();
  /** Who ranks how (rankBook.ts): made when the switch is first on. `myPoints`: your career's rank points. */
  ranks = null;
  rankPoints = () => 0;
  /** A player ranked up (from points): the session shows it over their head too (view.rankUp). */
  onRankUp = null;
  /** A leader's least step: a team leader 4, a squad leader 3 (content/ranks.ts LEADER_STEP), else 1. */
  leaderStep(slot) {
    if (this.leaders.has(slot)) return 4;
    return this.squadLeaders().has(slot) ? 3 : 1;
  }
  squadLeaders() {
    if (this.squadLeadCache?.raw !== this.squadsRaw) {
      const set = /* @__PURE__ */ new Set();
      if (this.squadsRaw) {
        for (const q of readSquads(this.squadsRaw)) if (q.leader >= 0) set.add(q.leader);
      }
      this.squadLeadCache = { raw: this.squadsRaw, set };
    }
    return this.squadLeadCache.set;
  }
  squadLeadCache = null;
  /**
   * The scoreboard changed (every score message): ranks again, with the switch on. A rank-up's badge swells and glows
   * in the kill feed (its lines naming them) and over the head (onRankUp).
   */
  updateRanks(scores, localSlot) {
    if (!ranksOn()) return;
    this.ranks ??= new RankBook(() => this.rankPoints());
    const up = this.ranks.update(this.roster, scores, localSlot, (slot) => this.leaders.has(slot) ? "team" : this.squadLeaders().has(slot) ? "squad" : null);
    for (const slot of up) {
      this.feedRankUp(slot);
      this.onRankUp?.(slot);
    }
  }
  /** The kill feed's names of `slot` take their new rank, the badge swelling and glowing (style.css `.rank-up`). */
  feedRankUp(slot) {
    for (const el of this.feed.querySelectorAll(`span[data-rs="${slot}"]`)) {
      el.innerHTML = this.feedName(slot);
      el.querySelector("svg.ins")?.classList.add("rank-up", ...reduceFlashing() ? ["calm"] : []);
    }
  }
  /** A name in the kill feed: the badge (with the switch on) and the name as shown. */
  feedName(slot) {
    const ins = slot === null ? null : this.insignia(slot);
    const p = slot === null ? void 0 : this.roster.get(slot);
    return `${slot === null ? "" : teamSymbolSvg(this.teamIndex(slot))}${ins ? insigniaSvg(ins) : ""}${escapeHtml(this.name(slot))}${p && !p.bot ? emblemSvg(p.em) : ""}`;
  }
  setRoster(players) {
    this.roster = new Map(players.map((p) => [p.slot, p]));
  }
  setTeams(teams) {
    this.teams = teams;
  }
  /** Switch team: whether you may (the host supports it, you play on a team), and the team your switch waits for (-1: none). */
  switchTeam = { can: false, pending: -1 };
  /** Switch team: the pause menu board's Join was clicked (team index). */
  onJoinTeam = null;
  /** Fireteams (Part 3): the snapshot's squads (`fs`; null: the variant is off), for the scoreboard's squads. */
  setSquads(fs) {
    this.squadsRaw = fs;
  }
  squadsRaw = null;
  /** Fireteams: the squad awards at the end of the match (each squad's MVP, the Best Squad); [] clears them. */
  setSquadAwards(aw) {
    this.honours = squadHonours(aw);
  }
  honours = { mvp: /* @__PURE__ */ new Map(), best: null };
  teamById(id) {
    return id ? this.teams?.find((t) => t.id === id) : void 0;
  }
  /** A player's team's place in the match's order (its symbol: teamSymbols.ts); -1 without a team. */
  teamIndex(slot) {
    const id = this.roster.get(slot)?.team;
    return id && this.teams ? this.teams.findIndex((t) => t.id === id) : -1;
  }
  /** Team of a player slot in Team Deathmatch. */
  team(slot) {
    const id = this.roster.get(slot)?.team;
    return id ? this.teams?.find((t) => t.id === id) : void 0;
  }
  /** Objective mode scores in team order (null: team scores are kill totals). */
  setModeScores(scores) {
    this.modeScores = scores;
  }
  /** The line under the scorebar in objective modes: flag status, the hill, the round (HTML). */
  setModeStatus(html) {
    if (html === this.lastModeStatus) return;
    this.lastModeStatus = html;
    this.modeStatus.innerHTML = html;
  }
  /**
   * Objective markers (flags, the hill): on screen at the objective, or an
   * arrow at the screen edge pointing the way when it is behind you or off
   * to the side (`edge`: its bearing in radians, 0 ahead, clockwise).
   */
  setModeMarkers(list) {
    this.drawMarkers(this.modeMarkers, list);
  }
  /** Team pings (T), drawn like the objective markers on their own layer. */
  setPingMarkers(list) {
    let layer = document.getElementById("ping-markers");
    if (!layer) {
      layer = document.createElement("div");
      layer.id = "ping-markers";
      this.modeMarkers.after(layer);
    }
    this.drawMarkers(layer, list);
  }
  /** Hints (the low-health warning's nearest health), drawn like the objective markers on their own layer. */
  setHintMarkers(list) {
    let layer = document.getElementById("hint-markers");
    if (!layer) {
      if (!list.length) return;
      layer = document.createElement("div");
      layer.id = "hint-markers";
      this.modeMarkers.after(layer);
    }
    this.drawMarkers(layer, list);
  }
  drawMarkers(layer, list) {
    const seen = /* @__PURE__ */ new Set();
    for (const m of list) {
      seen.add(m.id);
      let el = layer.querySelector(`[data-id="${m.id}"]`);
      if (!el) {
        el = document.createElement("div");
        el.dataset.id = m.id;
        el.className = "mode-marker";
        el.innerHTML = "<i></i><b></b><span></span>";
        layer.append(el);
      }
      el.style.left = `${m.x}px`;
      el.style.top = `${m.y}px`;
      el.style.color = m.color;
      el.classList.toggle("edge", m.edge !== void 0);
      el.firstElementChild.style.transform = m.edge !== void 0 ? `rotate(${m.edge}rad)` : "";
      el.querySelector("b").textContent = m.icon;
      el.querySelector("span").textContent = m.label;
    }
    for (const el of [...layer.children]) if (!seen.has(el.dataset.id ?? "")) el.remove();
  }
  /** Team scores: the objective mode's, else kills per team from the per-player scores. */
  teamTotals(scores) {
    if (this.modeScores && this.teams) return new Map(this.teams.map((t, i) => [t.id, this.modeScores[i] ?? 0]));
    const out = new Map((this.teams ?? []).map((t) => [t.id, 0]));
    for (const s of scores) {
      const t = this.roster.get(s.s)?.team;
      if (t && out.has(t)) out.set(t, out.get(t) + Math.max(0, s.k));
    }
    return out;
  }
  setModeLabel(text) {
    this.modeLabel.textContent = text;
  }
  /** The map's name, shown on the pause screen and the scoreboard. */
  mapName = "";
  setMapName(name) {
    this.mapName = name;
    this.pauseContext();
  }
  /** The pause menu's match line: map, mode and time left. */
  pauseContext() {
    const line = document.getElementById("pause-context");
    if (!line) return;
    const clock = this.timer.textContent ? ` · ${this.timer.textContent} left` : "";
    const text = `${this.mapName} · ${this.modeLabel.textContent ?? ""}${clock}`;
    if (line.textContent !== text) line.textContent = text;
  }
  setPortrait(src) {
    this.portrait.src = src;
  }
  /** The scorebar at the top (score boxes, timer, mode): hidden in the tutorial, where there is no score to play for. */
  showScorebar(on) {
    $("scorebar").style.display = on ? "" : "none";
  }
  /**
   * The scorebar's boxes either side of the timer (reference board): your team
   * and theirs in Team Deathmatch; you and the leader in Deathmatch; nothing
   * in co-op.
   */
  setTeamScore(scores, localSlot, limit, coop = false) {
    let left = "";
    let right = "";
    const box = (value, label, color, team = -1) => `<b style="background:${color}">${value}</b><small>${teamSymbolSvg(team, color)}${escapeHtml(label)}</small>`;
    if (this.teams) {
      const totals = this.teamTotals(scores);
      const mine = this.roster.get(localSlot)?.team;
      const own = this.teams.find((t) => t.id === mine) ?? this.teams[0];
      const rival = this.teams.filter((t) => t.id !== own.id).sort((x, y) => (totals.get(y.id) ?? 0) - (totals.get(x.id) ?? 0))[0];
      left = box(totals.get(own.id) ?? 0, own.name, own.color, this.teams.indexOf(own));
      right = box(totals.get(rival.id) ?? 0, this.teams.length > 2 ? `${rival.name} · lead` : rival.name, rival.color, this.teams.indexOf(rival));
    } else if (!coop) {
      const me = scores.find((s) => s.s === localSlot)?.k ?? 0;
      const best = scores.filter((s) => s.s !== localSlot).reduce((m, s) => Math.max(m, s.k), 0);
      left = box(me, "You", "#00d1ff");
      right = box(best, "Leader", "#ff8a3d");
    }
    const key = `${left}|${right}|${limit}`;
    if (key === this.lastTeamScore) return;
    this.lastTeamScore = key;
    this.sbLeft.innerHTML = left;
    this.sbRight.innerHTML = right;
    this.sbLeft.title = this.sbRight.title = limit > 0 ? `First to ${limit}` : "";
  }
  /** Name and health of whatever you just hit (fades after a few seconds). */
  showTarget(name, frac, color, team = -1) {
    this.target.hidden = false;
    $("target-name").innerHTML = `${teamSymbolSvg(team, color)}${escapeHtml(name)}`;
    const bar = $("target-bar");
    bar.style.width = `${Math.max(0, Math.min(1, frac)) * 100}%`;
    bar.style.background = color;
    clearTimeout(this.targetTimer);
    this.targetTimer = window.setTimeout(() => this.target.hidden = true, 2500);
  }
  /** Display names for NPC actor IDs, provided by the session. */
  npcName = () => void 0;
  name(slot) {
    if (slot === null) return "The arena";
    if (slot >= NPC_ID_BASE) return this.npcName(slot) ?? "Enemy";
    const p = this.roster.get(slot);
    if (!p) return `Player ${slot + 1}`;
    return this.rank(slot)?.name ?? (p.bot && lookBranch(p.look) === "army" ? nameWithoutRank(p.name) : p.name);
  }
  /** The team a player is on, as the roster has it (team modes), else null. */
  rosterTeam(slot) {
    const id = this.roster.get(slot)?.team;
    return id && this.teams?.find((t) => t.id === id) || null;
  }
  /** The name a player joined with, as the roster has it (no rank title): for listings, not for show. */
  rosterName(slot) {
    return this.roster.get(slot)?.name ?? `Player ${slot + 1}`;
  }
  setHealth(hp, armor, alive) {
    this.health.textContent = alive ? String(Math.max(0, hp)) : "";
    this.armor.textContent = alive && armor > 0 ? String(armor) : "";
    this.healthBar.style.width = `${alive ? Math.max(0, Math.min(100, hp)) : 0}%`;
    this.healthBar.classList.toggle("low", hp <= 30);
    this.armorBar.style.width = `${alive ? Math.max(0, Math.min(100, armor)) : 0}%`;
    this.root.classList.toggle("dead", !alive);
  }
  /**
   * Your worn shield's health by the ammo readout (docs/GUNPLAY_SPEC.md, "Shields wear down and break"): `name` the
   * shield (null: none worn, hidden), `left` whole percent. Amber once cracked (under half), red once splintered (under
   * a fifth); steady colours, no blinking.
   */
  setShield(name, left) {
    const row = document.getElementById("shield-wear");
    if (!row) return;
    const key = name ? `${name}|${left}` : "";
    if (row.dataset.k === key) return;
    row.dataset.k = key;
    row.hidden = !name;
    if (!name) return;
    const pct = Math.max(0, Math.min(100, left));
    row.querySelector("small").textContent = name;
    document.getElementById("shield-bar").style.width = `${pct}%`;
    row.classList.toggle("cracked", pct < 50 && pct >= 20);
    row.classList.toggle("splintered", pct < 20);
    row.title = `${name}: ${pct}% left. What it blocks wears it down (blasts hardest); at none it breaks.`;
  }
  /**
   * The key that plants the shield in hand as cover (docs/GUNPLAY_SPEC.md, "A planted shield": Reload), under the
   * weapon's name while a shield that plants is in hand, from your own binding (a controller's button after a
   * controller press: hintKey). `ready` false: it can't plant now (nothing else to hold), shown dimmed with why.
   * Null: hidden. Steady text, nothing blinks.
   */
  setPlantHint(state) {
    const row = document.getElementById("plant-hint");
    if (!row) return;
    const key = state ? `${state.ready}|${hintKey("reload")}` : "";
    if (row.dataset.k === key) return;
    row.dataset.k = key;
    row.hidden = !state;
    if (!state) return;
    row.classList.toggle("off", !state.ready);
    const { text, title } = plantHintText(state);
    row.innerHTML = `${escapeHtml(text)}<kbd>${escapeHtml(hintKey("reload"))}</kbd>`;
    row.title = title;
  }
  /** Sprint stamina (shown while not full) and the stance you're in. */
  setStamina(stamina, winded, alive, stance) {
    const row = document.getElementById("stamina-row");
    if (!row) return;
    row.classList.toggle("on", alive && (stamina < 1 || stance > 0));
    row.classList.toggle("winded", winded);
    document.getElementById("stamina-bar").style.width = `${Math.round(stamina * 100)}%`;
    const label = stance === 2 ? "Prone" : stance === 1 ? "Crouch" : "";
    const st = document.getElementById("stance");
    if (st.textContent !== label) st.textContent = label;
  }
  /** Held weapon, ammo and the owned-weapons bar. */
  /** The vehicle you're in: its name and health (null hides the panel); `burning` adds the warning to bail out. */
  setVehicle(v) {
    const el = document.getElementById("vehicle-hp");
    if (!el) return;
    el.hidden = !v;
    if (!v) return;
    el.querySelector("span").textContent = v.name;
    const bar = el.querySelector("b");
    bar.style.setProperty("--hp", `${Math.max(0, Math.min(100, v.pct))}%`);
    bar.style.setProperty("--hp-color", hpColor(v.pct));
    let warn = el.querySelector("em");
    if (!warn) {
      warn = document.createElement("em");
      warn.textContent = "Vehicle on fire — bail out!";
      el.append(warn);
    }
    warn.hidden = !v.burning;
    el.classList.toggle("burning", !!v.burning);
  }
  /** Small health bars over damaged vehicles (screen positions in CSS px). */
  setVehicleBars(bars) {
    const root = document.getElementById("vehicle-bars");
    if (!root) return;
    const seen = /* @__PURE__ */ new Set();
    for (const b of bars) {
      const key = String(b.id);
      seen.add(key);
      let el = root.querySelector(`i[data-id="${key}"]`);
      if (!el) {
        el = document.createElement("i");
        el.dataset.id = key;
        el.append(document.createElement("b"));
        root.append(el);
      }
      el.style.left = `${b.x}px`;
      el.style.top = `${b.y}px`;
      const fill = el.firstElementChild;
      fill.style.setProperty("--hp", `${b.pct}%`);
      fill.style.setProperty("--hp-color", hpColor(b.pct));
    }
    for (const el of [...root.children]) if (!seen.has(el.dataset.id ?? "")) el.remove();
  }
  /** Grenade / mine count beside the ammo (reference board: the grenade icon and number). */
  setThrowable(t, alive) {
    const text = alive && t ? `${t.kind === "mine" ? "◎" : "●"} ${t.count}` : "";
    if (this.throwEl.textContent !== text) this.throwEl.textContent = text;
    this.throwEl.title = t ? `${t.kind === "mine" ? "Proximity mines" : "Grenades"} (hold ${hintKey("throw")} to aim, let go to throw)` : "";
  }
  /** Riding as a passenger or gunner: the seat's gun (heat) instead of your own. */
  /** Swap the crosshair for a gunner's reticle while on a mounted gun; `heat` (0-100) fills its ring. */
  setGunnerReticle(heat) {
    const el = document.getElementById("crosshair");
    if (!el) return;
    el.classList.toggle("gunner", heat !== null);
    if (heat !== null) el.style.setProperty("--heat", String(Math.min(100, heat)));
  }
  /**
   * A mounted gun in the ammo counter: its heat, or (limited ammunition: the Tank's cannon) its rounds aboard over the
   * most it carries, low under a quarter and "Empty" at none (they come back slowly, or all at an ammo pickup).
   */
  setMountedGun(name, heat, shells, max) {
    this.weaponName.textContent = name;
    if (shells !== void 0) {
      this.ammoReserve.textContent = max !== void 0 ? String(max) : "";
      this.ammoCount.textContent = shells > 0 ? String(shells) : "Empty";
      this.ammoCount.classList.toggle("reloading", heat >= 100);
      this.ammoCount.classList.toggle("low", max !== void 0 && shells <= Math.ceil(max / 4));
      this.ammoCount.title = "Shells: one comes back every few seconds; drive over an ammo pickup to fill up";
    } else {
      this.ammoReserve.textContent = "";
      this.ammoCount.textContent = heat >= 100 ? "OVERHEAT" : `${heat}°`;
      this.ammoCount.classList.toggle("reloading", heat >= 100);
      this.ammoCount.classList.toggle("low", false);
      this.ammoCount.title = "";
    }
    this.altEl.textContent = "";
  }
  /** The held weapon's fire mode readout (U switches), or null for a weapon with one mode. */
  fireModeEl = $("fire-mode");
  lastFireMode = "";
  setFireMode(f2, count = 1) {
    const key = f2 ? `${f2.label}|${count}` : "";
    if (key === this.lastFireMode) return;
    const switched = !!f2 && !!this.lastFireMode && this.lastFireMode.split("|")[0] !== f2.label;
    this.lastFireMode = key;
    if (!f2) {
      this.fireModeEl.innerHTML = "";
      return;
    }
    const pips = f2.mode === "auto" ? '<i class="auto"></i>' : "<i></i>".repeat(f2.burst?.count ?? 1);
    this.fireModeEl.innerHTML = `<span class="pips">${pips}</span>${escapeHtml(f2.label)}<kbd>${escapeHtml(hintKey("fireMode"))}</kbd>`;
    if (switched) {
      this.fireModeEl.classList.remove("switched");
      void this.fireModeEl.offsetWidth;
      this.fireModeEl.classList.add("switched");
    }
  }
  /**
   * `pair`: dual wielding, a pair in hand: the second gun's magazine and whether it is reloading. The count then
   * reads "L | R" (the second gun is the left hand's, the one you already held the right's) over the one reserve,
   * and each side shows its own reload.
   */
  setWeapons(owned, held, reloading, alive, driving = false, pair = null) {
    if (driving) {
      this.weaponName.textContent = "Driving";
      this.ammoCount.textContent = "";
      this.ammoReserve.textContent = "";
      this.altEl.textContent = "";
      return;
    }
    const def = weaponByCode(held);
    const altDef = def?.alt;
    const barrel = !!def && def.magazine === 0 && !!altDef?.reload;
    const altText = alive && altDef ? altDef.first ? `RMB ${altDef.first}` : altDef.ammo === "own" && !barrel ? `RMB ${altDef.label} · ${owned.get(held)?.[2] ?? 0}` : `RMB ${altDef.label}` : "";
    if (this.altEl.textContent !== altText) this.altEl.textContent = altText;
    const ammo = owned.get(held);
    this.weaponName.textContent = alive && def ? def.displayName : "";
    this.ammoReserve.textContent = alive && def && ammo && (def.magazine > 0 || barrel) && !reloading ? String(ammo[1]) : "";
    if (!alive || !def || !ammo) this.ammoCount.textContent = "";
    else if (barrel) this.ammoCount.textContent = reloading ? "Loading…" : String(ammo[2]);
    else if (def.heat) this.ammoCount.textContent = ammo[3] >= 100 ? "OVERHEAT" : `${Math.round(ammo[3])}°`;
    else if (def.magazine === 0) this.ammoCount.textContent = "∞";
    else if (pair) {
      this.ammoReserve.textContent = String(ammo[1]);
      const low = Math.ceil(def.magazine / 4);
      const side = (mag, busy, hand) => `<span class="pair-${hand}${busy ? " reloading" : mag <= low ? " low" : ""}">${busy ? "↻" : mag}</span>`;
      const html = `${side(pair.mag, pair.reloading, "l")}<i class="pair-bar">|</i>${side(ammo[0], reloading, "r")}`;
      if (this.ammoCount.innerHTML !== html) this.ammoCount.innerHTML = html;
    } else this.ammoCount.textContent = reloading ? "Reloading…" : String(ammo[0]);
    this.ammoCount.classList.toggle("pair", !!pair && alive && !!def && !!ammo);
    this.ammoCount.classList.toggle("reloading", !pair && (reloading || !!def?.heat && !!ammo && ammo[3] >= 100));
    this.ammoCount.classList.toggle("low", !pair && !!def && !!ammo && (barrel ? ammo[2] === 0 : def.magazine > 0 && ammo[0] <= Math.ceil(def.magazine / 4)));
    const key = `${alive}|${held}|${[...owned.keys()].join(",")}`;
    if (key === this.lastWeaponBar) return;
    this.lastWeaponBar = key;
    const byCat = /* @__PURE__ */ new Map();
    for (const code of owned.keys()) {
      const w = weaponByCode(code);
      if (w) byCat.set(wheelCategoryOf(w), [...byCat.get(wheelCategoryOf(w)) ?? [], w.displayName]);
    }
    const heldCat = def ? wheelCategoryOf(def) : null;
    this.weaponBar.innerHTML = alive ? WHEEL_CATEGORIES.map((cat, i) => {
      const names = byCat.get(cat) ?? [];
      const pips = names.length > 1 ? `<i>${"•".repeat(Math.min(4, names.length))}</i>` : "";
      return `<span class="${names.length ? "owned" : ""} ${heldCat === cat ? "held" : ""}" title="${escapeHtml(`${WHEEL_CATEGORY_LABELS[cat]}: ${names.join(", ") || "none"}`)}">${escapeHtml(this.categoryKeys[i] ?? String(i + 1))}${pips}</span>`;
    }).join("") : "";
  }
  /** Full-screen edge glow while you are burning, poisoned, slowed or frozen. */
  setStatusTint(color) {
    let el = document.getElementById("status-tint");
    if (!el) {
      el = document.createElement("div");
      el.id = "status-tint";
      this.root.append(el);
    }
    el.style.boxShadow = color ? `inset 0 0 120px 30px ${color}88` : "none";
  }
  /**
   * The frost over your view while a freeze blast holds you in ice (owner, 2026-11-24: "the frozen player's view
   * frosts gently"): pale frost creeping in from the edges, the middle clear, eased in and out (more slowly with
   * Reduce flashing on, and paler). Never a flash or a white-out: at most a soft rim, its brightest corner well under
   * the picture's own. Returns whether it is on.
   */
  setFrost(on, calm) {
    let el = document.getElementById("frost-view");
    if (!el && !on) return false;
    if (!el) {
      el = document.createElement("div");
      el.id = "frost-view";
      this.root.append(el);
    }
    el.classList.toggle("calm", calm);
    el.classList.toggle("on", on);
    return on;
  }
  setPowerups(speedSeconds, damageSeconds, jetFuel = null, uavSeconds = 0, jamSeconds = 0, streak = "", power = null) {
    const parts = [];
    if (streak) parts.push(`<span style="color:#ffd24a">${escapeHtml(streak)}</span>`);
    if (jamSeconds > 0) parts.push(`<span style="color:#ff5a5a">MINIMAP JAMMED ${Math.ceil(jamSeconds)}</span>`);
    if (uavSeconds > 0) parts.push(`<span style="color:#9fe8ff">UAV ${Math.ceil(uavSeconds)}</span>`);
    if (jetFuel !== null) {
      const n = Math.round(jetFuel * 10);
      parts.push(`<span style="color:#ffa040">JETPACK ${"▮".repeat(n)}<span style="opacity:.3">${"▮".repeat(10 - n)}</span></span>`);
    }
    if (damageSeconds > 0) parts.push(powerupLine("damage", damageSeconds, powerupSeconds("damage")));
    if (speedSeconds > 0) parts.push(powerupLine("speed", speedSeconds, powerupSeconds("speed")));
    if (power) {
      for (const k of EXTRA_POWERUPS) if (power[k] > 0) parts.push(powerupLine(k, power[k] / TICK_RATE, powerupSeconds(k)));
    }
    for (const l of this.statusLines) parts.push(`<span style="color:${l.color}">${escapeHtml(l.text)}</span>`);
    const html = parts.join("");
    if (html !== this.powerups.innerHTML) this.powerups.innerHTML = html;
  }
  pickup(text, ms = 1200, readout = false) {
    this.pickupMsg.textContent = text;
    this.pickupMsg.classList.toggle("readout", readout);
    this.pickupMsg.classList.add("on");
    clearTimeout(this.pickupTimer);
    this.pickupTimer = window.setTimeout(() => this.pickupMsg.classList.remove("on"), ms);
  }
  /** Your hit on a Practice Target (the `thit` event), on the pickup line a little longer: what it was and what it did. */
  targetReadout(text) {
    this.pickup(text, 2600, true);
  }
  /**
   * The full-screen scope with its optic kind's reticle (`fine`: a sniper scope's crosshair; `chevron`: a 2-3x optic's)
   * and holdover marks. It comes in at once with the zoom and fades out (scopeFeel.ts SCOPE_FADE; slower with Reduce
   * flashing on): never a cut to the bright scene.
   */
  setScope(on, marks = [], reticle = "fine") {
    const now = performance.now();
    const dt = Math.max(0, Math.min(0.1, (now - this.scopeAt) / 1e3));
    this.scopeAt = now;
    if (!on && this.scopeLevel <= 0) return;
    this.scopeLevel = stepScopeFade(this.scopeLevel, on, dt, reduceFlashing());
    this.scope.hidden = this.scopeLevel <= 0;
    const shown = this.scopeLevel.toFixed(3);
    if (shown !== this.scopeShown) this.scope.style.setProperty("--so", this.scopeShown = shown);
    if (on) {
      drawHoldover($("scope-holdover"), marks, 1);
      if (this.scope.dataset.reticle !== reticle) this.scope.dataset.reticle = reticle;
    }
  }
  scopeLevel = 0;
  scopeAt = 0;
  scopeShown = "";
  /**
   * The eye box (scopeFeel.ts EYE_BOX): the scope's shadow slid `x`, `y` glass radii off the middle (x right, y down),
   * `dark` its darkness. On whichever of the scope and the optic is up.
   */
  setEyeBox(x, y, dark) {
    this.eyeBox = { x, y, dark };
    const host = !this.scope.hidden ? this.scope : !this.optic.hidden ? this.optic : null;
    if (!host) return;
    const el = this.eyeBoxEls[host.id] ??= host.querySelector(".eyebox i");
    if (!el) return;
    const key = `translate(${(x / 6 * 100).toFixed(2)}%, ${(y / 6 * 100).toFixed(2)}%)|${dark.toFixed(2)}`;
    if (this.eyeBoxShown[host.id] === key) return;
    this.eyeBoxShown[host.id] = key;
    el.style.transform = key.slice(0, key.indexOf("|"));
    el.style.opacity = dark.toFixed(2);
  }
  eyeBox = { x: 0, y: 0, dark: 0 };
  eyeBoxEls = {};
  eyeBoxShown = {};
  /**
   * The scope's or the optic's shade as drawn now, for the flicker check (it draws it over its frames, as it does the
   * hurt vignette): the surround round the glass, the glass's darkened edge and the eye box's shadow. Null: none up.
   */
  scopeOverlay() {
    const scoped = !this.scope.hidden;
    if (!scoped && this.optic.hidden) return null;
    const c = this.scopePicture ??= document.createElement("canvas");
    [c.width, c.height] = [320, Math.max(1, Math.round(320 * innerHeight / Math.max(1, innerWidth)))];
    const g = c.getContext("2d");
    const [cx, cy] = [c.width / 2, c.height / 2];
    const r = scoped ? 0.92 * Math.min(cx, cy) : parseFloat(this.optic.style.getPropertyValue("--r")) / 50 * cy;
    g.clearRect(0, 0, c.width, c.height);
    g.save();
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.clip();
    const edge = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    edge.addColorStop(0.78, "rgba(0,0,0,0)");
    edge.addColorStop(0.93, "rgba(0,0,0,0.45)");
    edge.addColorStop(1, "rgba(0,0,0,0.95)");
    g.fillStyle = edge;
    g.fillRect(0, 0, c.width, c.height);
    const [hx, hy] = [cx + this.eyeBox.x * r, cy + this.eyeBox.y * r];
    const shade = g.createRadialGradient(hx, hy, 0, hx, hy, r * EYE_BOX.full);
    for (let i = 0; i <= 8; i++) {
      const at2 = EYE_BOX.clear + (EYE_BOX.full - EYE_BOX.clear) * i / 8;
      shade.addColorStop(at2 / EYE_BOX.full, `rgba(0,0,0,${(eyeBoxShade(at2) * this.eyeBox.dark).toFixed(3)})`);
    }
    g.fillStyle = shade;
    g.fillRect(0, 0, c.width, c.height);
    g.restore();
    g.fillStyle = scoped ? "#000" : "rgba(0,0,0,0.9)";
    g.beginPath();
    g.rect(0, 0, c.width, c.height);
    g.arc(cx, cy, r, 0, Math.PI * 2, true);
    g.fill();
    return { image: c, opacity: scoped ? this.scopeLevel : Number(this.optic.style.getPropertyValue("--o") || 1) };
  }
  scopePicture = null;
  /** A real optic's view (game/opticView.ts): the glass's radius as a share of the half-height, or null. */
  optic = $("optic");
  opticKey = "";
  setOptic(o) {
    if (o) {
      drawHoldover($("optic-holdover"), o.marks ?? [], 1.4);
      this.optic.classList.toggle("holdover-on", !!o.marks?.length);
    }
    const key = o ? `${o.lens.toFixed(4)}|${o.blend.toFixed(3)}|${o.reticle}` : "";
    if (key === this.opticKey) return;
    this.opticKey = key;
    this.optic.hidden = !o;
    if (!o) return;
    this.optic.style.setProperty("--r", `${(o.lens * 50).toFixed(3)}vh`);
    this.optic.style.setProperty("--o", Math.max(0, Math.min(1, (o.blend - 0.4) / 0.6)).toFixed(3));
    this.optic.dataset.reticle = o.reticle;
  }
  /** While out of play: what you're watching ("Watching Ana", "Free camera") and the controls for it (null hides it). */
  setSpectating(title, hint = "") {
    let el = document.getElementById("spectating");
    if (!el) {
      if (!title) return;
      el = document.createElement("div");
      el.id = "spectating";
      el.innerHTML = "<b></b><small></small>";
      this.root.append(el);
    }
    el.hidden = !title;
    if (!title) return;
    const [b, small] = [el.querySelector("b"), el.querySelector("small")];
    if (b.textContent !== title) b.textContent = title;
    if (small.textContent !== hint) small.textContent = hint;
  }
  /** The kill cam's banner: who killed you, with what, and the health they have left (null hides it). */
  setKillCam(k) {
    let el = document.getElementById("killcam");
    if (!el) {
      if (!k) return;
      el = document.createElement("div");
      el.id = "killcam";
      this.root.append(el);
    }
    el.hidden = !k;
    if (!k) return;
    const key = `${k.name}|${k.color}|${k.weapon}|${k.hp}|${k.team ?? -1}`;
    if (el.dataset.key === key) return;
    el.dataset.key = key;
    el.innerHTML = `<small>Killed by</small> <b style="color:${escapeHtml(k.color)}">${teamSymbolSvg(k.team ?? -1)}${escapeHtml(k.name)}</b> <span class="kc-w"></span>${k.hp === null ? "" : ` <span class="kc-hp">${k.hp > 0 ? `${k.hp} HP left` : "down"}</span>`}<em>Click or Space: skip</em>`;
    const icon = weaponIcon(k.weapon);
    const slot = el.querySelector(".kc-w");
    slot.textContent = weaponLabel(k.weapon);
    if (icon) {
      icon.title = weaponLabel(k.weapon);
      slot.replaceChildren(icon);
    }
  }
  /** Out of play (dead, or spectating): the crosshair goes. */
  setWatching(on) {
    if (this.root.classList.contains("watching") !== on) this.root.classList.toggle("watching", on);
  }
  /**
   * Aiming down the sights (0..1): the crosshair fades out. `dot`: the HUD's own aim dot takes its place, for a gun
   * with neither sights nor an optic (game/optics.ts); iron sights show none (the front sight is the aim) and a red
   * dot's or a holographic sight's mark is drawn on its glass (game/opticHousing.ts).
   */
  setAds(amount, dot = true) {
    let mark = document.getElementById("reddot");
    if (!mark) {
      mark = document.createElement("div");
      mark.id = "reddot";
      document.getElementById("crosshair")?.after(mark);
    }
    const on = dot && amount > 0.6;
    mark.style.opacity = on ? String(Math.min(1, (amount - 0.6) / 0.3)) : "0";
    const cross = document.getElementById("crosshair");
    if (cross) cross.style.opacity = this.optic.hidden ? String(1 - Math.min(1, amount * 1.6)) : "0";
  }
  /** Breath meter under the scope (spent: it has to recover before you can hold again). */
  setBreath(breath, spent) {
    for (const el of [this.scope, this.optic]) {
      if (el.hidden) continue;
      el.style.setProperty("--breath", `${Math.round(breath * 100)}%`);
      el.classList.toggle("spent", spent);
    }
  }
  setStatus(phase, timeLeft, alive, winner, outcome = null) {
    const m = Math.floor(timeLeft / 60);
    const s = String(timeLeft % 60).padStart(2, "0");
    this.timer.textContent = phase === "intermission" ? "Intermission" : phase === "waiting" || phase === "countdown" ? "" : timeLeft ? `${m}:${s}` : "";
    if (phase === "countdown") {
      this.countdown.hidden = false;
      this.countdown.classList.remove("go");
      this.countdown.textContent = String(Math.max(1, timeLeft));
      this.countdownInfo.hidden = !this.countdownInfo.querySelector("b").textContent;
      this.countdownInfo.classList.remove("go");
    } else if (performance.now() > this.goUntil) this.countdown.hidden = this.countdownInfo.hidden = true;
    if (phase === "waiting") this.banner.textContent = "Waiting for players…";
    else if (phase === "countdown") this.banner.textContent = "";
    else if (phase === "intermission") this.banner.textContent = outcome === "victory" ? "Mission complete" : outcome === "defeat" ? "Mission failed" : winner ? `${winner} wins the round` : "Round over";
    else this.banner.textContent = alive ? "" : this.waitLabel;
  }
  /** "Go!" as the countdown ends. */
  flashGo() {
    this.countdown.hidden = false;
    this.countdown.textContent = "Go!";
    this.countdown.classList.add("go");
    this.countdownInfo.classList.add("go");
    this.goUntil = performance.now() + 900;
    setTimeout(() => {
      if (performance.now() >= this.goUntil) this.countdown.hidden = this.countdownInfo.hidden = true;
    }, 950);
  }
  /** The loading screen's card (the map, its mode, the match's goal) and bar. */
  setLoadingCard(card) {
    setLoadingCard(card);
  }
  setLoadingProgress(progress) {
    setLoadingProgress(progress);
  }
  /**
   * Partway through loading the match's info and the Tab board join the loading screen (style.css `#hud.ls-staged`):
   * the board sits under the card, over the screen.
   */
  stageLoading(on) {
    this.root.classList.toggle("ls-staged", on);
  }
  /** The loading screen fades out (into the countdown); the board goes with it. */
  endLoading() {
    if (this.loading.hidden) return;
    this.loading.classList.add("ls-out");
    window.setTimeout(() => {
      this.loading.hidden = true;
      this.loading.classList.remove("ls-out");
      this.root.classList.remove("ls-staged");
    }, 350);
  }
  /** The line under the countdown's big number: the map and mode, and the goal in a few words. */
  setCountdownInfo(head, goal) {
    this.countdownInfo.querySelector("b").textContent = head;
    this.countdownInfo.querySelector("span").textContent = goal;
  }
  /** Shown while you are dead ("Respawning…", or "Next round" in Elimination). */
  waitLabel = "Respawning…";
  kill(killer, victim, weapon, localSlot, headshot = false, teamKill = false, assisters = []) {
    const line = document.createElement("div");
    const color = (slot) => slot === null ? "#ccc" : this.nameColor(slot, localSlot);
    const name = (slot) => `<span style="color:${color(slot)}"${slot === null ? "" : ` data-rs="${slot}"`}>${this.feedName(slot)}</span>`;
    line.innerHTML = killer === null ? `${name(victim)} ${HAZARD_DEATHS[weapon] ?? "blew themselves up"}` : `${name(killer)} <small>${escapeHtml(weaponLabel(weapon))}</small> ${name(victim)}`;
    const icon = killer !== null ? weaponIcon(weapon) : null;
    const label = line.querySelector("small");
    if (icon && label) {
      icon.title = weaponLabel(weapon);
      label.replaceWith(icon);
    }
    const assist = killer !== null && !teamKill ? assisters[0] : void 0;
    if (assist !== void 0) {
      const more = assisters.length > 1 ? ` +${assisters.length - 1}` : "";
      const tag = document.createElement("span");
      tag.className = "feed-as";
      tag.title = `Assist${assisters.length > 1 ? "s" : ""}: ${assisters.map((s) => this.name(s)).join(", ")}`;
      tag.innerHTML = `+ ${name(assist)}${more}`;
      line.firstElementChild?.after(tag);
    }
    if (killer === localSlot || victim === localSlot || assist !== void 0 && assisters.includes(localSlot)) line.style.outline = "1px solid rgba(255,255,255,0.5)";
    if (headshot && killer !== null && !teamKill) line.insertAdjacentHTML("beforeend", ' <b class="hs" title="Headshot">✛</b>');
    if (teamKill && killer !== null) {
      line.classList.add("tk");
      line.insertAdjacentHTML("afterbegin", '<b class="tk-tag" title="Team kill">TK</b> ');
    }
    this.feed.prepend(line);
    this.trimFeed();
    window.setTimeout(() => line.remove(), 5e3);
  }
  /** The feed keeps its newest lines: 5, or 3 on a phone sideways (feedLimit.ts). */
  trimFeed() {
    const keep = feedLines(isTouchDevice(), window.innerHeight);
    while (this.feed.children.length > keep) this.feed.lastChild?.remove();
  }
  /** A slot changed hands mid-match: "Ana joined, replacing Mildred" (a player joined), or "Mildred took over for Ana" (they left). */
  takeover(slot, to, from, bot) {
    const line = document.createElement("div");
    const color = this.nameColor(slot);
    line.className = "say takeover";
    line.innerHTML = `<span style="color:${color}">${escapeHtml(to)}</span> ${bot ? "took over for" : "joined, replacing"} <span style="color:${color}">${escapeHtml(from)}</span>`;
    this.feed.prepend(line);
    this.trimFeed();
    window.setTimeout(() => line.remove(), 6e3);
  }
  /** A line from the match itself in the feed: what the host changed ("Host set teams to 8v8"). */
  note(text) {
    const line = document.createElement("div");
    line.className = "say note";
    line.textContent = text;
    this.feed.prepend(line);
    this.trimFeed();
    window.setTimeout(() => line.remove(), 6e3);
  }
  /** A quick message in the feed: "Name: Enemy spotted!". */
  say(slot, text) {
    if (!text) return;
    const line = document.createElement("div");
    const color = this.nameColor(slot);
    line.className = "say";
    line.innerHTML = `<span style="color:${color}">${escapeHtml(this.name(slot))}:</span> ${escapeHtml(text)}`;
    this.feed.prepend(line);
    this.trimFeed();
    window.setTimeout(() => line.remove(), 6e3);
  }
  /** The quick-message menu (B): the numbered messages, or hidden. */
  setMessageMenu(open, messages) {
    let el = document.getElementById("msg-menu");
    if (!el) {
      el = document.createElement("div");
      el.id = "msg-menu";
      el.hidden = true;
      this.root.append(el);
    }
    if (open && el.hidden !== false) {
      const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "="];
      el.innerHTML = `<b>Quick message</b><div class="msg-cols">${messages.map((m, i) => `<div><kbd>${keys[i] ?? ""}</kbd> ${escapeHtml(m)}</div>`).join("")}</div><small>1 &amp; 7 also order your team's bots · ${escapeHtml(hintKey("ping"))}: ping · ${escapeHtml(hintKey("dance"))}: dance · ${escapeHtml(hintKey("quickMessage"))}: close · ${escapeHtml(hintKey("chat"))}: type</small>`;
    }
    el.hidden = !open;
  }
  /** Active objectives, plus completed/failed ones while they fade out. */
  setObjectives(list) {
    const key = JSON.stringify(list);
    if (key === this.lastObjectives) return;
    this.lastObjectives = key;
    this.objectives.innerHTML = list.map((o) => `<div class="${o.state}">${escapeHtml(o.text)}</div>`).join("");
  }
  showMessage(text, seconds) {
    this.message.textContent = text;
    this.message.classList.add("on");
    clearTimeout(this.messageTimer);
    this.messageTimer = window.setTimeout(() => this.message.classList.remove("on"), seconds * 1e3);
  }
  /** "[E] Open the gate" under the crosshair; `denied` shows a refusal (locked). */
  /** The use prompt (its key: F by default), and optionally a second key to show beside it (H: the vehicle camera). */
  setPrompt(text, denied = false, hint) {
    const key = `${text}|${denied}|${hint?.key}|${hint?.text}`;
    if (key === this.lastPrompt) return;
    this.lastPrompt = key;
    this.prompt.classList.toggle("denied", denied);
    const extra = hint ? `<span class="prompt-hint"><kbd>${escapeHtml(hint.key)}</kbd>${escapeHtml(hint.text)}</span>` : "";
    this.prompt.innerHTML = text === null ? "" : denied ? escapeHtml(text) : `<kbd>${escapeHtml(hintKey("use"))}</kbd>${escapeHtml(text)}${extra}`;
  }
  setTimers(lines) {
    const key = lines.join("|");
    if (key === this.lastTimers) return;
    this.lastTimers = key;
    this.scTimers.innerHTML = lines.map((l) => `<div>${escapeHtml(l)}</div>`).join("");
  }
  /** Objective marker at screen position (CSS px), or hidden. */
  setMarker(at2) {
    this.marker.hidden = !at2;
    if (!at2) return;
    this.marker.style.left = `${at2.x}px`;
    this.marker.style.top = `${at2.y}px`;
    this.marker.querySelector("span").textContent = `${Math.round(at2.dist)} m`;
  }
  /**
   * Hit confirmation on the crosshair, told apart by shape (GUNPLAY_SPEC §21):
   * a diamond for a body hit, a bigger red one for the head, a blue square
   * when armor soaked it, a ring when a spawn-protected target's shield took it. `true` / `false` are head / body (older callers).
   */
  hit(kind = "body") {
    const k = kind === true ? "head" : kind === false ? "body" : kind;
    if (this.hitmarker.classList.contains("kill")) return;
    this.hitmarker.classList.remove("on", "head", "armor", "shield");
    void this.hitmarker.offsetWidth;
    this.hitmarker.classList.add("on");
    if (k !== "body") this.hitmarker.classList.add(k);
    clearTimeout(this.hitTimer);
    this.hitTimer = window.setTimeout(() => this.hitmarker.classList.remove("on", "head", "armor", "shield"), k === "head" ? 220 : 140);
  }
  /**
   * Your assist (every mode): a quiet "Assist" under the crosshair that eases in and out (no flash, no pop; the
   * same with Reduce flashing on). Progression never interrupts play: what it's worth shows after the match.
   */
  assistNote() {
    let el = this.assistEl;
    if (!el) {
      el = this.assistEl = document.createElement("div");
      el.id = "assist-note";
      el.textContent = "Assist";
      this.root.append(el);
    }
    el.classList.add("on");
    clearTimeout(this.assistTimer);
    this.assistTimer = window.setTimeout(() => el.classList.remove("on"), 1100);
  }
  assistEl = null;
  assistTimer = 0;
  /** Kill confirmation: a sharp X that punches in, bigger and brighter with each kill in a row (`multi`, from 1). */
  killConfirm(multi) {
    this.hitmarker.classList.remove("on", "head", "armor", "shield", "kill");
    void this.hitmarker.offsetWidth;
    this.hitmarker.dataset.multi = String(Math.min(4, Math.max(1, multi)));
    this.hitmarker.classList.add("on", "kill");
    clearTimeout(this.hitTimer);
    this.hitTimer = window.setTimeout(() => this.hitmarker.classList.remove("on", "kill"), 380 + Math.min(3, multi - 1) * 60);
  }
  /**
   * You took damage: the screen edge flashes red, with an arc pointing at the
   * attacker when we know where it came from (radians, 0 = straight ahead, + = right).
   * With Reduce flashing on it is a duller red that eases in and holds under fire (hurtVignette.ts); `tickHurt`
   * draws it each frame.
   */
  hurt(direction, amount) {
    const el = document.getElementById("hurt");
    if (!el) return;
    el.style.setProperty("--hurt-dir", `${direction ?? 0}rad`);
    el.classList.toggle("dir", direction !== null);
    this.hurtFade.hit(amount, performance.now());
    this.tickHurt();
  }
  hurtFade = new HurtFade();
  /** The vignette's look shown now, and its pictures (made when first shown). */
  hurtLook = null;
  hurtPictures = {};
  hurtPicture(look) {
    return this.hurtPictures[look] ??= paintVignette(HURT_LOOKS[look]);
  }
  /** The hurt vignette this frame: its look (Reduce flashing) and how strong it is now. */
  tickHurt() {
    const el = document.getElementById("hurt");
    if (!el) return;
    const look = reduceFlashing() ? "calm" : "classic";
    if (look !== this.hurtLook) {
      this.hurtLook = look;
      el.style.backgroundImage = `url(${this.hurtPicture(look).toDataURL()})`;
    }
    const level = this.hurtFade.update(performance.now(), look === "calm");
    const shown = level > 2e-3 ? level.toFixed(3) : "0";
    if (shown !== this.hurtShown) el.style.opacity = this.hurtShown = shown;
  }
  hurtShown = "";
  /**
   * A hold to use (sim/holdUse.ts: resupplying, healing): a ring round the crosshair that fills as it runs, with what
   * it is under it. Steady (no blinking); null hides it.
   */
  setHold(label, progress) {
    if (label === null) {
      if (this.holdEl && !this.holdEl.hidden) this.holdEl.hidden = true;
      return;
    }
    if (!this.holdEl) {
      this.holdEl = document.createElement("div");
      this.holdEl.id = "hold-ring";
      this.holdEl.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true"><circle class="track" cx="32" cy="32" r="${HOLD_RING_R}"/><circle class="fill" cx="32" cy="32" r="${HOLD_RING_R}" stroke-dasharray="${HOLD_RING_LEN.toFixed(2)}"/></svg><span></span>`;
      (document.getElementById("hud") ?? document.body).append(this.holdEl);
    }
    this.holdEl.hidden = false;
    const span = this.holdEl.querySelector("span");
    if (span.textContent !== label) span.textContent = label;
    const left = (HOLD_RING_LEN * (1 - Math.max(0, Math.min(1, progress)))).toFixed(2);
    const fill = this.holdEl.querySelector("circle.fill");
    if (fill.getAttribute("stroke-dashoffset") !== left) fill.setAttribute("stroke-dashoffset", left);
  }
  holdEl = null;
  /**
   * The low-health warning's HUD parts (lowHealth.ts): the health bar's slow pulse (`pulse` 0..1, at most once a
   * second, low contrast) and the screen edge's darkening (`edge` 0..1, a near-black, not a red).
   */
  setLowHealth(edge, pulse) {
    const shown = edge > 2e-3 ? edge.toFixed(3) : "0";
    if (shown !== this.lowShown) {
      this.lowShown = shown;
      if (!this.lowEl && edge > 2e-3) {
        this.lowEl = document.createElement("div");
        this.lowEl.id = "low-health";
        this.lowEl.style.backgroundImage = `url(${paintVignette(LOW_HEALTH_LOOK).toDataURL()})`;
        (document.getElementById("hud") ?? document.body).prepend(this.lowEl);
      }
      if (this.lowEl) this.lowEl.style.opacity = shown;
    }
    const p = pulse > 2e-3 ? pulse.toFixed(2) : "0";
    if (p !== this.lowPulse) {
      this.lowPulse = p;
      this.healthBar.style.setProperty("--low-pulse", p);
      this.healthBar.classList.toggle("pulse", pulse > 2e-3);
    }
  }
  lowEl = null;
  lowShown = "";
  lowPulse = "";
  /** The low-health edge as drawn now (the flicker check draws it over its frames). */
  lowHealthOverlay() {
    return { image: this.lowPicture ??= paintVignette(LOW_HEALTH_LOOK), opacity: Number(this.lowShown || 0) };
  }
  lowPicture = null;
  /** You took a heavy hit (content/match-play.json heavyHit): the screen's edges darken for a moment (hurtVignette.ts HeavyFade). */
  heavyHit(amount) {
    this.heavyFade.hit(amount, performance.now());
    this.tickHeavy();
  }
  heavyFade = new HeavyFade();
  heavyEl = null;
  heavyShown = "";
  heavyPicture = null;
  /** The heavy-hit edge this frame. */
  tickHeavy() {
    const level = this.heavyFade.update(performance.now(), reduceFlashing());
    if (!this.heavyEl && level <= 2e-3) return;
    if (!this.heavyEl) {
      this.heavyEl = document.createElement("div");
      this.heavyEl.id = "heavy-hit";
      this.heavyPicture ??= paintVignette(HEAVY_LOOK);
      this.heavyEl.style.backgroundImage = `url(${this.heavyPicture.toDataURL()})`;
      (document.getElementById("hud") ?? document.body).append(this.heavyEl);
    }
    const shown = level > 2e-3 ? level.toFixed(3) : "0";
    if (shown === this.heavyShown) return;
    this.heavyShown = shown;
    this.heavyEl.style.opacity = shown;
    this.heavyEl.style.transform = reduceFlashing() ? "" : `scale(${(1 + level * 0.04).toFixed(3)})`;
  }
  /** The heavy-hit edge as drawn now (the flicker check draws it over its frames). */
  heavyOverlay() {
    return { image: this.heavyPicture ??= paintVignette(HEAVY_LOOK), opacity: this.heavyFade.level };
  }
  /** The hurt vignette as drawn now (the flicker check draws it over its frames). */
  hurtOverlay() {
    return { image: this.hurtPicture(this.hurtLook ?? "classic"), opacity: this.hurtFade.level };
  }
  /**
   * Night sight (game/nightSightCue.ts; docs/LOOK.md, "Night sight"): the "eyes adjusting" cue, a soft green-blue
   * vignette (`cue` 0..1, eased by the cue itself: never a flash), and the night-sight icon by the health readout while
   * it's on, its eye filling with the strength (`strength` 0..1). Both steady: nothing blinks.
   */
  setNightSight(strength, cue, calm) {
    const look = calm ? "calm" : "full";
    const shown = cue > 2e-3 ? cue.toFixed(3) : "0";
    if (!this.nightCueEl && cue > 2e-3) {
      this.nightCueEl = document.createElement("div");
      this.nightCueEl.id = "night-cue";
      (document.getElementById("hud") ?? document.body).prepend(this.nightCueEl);
    }
    if (this.nightCueEl && look !== this.nightCueLook) {
      this.nightCueLook = look;
      this.nightCueEl.style.backgroundImage = `url(${this.nightCuePicture(look).toDataURL()})`;
    }
    if (this.nightCueEl && shown !== this.nightCueShown) this.nightCueEl.style.opacity = this.nightCueShown = shown;
    const fill = strength > 0.02 ? Math.round(Math.min(1, strength) * 20) / 20 : 0;
    if (fill === this.nightIconFill) return;
    this.nightIconFill = fill;
    if (!this.nightIconEl && fill > 0) {
      const el = document.createElement("span");
      el.id = "night-sight";
      el.title = "Night sight";
      el.setAttribute("role", "img");
      el.innerHTML = `<svg viewBox="0 0 24 16" aria-hidden="true"><defs><clipPath id="ns-fill"><rect x="0" y="16" width="24" height="0"/></clipPath></defs><path class="lid" d="M1 8 C5 1.5 19 1.5 23 8 C19 14.5 5 14.5 1 8 Z"/><circle class="iris" cx="12" cy="8" r="4.6"/><circle class="full" cx="12" cy="8" r="4.6" clip-path="url(#ns-fill)"/><circle class="pupil" cx="12" cy="8" r="1.6"/></svg>`;
      (this.healthBar.closest(".vit-row") ?? document.getElementById("vitals") ?? document.body).append(el);
      this.nightIconEl = el;
    }
    if (!this.nightIconEl) return;
    this.nightIconEl.hidden = fill === 0;
    this.nightIconEl.setAttribute("aria-label", `Night sight ${Math.round(fill * 100)} %`);
    const rect = this.nightIconEl.querySelector("rect");
    rect.setAttribute("y", (16 - 16 * fill).toFixed(1));
    rect.setAttribute("height", (16 * fill).toFixed(1));
  }
  nightCueEl = null;
  nightCueLook = null;
  nightCueShown = "";
  nightIconEl = null;
  nightIconFill = -1;
  nightCuePictures = {};
  nightCuePicture(look) {
    return this.nightCuePictures[look] ??= paintVignette(NIGHT_CUE_LOOKS[look]);
  }
  /** Night sight's cue as drawn now (the flicker check draws it over its frames). */
  nightCueOverlay() {
    return { image: this.nightCuePicture(this.nightCueLook ?? (reduceFlashing() ? "calm" : "full")), opacity: Number(this.nightCueShown || 0) };
  }
  /** "HEADSHOT" call-out for a kill you made with a head hit. */
  headshot() {
    const el = document.getElementById("headshot");
    if (!el) return;
    el.classList.remove("on");
    void el.offsetWidth;
    el.classList.add("on");
  }
  /**
   * The Tab / end-of-round scoreboard. Drawn when it opens, then patched at
   * most 4 times a second while it stays open (cheap at 96 players).
   */
  renderScoreboard(visible, scores, localSlot, final = false) {
    if (this.scoreboard.hidden !== !visible) {
      this.scoreboard.hidden = !visible;
      this.scoreboard.parentElement?.classList.toggle("sb-up", visible);
    }
    if (!visible) {
      this.boardOpen = false;
      return;
    }
    const now = performance.now();
    if (this.boardOpen && now - this.boardAt < 250) return;
    this.boardAt = now;
    this.boardOpen = true;
    this.board.render(this.boardData(scores, localSlot, final));
    this.card?.refresh(final);
  }
  boardAt = 0;
  /**
   * The end-of-match board built before it is needed (a graceful end, owner 2026-11-29): drawn into while still hidden
   * in the match's last seconds, so the end's frame only fills it in rather than building it.
   */
  prewarmScoreboard(scores, localSlot) {
    if (!this.scoreboard.hidden) return;
    this.board.render(this.boardData(scores, localSlot, true));
  }
  /** Your profile card under the board (game/profileCard.ts; not on the pause menu's): `refresh` patches it as the board redraws. */
  setProfileCard(card) {
    this.card = card;
    this.board.setExtra(card?.el ?? null);
  }
  card = null;
  /** A scoreboard row was clicked (the pause menu's Match tab, the end-of-match board): that player's card (session: game/playerCard.ts). */
  onPlayerCard = null;
  /** Whether a person is muted in chat on this device (the session's mute list), for the scoreboards' mark. */
  isMuted = null;
  /** The roster entry of a slot (the player card reads who they are). */
  rosterOf(slot) {
    return this.roster.get(slot);
  }
  boardOpen = false;
  /** The pause menu's Match tab: the same board, in the menu's width (`final`: the match is over, so where it goes next too). */
  renderPauseScores(box, scores, localSlot, final = false) {
    if (this.pauseBoard?.root !== box) {
      this.pauseBoard = new ScoreBoard(box, { maxWidth: 560, sizeSelf: false });
      this.pauseBoard.onJoin = (team) => this.onJoinTeam?.(team);
      this.pauseBoard.onRow = (slot, row) => this.onPlayerCard?.(slot, row);
    }
    this.pauseBoard.render(this.boardData(scores, localSlot, final));
  }
  /** What the scoreboards show: the teams (or everyone), sorted, with each row's stats. */
  boardData(scores, localSlot, final) {
    const people = [...this.roster.values()].filter((p) => !p.bot).length;
    const myParty = this.roster.get(localSlot)?.py;
    const inParty = myParty ? [...this.roster.values()].filter((p) => !p.bot && p.py === myParty).length > 1 : false;
    const squads = this.teams && this.squadsRaw ? readSquads(this.squadsRaw) : null;
    const row = (s) => {
      const p = this.roster.get(s.s);
      const cls = this.classes.get(s.s);
      const ping = this.pings.get(s.s);
      return {
        slot: s.s,
        name: this.name(s.s),
        ins: this.insignia(s.s),
        em: p && !p.bot ? p.em ?? null : null,
        bot: !!p?.bot,
        ...p && !p.bot ? p.acct ? { who: "acct" } : people > 1 ? { who: "guest" } : {} : {},
        ...inParty && p && !p.bot && p.py === myParty ? { party: true } : {},
        ...p && !p.bot && s.s !== localSlot && this.isMuted?.(p.name) ? { muted: true } : {},
        color: this.nameColor(s.s, localSlot),
        sym: this.teamIndex(s.s),
        cls: cls === void 0 ? "" : CLASS_DEFS[CLASS_IDS[cls] ?? "rocketeer"]?.name ?? "",
        k: s.k,
        a: s.a ?? 0,
        d: s.d,
        obj: this.objLabel ? String(s.o ?? 0) : "",
        ping: p?.bot ? "–" : ping === void 0 ? "" : String(ping),
        ...squads ? { pts: String(s.p ?? 0) } : {},
        leader: this.leaders.has(s.s),
        dead: this.alive.get(s.s) === false,
        me: s.s === localSlot
      };
    };
    const sorted = [...scores].sort((a, b) => b.k - a.k || (b.o ?? 0) - (a.o ?? 0) || (b.a ?? 0) - (a.a ?? 0) || a.d - b.d || a.s - b.s);
    const clock = this.timer.textContent ? ` · ${this.timer.textContent} left` : "";
    const watching = [...this.roster.values()].filter((p) => p.sp).map((p) => p.name);
    const spectators = watching.length ? `Spectating: ${watching.join(", ")}` : "";
    const note = [final && this.nextMap ? this.nextMap : "", this.onlineNote, spectators].filter(Boolean).join(" · ");
    const head = `${final ? "Final · " : ""}${this.mapName} · ${this.modeLabel.textContent ?? ""}${final ? "" : clock}`;
    const flags = { cls: this.classes.size > 0, obj: this.objLabel, ping: this.pings.size > 0, ...squads ? { pts: true } : {} };
    if (!this.teams) {
      return { head, note, kind: this.coop ? "coop" : "ffa", groups: [{ id: "all", name: "", color: "", score: 0, lead: false, rows: sorted.map(row) }], ...flags };
    }
    const totals = this.teamTotals(scores);
    const top = Math.max(...this.teams.map((t) => totals.get(t.id) ?? 0));
    const mine = this.roster.get(localSlot)?.team;
    const joinable = this.switchTeam.can && !final && !!mine;
    const groups = this.teams.map((t, i) => {
      const rows = sorted.filter((s) => this.roster.get(s.s)?.team === t.id).map(row);
      const sq = squads ? squadGroups(rows, squads, i, localSlot, this.honours, (slot) => this.name(slot)) : null;
      return {
        id: t.id,
        name: t.name,
        color: t.color,
        sym: i,
        score: totals.get(t.id) ?? 0,
        lead: top > 0 && (totals.get(t.id) ?? 0) === top,
        rows: sq ? sq.flatMap((q) => q.rows) : rows,
        ...sq ? { squads: sq } : {},
        ...joinable && t.id !== mine ? { join: this.switchTeam.pending === i ? "pending" : "join" } : {}
      };
    });
    return { head, note, kind: "teams", groups, ...flags };
  }
  renderPerf(visible, lines, server, botStates) {
    this.perf.hidden = !visible;
    if (!visible) return;
    const out = Object.entries(lines).map(([k, v]) => `${k.padEnd(14)} ${v}`);
    if (server) {
      out.push(
        "",
        `server tick    ${server.tickMsAvg.toFixed(2)} ms avg / ${server.tickMsMax.toFixed(2)} max`,
        `server ai      ${server.aiMsAvg.toFixed(2)} ms`,
        `snapshot       ${server.snapshotBytes} B`,
        `downstream     ${(server.bytesPerSecPerClient / 1024).toFixed(1)} KiB/s`,
        `players        ${server.humans} humans, ${server.bots} bots`,
        `late ticks     ${server.lateTicks}`
      );
    }
    if (botStates.length) out.push("", "bots", ...botStates);
    this.perf.textContent = out.join("\n");
  }
}
function drawHoldover(g, marks, k) {
  const key = marks.map((m) => `${m.y.toFixed(1)}:${m.label}`).join("|");
  if (g.dataset.key === key) return;
  g.dataset.key = key;
  g.innerHTML = marks.map((m) => {
    const w = (m.major ? 2.4 : 1.6) * k;
    const y = m.y.toFixed(1);
    return `<line x1="${-w}" y1="${y}" x2="${w}" y2="${y}" stroke-width="${(0.32 * k).toFixed(2)}" /><text x="${(w + 0.8 * k).toFixed(2)}" y="${y}" dy="${(0.9 * k).toFixed(2)}" font-size="${(2.2 * k).toFixed(2)}" stroke="none">${m.label}</text>`;
  }).join("");
}
const HOLDOVER_DISTANCES = [200, 300, 400, 500, 600, 800];
const MIN_Y = 1.5;
const MAX_Y = 60;
function holdoverFor(def, rules, tanHalf, gap = 2.6) {
  const b = gunplayOf(def).ballistic;
  if (!b || !(tanHalf > 0)) return [];
  const out = [];
  for (const m of holdoverMarks(b, rules, HOLDOVER_DISTANCES.filter((d) => d <= def.range))) {
    const y = 100 * Math.tan(m.angle) / tanHalf;
    if (y < MIN_Y || out.length && y - out[out.length - 1].y < gap) continue;
    if (y > MAX_Y) break;
    out.push({ y, label: String(m.dist / 100), major: m.dist % 200 === 0 });
  }
  return out;
}
export {
  Hud as H,
  LowHealthWarning as L,
  RANK_POINTS as R,
  ScoreBoard as S,
  deathCause as a,
  drawHoldover as d,
  holdoverFor as h,
  matchRankPoints as m,
  plantHintFor as p,
  teamSymbolSvg as t,
  weaponLabel as w
};
