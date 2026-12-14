import { BROWSER_MAX_PLAYERS } from '../sim/constants.ts';
import { MODE_LABELS, isGameMode, isHiddenMode, isTeamMode, isTwoTeamMode, playableModes, type GameMode } from '../sim/rules.ts';
import { validateTeamSizes, type MatchSetup } from '../sim/matchSetup.ts';
import { cleanTeamEmblems, teamIdentity } from '../content/teamIdentities.ts';
import type { MapDocument, MatchDefaults } from './schema.ts';
import type { ValidationIssue } from './validate.ts';

/**
 * A map's match defaults (format v72; QUEUE "Custom match teams" part 3, owner 2026-12-14): set in MapMaker's Map
 * settings → Match defaults, they are what Custom match starts from when the map is picked. A map without them starts
 * as before (mapDefaultSetup in the client: its modes, its bots, the mode's own score and time following the size).
 * The player can still change every one in Match setup; nothing here crosses the network (a match carries the setup's
 * rules as it always did).
 */

/** The mode a map opens on: its default mode where it plays it, else the one carried over where it plays it, else its first. */
export function defaultMode(modes: readonly GameMode[], defaults?: MatchDefaults, carried?: GameMode): GameMode {
  const own = defaults?.mode;
  if (own && isGameMode(own) && !isHiddenMode(own) && modes.includes(own)) return own;
  return carried && modes.includes(carried) ? carried : modes[0]!;
}

/**
 * The setup with the map's defaults on it (a setup built for this map: mapDefaultSetup's). The mode is the setup's
 * (defaultMode picked it). The score limit applies when the defaults name no mode or name this one (a score is a
 * mode's); score and time set here are the map maker's, so they stop following the size (scoreAuto, timeAuto false).
 * Players per team are kept to `cap` players in all and to two teams in a two-team mode (validateTeamSizes); team
 * names are cut to 24 letters, colours to '#rrggbb', identities to the ones this build has.
 */
export function applyMatchDefaults(setup: MatchSetup, defaults: MatchDefaults | undefined, cap: number = BROWSER_MAX_PLAYERS): MatchSetup {
  if (!defaults) return setup;
  const out: MatchSetup = { ...setup };
  const d = defaults;
  if (d.skill) out.skill = d.skill;
  if (d.bots !== undefined) out.bots = Math.max(0, Math.min(cap - 1, Math.round(d.bots)));
  if (d.teams?.length && isTeamMode(out.mode)) {
    out.teams = validateTeamSizes(d.teams, out.mode, undefined, cap).sizes;
    out.bots = Math.max(0, out.teams.reduce((a, b) => a + b, 0) - 1);
  }
  if (d.teamNames?.some((n) => n.trim())) out.teamNames = d.teamNames.map((n) => n.trim().slice(0, 24));
  if (d.teamColors?.some(Boolean)) out.teamColors = d.teamColors.map((c) => (/^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : ''));
  const emblems = cleanTeamEmblems(d.teamEmblems, 8);
  if (emblems) out.teamEmblems = emblems;
  if (d.scoreLimit !== undefined && (!d.mode || d.mode === out.mode)) {
    out.scoreLimit = d.scoreLimit;
    out.scoreAuto = false;
  }
  if (d.minutes !== undefined) {
    out.minutes = d.minutes;
    out.timeAuto = false;
  }
  return out;
}

/** Whether the defaults set anything at all (an empty object is as good as none: MapMaker leaves it out). */
export function hasMatchDefaults(d: MatchDefaults | undefined): d is MatchDefaults {
  if (!d) return false;
  return Object.values(d).some((v) => (Array.isArray(v) ? v.some((x) => (typeof x === 'string' ? x.trim() !== '' : true)) : v !== undefined));
}

/** What the defaults set, in a line (MapMaker's panel and Custom match's note): "Team Deathmatch, 6 v 6, Tide v Ember, 75 kills, 12 min". */
export function matchDefaultsSummary(d: MatchDefaults | undefined): string {
  if (!hasMatchDefaults(d)) return '';
  const parts: string[] = [];
  const mode = d.mode && isGameMode(d.mode) ? (d.mode as GameMode) : null;
  if (mode) parts.push(MODE_LABELS[mode]);
  if (d.teams?.length) parts.push(d.teams.join(' v '));
  else if (d.bots !== undefined) parts.push(`${d.bots} bot${d.bots === 1 ? '' : 's'}`);
  const names = (d.teamNames ?? []).map((n) => n.trim()).filter(Boolean);
  if (names.length) parts.push(names.join(' v '));
  if (d.skill) parts.push(`${d.skill[0]!.toUpperCase()}${d.skill.slice(1)} bots`);
  if (d.scoreLimit !== undefined) parts.push(`score ${d.scoreLimit}`);
  if (d.minutes !== undefined) parts.push(d.minutes === 0 ? 'no time limit' : `${d.minutes} min`);
  return parts.join(', ');
}

/**
 * MapMaker's warnings about the defaults (validateMap): a mode the map doesn't play (Custom match opens on its first
 * instead), teams in a two-team mode beyond the first two, a score for a mode that isn't the default one, an identity
 * this build doesn't know.
 */
export function matchDefaultsIssues(map: MapDocument): ValidationIssue[] {
  const d = map.matchDefaults;
  if (!d) return [];
  const issues: ValidationIssue[] = [];
  const modes = playableModes(map);
  if (d.mode && (!isGameMode(d.mode) || !modes.includes(d.mode as GameMode))) {
    const name = isGameMode(d.mode) ? MODE_LABELS[d.mode as GameMode] : d.mode;
    issues.push({ severity: 'warning', code: 'match_defaults.mode', message: `Match defaults: the map doesn't play ${name}; Custom match opens on ${modes[0] ? MODE_LABELS[modes[0]] : 'its first mode'} instead.` });
  }
  const mode = defaultMode(modes.length ? modes : ['core.deathmatch'], d);
  if (d.teams && d.teams.length > 2 && isTwoTeamMode(mode)) {
    issues.push({ severity: 'warning', code: 'match_defaults.teams', message: `Match defaults: ${MODE_LABELS[mode]} is always two teams; only the first two play.` });
  }
  for (const id of d.teamEmblems ?? []) {
    if (id && !teamIdentity(id)) issues.push({ severity: 'warning', code: 'match_defaults.emblem', message: `Match defaults: no team "${id}" in this build; that team plays plain.` });
  }
  return issues;
}
