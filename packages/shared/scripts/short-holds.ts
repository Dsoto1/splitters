// BOT-SHORT-HOLDS evidence (measurement only): why bots put guns away before they are up, and what it costs.
//   SR_MAPS=a,b SR_SEEDS=1,2 SR_JSON=out.json npx tsx scripts/short-holds.ts    (from packages/shared, any recent sha)
// Every weapon put in a bot's hands: who put it there (spawn, a pickup, the bot's own choice), how long it stayed, and for
// the bot's own choices the state each was made in. A short hold is one ended by the bot's choice before the gun was up
// (its raiseTicks). Its cause: the choice is made again at the drop with one input put back to what it was at the draw
// (the distance; the target; the magazines); the one that keeps the gun is the cause.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, getWeapon, initPhysics, loadMap, mapCanRun, rulesForMode, weaponCode, weaponByCode } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import * as B from '../src/bots/brain.ts';
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const dir = resolve(fileURLToPath(import.meta.url), '../../../../maps/') + '/', SECS = +(process.env.SR_SECS ?? 120);
const maps = (process.env.SR_MAPS ?? 'flatpack_depot,cinder_foundry,pantry_raid,erosion,grand_marquee,neon_galleria,primeval_park').split(',').filter((m) => existsSync(`${dir}${m}.json`));
const seeds = (process.env.SR_SEEDS ?? '1,2').split(',').map(Number);
await Promise.all([initPhysics(), initNavigation()]);
const cls = (d: Any) => (d.kind === 'melee' ? 'melee' : d.category === 'special' || d.category === 'explosive' ? 'special' : 'ordinary');
const P = (B as Any).BotBrain.prototype, score = (B as Any).weaponScore;
const ctx = new Map<Any, Any>(); // a brain's last weighing
const D = (a: Any, b: Any) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const pick = (c: Any, o: Any = {}) => { // the brain's own rule (weighWeapons) from a recorded state; `o` puts inputs back
  const dist = o.dist ?? c.dist, target = o.target !== undefined ? o.target : c.target; let best = c.held, top = -Infinity;
  const others = c.inv.filter((w: Any) => w.def.magazine === 0 || w.mag > 0).length;
  for (const w0 of c.inv) { const w = o.mags?.[w0.def.id] ? { ...w0, ...o.mags[w0.def.id] } : w0; const s = score(w, { dist, target, held: weaponCode(w.def) === c.held, loadedElsewhere: others - (w.def.magazine === 0 || w.mag > 0 ? 1 : 0) > 0, profile: c.profile, vehicle: c.vehicle, shove: false }); if (s > top) { top = s; best = weaponCode(w.def); } }
  return best;
};
const ww = P.weighWeapons;
let weighed = 0, agree = 0;
P.weighWeapons = function (view: Any, target: Any, vehicle: boolean) {
  const lk = this.lastKnown, dist = target ? D(view.self.pos, target.pos) : lk ? Math.min(30, D(view.self.pos, lk.pos)) : 15;
  const c = { tick: view.tick, held: view.held, slot: target ? target.slot : -1, from: target ? 'target' : lk ? 'last seen' : 'nobody', dist, target: target ? { health: target.health, armor: target.armor } : undefined, vehicle, profile: this.profile, inv: view.inventory.map((w: Any) => ({ def: w.def, mag: w.mag, reserve: w.reserve, alt: w.alt })), best: 0 };
  c.best = ww.call(this, view, target, vehicle); weighed++; if (pick(c) === c.best) agree++; ctx.set(this, c); return c.best;
};
const out: Any[] = [];
for (const id of maps) for (const seed of seeds) {
  const r = loadMap(readFileSync(`${dir}${id}.json`, 'utf8')); if (!r.ok) { console.log(id, 'not read'); continue; }
  const mode = r.map.metadata.supportedModes.find((m) => mapCanRun(r.map, m))!, rules = { ...rulesForMode(r.map, mode), scoreLimit: 0, timeLimitSeconds: 0 };
  const total = rules.teamSizes?.length ? rules.teamSizes.reduce((a: number, b: number) => a + b, 0) : 16;
  const match = new Match(r.map, rules, seed) as Any;
  for (let i = 0; i < total; i++) match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, true);
  const holds: Any[] = [], open = new Map<Any, Any>(); let k = 0, byInput = false;
  const T: Record<string, Any> = {}; for (const c of ['special', 'ordinary', 'melee']) T[c] = { held: 0, raising: 0, raisingSeen: 0, wasted: 0, wastedSeen: 0 };
  const apply = match.applyInputs.bind(match); match.applyInputs = (c: Any) => { byInput = true; try { return apply(c); } finally { byInput = false; } };
  const sw = match.switchTo.bind(match);
  const how = new Map<Any, string>();
  match.switchTo = (c: Any, code: number) => { how.set(c, byInput && c.bot?.chosen !== undefined ? 'choice' : byInput ? 'choice' : 'pickup'); return sw(c, code); };
  for (k = 1; k <= SECS * TICK_RATE; k++) {
    match.step(); const cs = match.combatants() as Any[];
    for (const c of cs) {
      if (c.kind !== 'bot') continue;
      const h = open.get(c), code = c.alive ? c.current : null, brain = c.bot, cx = ctx.get(brain);
      let seen = false;
      if (h && h.code !== code) {
        h.d = k - h.start; h.end = !c.alive ? 'died' : (how.get(c) ?? 'choice'); h.next = code === null ? null : weaponByCode(code)?.id; h.short = h.end === 'choice' && h.d < h.raise;
        if (h.end === 'choice') { h.b = cx; } open.delete(c); how.delete(c);
        if (h.short) { T[h.cls].wasted += h.d; T[h.cls].wastedSeen += h.seen; }
      }
      if (code !== null && open.get(c)?.code !== code) {
        const def = weaponByCode(code)!, n: Any = { map: id, seed, w: def.id, cls: cls(def), code, start: k, raise: def.raiseTicks, by: h && h.end !== 'died' ? h.end : 'spawn', ready: c.raiseTicks === 0, prev: h && h.end !== 'died' ? h.w : null, a: cx, seen: 0 };
        open.set(c, n); holds.push(n);
      }
      const o = open.get(c); if (!o || !c.alive) continue;
      const foe = cs.find((e) => e.alive && e !== c && (c.faction === null || e.faction !== c.faction) && D(e.move.pos, c.move.pos) < 30 && match.physics.lineOfSight({ ...c.move.pos, y: c.move.pos.y + 1.5 }, { ...e.move.pos, y: e.move.pos.y + 1.2 }));
      seen = !!foe; if (seen) o.seen++;
      T[o.cls].held++; if (c.raiseTicks > 0) { T[o.cls].raising++; if (seen) T[o.cls].raisingSeen++; }
    }
  }
  for (const h of holds) {
    if (h.short && h.by === 'choice' && h.a && h.b && h.a !== h.b) {
      const { a, b } = h, mags = Object.fromEntries(a.inv.map((w: Any) => [w.def.id, { mag: w.mag, reserve: w.reserve }]));
      h.keepDist = pick(b, { dist: a.dist }) === h.code; h.keepTarget = pick(b, { target: a.target ?? null }) === h.code; h.keepMags = pick(b, { mags }) === h.code; h.sameState = pick(b, { dist: a.dist, mags, target: a.target ?? null }) === h.code;
      h.move = a.slot === b.slot ? (a.slot < 0 ? `${a.from}>${b.from}` : 'same target') : a.slot < 0 ? `${a.from}>target` : b.slot < 0 ? `target>${b.from}` : 'another target'; h.da = +a.dist.toFixed(1); h.db = +b.dist.toFixed(1);
      h.newGun = b.inv.length !== a.inv.length;
    }
    if (h.short && h.b) {
      const sc = (code: number) => { const b = h.b, w = b.inv.find((x: Any) => weaponCode(x.def) === code); if (!w) return null; const others = b.inv.filter((x: Any) => x.def.magazine === 0 || x.mag > 0).length; return score(w, { dist: b.dist, target: b.target, held: code === b.held, loadedElsewhere: others - (w.def.magazine === 0 || w.mag > 0 ? 1 : 0) > 0, profile: b.profile, vehicle: b.vehicle, shove: false }); };
      const x = sc(h.code), y = h.b.best === h.code ? null : sc(h.b.best); h.gap = x !== null && y !== null && Number.isFinite(x) ? +(y - x).toFixed(2) : null; h.dist = +h.b.dist.toFixed(1);
      const d = getWeapon(h.w) as Any; h.blast = !!d.projectile && h.b.dist < d.projectile.splashRadius + 1;
    }
    delete h.a; delete h.b; delete h.code;
  }
  out.push({ map: id, mode, seed, bots: total, T, holds: holds.filter((h) => h.end) });
  const s = holds.filter((h) => h.short); console.log(id, mode, seed, 'holds', holds.length, 'short', s.length, 'of special', s.filter((h) => h.cls === 'special').length, '/', holds.filter((h) => h.cls === 'special').length, 'rule matches', agree, '/', weighed); match.destroy?.();
}
if (process.env.SR_JSON) writeFileSync(process.env.SR_JSON, JSON.stringify(out));
