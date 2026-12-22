// The BOT-GUNS harness (docs/core-feel/2026-12-21-bot-guns.md): one Normal bot holding a single weapon (or a pistol
// and one kind of grenade) on an open yard, against an enemy standing still in front of it. Used by the audit
// (botGunsAudit.test.ts) and the failing units (botGuns.test.ts).
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_RULES, TICK_RATE, getWeapon, loadMap, weaponCode, type GameEvent, type MapDocument, type MapEntity, type MatchRules, type Vec3 } from '../src/index.ts';
import { Match, type Combatant } from '../src/match.ts';
import { botBand } from '../src/bots/weaponBands.ts';
import { makeMap } from './helpers.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any



/** An open yard 8 tiles by 3 (x -4..60, z -4..20). */
export function yard(extra: MapEntity[] = []): MapDocument {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < 8; x++) for (let z = 0; z < 3; z++) tiles.push({ id: `y${x}_${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  const map = makeMap(tiles, [[0, 0, 8], [40, 0, 8]]);
  map.entities.push(...extra);
  const r = loadMap(map);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}

const block = (id: string, x: number, z: number, size: [number, number, number]): MapEntity => ({ id, kind: 'block', position: [x, 0, z], size, yaw: 0, material: 'core.pbr_concrete', tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 } as MapEntity);

const give = (c: Combatant, id: string) => {
  const def = getWeapon(id);
  c.weapons.clear();
  c.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 } as Any);
  c.current = weaponCode(def);
};

const place = (c: Combatant, p: Vec3, yaw = 0) => {
  c.move = { ...c.move, pos: { ...p }, velY: 0, grounded: true };
  c.yaw = yaw;
};

export interface Row {
  id: string;
  kind: string;
  scene: string;
  dist: number;
  seed: number;
  /** Ticks with a fire-type event from the bot (shot, impact launched, melee, wave, arc, throw). */
  shots: number;
  magUsed: number;
  reloads: number;
  damage: number;
  hits: number;
  thrown: number;
  firstShot: number | null;
  firstDamage: number | null;
  /** The longest run of ticks the bot held its trigger without a shot leaving (a charge or wind-up held). */
  longestHold: number;
  endMag: number;
  endReserve: number;
}

let seq = 0;

/** One bot, one weapon (or a pistol and `throwable`), `dist` m from a still enemy, for SECONDS. */
export function trial(id: string, seed: number, throwable?: string, scene: 'open' | 'cover' | 'shot' = 'open', seconds = 12, dist?: number): Row {
  // 'cover': a wall 3 m tall 2 m before the enemy; the enemy stands beside it, in sight, for 1.5 s, then steps behind it.
  const map = scene === 'cover' ? yard([block('wall', 8 + 14 - 2, 8, [0.6, 3, 5])]) : yard();
  const rules: MatchRules = { ...DEFAULT_RULES['core.tdm'], teamSizes: [1, 1], scoreLimit: 0, timeLimitSeconds: 0 };
  const match = new Match(map, rules, seed);
  const enemy = match.addHuman('enemy')!;
  const teams = (match as unknown as { teams: { id: string }[] }).teams.map((t) => t.id);
  const own = teams.find((t) => t !== enemy.faction)!;
  const bot = match.addBot('bot', { ...CORE_BOT_PROFILES[3]!, accuracy: 70, tacticalAwareness: 90, tags: [] }, BOT_DIFFICULTIES.normal, false, { team: own })!;
  const def = getWeapon(throwable ? 'core.pistol' : id);
  give(bot, def.id);
  bot.throwable = throwable ? ({ kind: throwable, count: 3 } as Any) : null;
  const band = botBand(def);
  const melee = def.kind === 'melee';
  dist ??= throwable ? 14 : melee ? 1.6 : Math.max(3, Math.min(45, (band[0] + band[1]) / 2));
  const ground = (x: number, z: number): Vec3 => {
    const h = (match as Any).physics.raycastNormal({ x, y: 20, z }, { x: 0, y: -1, z: 0 }, 60);
    return { x, y: 20 - h.dist, z };
  };
  const bp = ground(8, 8);
  const ep = ground(8 + dist, scene === 'cover' ? 12 : 8);
  const hide = ground(8 + dist, 8);
  place(bot, bp, Math.PI / 2);
  place(enemy, ep, -Math.PI / 2);
  // 'shot': the enemy fires a rifle at the bot (aimed at its chest) every tick.
  if (scene === 'shot') give(enemy, 'core.rifle');
  const code = weaponCode(def);
  const row: Row = { id: throwable ?? id, kind: throwable ? 'throwable' : kindOf(def), scene, dist: Math.round(dist * 10) / 10, seed, shots: 0, magUsed: 0, reloads: 0, damage: 0, hits: 0, thrown: 0, firstShot: null, firstDamage: null, longestHold: 0, endMag: 0, endReserve: 0 };
  let lastMag = (bot.weapons.get(code) as Any)?.mag ?? 0;
  let held = 0;
  const startCount = bot.throwable?.count ?? 0;
  for (let t = 0; t < seconds * TICK_RATE; t++) {
    // The enemy stands still in the open, full health every tick (damage is counted, nobody dies).
    const aimYaw = Math.atan2(bot.move.pos.x - enemy.move.pos.x, bot.move.pos.z - enemy.move.pos.z);
    if (scene === 'shot') for (const w of enemy.weapons.values()) w.reserve = w.def.reserveMax;
    match.queueInputs(enemy.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: scene === 'shot' ? aimYaw : enemy.yaw, pitch: 0, buttons: scene === 'shot' && t % 6 === 0 ? 2 : 0 }]);
    // Walks behind the wall over 1 s (4 m/s), as a player would.
    const k = scene === 'cover' ? Math.max(0, Math.min(1, (t - TICK_RATE * 1.5) / TICK_RATE)) : 0;
    const stand = { x: ep.x + (hide.x - ep.x) * k, y: ep.y, z: ep.z + (hide.z - ep.z) * k };
    enemy.move.pos.x = stand.x;
    enemy.move.pos.z = stand.z;
    bot.health = bot.maxHealth;
    if (process.env.BOTGUNS_TRACE && t % 30 === 0) console.error('T', t, bot.move.pos.x.toFixed(1), bot.move.pos.z.toFixed(1), 'enemy', enemy.move.pos.x.toFixed(1), enemy.move.pos.z.toFixed(1), 'los', (match as Any).physics.lineOfSight({ x: bot.move.pos.x, y: bot.move.pos.y + 1.6, z: bot.move.pos.z }, { x: enemy.move.pos.x, y: enemy.move.pos.y + 1.2, z: enemy.move.pos.z }), 'thr', bot.throwable?.count, 'lk', JSON.stringify((bot.bot as Any)?.lastKnown), 'np', (bot.bot as Any)?.nextThrow);
    const hp = enemy.health;
    const ev: GameEvent[] = match.step();
    const fired = ev.some((e: Any) => e.s === bot.slot && ['shot', 'melee', 'wave', 'arc', 'throw', 'plant'].includes(e.e));
    const mine = ev.filter((e: Any) => e.s === bot.slot);
    if (mine.some((e: Any) => e.e === 'throw')) row.thrown++;
    if (fired) {
      row.shots++;
      row.firstShot ??= t;
    }
    for (const e of mine as Any[]) if ((e.e === 'shot' && e.hit?.some((h: number | null) => h === enemy.slot)) || ((e.e === 'impact' || e.e === 'melee' || e.e === 'land') && e.hit === enemy.slot)) row.hits++;
    const ws: Any = bot.weapons.get(code);
    const mag = ws?.mag ?? 0;
    if (mag < lastMag) {
      row.magUsed += lastMag - mag;
      row.firstShot ??= t;
    }
    if (mag > lastMag) row.reloads++;
    // The trigger held with nothing leaving: no fire event, the magazine unchanged, not reloading.
    const pulling = ((bot as Any).prevButtons & 2) !== 0 && !fired && mag >= lastMag && !((bot as Any).reloadTicks > 0);
    held = pulling ? held + 1 : 0;
    lastMag = mag;

    row.longestHold = Math.max(row.longestHold, held);
    const lost = hp - enemy.health;
    if (lost > 0 || !enemy.alive) {
      row.damage += Math.max(0, lost);
      row.firstDamage ??= t;
    }
    enemy.health = enemy.maxHealth ?? 100;
    if (!bot.alive) break;
  }
  const ws: Any = bot.weapons.get(code);
  row.endMag = ws?.mag ?? 0;
  row.endReserve = ws?.reserve ?? 0;
  if (throwable) row.thrown = Math.max(row.thrown, startCount - (bot.throwable?.count ?? 0));
  match.destroy();
  return row;
}

export function kindOf(d: Any): string {
  const tags: string[] = [];
  tags.push(d.kind);
  if (d.projectile) tags.push('projectile');
  if (d.windupTicks) tags.push('windup');
  if (d.charge) tags.push('charge');
  if (d.burst) tags.push('burst');
  if (d.cone) tags.push('cone');
  if (d.deploy) tags.push('deploy');
  if (d.beam) tags.push('beam');
  return tags.join('+');
}

