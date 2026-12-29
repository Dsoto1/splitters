import { HOST_BOT_SKILLS, HOST_BOT_STYLES, type ClientMessage, type HostCommand, type HostRulesPatch } from '../protocol.ts';
import { isMapId } from '../sim/playlist.ts';
import { ROTATION_MAX } from '../sim/rotation.ts';
import { isPartyTag } from './party.ts';
import { readRankPoints } from './career.ts';
import { cleanEmblemCode } from '../content/emblems.ts';
import { isTitleId } from '../content/titles.ts';
import { validateBotSet } from '../sim/botSet.ts';
import { validBotCast } from '../content/botThemes.ts';
import { BREAKTHROUGH_POOL_MAX, SCORE_LIMIT_MAX, isGameMode, type GameMode } from '../sim/rules.ts';
import { isWeaponSetId } from '../sim/weaponSetDefs.ts';
import { isWeatherChoice } from '../map/weather.ts';
import { cleanDayCycle } from '../map/dayCycle.ts';
import type { PlayerInput } from '../sim/inputs.ts';

/**
 * Checking what a client sends: shared by the dedicated server and a browser
 * hosting a match for friends ("Host game"), so both trust a client exactly
 * as little.
 */
const MAX_INPUTS_PER_MESSAGE = 32;

/** A name or label with control characters stripped, at most 32 characters, before any word filter (the game browser's listings turn a bad word down instead). */
export const plainName = (name: string): string => name.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 32);

/**
 * A player name with control characters stripped, at most 32 characters (24 plus a clan tag). Where a player joins,
 * hosts and servers use `joinName` (net/chat.ts), which puts it through the word filter as well.
 */
export function sanitizeName(name: string): string {
  return plainName(name) || 'Player';
}

/** Structural validation of untrusted client JSON. Values are clamped later by the simulation. */
export function parseClientMessage(text: string): ClientMessage | null {
  let m: unknown;
  try {
    m = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof m !== 'object' || m === null) return null;
  const o = m as Record<string, unknown>;
  switch (o.t) {
    case 'hello':
      return typeof o.protocol === 'number' && typeof o.name === 'string'
        ? { t: 'hello', protocol: o.protocol, name: o.name, ...(typeof o.look === 'string' && o.look.length <= 64 ? { look: o.look } : {}), ...(typeof o.admin === 'string' && o.admin && o.admin.length <= 200 ? { admin: o.admin } : {}), ...(typeof o.pk === 'string' && /^p_[A-Za-z0-9_-]{8,32}$/.test(o.pk) ? { pk: o.pk } : {}), ...(typeof o.ticket === 'string' && o.ticket.length <= 1000 ? { ticket: o.ticket } : {}), ...(isPartyTag(o.party) ? { party: o.party } : {}), ...(readRankPoints(o.rx) !== null ? { rx: o.rx as number } : {}), ...(joinedPicks(o) ? { op: joinedPicks(o)! } : {}), ...(cleanEmblemCode(o.em) ? { em: cleanEmblemCode(o.em)! } : {}), ...(isTitleId(o.tt) ? { tt: o.tt } : {}), ...(Number.isInteger(o.mf) && (o.mf as number) >= 1 && (o.mf as number) <= 9999 ? { mf: o.mf as number } : {}), ...(typeof o.hv === 'number' && Number.isInteger(o.hv) && o.hv > 0 && o.hv < 1000 ? { hv: o.hv } : {}) }
        : null;
    case 'optics': {
      const op = o.op === undefined ? {} : opticShape(o.op, true);
      return op ? { t: 'optics', op: joinedPicks({ op, op2: o.op2 }) ?? {} } : null;
    }
    case 'vote':
      return typeof o.i === 'number' && Number.isInteger(o.i) && o.i >= 0 && o.i < 8 ? { t: 'vote', i: o.i } : null;
    case 'admin':
      return typeof o.token === 'string' && o.token.length <= 200 ? { t: 'admin', token: o.token } : null;
    case 'host': {
      const cmd = parseHostCommand(o.cmd);
      return cmd ? { t: 'host', cmd } : null;
    }
    case 'ready':
      return { t: 'ready' };
    case 'spectate':
      return typeof o.on === 'boolean' ? { t: 'spectate', on: o.on } : null;
    case 'team':
      if (o.i === undefined) return { t: 'team' };
      return typeof o.i === 'number' && Number.isInteger(o.i) && o.i >= -1 && o.i < 8 ? { t: 'team', i: o.i } : null;
    case 'chat':
      // Shape only (at most a few hundred characters); the host's chat gate (net/chat.ts) cleans, limits and filters.
      return typeof o.x === 'string' && o.x.length <= 500 ? { t: 'chat', x: o.x, ...(o.tm === 1 ? { tm: 1 as const } : {}) } : null;
    case 'standby':
      return typeof o.code === 'string' && /^[A-HJKMNP-Z2-9]{6}$/.test(o.code) ? { t: 'standby', code: o.code } : null;
    case 'ping':
      if (typeof o.id !== 'number' || typeof o.ct !== 'number') return null;
      return { t: 'ping', id: o.id, ct: o.ct, ...(typeof o.rtt === 'number' && Number.isFinite(o.rtt) && o.rtt >= 0 ? { rtt: Math.min(9999, Math.round(o.rtt)) } : {}) };
    case 'input': {
      if (!Array.isArray(o.inputs) || o.inputs.length > MAX_INPUTS_PER_MESSAGE) return null;
      const inputs: PlayerInput[] = [];
      for (const raw of o.inputs) {
        if (typeof raw !== 'object' || raw === null) return null;
        const r = raw as Record<string, unknown>;
        const fields = ['seq', 'forward', 'right', 'yaw', 'pitch', 'buttons'] as const;
        if (!fields.every((f) => typeof r[f] === 'number')) return null;
        const input: PlayerInput = { seq: r.seq as number, forward: r.forward as number, right: r.right as number, yaw: r.yaw as number, pitch: r.pitch as number, buttons: r.buttons as number };
        // Optional fields: weapon selection and the tick the player was viewing (lag compensation).
        if (typeof r.weapon === 'number') input.weapon = r.weapon;
        if (typeof r.viewTick === 'number') input.viewTick = r.viewTick;
        if (typeof r.lf === 'number') input.lf = r.lf;
        if (typeof r.say === 'number') input.say = r.say;
        if (typeof r.build === 'number') input.build = r.build;
        if (typeof r.fireMode === 'number') input.fireMode = r.fireMode;
        if (r.sp === 1 || r.sp === 0) input.sp = r.sp;
        // (The part of the mouse's movement that brought the recoil down, gunplay.ts counterRecoil: without it the host's rounds climb over the crosshair.)
        if (Array.isArray(r.rc) && r.rc.length === 2 && typeof r.rc[0] === 'number' && typeof r.rc[1] === 'number') input.rc = [r.rc[0], r.rc[1]];
        inputs.push(input);
      }
      return { t: 'input', inputs };
    }
    default:
      return null;
  }
}

/** The most entries an optic choice list may name (more is refused whole: the client sends its newest 64, opticPrefs.ts picksToSend). */
const OPTIC_ENTRIES = 64;
/**
 * An optic choice list's shape (weapon ID → optic kind): a plain object of short IDs, at most OPTIC_ENTRIES. Which
 * guns may carry which optic the match checks (sim/opticChoice.ts cleanOpticChoices). Null: not a list (or, unless
 * `empty`, an empty one).
 */
export function opticShape(raw: unknown, empty = false): Record<string, string> | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const entries = Object.entries(raw as Record<string, unknown>);
  if (entries.length > OPTIC_ENTRIES || (!entries.length && !empty)) return null;
  const out: Record<string, string> = {};
  for (const [k, v] of entries) {
    if (!/^[a-z][a-z0-9_.-]{0,47}$/.test(k) || typeof v !== 'string' || !/^[a-z0-9]{1,12}$/.test(v)) return null;
    out[k] = v;
  }
  return out;
}

/**
 * A message's picks as one list: `op`, and what had no room in it (`op2`, as long again and in the same form; a pick in both
 * is `op`'s). Joined here, so everything after the door knows one list; a host from before reads `op` alone. Null: none.
 */
function joinedPicks(o: { op?: unknown; op2?: unknown }): Record<string, string> | null {
  const op = opticShape(o.op);
  const more = opticShape(o.op2);
  return op && more ? { ...op, ...Object.fromEntries(Object.entries(more).filter(([k]) => !(k in op))) } : (op ?? more);
}

const count = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 1000;

/** A host command's shape (whether the sender may run the match is the host's to check). */
function parseHostCommand(raw: unknown): HostCommand | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const o = raw as Record<string, unknown>;
  switch (o.c) {
    case 'bots': {
      if (o.fill !== undefined && !count(o.fill)) return null;
      if (o.teamSize !== undefined && !count(o.teamSize)) return null;
      if (o.teamSizes !== undefined && !(Array.isArray(o.teamSizes) && o.teamSizes.length >= 2 && o.teamSizes.length <= 8 && o.teamSizes.every(count))) return null;
      if (o.skill !== undefined && !(HOST_BOT_SKILLS as readonly unknown[]).includes(o.skill)) return null;
      if (o.style !== undefined && !(HOST_BOT_STYLES as readonly unknown[]).includes(o.style)) return null;
      // The bot set: made valid here (names cleaned and capped, unknown looks random); not a set at all: refused.
      let botSet: Extract<HostCommand, { c: 'bots' }>['botSet'];
      if (o.botSet === null) botSet = null;
      else if (o.botSet !== undefined) {
        const v = validateBotSet(o.botSet);
        if (!v) return null;
        botSet = v.set;
      }
      // Bot characters: null (the map's own) or a list, kept to known groups and themes; anything else refused.
      if (o.cast !== undefined && o.cast !== null && !(Array.isArray(o.cast) && o.cast.length <= 32)) return null;
      const cast = o.cast === undefined ? undefined : o.cast === null ? null : validBotCast(o.cast);
      const cmd = { c: 'bots', fill: o.fill, teamSize: o.teamSize, teamSizes: Array.isArray(o.teamSizes) ? [...(o.teamSizes as number[])] : undefined, skill: o.skill, style: o.style, botSet, cast } as Extract<HostCommand, { c: 'bots' }>;
      for (const k of ['fill', 'teamSize', 'teamSizes', 'skill', 'style', 'botSet', 'cast'] as const) if (cmd[k] === undefined) delete cmd[k];
      return cmd;
    }
    case 'rules': {
      const r = o.rules;
      if (typeof r !== 'object' || r === null) return null;
      const p = r as Record<string, unknown>;
      const rules: HostRulesPatch = {};
      if (p.scoreLimit !== undefined) {
        if (!(typeof p.scoreLimit === 'number' && Number.isInteger(p.scoreLimit) && p.scoreLimit >= 0 && p.scoreLimit <= SCORE_LIMIT_MAX)) return null;
        rules.scoreLimit = p.scoreLimit;
      }
      if (p.timeLimitSeconds !== undefined) {
        if (!(typeof p.timeLimitSeconds === 'number' && Number.isInteger(p.timeLimitSeconds) && p.timeLimitSeconds >= 0 && p.timeLimitSeconds <= 7200)) return null;
        rules.timeLimitSeconds = p.timeLimitSeconds;
      }
      if (p.respawnDelayTicks !== undefined) {
        if (!count(p.respawnDelayTicks)) return null;
        rules.respawnDelayTicks = p.respawnDelayTicks;
      }
      if (p.friendlyFire !== undefined) {
        if (p.friendlyFire !== 'off' && p.friendlyFire !== 'half' && p.friendlyFire !== 'on') return null;
        rules.friendlyFire = p.friendlyFire;
      }
      if (p.mixPickups !== undefined) {
        if (typeof p.mixPickups !== 'boolean') return null;
        rules.mixPickups = p.mixPickups;
      }
      if (p.dropWeapons !== undefined) {
        if (typeof p.dropWeapons !== 'boolean') return null;
        rules.dropWeapons = p.dropWeapons;
      }
      // Breakthrough's (their limits as hostControl.ts has them): reinforcements per attacker, a sector's seconds, a second round.
      const within = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
      if (p.breakthroughPool !== undefined) {
        if (!within(p.breakthroughPool, 1, BREAKTHROUGH_POOL_MAX)) return null;
        rules.breakthroughPool = p.breakthroughPool;
      }
      if (p.breakthroughSectorSeconds !== undefined) {
        if (!within(p.breakthroughSectorSeconds, 60, 1800)) return null;
        rules.breakthroughSectorSeconds = p.breakthroughSectorSeconds;
      }
      if (p.breakthroughSwap !== undefined) {
        if (typeof p.breakthroughSwap !== 'boolean') return null;
        rules.breakthroughSwap = p.breakthroughSwap;
      }
      // A weapon set by id, or null for the map's default; an id no set has is refused.
      if (p.weaponSet !== undefined) {
        if (p.weaponSet !== null && !isWeaponSetId(p.weaponSet)) return null;
        rules.weaponSet = p.weaponSet;
      }
      // A day cycle: 0 off, a length, or null for the map's own.
      if (p.dayCycle !== undefined) {
        if (p.dayCycle !== null && p.dayCycle !== 0 && cleanDayCycle(p.dayCycle) === null) return null;
        rules.dayCycle = p.dayCycle === null || p.dayCycle === 0 ? p.dayCycle : cleanDayCycle(p.dayCycle);
      }
      // A weather by name, or null for the map's own.
      if (p.weather !== undefined) {
        if (p.weather !== null && !isWeatherChoice(p.weather)) return null;
        rules.weather = p.weather;
      }
      return { c: 'rules', rules };
    }
    case 'map':
      if (typeof o.map !== 'string' || !o.map || o.map.length > 80) return null;
      if (o.mode !== undefined && (typeof o.mode !== 'string' || !isGameMode(o.mode))) return null;
      return { c: 'map', map: o.map, ...(o.mode !== undefined ? { mode: o.mode as Extract<HostCommand, { c: 'map' }>['mode'] & string } : {}) };
    case 'kick':
    case 'ban': {
      if (!(typeof o.slot === 'number' && Number.isInteger(o.slot) && o.slot >= 0 && o.slot < 1000)) return null;
      const reason = typeof o.reason === 'string' ? o.reason.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 80) : '';
      if (o.c === 'kick') return { c: 'kick', slot: o.slot, ...(reason ? { reason } : {}) };
      if (o.minutes !== undefined && !(typeof o.minutes === 'number' && Number.isInteger(o.minutes) && o.minutes >= 0 && o.minutes <= 525_600)) return null;
      return { c: 'ban', slot: o.slot, ...(o.minutes ? { minutes: o.minutes as number } : {}), ...(reason ? { reason } : {}) };
    }
    case 'rotation': {
      // Shapes only: whether each map is ours and plays that mode is the host's to check.
      if (o.shuffle !== undefined && typeof o.shuffle !== 'boolean') return null;
      if (o.vote !== undefined && typeof o.vote !== 'boolean') return null;
      if (o.entries !== undefined && !(Array.isArray(o.entries) && o.entries.length <= ROTATION_MAX)) return null;
      const entries: { map: string; mode: GameMode }[] = [];
      for (const e of (o.entries as unknown[] | undefined) ?? []) {
        const x = e as Record<string, unknown> | null;
        if (!x || !isMapId(x.map) || typeof x.mode !== 'string' || !isGameMode(x.mode)) return null;
        entries.push({ map: x.map, mode: x.mode });
      }
      return { c: 'rotation', ...(o.entries !== undefined ? { entries } : {}), ...(o.shuffle !== undefined ? { shuffle: o.shuffle as boolean } : {}), ...(o.vote !== undefined ? { vote: o.vote as boolean } : {}) };
    }
    case 'skip':
      return { c: 'skip' };
    case 'restart':
      return { c: 'restart' };
    case 'end':
      return { c: 'end' };
    default:
      return null;
  }
}
