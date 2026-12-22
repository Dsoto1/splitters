// BOT-GUN-CHOICE evidence (GPT's three questions; measurement only, nothing changed). Bot-only matches, the way
// gun-choice.ts played them (7 random-gun maps, first mode, 16 bots or the mode's teams, 120 s).
//   SH_SEEDS=1,2,3 SH_MAPS=a,b SH_JSON=out.json npx tsx scripts/slicker-holds.ts
// Per Oil Slicker hold (from taking it in hand to letting go or dying): seconds, puddles laid, igniter shots, own puddles
// lit (during the hold, or later), enemies hurt and killed by the Slicker's oil fire and igniter. Beside it, for the same
// bots while a Slicker is carried: damage dealt per second in hand, by weapon, with an enemy within 30 m.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, initPhysics, loadMap, mapCanRun, rulesForMode } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const dir = resolve(fileURLToPath(import.meta.url), '../../../../maps/') + '/';
const maps = (process.env.SH_MAPS ?? 'flatpack_depot,cinder_foundry,pantry_raid,erosion,grand_marquee,neon_galleria,primeval_park').split(',');
const seeds = (process.env.SH_SEEDS ?? '1,2,3').split(',').map(Number);
const OIL = 'core.oil_slicker', TASER = 'core.heart_taser';
await Promise.all([initPhysics(), initNavigation()]);
const out: Any[] = [];
const hurts = (d: Any) => d.damage > 0 || (d.projectile?.impactDamage ?? 0) > 0 || (d.projectile?.splashDamage ?? 0) > 0 || (d.projectile?.zone && ['fire', 'toxic', 'singularity'].includes(d.projectile.zone.kind));
for (const id of maps) for (const seed of seeds) {
  const r = loadMap(readFileSync(`${dir}${id}.json`, 'utf8')); if (!r.ok) throw new Error(id);
  const mode = r.map.metadata.supportedModes.find((m) => mapCanRun(r.map, m))!;
  const rules = { ...rulesForMode(r.map, mode), scoreLimit: 0, timeLimitSeconds: 0 };
  const total = rules.teamSizes?.length ? rules.teamSizes.reduce((a: number, b: number) => a + b, 0) : 16;
  const match = new Match(r.map, rules, seed) as Any;
  for (let i = 0; i < total; i++) match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, true);
  const holds: Any[] = [], open = new Map<Any, Any>(), zoneHold = new WeakMap<object, Any>();
  const last = new Map<Any, Any>(); // a bot's latest hold: later damage goes to it
  const side: Record<string, { s: number; near: number; dmg: number; kills: number }> = {};
  const taser = { carried: 0, held: 0, hurtAlly: 0, hurtAllyNoEnemy: 0, heals: 0 };
  const S = (w: string) => (side[w] ??= { s: 0, near: 0, dmg: 0, kills: 0 });
  const carries = (c: Any, w: string) => [...c.weapons.values()].some((x: Any) => x.def.id === w && x.mag + x.reserve > 0);
  const damage = match.damage.bind(match);
  match.damage = (v: Any, n: number, by: Any, w: string, ...rest: Any[]) => {
    const h = v.health + (v.armor ?? 0), was = v.alive; damage(v, n, by, w, ...rest);
    if (!by || by === v || by.kind !== 'bot' || (by.faction !== null && by.faction === v.faction)) { if (w === OIL && by === v && last.get(by)) last.get(by).self += Math.max(0, h - v.health - (v.armor ?? 0)); return; }
    const d = Math.max(0, h - Math.max(0, v.health) - (v.armor ?? 0)), k = was && !v.alive ? 1 : 0;
    if (w === OIL) { const hd = last.get(by); if (hd) { hd.dmg += d; hd.kills += k; hd.hurt.add(v.slot); } }
    if (carries(by, OIL)) { S(w).dmg += d; S(w).kills += k; }
  };
  const fireNow = match.fireNow.bind(match);
  match.fireNow = (c: Any, def: Any, vt: number) => { const h = open.get(c); if (h && c.weapons.get(c.current)?.def.id === OIL) def.alt ? h.igniter++ : h.oil++; return fireNow(c, def, vt); };
  const ignite = match.ignite.bind(match);
  match.ignite = (at: Any, reach: number) => {
    const before = match.zones.filter((z: Any) => z.kind === 'oil'); ignite(at, reach);
    // (A puddle that lands on a fire is lit in the step it lands: counted here.)
    for (const z of before) if (z.kind === 'fire') { let h = zoneHold.get(z); if (!h && (h = last.get(z.by))) { zoneHold.set(z, h); h.puddles++; } if (!h) continue; h.lit++; if (!h.end) h.litInHold++; }
  };
  for (let k = 1; k <= 120 * TICK_RATE; k++) {
    match.step();
    const cs = match.combatants() as Any[];
    for (const z of match.zones) if (z.kind === 'oil' && !zoneHold.has(z)) { const h = last.get(z.by); if (h) { zoneHold.set(z, h); h.puddles++; } }
    for (const c of cs) {
      if (c.kind !== 'bot') continue;
      const cur = c.alive ? c.weapons.get(c.current)?.def : null, h = open.get(c);
      if (h && cur?.id !== OIL) { h.end = k; h.died = !c.alive; h.s = (k - h.start) / TICK_RATE; open.delete(c); }
      if (cur?.id === OIL && !h) {
        const alt = [...c.weapons.values()].some((w: Any) => w.def.id !== OIL && hurts(w.def) && w.def.kind !== 'melee' && w.mag + w.reserve > 0);
        const n: Any = { map: id, seed, start: k, end: 0, s: 0, died: false, gunOnHand: alt, oil: 0, igniter: 0, puddles: 0, lit: 0, litInHold: 0, dmg: 0, self: 0, kills: 0, hurt: new Set(), nearS: 0 };
        open.set(c, n); last.set(c, n); holds.push(n);
      }
      if (!c.alive || k % 6) continue;
      const t = 6 / TICK_RATE;
      const foe = cs.some((e) => e.alive && e !== c && (c.faction === null || e.faction !== c.faction) && Math.hypot(e.move.pos.x - c.move.pos.x, e.move.pos.z - c.move.pos.z) < 30);
      if (cur && carries(c, OIL)) { S(cur.id).s += t; if (foe) S(cur.id).near += t; }
      if (cur?.id === OIL && foe) open.get(c).nearS += t;
      if (carries(c, TASER)) {
        taser.carried += t; if (cur?.id === TASER) taser.held += t;
        const eye = { ...c.move.pos, y: c.move.pos.y + 1.5 };
        const hurt = c.faction !== null && cs.some((a) => a !== c && a.alive && a.faction === c.faction && a.health <= a.maxHealth * 0.75 && Math.hypot(a.move.pos.x - c.move.pos.x, a.move.pos.z - c.move.pos.z) < 25 && match.physics.lineOfSight(eye, { ...a.move.pos, y: a.move.pos.y + 1.2 }));
        if (hurt) { taser.hurtAlly += t; if (!foe) taser.hurtAllyNoEnemy += t; }
      }
    }
  }
  for (const h of holds) { if (!h.end) { h.s = (120 * TICK_RATE - h.start) / TICK_RATE; h.cut = true; } h.hurt = h.hurt.size; }
  out.push({ map: id, mode, seed, bots: total, holds, side, taser });
  console.log(id, mode, seed, 'holds', holds.length, 'puddles', holds.reduce((a, h) => a + h.puddles, 0), 'lit', holds.reduce((a, h) => a + h.lit, 0), 'dmg', Math.round(holds.reduce((a, h) => a + h.dmg, 0)), 'taser carried', Math.round(taser.carried), 'held', taser.held, 'hurt ally in reach', Math.round(taser.hurtAlly));
  match.destroy?.();
}
if (process.env.SH_JSON) writeFileSync(process.env.SH_JSON, JSON.stringify(out));
