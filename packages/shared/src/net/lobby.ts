import { GAME_MODES, type GameMode } from '../sim/rules.ts';
import { MAX_PLAYER_SLOTS } from '../sim/constants.ts';
import { plainName } from './clientMessages.ts';
import { isRegion, type Region } from './profile.ts';
import { MAP_FORMAT_VERSION } from '../map/mapKeys.ts';

/**
 * The game browser's listings: matches players host from their own browsers
 * (Host game → Public), as the community hub keeps them. A listing is only
 * an advert; joining goes through the join code exactly like a friend's.
 */
export interface LobbyListing {
  id: string;
  /** Join code (Host game). */
  code: string;
  /** Server name the host typed (sanitised). */
  name: string;
  /** Host's player name. */
  host: string;
  /** Map display name. */
  map: string;
  /** The map's ID, so the browser can show its picture and plan when it is one of the built-in maps (absent: name only). */
  mapId?: string;
  mode: GameMode;
  /** People playing (bots not counted), and how many can (they take bots' places). */
  players: number;
  max: number;
  /** PROTOCOL_VERSION: only matching games are listed. */
  version: number;
  /**
   * The map format the game sends (its host's MAP_FORMAT_VERSION; GPT audit MV01): the game browser marks a game this
   * build can't read "Needs a newer game version" (needsNewerGame), and one whose host's page is older "Host on an older
   * version" (olderGame). Absent: an older host, shown as before.
   */
  mf?: number;
  /** The host set up a relay (so players on strict networks can likely connect). */
  relay: boolean;
  /**
   * A community map (not one of our suite): shown with a "Community map"
   * label, never official or featured. Such a listing names the exact map
   * version (versionId + contentHash, map/identity.ts); the hub refuses a
   * listing that claims a suite map it doesn't have.
   */
  community?: boolean;
  versionId?: string;
  contentHash?: string;
  /**
   * A community map's creator: the username of the signed-in account that first listed the map (by its map ID), set
   * by the hub (never taken from the host's advert). Absent: the hub knows no creator for it.
   */
  creator?: string;
  /** A community map that is a Community Pick (docs/COMMUNITY_MAPS.md), set by the hub. */
  pick?: boolean;
  /**
   * Where the match runs: a player's browser tab (Host game; ends when they
   * leave), or a dedicated Host Service on someone's always-on computer
   * (packages/host). Either way community-run: no listing is ever official.
   */
  hostType?: HostType;
  /** Where the host is (shared/net/profile.ts): the game browser shows games in your own region first. */
  region?: Region;
  /** Seconds since the host last checked in. */
  age?: number;
}

export type HostType = 'browser' | 'dedicated';

/** What a host sends to list or refresh its game. */
export type LobbyAdvert = Omit<LobbyListing, 'id' | 'age' | 'creator' | 'pick'>;

/** Hosts check in this often; a listing that misses one is hidden (stale), one that misses a few drops off. */
export const LOBBY_HEARTBEAT_SECONDS = 20;
export const LOBBY_STALE_SECONDS = 30;
export const LOBBY_EXPIRY_SECONDS = 65;

const CODE_RE = /^[A-HJKMNP-Z2-9]{6}$/;
// Not sanitizeName: a listing with a bad word is turned down (community.ts), not renamed.
const text = (v: unknown, max: number) => (typeof v === 'string' ? (plainName(v) || 'Player').slice(0, max) : null);
const int = (v: unknown, min: number, max: number) => (typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null);

/**
 * Whether a listing's name (or host name) passes itself off as ours: no
 * listing is official (the hub never marks one so), and none may claim to be
 * through its name ("Official", "ToshiroPlay", "Tile Trigger", look-alike
 * spellings included).
 */
export function claimsOfficial(text: string): boolean {
  const plain = text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[0134578@$|!]/g, (c) => ({ '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', $: 's', '|': 'i', '!': 'i' })[c] ?? c)
    .replace(/l/g, 'i')
    .replace(/[^a-z]/g, '');
  return /officia|toshiro|tietrigger|tiietrigger/.test(plain);
}

/** A listed game (or LAN server) plays a map format newer than this build reads: joining would be refused (MV01). */
export const needsNewerGame = (mf: number | undefined): boolean => mf !== undefined && mf > MAP_FORMAT_VERSION;
/**
 * The other way round: a game (its listing's `mf`, or the welcome's `map.formatVersion`) whose host's page is older than this
 * one. This page would open the map as its own format has it, the host plays it as its own did: a wall, a door or the
 * number of a thing may not be the same in both, so what one sees is not what the host reckons with. The guest doesn't
 * play it (client rejoinPolicy.ts, welcomeRefusal; docs/ADMISSION_COMPATIBILITY.md section 7). No `mf`: not known, the
 * welcome tells.
 */
export const olderGame = (mf: number | undefined): boolean => mf !== undefined && mf < MAP_FORMAT_VERSION;

/** An advert from untrusted JSON, or null if anything is off. */
export function parseAdvert(v: unknown): LobbyAdvert | null {
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Record<string, unknown>;
  const code = typeof o.code === 'string' && CODE_RE.test(o.code) ? o.code : null;
  const name = text(o.name, 40);
  const host = text(o.host, 32);
  const map = text(o.map, 40);
  const mode = typeof o.mode === 'string' && (GAME_MODES as readonly string[]).includes(o.mode) ? (o.mode as GameMode) : null;
  const max = int(o.max, 1, MAX_PLAYER_SLOTS);
  const players = int(o.players, 0, MAX_PLAYER_SLOTS);
  const version = int(o.version, 0, 1_000_000);
  const mf = int(o.mf, 1, 9999);
  if (!code || !name || !host || !map || !mode || max === null || players === null || version === null) return null;
  const mapId = typeof o.mapId === 'string' && /^[A-Za-z0-9_-]{4,64}$/.test(o.mapId) ? o.mapId : undefined;
  const community = o.community === true;
  const versionId = typeof o.versionId === 'string' && /^v_[a-z2-7]{16}$/.test(o.versionId) ? o.versionId : undefined;
  const contentHash = typeof o.contentHash === 'string' && /^sha256:[0-9a-f]{64}$/.test(o.contentHash) ? o.contentHash : undefined;
  return {
    code,
    name,
    host,
    map,
    ...(mapId ? { mapId } : {}),
    mode,
    players: Math.min(players, max),
    max,
    version,
    ...(mf !== null ? { mf } : {}),
    relay: o.relay === true,
    ...(o.hostType === 'dedicated' ? { hostType: 'dedicated' as const } : {}),
    ...(isRegion(o.region) ? { region: o.region } : {}),
    ...(community ? { community } : {}),
    ...(versionId ? { versionId } : {}),
    ...(contentHash ? { contentHash } : {}),
  };
}
