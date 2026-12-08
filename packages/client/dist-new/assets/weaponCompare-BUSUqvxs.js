import { g as gunplayOf, r as recoilShot, s as shotCone, h as holdoverMarks, n as newGunState, b as spreadOf, c as bulletPhysics, i as impactFalloff, d as recoilIdle, N as NEAR_INSTANT_M, B as BULLET_SUBSTEPS } from "./gunplay-CPIZUfN3.js";
import { a as firingOf, f as fireModeCount } from "./fireModes-DBwCtvWe.js";
import { aH as TICK_RATE, bn as TICK_DT } from "./index-BeUfPjlg.js";
import { C as CORE_WEAPONS } from "./weaponTable-4Tb3UNEu.js";
function recoilPath(def, mode = 0, rounds = 30) {
  const firing = firingOf(def, mode);
  const gp = gunplayOf(def);
  const n = Math.max(1, Math.min(rounds, def.magazine > 0 ? def.magazine : rounds));
  const g = newGunState();
  const out = [];
  const burst = firing.burst;
  let fired = 0;
  let wait = 0;
  let inBurst = 0;
  for (let tick = 0; fired < n && tick < 1e5; tick++) {
    if (wait <= 0) {
      recoilShot(g, firing.kick);
      fired++;
      out.push({ yaw: g.ry, pitch: g.rp });
      if (burst) {
        inBurst++;
        if (inBurst < burst.count) wait = burst.intervalTicks;
        else {
          inBurst = 0;
          wait = Math.max(1, firing.interval - burst.intervalTicks * (burst.count - 1));
        }
      } else wait = Math.max(1, firing.interval);
    } else recoilIdle(g, firing.kick, gp.accuracy, firing.interval);
    wait--;
  }
  return out;
}
function spreadCones(def) {
  const a = gunplayOf(def).accuracy;
  if (!a) return null;
  const still = { run: 0, airborne: false, stance: 1 };
  const g = newGunState();
  const cone = (gs, ctx) => spreadOf(a, gs, ctx);
  return {
    hip: cone(g, still),
    ads: cone({ ...g, ads: 1 }, still),
    moving: cone(g, { ...still, run: 1 }),
    air: cone(g, { ...still, airborne: true }),
    sprayed: cone({ ...g, spray: def.magazine > 0 ? Math.min(def.magazine, 30) : 30 }, still),
    pattern: shotCone(def, a, g, still) - cone(g, still)
  };
}
function damageAt(def, dist, ballistics = "standard") {
  if (dist > def.range) return 0;
  const gp = gunplayOf(def);
  const rules = { ballistics };
  let ratio = 1;
  if (gp.ballistic) {
    const p = bulletPhysics(gp.ballistic, rules);
    const q = Math.max(0, 1 - p.drag * TICK_DT / BULLET_SUBSTEPS);
    ratio = p.drag > 0 && dist > NEAR_INSTANT_M ? Math.max(0, 1 - p.drag * (dist - NEAR_INSTANT_M) / (p.speed * q)) : 1;
  }
  return def.damage * Math.max(1, def.pellets) * impactFalloff(gp, rules, dist, ratio);
}
function ttkAt(def, dist, hp = 100, ballistics = "standard", mode = 0) {
  const per = damageAt(def, dist, ballistics);
  if (per <= 0) return null;
  const shots = Math.ceil(hp / per - 1e-9);
  const f = firingOf(def, mode);
  if (f.burst && f.burst.count > 1) {
    const gap = Math.max(1, f.interval - f.burst.intervalTicks * (f.burst.count - 1));
    let ticks = 0;
    for (let i = 1; i < shots; i++) ticks += i % f.burst.count === 0 ? gap : f.burst.intervalTicks;
    return ticks / TICK_RATE;
  }
  return (shots - 1) * Math.max(1, f.interval) / TICK_RATE;
}
function weaponStats(def, mode = 0) {
  const gp = gunplayOf(def);
  const f = firingOf(def, mode);
  const cones = spreadCones(def);
  const path = recoilPath(def, mode, 10);
  const perMin = f.burst && f.burst.count > 1 ? f.burst.count * 60 * TICK_RATE / Math.max(1, f.interval) : 60 * TICK_RATE / Math.max(1, f.interval);
  const reload = gp.reload.type === "magazine" ? gp.reload.empty : gp.reload.start + gp.reload.each * Math.max(1, def.magazine) + gp.reload.end;
  return {
    damage: def.damage * Math.max(1, def.pellets),
    rpm: perMin,
    recoil: path.length ? Math.hypot(path[path.length - 1].pitch, path[path.length - 1].yaw) : 0,
    capacity: def.magazine,
    velocity: gp.ballistic?.velocity ?? def.projectile?.speed ?? null,
    spread: cones ? cones.hip + cones.pattern : def.spread,
    move: gp.handling.move,
    sprintExit: gp.handling.sprintExit / TICK_RATE,
    ads: (gp.accuracy?.adsTicks ?? 0) / TICK_RATE,
    equip: def.raiseTicks / TICK_RATE,
    reload: reload / TICK_RATE
  };
}
function dropAt(def, ballistics = "standard") {
  const b = gunplayOf(def).ballistic;
  return b ? holdoverMarks(b, { ballistics }, [50, 100, 150, 200, 250, 300, 400, 500].filter((d) => d <= def.range)) : [];
}
const SERIES = ["#3987e5", "#d95926", "#199e70"];
const nameOf = (p) => p.label ?? p.def.displayName;
function arsenalMax() {
  const all = Object.values(CORE_WEAPONS).filter((d) => d.slot > 0 && gunplayOf(d).family);
  const out = {};
  for (const d of all) {
    const s = weaponStats(d);
    for (const [k, v] of Object.entries(s)) out[k] = Math.max(out[k] ?? 0, v ?? 0);
  }
  return out;
}
const fmt = (v, d = 0) => v.toLocaleString("en", { maximumFractionDigits: d, minimumFractionDigits: d });
const mrad = (r) => r * 1e3;
function sized(c, h) {
  const w = Math.max(200, c.clientWidth || c.parentElement?.clientWidth || 300);
  const k = window.devicePixelRatio || 1;
  c.style.height = `${h}px`;
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const g = c.getContext("2d");
  g.setTransform(k, 0, 0, k, 0, 0);
  g.clearRect(0, 0, w, h);
  return { g, w, h };
}
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
function drawCharts(root) {
  requestAnimationFrame(() => root.querySelectorAll("canvas").forEach((c) => c.draw?.()));
}
const section = (title, note) => {
  const s = document.createElement("section");
  s.innerHTML = `<h2>${title}</h2><p class="note">${note}</p>`;
  return s;
};
const cardHead = (p) => {
  const f = firingOf(p.def, p.mode);
  const fam = gunplayOf(p.def).family;
  return `<h3><i class="sw" style="background:${p.color}"></i>${nameOf(p)}<small>${[fam?.replace("_", " "), fireModeCount(p.def) > 1 ? f.label : f.mode].filter(Boolean).join(" · ")}</small></h3>`;
};
const legend = (ps) => `<div class="legend">${ps.map((p) => `<span><i class="sw" style="background:${p.color}"></i>${nameOf(p)}</span>`).join("")}</div>`;
function barsSection(ps, ctx) {
  const s = section("At a glance", "Each bar on one scale across the guns of the arsenal, so the extremes show (explosive and exotic weapons can run off the end). Recoil: the climb over the first ten rounds; spread: hip fire standing, a shotgun's pattern included.");
  const rows = [
    ["Damage", "damage", (v) => `${fmt(v)} a pull`],
    ["Fire rate", "rpm", (v) => `${fmt(v)} rpm`],
    ["Recoil", "recoil", (v) => `${fmt(mrad(v), 0)} mrad`],
    ["Capacity", "capacity", (v) => `${fmt(v)} rounds`],
    ["Velocity", "velocity", (v) => v ? `${fmt(v)} m/s` : "instant"],
    ["Spread", "spread", (v) => `${fmt(mrad(v), 1)} mrad`],
    ["Move speed", "move", (v) => `${fmt(v * 100)} %`],
    ["Sprint to fire", "sprintExit", (v) => `${fmt(v * 1e3)} ms`],
    ["Sights up", "ads", (v) => `${fmt(v * 1e3)} ms`],
    ["Draw", "equip", (v) => `${fmt(v * 1e3)} ms`],
    ["Reload (empty)", "reload", (v) => `${fmt(v, 2)} s`]
  ];
  const stats = ps.map((p) => weaponStats(p.def, p.mode));
  const grid = document.createElement("div");
  grid.className = "card bars";
  grid.innerHTML = rows.map(([label, key, text]) => {
    const share = (v) => key === "move" ? (v - 0.8) / (ctx.maxes.move - 0.8) : v / Math.max(1e-9, ctx.maxes[key]);
    return `<span class="k">${label}</span><div class="v">${stats.map((st, i) => {
      const v = st[key] ?? 0;
      return `<div class="wt-bar"><i style="width:${Math.max(0.5, Math.min(100, share(v) * 100)).toFixed(1)}%;background:${ps[i].color}" title="${nameOf(ps[i])}"></i><span>${text(v)}</span></div>`;
    }).join("")}</div>`;
  }).join("");
  s.append(grid);
  return s;
}
function recoilSection(ps, _ctx) {
  const s = section("Recoil path", "Where the aim has climbed after each round (up to 30) holding the trigger, with the recovery between rounds as a match runs it; first round ringed. One scale for all; grid every 10 mrad (1 m at 100 m).");
  const paths = ps.map((p) => recoilPath(p.def, p.mode, 30));
  const reach = Math.max(0.02, ...paths.flat().map((q) => Math.max(q.pitch, Math.abs(q.yaw) * 2)));
  const cols = document.createElement("div");
  cols.className = "cols";
  ps.forEach((p, i) => {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = cardHead(p);
    const c = document.createElement("canvas");
    card.append(c);
    const path = paths[i];
    const last = path[path.length - 1];
    const foot = document.createElement("p");
    foot.className = "note";
    foot.textContent = last ? `${path.length} rounds: up ${fmt(mrad(last.pitch), 0)} mrad, ${last.yaw >= 0 ? "right" : "left"} ${fmt(Math.abs(mrad(last.yaw)), 0)} mrad` : "No recoil";
    card.append(foot);
    c.draw = () => {
      const { g, w, h } = sized(c, 260);
      const pad = 18;
      const scale = (h - pad * 2) / reach;
      const ox = w / 2;
      const oy = h - pad;
      g.strokeStyle = css("--wt-grid");
      g.lineWidth = 1;
      for (let m = 0; m <= reach * 1e3 + 1e-6; m += 10) {
        const y = oy - m / 1e3 * scale;
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y);
        g.stroke();
      }
      for (let m = 10; m / 1e3 * scale < w / 2; m += 10) {
        for (const sx of [-1, 1]) {
          const x = ox + sx * (m / 1e3) * scale;
          g.beginPath();
          g.moveTo(x, 0);
          g.lineTo(x, h);
          g.stroke();
        }
      }
      g.strokeStyle = css("--wt-line");
      g.beginPath();
      g.moveTo(ox, 0);
      g.lineTo(ox, h);
      g.stroke();
      const at = (q) => [ox + q.yaw * scale, oy - q.pitch * scale];
      g.strokeStyle = p.color;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(ox, oy);
      for (const q of path) g.lineTo(...at(q));
      g.stroke();
      g.fillStyle = p.color;
      path.forEach((q, k) => {
        const [x, y] = at(q);
        g.beginPath();
        g.arc(x, y, k === 0 ? 4 : 2.5, 0, Math.PI * 2);
        g.fill();
        if (k === 0) {
          g.strokeStyle = css("--wt-ink");
          g.lineWidth = 1.5;
          g.beginPath();
          g.arc(x, y, 6.5, 0, Math.PI * 2);
          g.stroke();
        }
      });
      g.fillStyle = css("--wt-muted");
      g.font = "11px Barlow, sans-serif";
      g.fillText(`${fmt(reach * 1e3, 0)} mrad`, 4, pad - 4);
    };
    cols.append(card);
  });
  s.append(cols);
  return s;
}
function conesSection(ps, _ctx) {
  const s = section("Spread cones at 25 m", "Where a round can land on a target 25 m away: standing hip fire, sights up, running, in the air and after a long spray (the pellet pattern added for shotguns). The grey outline is a body (0.5 × 1.8 m). One scale for all.");
  const D = 25;
  const all = ps.map((p) => spreadCones(p.def));
  const reach = Math.max(0.6, ...all.flatMap((c) => c ? [c.air + c.pattern, c.sprayed + c.pattern, c.moving + c.pattern].map((r) => Math.tan(r) * D) : []));
  const cols = document.createElement("div");
  cols.className = "cols";
  const kinds = [
    ["air", "In the air", [2, 3]],
    ["moving", "Running", [6, 3]],
    ["sprayed", "Long spray", [1, 0]],
    ["hip", "Hip, standing", [1, 0]],
    ["ads", "Sights up", [1, 0]]
  ];
  ps.forEach((p, i) => {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = cardHead(p);
    const c = document.createElement("canvas");
    card.append(c);
    const cones = all[i];
    const t = document.createElement("table");
    t.innerHTML = cones ? `<tr><th>At 25 m</th><th>radius</th></tr>${kinds.slice().reverse().map(([k, label]) => `<tr><td>${label}</td><td>${fmt(Math.tan(cones[k] + cones.pattern) * D * 100, 0)} cm</td></tr>`).join("")}` : "<tr><td>No spread model (projectile or melee)</td></tr>";
    card.append(t);
    c.draw = () => {
      const { g, w, h } = sized(c, 240);
      const scale = (Math.min(w, h) / 2 - 8) / reach;
      const cx = w / 2;
      const cy = h / 2;
      g.strokeStyle = css("--wt-muted");
      g.lineWidth = 1.5;
      g.strokeRect(cx - 0.25 * scale, cy - 0.55 * scale, 0.5 * scale, 1.8 * scale);
      g.beginPath();
      g.arc(cx, cy - 0.55 * scale - 0.13 * scale, 0.12 * scale, 0, Math.PI * 2);
      g.stroke();
      if (!cones) return;
      for (const [k, , dash] of kinds) {
        const r = Math.tan(cones[k] + cones.pattern) * D * scale;
        g.setLineDash(dash.length > 1 && dash[1] ? dash : []);
        g.strokeStyle = p.color;
        g.globalAlpha = k === "hip" ? 1 : k === "ads" ? 0.9 : 0.6;
        g.lineWidth = k === "hip" ? 2.5 : 1.5;
        g.beginPath();
        g.arc(cx, cy, Math.max(1.5, r), 0, Math.PI * 2);
        g.stroke();
        if (k === "ads") {
          g.globalAlpha = 0.25;
          g.fillStyle = p.color;
          g.fill();
        }
      }
      g.setLineDash([]);
      g.globalAlpha = 1;
    };
    cols.append(card);
  });
  s.append(cols);
  return s;
}
function lineSection(ps, what, ctx) {
  const s = what === "damage" ? section("Damage over distance", `Body damage of one trigger pull (every pellet landing) by distance, under ${ctx.ballistics} ballistics: falloff, and damage by impact speed where the rule uses it. Past its reach a weapon does nothing.`) : section(`Time to kill (${ctx.hp} health)`, "Seconds from the first round to the kill with every round on the body at the weapon's fastest rate; the steps are one more round needed.");
  const far = Math.min(300, Math.max(60, ...ps.map((p) => Math.min(p.def.range, 300))));
  const xs = Array.from({ length: 151 }, (_, k) => k / 150 * far);
  const value = (p, x) => what === "damage" ? damageAt(p.def, x, ctx.ballistics) : ttkAt(p.def, x, ctx.hp, ctx.ballistics, p.mode);
  const series = ps.map((p) => xs.map((x) => value(p, x)));
  const top = Math.max(what === "damage" ? 20 : 0.5, ...series.flat().map((v) => v ?? 0)) * 1.08;
  const card = document.createElement("div");
  card.className = "card chart";
  card.innerHTML = legend(ps);
  const c = document.createElement("canvas");
  const tip = document.createElement("div");
  tip.className = "tip";
  tip.hidden = true;
  card.append(c, tip);
  const L = 46;
  const R = 24;
  const T = 10;
  const B = 28;
  let hover = null;
  const draw = () => {
    const { g, w, h } = sized(c, 260);
    const px = (x) => L + x / far * (w - L - R);
    const py = (v) => T + (1 - v / top) * (h - T - B);
    g.font = "11px Barlow, sans-serif";
    g.lineWidth = 1;
    const stepY = what === "damage" ? top > 150 ? 50 : top > 60 ? 20 : 10 : top > 3 ? 1 : top > 1 ? 0.25 : 0.1;
    for (let v = 0; v <= top; v += stepY) {
      g.strokeStyle = css("--wt-grid");
      g.beginPath();
      g.moveTo(L, py(v));
      g.lineTo(w - R, py(v));
      g.stroke();
      g.fillStyle = css("--wt-muted");
      g.textAlign = "right";
      g.fillText(what === "damage" ? fmt(v) : `${fmt(v, stepY < 1 ? 2 : 0)} s`, L - 6, py(v) + 4);
    }
    const stepX = far > 150 ? 50 : 25;
    g.textAlign = "center";
    for (let x = 0; x <= far; x += stepX) g.fillText(`${x} m`, px(x), h - 8);
    g.strokeStyle = css("--wt-line");
    g.beginPath();
    g.moveTo(L, py(0));
    g.lineTo(w - R, py(0));
    g.stroke();
    series.forEach((ys, i) => {
      g.strokeStyle = ps[i].color;
      g.lineWidth = 2;
      g.beginPath();
      let on = false;
      ys.forEach((v, k) => {
        if (v === null || what === "damage" && v <= 0) {
          on = false;
          return;
        }
        if (on) g.lineTo(px(xs[k]), py(v));
        else g.moveTo(px(xs[k]), py(v));
        on = true;
      });
      g.stroke();
    });
    if (hover !== null) {
      const x = px(xs[hover]);
      g.strokeStyle = css("--wt-ink2");
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x, T);
      g.lineTo(x, h - B);
      g.stroke();
      series.forEach((ys, i) => {
        const v = ys[hover];
        if (v === null || v === void 0 || what === "damage" && v <= 0) return;
        g.fillStyle = ps[i].color;
        g.strokeStyle = css("--wt-surface");
        g.lineWidth = 2;
        g.beginPath();
        g.arc(x, py(v), 4.5, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      });
    }
  };
  c.draw = draw;
  c.addEventListener("pointermove", (e) => {
    const r = c.getBoundingClientRect();
    const u = (e.clientX - r.left - L) / (r.width - L - R);
    if (u < 0 || u > 1) {
      hover = null;
      tip.hidden = true;
      draw();
      return;
    }
    hover = Math.round(u * (xs.length - 1));
    const d = xs[hover];
    tip.innerHTML = `<b>${fmt(d)} m</b><br>${ps.map((p, i) => {
      const v = series[i][hover];
      const text = v === null || v === void 0 ? "out of reach" : what === "damage" ? v > 0 ? fmt(v, 1) : "out of reach" : `${fmt(v, 2)} s`;
      return `<span class="sw" style="background:${p.color}"></span> ${nameOf(p)}: ${text}`;
    }).join("<br>")}`;
    tip.hidden = false;
    tip.style.left = `${e.clientX - card.getBoundingClientRect().left}px`;
    tip.style.top = `${e.clientY - card.getBoundingClientRect().top}px`;
    draw();
  });
  c.addEventListener("pointerleave", () => {
    hover = null;
    tip.hidden = true;
    draw();
  });
  s.append(card);
  return s;
}
function dropSection(ps, ctx) {
  const s = section("Bullet drop and holdover", `Angle below the aim a target must sit for a level shot to land, under ${ctx.ballistics} ballistics (what a scope's holdover marks show), and the drop in centimetres. Hitscan and projectiles without bullet drop: none.`);
  const dists = [50, 100, 150, 200, 250, 300, 400, 500];
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `<table><tr><th>Weapon</th>${dists.map((d) => `<th>${d} m</th>`).join("")}</tr>${ps.map((p) => {
    const marks = new Map(dropAt(p.def, ctx.ballistics).map((m) => [m.dist, m.angle]));
    return `<tr><td><i class="sw" style="background:${p.color}"></i> ${nameOf(p)}</td>${dists.map((d) => {
      const a = marks.get(d);
      return `<td>${a === void 0 ? "–" : `${fmt(mrad(a), 2)} mrad<br><small style="color:var(--wt-muted)">${fmt(Math.tan(a) * d * 100, 0)} cm</small>`}</td>`;
    }).join("")}</tr>`;
  }).join("")}</table>`;
  s.append(card);
  return s;
}
export {
  SERIES as S,
  arsenalMax as a,
  barsSection as b,
  conesSection as c,
  dropSection as d,
  drawCharts as e,
  fmt as f,
  lineSection as l,
  recoilSection as r,
  weaponStats as w
};
