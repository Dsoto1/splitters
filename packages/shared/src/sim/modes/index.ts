import type { GameMode } from '../rules.ts';
import { CtfMode } from './ctf.ts';
import { ElimMode } from './elim.ts';
import { LastManMode } from './lastMan.ts';
import { BombMode } from './bomb.ts';
import { HostageMode } from './hostage.ts';
import { BreakthroughMode } from './breakthrough.ts';
import { FortsMode } from './forts.ts';
import { KothMode } from './koth.ts';
import type { ModeHost, ModeLogic } from './types.ts';

export type { BotGoal, BotTripSpec, ModeHost, ModeLogic } from './types.ts';
export { teamHome } from './types.ts';
export { CTF_OVERTIME_MAX_SECONDS, CTF_OVERTIME_MIN_SECONDS, CTF_OVERTIME_TEXT, CtfMode, ctfOvertimeSeconds, ctfSpawnSpots, ctfTieBreak, ctfTieBreakText, FLAG_CAPTURE_RADIUS, FLAG_CARRIER_ARMOUR, FLAG_CARRIER_SPEED, FLAG_TOUCH_RADIUS, type FlagRt } from './ctf.ts';
export { CARRIER_AWARENESS, CtfBotPlan, ctfBotAwareness, ctfBotGoal, ctfDefenders, ctfRoleOf, ctfSquadRoles, SQUAD_DEFEND_MIN, type CtfRole, type SquadRole, type SquadSize } from './ctfBots.ts';
export { KothMode, onHill, type HillRt } from './koth.ts';
export { ElimMode, ELIM_BIG_TEAM, ELIM_BREAK_SECONDS, ELIM_ROUND_SECONDS, ELIM_ROUND_SECONDS_BIG, elimRoundSeconds } from './elim.ts';
export { LastManMode, LAST_MAN_BIG, LAST_MAN_BREAK_SECONDS, LAST_MAN_ROUND_SECONDS, LAST_MAN_ROUND_SECONDS_BIG, LAST_MAN_SHORT_MATCH, lastManRounds, lastManRoundSeconds } from './lastMan.ts';
export { FortsMode, type FortPieceRt } from './forts.ts';
export { FortBots } from './fortsBots.ts';
export { HostageMode, HOSTAGE_ROUND_SECONDS } from './hostage.ts';
export { BombMode, BOMB_DEFUSE_SECONDS, BOMB_FUSE_SECONDS, BOMB_PLANT_SECONDS, BOMB_ROUND_SECONDS } from './bomb.ts';
export { BreakthroughMode, BT_BREAK_SECONDS, BT_DEFENDER_RESPAWN, BT_DEFUSE_SECONDS, BT_FALLBACK_DPS, BT_FALLBACK_SECONDS, BT_FINAL_SECONDS, BT_FUSE_SECONDS, BT_PLANT_SECONDS, BT_ZONE_SECONDS, inObjective, type BreakthroughSide, type BtObjectiveRt, type BtSectorRt } from './breakthrough.ts';

/** The objective rules for a mode, or null for modes without any (deathmatch, TDM, co-op). */
export function createMode(mode: GameMode, host: ModeHost): ModeLogic | null {
  switch (mode) {
    case 'core.ctf':
      return new CtfMode(host);
    case 'core.koth':
      return new KothMode(host);
    case 'core.elim':
      return new ElimMode(host);
    case 'core.lastman':
      return new LastManMode(host);
    case 'core.bomb':
      return new BombMode(host);
    case 'core.hostage':
      return new HostageMode(host);
    case 'core.breakthrough':
      return new BreakthroughMode(host);
    case 'core.forts':
      return new FortsMode(host);
    default:
      return null;
  }
}
