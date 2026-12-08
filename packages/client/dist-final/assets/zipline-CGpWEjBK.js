import { ap as hypot, aq as STANCES, P as PLAYER, ar as quantize } from "./index-ooCRoUEi.js";
const ZIP = {
  /** Gap (m) between your head and the cable while hanging (hands, trolley). */
  handGap: 0.25,
  /** Grab window: within this far (m, across the ground) of the cable, which is this far above your feet. */
  reachSide: 1.5,
  reachLow: 0.9,
  reachHigh: 4.2,
  /** Riders get off this far (m, along the cable) before each post. */
  margin: 1,
  /** Within this far (m) of an end, a two-way line takes you toward the other end whichever way you face. */
  endZone: 3,
  /** The trolley's push (m/s²) up to the set speed, and how much of gravity's pull along the cable speeds you downhill. */
  motor: 9,
  slope: 0.6,
  /** Top speed downhill: the line's speed × this. */
  topSpeed: 1.6,
  /** Grabbing starts you at this share of the set speed (or what you were already carrying along it). */
  startShare: 0.5,
  /** Jumping off throws you up this much (m/s) on top of the ride's own velocity. */
  jumpOff: 3.5,
  /** A hit this hard (or harder) knocks a rider off. */
  knockDamage: 30,
  /** Length (m) and steepness limits (rise over run) a line must keep to. */
  minLength: 6,
  maxLength: 160,
  maxSlope: 0.7
};
function mapZiplines(entities) {
  const out = [];
  entities.forEach((e, i) => {
    if (e.kind !== "zipline" || !Array.isArray(e.end)) return;
    const [ex, ey, ez] = e.end;
    const h = e.height ?? 3.6;
    const a = { x: e.position[0], y: e.position[1] + h, z: e.position[2] };
    const b = { x: a.x + ex, y: a.y + ey, z: a.z + ez };
    const len = Math.hypot(ex, ey, ez);
    if (len < 1e-3) return;
    out.push({ i, id: e.id, a, b, dir: { x: ex / len, y: ey / len, z: ez / len }, len, speed: e.speed ?? 12, twoWay: !!e.twoWay, droop: (e.sag ?? 0.03) * len, ...e.team ? { team: e.team } : {} });
  });
  return out;
}
const hangDepth = (scale = 1) => STANCES[0].height * scale + ZIP.handGap;
function cablePoint(z, s) {
  const t = Math.max(0, Math.min(1, s / z.len));
  return { x: z.a.x + z.dir.x * s, y: z.a.y + z.dir.y * s - z.droop * 4 * t * (1 - t), z: z.a.z + z.dir.z * s };
}
function hangFeet(z, s, scale = 1) {
  const p = cablePoint(z, s);
  p.y -= hangDepth(scale);
  return p;
}
const zipAllows = (z, team) => !z.team || z.team === team;
function grabZipline(zips, feet, yaw, team) {
  let best = null;
  let bestD = ZIP.reachSide;
  for (let k = 0; k < zips.length; k++) {
    const z = zips[k];
    if (!zipAllows(z, team) || z.len < ZIP.margin * 2 + 1) continue;
    const hx = z.b.x - z.a.x;
    const hz = z.b.z - z.a.z;
    const h2 = hx * hx + hz * hz;
    const t = h2 > 1e-6 ? Math.max(0, Math.min(1, ((feet.x - z.a.x) * hx + (feet.z - z.a.z) * hz) / h2)) : 0;
    const s = Math.max(ZIP.margin, Math.min(z.len - ZIP.margin, t * z.len));
    const c = cablePoint(z, s);
    const d = hypot(c.x - feet.x, c.z - feet.z);
    const up = c.y - feet.y;
    if (d > bestD || up < ZIP.reachLow || up > ZIP.reachHigh) continue;
    let sign = 1;
    if (z.twoWay) {
      if (s <= ZIP.margin + ZIP.endZone) sign = 1;
      else if (s >= z.len - ZIP.margin - ZIP.endZone) sign = -1;
      else sign = Math.sin(yaw) * z.dir.x + Math.cos(yaw) * z.dir.z >= 0 ? 1 : -1;
    } else if (s >= z.len - ZIP.margin - ZIP.endZone) continue;
    bestD = d;
    best = { zip: k, s, sign };
  }
  return best;
}
function carry(out, state) {
  if (state.stamina !== void 0) out.stamina = state.stamina;
  if (state.rest) out.rest = state.rest;
  if (state.winded) out.winded = state.winded;
  return out;
}
function startRide(zips, state, grab) {
  const z = zips[grab.zip];
  const along = ((state.vx ?? 0) * z.dir.x + (state.vz ?? 0) * z.dir.z) * grab.sign;
  const v = Math.max(z.speed * ZIP.startShare, Math.min(z.speed * ZIP.topSpeed, along));
  return carry({ pos: state.pos, velY: 0, grounded: false, zip: grab.zip, zs: quantize(grab.s), zv: quantize(v * grab.sign) }, state);
}
function leaveZipline(zips, state, jump = false, keep = 1) {
  const z = state.zip !== void 0 ? zips[state.zip] : void 0;
  const v = (state.zv ?? 0) * keep;
  const out = { pos: state.pos, velY: quantize((z ? z.dir.y * v : 0) + (jump ? ZIP.jumpOff : 0)), grounded: false };
  const vx = z ? quantize(z.dir.x * v) : 0;
  const vz = z ? quantize(z.dir.z * v) : 0;
  if (vx || vz) {
    out.vx = vx;
    out.vz = vz;
  }
  return carry(out, state);
}
function rideZipline(physics, zips, state, letGo, jump, dt, scale = 1, gravity = 1) {
  const z = state.zip !== void 0 ? zips[state.zip] : void 0;
  if (!z) return leaveZipline(zips, state);
  if (letGo) return leaveZipline(zips, state, jump);
  const sign = (state.zv ?? 0) < 0 ? -1 : 1;
  let v = Math.abs(state.zv ?? 0);
  const down = -z.dir.y * sign;
  if (down > 0) v += PLAYER.gravity * gravity * down * ZIP.slope * dt;
  else if (v > z.speed) v = Math.max(z.speed, v + PLAYER.gravity * gravity * down * dt);
  if (v < z.speed) v = Math.min(z.speed, v + ZIP.motor * dt);
  v = Math.min(v, z.speed * ZIP.topSpeed);
  let s = (state.zs ?? 0) + sign * v * dt;
  const arrive = sign > 0 ? s >= z.len - ZIP.margin : s <= ZIP.margin;
  if (arrive) s = sign > 0 ? z.len - ZIP.margin : ZIP.margin;
  const feet = hangFeet(z, s, scale);
  const pos = { x: quantize(feet.x), y: quantize(feet.y), z: quantize(feet.z) };
  if (!physics.headroom(pos, STANCES[0].height * scale, PLAYER.radius * scale)) return leaveZipline(zips, state, false, 0);
  const next = carry({ pos, velY: quantize(z.dir.y * sign * v), grounded: false, zip: state.zip, zs: quantize(s), zv: quantize(sign * v) }, state);
  return arrive ? leaveZipline(zips, next, false, 0) : next;
}
function ziplineLinks(zips, physics) {
  const out = [];
  const ground = (z, s, maxDrop) => {
    const c = cablePoint(z, s);
    const d = physics.raycastWorld({ x: c.x, y: c.y - 0.3, z: c.z }, { x: 0, y: -1, z: 0 }, maxDrop);
    return d === null ? null : { x: c.x, y: c.y - 0.3 - d, z: c.z };
  };
  for (const z of zips) {
    if (z.len < ZIP.margin * 2 + 1) continue;
    const near = ZIP.margin + 0.6;
    const legs = [[near, z.len - ZIP.margin]];
    if (z.twoWay) legs.push([z.len - near, ZIP.margin]);
    for (const [from, to] of legs) {
      const start = ground(z, from, ZIP.reachHigh - 0.3);
      const end = ground(z, to, 12);
      if (start && end && cablePoint(z, from).y - start.y >= ZIP.reachLow) out.push({ start, end });
    }
  }
  return out;
}
function ziplineShapeIssues(entities) {
  const out = [];
  for (const e of entities) {
    if (e.kind !== "zipline" || !Array.isArray(e.end)) continue;
    const [ex, ey, ez] = e.end;
    const run = Math.hypot(ex, ez);
    const len = Math.hypot(ex, ey, ez);
    if (len < ZIP.minLength) out.push({ severity: "error", code: "zipline.short", message: `zipline ${e.id} is ${len.toFixed(1)} m long: make it at least ${ZIP.minLength} m (drag its far end further out)`, targetId: e.id });
    else if (len > ZIP.maxLength) out.push({ severity: "error", code: "zipline.long", message: `zipline ${e.id} is ${Math.round(len)} m long: at most ${ZIP.maxLength} m`, targetId: e.id });
    if (len >= ZIP.minLength && Math.abs(ey) > run * ZIP.maxSlope) {
      out.push({ severity: "error", code: "zipline.steep", message: `zipline ${e.id} is too steep (${Math.round(Math.atan2(Math.abs(ey), run) * 180 / Math.PI)}°): keep it under ${Math.round(Math.atan(ZIP.maxSlope) * 180 / Math.PI)}° (move one end up or down, or further away)`, targetId: e.id });
    }
  }
  return out;
}
function ziplineClearanceIssues(entities, physics) {
  const out = [];
  for (const z of mapZiplines(entities)) {
    if (z.len < ZIP.minLength) continue;
    const s0 = ZIP.margin;
    const s1 = z.len - ZIP.margin;
    const hang = hangDepth();
    const pieces = Math.max(2, Math.ceil((s1 - s0) / 4));
    let blocked = false;
    for (let k = 0; k < pieces && !blocked; k++) {
      const p = cablePoint(z, s0 + (s1 - s0) * k / pieces);
      const q = cablePoint(z, s0 + (s1 - s0) * (k + 1) / pieces);
      blocked = !physics.lineOfSight({ x: p.x, y: p.y - 0.1, z: p.z }, { x: q.x, y: q.y - 0.1, z: q.z });
    }
    for (let s = s0; s <= s1 + 1e-6 && !blocked; s += 0.5) blocked = !physics.headroom(hangFeet(z, Math.min(s, s1)), STANCES[0].height, PLAYER.radius);
    if (blocked) out.push({ severity: "error", code: "zipline.blocked", message: `zipline ${z.id}: something solid is in the way of the cable or of riders hanging under it (raise the posts or move them)`, targetId: z.id });
    const below = (s, max) => {
      const c = cablePoint(z, s);
      const d = physics.raycastWorld({ x: c.x, y: c.y - 0.3, z: c.z }, { x: 0, y: -1, z: 0 }, max);
      return d === null ? null : d + 0.3;
    };
    const ends = z.twoWay ? [["start", s0 + 0.6], ["end", s1 - 0.6]] : [["start", s0 + 0.6]];
    for (const [which, s] of ends) {
      const d = below(s, 12);
      if (d === null || d > ZIP.reachHigh) out.push({ severity: "warning", code: "zipline.out_of_reach", message: `zipline ${z.id}: at its ${which} the cable is ${d === null ? "not over any ground" : `${d.toFixed(1)} m up`}, out of reach (players grab it from at most ${ZIP.reachHigh} m below)`, targetId: z.id });
    }
    const landings = z.twoWay ? [["end", s1], ["start", s0]] : [["end", s1]];
    for (const [which, s] of landings) {
      const d = below(s, 12);
      if (d === null || d - hang > 4) out.push({ severity: "warning", code: "zipline.no_landing", message: `zipline ${z.id}: riders drop off at its ${which} ${d === null ? "over nothing" : `${(d - hang).toFixed(1)} m above the ground`} (put the post on ground or a platform)`, targetId: z.id });
    }
  }
  return out;
}
function oneHanded(def) {
  const style = def.view.hold?.style;
  return style ? style !== "long" : def.category === "pistol" || def.category === "melee";
}
export {
  ZIP as Z,
  ziplineShapeIssues as a,
  ziplineClearanceIssues as b,
  cablePoint as c,
  grabZipline as g,
  hangDepth as h,
  leaveZipline as l,
  mapZiplines as m,
  oneHanded as o,
  rideZipline as r,
  startRide as s,
  ziplineLinks as z
};
