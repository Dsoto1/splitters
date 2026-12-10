// Attachment fit audit (owner, 2026-12-10: "many sights are way too large or not properly aligned or attached
// properly"; docs/ATTACHMENTS_FIT.md): every gun with every sight, muzzle, grip and magazine it can take, measured
// against the gun's own model. Reads the generated tables (optics.generated.ts, attachments.generated.ts) the game
// reads, so it measures what is drawn.
//
//   node tools/content/attach-audit.mjs              print the table
//   node tools/content/attach-audit.mjs --json F     also write every measure to F
//   node tools/content/attach-audit.mjs --md         the table as docs/ATTACHMENTS_FIT.md's rows
//
// Verdicts (thresholds below): `ok`, `too big` (the sight's body much wider than the gun's top under it, or a muzzle
// device much wider than the barrel), `off-centre` (its middle off the top's or the bore's middle), `floating` (its
// foot clear of the gun: no part of it touches), `sunk` (the gun stands up inside its body), `wrong place` (its foot
// hangs off the gun's top, or it stands over the stock behind the grip on a long gun).
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { modelTriangles, readWeapons } from './sight-fit.mjs';
import { CELL, barrelAt, heightmap, muzzleCentre, topAcross } from './gun-top.mjs';

export { barrelAt, heightmap, topAcross };

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const MODELS = join(ROOT, 'packages/client/public/models');

/** Median of a list (null when empty). */
const median = (a) => {
  if (!a.length) return null;
  const s = [...a].sort((p, q) => p - q);
  return s[Math.floor(s.length / 2)];
};

/**
 * What a sight's housing is at scale 1 (client game/opticHousing.ts, measured from its parts): its foot (width, length:
 * what stands on the gun), its body (width, length, top over the foot), and the lowest part of the body over the foot
 * that the gun may not stand in (`clear`: under it a riser or open air the gun may fill).
 */
export function housingShape(kind) {
  const g = kind.glass;
  if (kind.housing === 'tube') {
    const out = g.half[1] + 0.0025;
    return { footW: 0.024, footL: g.length * 0.9, bodyW: out * 2, bodyL: g.length, top: g.rise + out, clear: g.rise - out };
  }
  if (kind.housing === 'frame') {
    const w = g.half[0] * 2 + 0.009;
    return { footW: 0.026, footL: g.length * 0.9, bodyW: w, bodyL: g.length, top: g.rise + g.half[1] + 0.0045, clear: Math.min(0.006, (g.rise - g.half[1]) * 0.4) };
  }
  if (kind.housing === 'magtube') {
    const wall = g.half[1] + 0.0028;
    return { footW: 0.026, footL: (g.foot ?? g.length) * 0.92, bodyW: wall * 2.6, bodyL: g.length, top: g.rise + wall, clear: g.rise - wall };
  }
  return null;
}

/** A scope model's shape at scale 1, measured from its triangles about its foot. */
export function scopeShape(tris, foot) {
  let [bx0, bx1, by1, bz0, bz1] = [Infinity, -Infinity, -Infinity, Infinity, -Infinity];
  let [fx0, fx1, fz0, fz1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const t of tris) for (const p of t) {
    bx0 = Math.min(bx0, p[0]); bx1 = Math.max(bx1, p[0]); by1 = Math.max(by1, p[1]);
    bz0 = Math.min(bz0, p[2]); bz1 = Math.max(bz1, p[2]);
    if (p[1] < foot[1] + 0.004) {
      fx0 = Math.min(fx0, p[0]); fx1 = Math.max(fx1, p[0]);
      fz0 = Math.min(fz0, p[2]); fz1 = Math.max(fz1, p[2]);
    }
  }
  return { footW: fx1 - fx0, footL: fz1 - fz0, footZ: (fz0 + fz1) / 2 - foot[2], bodyW: bx1 - bx0, bodyL: bz1 - bz0, top: by1 - foot[1], clear: Infinity };
}

/** Thresholds (m or ratios). */
export const LIMITS = {
  /** A sight's body at most this many times the width of the gun's top under it (a red dot on a rail ~1.4, a holographic box ~2). */
  wide: { tube: 1.9, frame: 2.4, magtube: 1.9, model: 2.2 },
  /** Its middle at most this far off the middle of the gun's top. */
  centre: 0.0015,
  /** Its foot touching: the nearest point of the gun under it within this. */
  touch: 0.0015,
  /** Floating: under this share of its foot within `near` of the gun. */
  seated: 0.25,
  near: 0.003,
  /** Sunk: the gun stands this far into its body. */
  sunk: 0.003,
  /** Wrong place: over this share of its foot with no gun under it within 1.5 cm. */
  overhang: 0.2,
};

/** Measure one sight on one gun: `shape` (housingShape or scopeShape), `mount` { at, scale }, the gun's heightmap and its weapon. */
export function measureSight(hm, w, shape, mount, kindId) {
  const s = mount.scale;
  const [mx, my, mz] = mount.at;
  const footL = shape.footL * s;
  const footW = shape.footW * s;
  const zc = mz + (shape.footZ ?? 0) * s;
  const tops = [];
  const centres = [];
  for (let z = zc - footL / 2; z <= zc + footL / 2; z += 0.002) {
    const a = topAcross(hm, z, mx);
    if (!a) continue;
    tops.push(a.hi - a.lo);
    centres.push((a.hi + a.lo) / 2);
  }
  const topW = median(tops) ?? 0;
  const topC = median(centres) ?? 0;
  // The foot against the gun under it.
  let cells = 0;
  let near = 0;
  let air = 0;
  let touch = Infinity;
  for (let z = zc - footL / 2; z <= zc + footL / 2; z += CELL * 2) {
    for (let x = mx - footW / 2; x <= mx + footW / 2; x += CELL) {
      cells++;
      const h = hm.at(x, z);
      if (h < my - 0.015) air++;
      const gap = my - h;
      touch = Math.min(touch, Math.abs(gap));
      if (Math.abs(gap) <= LIMITS.near) near++;
    }
  }
  // The gun inside its body: over the body's footprint, how far the gun's top stands above the body's lowest solid part.
  let into = 0;
  const floor = my + Math.max(0, shape.clear) * s;
  for (let z = mz - (shape.bodyL * s) / 2; z <= mz + (shape.bodyL * s) / 2; z += CELL * 2) {
    for (let x = mx - (shape.bodyW * s) / 2; x <= mx + (shape.bodyW * s) / 2; x += CELL) {
      const h = hm.at(x, z);
      // Under the foot itself the gun is what it stands on (its top is the mount's height); elsewhere it must stay under the body.
      const underFoot = Math.abs(x - mx) <= footW / 2 && Math.abs(z - zc) <= footL / 2;
      const lim = underFoot ? my : shape.clear === Infinity ? my + shape.top * s : floor;
      if (h > lim) into = Math.max(into, h - lim);
    }
  }
  const muzzle = w.view.muzzleAt ?? [0, 0, 0];
  const grip = w.view.hold?.grip ?? null;
  const long = w.view.hold?.style === 'long';
  const m = {
    kind: kindId,
    scale: s,
    bodyW: shape.bodyW * s,
    footW,
    topW,
    ratio: topW > 0 ? (shape.bodyW * s) / topW : Infinity,
    // Off the middle of the gun's top under it (a model whose top stands off x = 0 carries its sight there: the view
    // aims through the glass, wherever it is).
    offCentre: Math.abs(mx - topC),
    touch,
    seated: cells ? near / cells : 0,
    overhang: cells ? air / cells : 1,
    into,
    overBore: my + (shape.glassRise ?? shape.top / 2) * s - muzzle[1],
    behindGrip: long && grip ? grip[2] - (zc + footL / 2) : -1,
  };
  return { ...m, verdict: sightVerdict(m, shape.housing) };
}

export function sightVerdict(m, housing) {
  const v = [];
  if (m.ratio > (LIMITS.wide[housing] ?? 2)) v.push('too big');
  if (m.offCentre > LIMITS.centre) v.push('off-centre');
  if (m.touch > LIMITS.touch || m.seated < LIMITS.seated) v.push('floating');
  if (m.into > LIMITS.sunk) v.push('sunk');
  if (m.overhang > LIMITS.overhang || m.behindGrip > 0) v.push('wrong place');
  return v.length ? v : ['ok'];
}

/** Muzzle limits: a device at most this many times the barrel's width (a suppressor ~2-2.5x a rifle's barrel), its axis within `centre` of the barrel's. */
export const MUZZLE = { wide: 3.2, centre: 0.002, narrow: 1.0 };

function readTs(file, name) {
  // The generated tables are plain object literals: read them as data (strip types, evaluate the literal).
  const src = readFileSync(file, 'utf8');
  const start = src.indexOf(`export const ${name}`);
  const eq = src.indexOf('= {', start);
  let depth = 0;
  let i = eq + 2;
  for (; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}' && --depth === 0) break;
  }
  return Function(`return (${src.slice(eq + 2, i + 1)})`)();
}

export async function audit() {
  const kinds = readTs(join(ROOT, 'packages/shared/src/content/optics.generated.ts'), 'OPTIC_KINDS');
  const optics = readTs(join(ROOT, 'packages/shared/src/content/optics.generated.ts'), 'WEAPON_OPTICS');
  const attKinds = readTs(join(ROOT, 'packages/shared/src/content/attachments.generated.ts'), 'ATTACHMENT_KINDS');
  const attGuns = readTs(join(ROOT, 'packages/shared/src/content/attachments.generated.ts'), 'WEAPON_ATTACHMENTS');
  const weapons = new Map(readWeapons().map((w) => [w.id, w]));
  const rows = [];
  const scopes = new Map();
  const cache = new Map();
  const gunOf = async (w) => {
    if (!cache.has(w.id)) {
      const tris = await modelTriangles(join(MODELS, w.view.model));
      cache.set(w.id, { tris, hm: heightmap(tris) });
    }
    return cache.get(w.id);
  };
  for (const [wid, o] of Object.entries(optics)) {
    const w = weapons.get(wid);
    if (!w || !o.mount) continue;
    for (const k of o.allowed) {
      const kind = kinds[k];
      if (!kind) continue;
      let shape = null;
      if (kind.scopeModel) {
        if (!scopes.has(kind.scopeModel.model)) scopes.set(kind.scopeModel.model, scopeShape(await modelTriangles(join(MODELS, kind.scopeModel.model)), kind.scopeModel.foot));
        shape = { ...scopes.get(kind.scopeModel.model), housing: 'model', glassRise: -kind.scopeModel.foot[1] };
      } else if (o.window) continue;
      else {
        // (At this gun's own glass height where the sight sits lower on it: mount.rise.)
        const rise = o.mount?.rise?.[k];
        const h = housingShape(rise !== undefined ? { ...kind, glass: { ...kind.glass, rise } } : kind);
        if (!h) continue;
        shape = { ...h, housing: kind.housing, glassRise: rise ?? kind.glass.rise };
      }
      const { hm } = await gunOf(w);
      rows.push({ gun: wid, name: w.displayName, slot: 'sight', ...measureSight(hm, w, shape, o.mount, k) });
    }
  }
  for (const [wid, slots] of Object.entries(attGuns)) {
    const w = weapons.get(wid);
    if (!w) continue;
    const { tris, hm } = await gunOf(w);
    for (const [slot, g] of Object.entries(slots)) {
      for (const k of g.allowed) {
        const a = attKinds[k];
        const v = [];
        const m = { gun: wid, name: w.displayName, slot, kind: k, scale: g.scale };
        if (slot === 'muzzle') {
          // Against the barrel measured at the muzzle; a piece that isn't round (a pistol's slide, a front sight block)
          // only across, and no size verdict: the bore is under its middle, not at it.
          const c = muzzleCentre(tris, g.at);
          const b = c.barrel;
          const dw = Math.max(Math.max(a.half[0], a.half[1]) * 2 * g.scale, g.bore ?? 0);
          m.deviceW = dw;
          m.barrelW = b ? Math.max(b.w, b.h) : null;
          m.ratio = b && c.round ? dw / Math.max(b.w, b.h) : null;
          m.offCentre = b ? Math.hypot(c.at[0] - g.at[0], c.round ? c.at[1] - g.at[1] : 0) : null;
          if (m.ratio > MUZZLE.wide) v.push('too big');
          if (m.ratio !== null && m.ratio < MUZZLE.narrow) v.push('too small');
          if (m.offCentre > MUZZLE.centre) v.push('off-centre');
        } else if (slot === 'underbarrel') {
          // Its top against the handguard's underside over it.
          const halfL = a.half[2] * g.scale;
          let gap = Infinity;
          let into = 0;
          for (let z = g.at[2] - halfL; z <= g.at[2] + halfL; z += 0.002) {
            const u = hm.under(0, z);
            if (u === Infinity) continue;
            gap = Math.min(gap, u - g.at[1]);
            into = Math.max(into, g.at[1] - u);
          }
          let hw = 0;
          for (let z = g.at[2] - 0.01; z <= g.at[2] + 0.01; z += 0.002) {
            let lo = 0;
            let hi = 0;
            while (hm.under(lo - CELL, z) < g.at[1] + 0.012 && lo > -0.05) lo -= CELL;
            while (hm.under(hi + CELL, z) < g.at[1] + 0.012 && hi < 0.05) hi += CELL;
            hw = Math.max(hw, hi - lo);
          }
          m.guardW = hw;
          m.deviceW = a.half[0] * 2 * g.scale;
          m.ratio = hw > 0 ? m.deviceW / hw : null;
          m.gap = gap;
          m.into = into;
          if (gap > LIMITS.touch) v.push('floating');
          if (m.ratio > 1.6) v.push('too big');
        } else if (slot === 'side') {
          m.deviceW = a.half[1] * 2 * g.scale;
          m.at = g.at;
        } else if (slot === 'magazine') {
          m.model = a.model ?? null;
        }
        rows.push({ ...m, verdict: v.length ? v : ['ok'] });
      }
    }
  }
  return rows;
}

const f3 = (v) => (v === null || v === undefined || !Number.isFinite(v) ? '-' : (v * 1000).toFixed(1));
const f2 = (v) => (v === null || v === undefined || !Number.isFinite(v) ? '-' : v.toFixed(2));

export function table(rows) {
  const L = [];
  L.push('| Gun | Attachment | Scale | Its width (mm) | Gun under it (mm) | Ratio | Off centre (mm) | Seated / gap (mm) | Into it (mm) | Over the bore (mm) | Verdict |');
  L.push('|---|---|---|---|---|---|---|---|---|---|---|');
  for (const r of rows) {
    if (r.slot === 'sight') L.push(`| ${r.name} | ${r.kind} | ${r.scale} | ${f3(r.bodyW)} | ${f3(r.topW)} | ${f2(r.ratio)} | ${f3(r.offCentre)} | ${Math.round(r.seated * 100)} % (${f3(r.touch)}) | ${f3(r.into)} | ${f3(r.overBore)} | ${r.verdict.join(', ')} |`);
    else if (r.slot === 'muzzle') L.push(`| ${r.name} | ${r.kind} | ${r.scale} | ${f3(r.deviceW)} | ${f3(r.barrelW)} (barrel) | ${f2(r.ratio)} | ${f3(r.offCentre)} | | | | ${r.verdict.join(', ')} |`);
    else if (r.slot === 'underbarrel') L.push(`| ${r.name} | ${r.kind} | ${r.scale} | ${f3(r.deviceW)} | ${f3(r.guardW)} (handguard) | ${f2(r.ratio)} | 0.0 | gap ${f3(r.gap)} | ${f3(r.into)} | | ${r.verdict.join(', ')} |`);
    else L.push(`| ${r.name} | ${r.kind} | ${r.scale} | ${f3(r.deviceW)} | | | | | | | ${r.verdict.join(', ')} |`);
  }
  return L.join('\n');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rows = await audit();
  const j = process.argv.indexOf('--json');
  if (j > 0) (await import('node:fs')).writeFileSync(process.argv[j + 1], JSON.stringify(rows, null, 1));
  console.log(table(rows));
  const bad = rows.filter((r) => r.verdict[0] !== 'ok');
  const by = {};
  for (const r of bad) for (const v of r.verdict) by[`${r.slot} ${v}`] = (by[`${r.slot} ${v}`] ?? 0) + 1;
  console.log(`\n${rows.length} pairs, ${bad.length} not ok:`, by);
}
