import { isGameMode, isTeamMode, isTwoTeamMode, mapCanRun, peopleAndBots, playerCap, rulesForMap, setupFit, type GameMode, type MapDocument, type MatchRules } from '@tiletrigger/shared';
import { playTestBots } from './playTestBots.ts';

/**
 * How large a Play test is (the ▾ beside ▶ PLAY TEST; CUSTOM-SIZE). Recommended, the default: the map's saved teams, or in a
 * mode without teams you and the bots picked, at most what this device runs. Custom size: so many per team, or in all, for
 * the next test only. Nothing of it goes into the map.
 */
export interface PlayTestSize {
  /** Each team's players, you among them; null in a mode without teams. */
  teams: number[] | null;
  /** Everyone, you included. */
  players: number;
}

/** The most this device runs, and its name in a sentence. */
export interface TestDevice {
  max: number;
  name: string;
}

/** The most a Recommended test ever filled a map's teams to. */
const RECOMMENDED_MOST = 32;

/** The mode a Play test plays: the map's first (sim/rules.ts rulesForMap). */
const modeOf = (doc: MapDocument): GameMode => {
  const first = doc.metadata.supportedModes[0];
  return first && isGameMode(first) && mapCanRun(doc, first) ? first : 'core.deathmatch';
};
const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);

/** (A map's teams with more players than this device runs are made smaller in the same proportion: 12v12 on a phone that runs 16 is 8v8.) */
export function recommendedSize(doc: MapDocument, bots: string, device: TestDevice): PlayTestSize {
  const mode = modeOf(doc);
  const saved = doc.teamSetup?.sizes;
  const teams = !isTeamMode(mode) ? undefined : isTwoTeamMode(mode) ? (saved?.slice(0, 2) ?? (mode === 'core.ctf' ? [4, 4] : undefined)) : saved;
  if (teams) {
    const players = Math.min(RECOMMENDED_MOST, sum(teams));
    if (players <= device.max) return { teams: [...teams], players };
    const fit = teams.map((n) => Math.max(1, Math.floor((n * device.max) / sum(teams))));
    return { teams: fit, players: Math.min(device.max, sum(fit)) };
  }
  return { teams: null, players: Math.min(device.max, playTestBots(bots, doc.entities.filter((e) => e.kind === 'spawn').length) + 1) };
}

/** How many teams a custom size has: the map's, two where it saved none; 0 in a mode without teams. */
const teamsOf = (doc: MapDocument): number => {
  const mode = modeOf(doc);
  return !isTeamMode(mode) ? 0 : isTwoTeamMode(mode) ? 2 : Math.max(2, doc.teamSetup?.sizes.length ?? 2);
};

/** What Custom size counts, from where it starts and how far it goes on this device. */
export function customRange(doc: MapDocument, bots: string, device: TestDevice): { start: number; min: number; max: number; label: 'Per team' | 'Players' } {
  const n = teamsOf(doc);
  const most = playerCap(modeOf(doc), doc, device.max).max;
  const max = n ? Math.floor(most / n) : most;
  const now = recommendedSize(doc, bots, device);
  return { start: Math.min(max, now.teams ? Math.max(...now.teams) : now.players), min: 1, max, label: n ? 'Per team' : 'Players' };
}

export function customSize(doc: MapDocument, count: number, device: TestDevice): PlayTestSize {
  const { min, max } = customRange(doc, '0', device);
  const each = Math.max(min, Math.min(max, Math.round(count) || min));
  const n = teamsOf(doc);
  return n ? { teams: Array<number>(n).fill(each), players: n * each } : { teams: null, players: each };
}

/** The map's own rules with the test's teams. */
export function testRules(doc: MapDocument, size: PlayTestSize): MatchRules {
  const rules = rulesForMap(doc);
  return size.teams ? { ...rules, teamSizes: [...size.teams] } : rules;
}

/** "16v16: 32 players, you + 31 bots". */
export function sizeWords({ teams, players }: PlayTestSize): string {
  const who = players > 1 ? peopleAndBots(1, players - 1).replace(/^You/, 'you') : 'you alone';
  return `${teams ? `${teams.length <= 4 ? teams.join('v') : `${teams.length} teams`}: ` : ''}${players} player${players === 1 ? '' : 's'}, ${who}`;
}

/** What Match Setup's fit check would warn of at this size (crowded, few spawn points, a slow device); null: nothing. */
export function sizeWarning(doc: MapDocument, { teams, players }: PlayTestSize, device: TestDevice): string | null {
  const setup = { map: doc.metadata.id, mode: modeOf(doc), bots: players - 1, skill: 'normal' as const, scoreLimit: 0, minutes: 10, ...(teams ? { teams } : {}) };
  const said = setupFit(setup, doc, { deviceMax: device.max, device: device.name }).items.filter((i) => i.level === 'warn' || i.level === 'problem');
  return said.length ? said.map((i) => i.text).join(' ') : null;
}
