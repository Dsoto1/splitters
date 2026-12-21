/**
 * Team identities (owner, 2026-12-14; QUEUE "Custom match teams" part 2; docs/reference/team-names-owner-2026-12-14.md):
 * 22 ready-made teams (the owner's 20; Grove and Coral added 2026-12-21 for colour vision), each a name, a
 * three-letter tag and a colour, with an emblem of its own. Match setup's Random gives a team one of them (as bot names are random), never one whose colour is close to another team's. The emblems
 * are our own vector drawings (client game/teamEmblems.ts) and stand in for the team symbol Colour vision shows beside
 * the team's colour (game/teamSymbols.ts); the tags show where space is tight (scoreboard, kill feed, the phone HUD).
 *
 * Data only: a match carries the identities as `MatchRules.teamEmblems` (one id a team, '' for none), so nothing but
 * these ids crosses the network, and a client that doesn't know them shows the team's name, colour and plain symbol.
 * Append only: a match names an identity by its id.
 */

export interface TeamIdentity {
  id: string;
  name: string;
  /** Three capitals: where a name doesn't fit. */
  tag: string;
  /** '#rrggbb', lower case (as MatchRules.teamColors). */
  color: string;
}

const T = (name: string, tag: string, color: string): TeamIdentity => ({ id: name.toLowerCase(), name, tag, color: color.toLowerCase() });

/** The owner's 20 teams, in the reference's order, then the two added for colour vision (2026-12-21). */
export const TEAM_IDENTITIES: readonly TeamIdentity[] = [
  T('Tide', 'TID', '#00B7FF'),
  T('Ember', 'EMB', '#FF5A36'),
  T('Havoc', 'HVK', '#A800FF'),
  T('Frost', 'FRO', '#7FD6FF'),
  T('Onyx', 'ONX', '#8A8A8A'),
  T('Viper', 'VIP', '#7CFF56'),
  T('Rift', 'RFT', '#C084FF'),
  T('Apex', 'APX', '#FFD166'),
  T('Echo', 'ECO', '#00E5FF'),
  T('Volt', 'VLT', '#FFE600'),
  T('Vortex', 'VTX', '#FF4D9E'),
  T('Phantom', 'PHT', '#B3B3FF'),
  T('Flint', 'FLN', '#D97945'),
  T('Talon', 'TLN', '#E53935'),
  T('Surge', 'SRG', '#00FFD1'),
  T('Wraith', 'WRH', '#FFFFFF'),
  T('Cinder', 'CND', '#FF8C42'),
  T('Stratus', 'STR', '#4DA3FF'),
  T('Reign', 'RGN', '#D4AF37'),
  T('Rook', 'ROK', '#5E7FFF'),
  // RECUR-TEAMS-a, option B (owner, 2026-12-21; the study is on branch proto/team-colours, pictures in
  // docs/design/team-colours/2026-12-21-b/): two colours that keep Random teams clean at seven teams with a Colour
  // vision setting on. In no close group.
  T('Grove', 'GRV', '#00A569'),
  T('Coral', 'CRL', '#FFA5B4'),
];

/**
 * Teams the owner named too close in colour to play together (the reference's close groups). Random never puts two
 * of a group in one match; it also keeps every pair of colours apart by CIEDE2000 (client frontend/randomTeam.ts),
 * which parts a few more (Tide and Frost).
 */
export const TEAM_CLOSE_GROUPS: readonly (readonly string[])[] = [
  ['tide', 'echo', 'surge', 'stratus'],
  ['ember', 'cinder', 'flint', 'talon'],
  ['rift', 'phantom', 'havoc'],
  ['apex', 'volt', 'reign'],
];

const BY_ID = new Map(TEAM_IDENTITIES.map((t) => [t.id, t]));

/** The identity with this id, if there is one. */
export const teamIdentity = (id: unknown): TeamIdentity | undefined => (typeof id === 'string' ? BY_ID.get(id) : undefined);

/** The identity whose name this is (any case, spaces trimmed), if there is one: a name typed in full takes its emblem. */
export const teamIdentityByName = (name: string): TeamIdentity | undefined => BY_ID.get(name.trim().toLowerCase());

/** Whether two identities are in one of the owner's close groups. */
export const inCloseGroup = (a: string, b: string): boolean => a !== b && TEAM_CLOSE_GROUPS.some((g) => g.includes(a) && g.includes(b));

/**
 * A list of team identities as a match keeps it (MatchSetup / MatchRules `teamEmblems`): one id a team, '' where a team
 * has none (an unknown id too), at most `teams` long; undefined when no team has one.
 */
export function cleanTeamEmblems(v: unknown, teams: number): string[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const out = v.slice(0, Math.max(0, teams)).map((id) => (teamIdentity(id) ? (id as string) : ''));
  return out.some(Boolean) ? out : undefined;
}
