import { SECTOR_CLASS_LABELS, sectorStatus, stageStates, type CampaignData, type CampaignProgress, type GameMode, type SectorClass, type SectorStatus, type StageMatch } from '@tiletrigger/shared';
import type { QuickSize } from '../quickPlay.ts';

/**
 * What Story's pages say (atlas.ts, the map of a sector; atlasList.ts, all of them), worked out from the campaign and the player's progress
 * (docs/CAMPAIGN.md). Nothing is drawn here. A mission still sealed is its number and no more: no map, no name, no character, no size, so
 * nothing made from it can give one away; a convergence not found yet isn't in the list at all.
 */
export type Mission =
  | { n: number; state: 'done' | 'next'; map: string; match: StageMatch; /** The last of its place: a sector's boss map. */ last: boolean; /** Who a first win here unlocks (look ids). */ unlocks: readonly string[] }
  | { n: number; state: 'locked' };

/** A sector, or a convergence already found. */
export interface Place {
  id: string;
  kind: SectorClass | 'convergence';
  /** Over the title: a sector's own period, or what it is. */
  era: string;
  name: string;
  description: string;
  provisional: boolean;
  status: SectorStatus;
  won: number;
  missions: Mission[];
  /** The crew a mission is played with where it names none. */
  crew: number;
  /** Who fights at one's side there (look ids). */
  allies: readonly string[];
  /** Who waits in its last mission and who joins once it is repaired: null until that mission is open. */
  boss: { who: readonly string[]; rewards: readonly string[] } | null;
}

export function places(data: CampaignData, p: CampaignProgress): Place[] {
  const sectors = data.sectors.map((s): Place => {
    const states = stageStates(s, p);
    return {
      id: s.id,
      kind: s.classification,
      era: s.period || SECTOR_CLASS_LABELS[s.classification],
      name: s.name,
      description: s.description,
      provisional: !!s.provisional,
      status: sectorStatus(s, p),
      won: states.filter((x) => x.state === 'done').length,
      missions: states.map((x, i) => {
        const last = i === s.maps.length - 1;
        return x.state === 'locked' ? { n: i + 1, state: 'locked' } : { n: i + 1, state: x.state, map: x.map, match: s.maps[i]!, last, unlocks: [s.maps[i]!.unlock, ...(last ? s.rewards : [])] };
      }),
      crew: s.expedition.crew,
      allies: s.expedition.allies,
      boss: states.at(-1)!.state === 'locked' ? null : { who: [s.boss.character, ...s.boss.companions], rewards: s.rewards },
    };
  });
  const found = data.convergences.filter((c) => p.convergences.includes(c.id)).map((c): Place => {
    const states = stageStates(c, p);
    const won = states.filter((x) => x.state === 'done').length;
    return {
      id: c.id,
      kind: 'convergence',
      era: 'Convergence',
      name: c.name,
      description: c.description,
      provisional: !!c.provisional,
      status: won === states.length ? 'repaired' : won ? 'in-progress' : 'available',
      won,
      missions: states.map((x, i) => {
        const last = i === c.maps.length - 1;
        return x.state === 'locked' ? { n: i + 1, state: 'locked' } : { n: i + 1, state: x.state, map: x.map, match: {}, last, unlocks: last ? c.rewards : [] };
      }),
      crew: 10,
      allies: [],
      boss: null,
    };
  });
  return [...sectors, ...found];
}

/** Where Story opens: where one was last this visit, else the first place begun, else the first not repaired, else the first. */
export function placeToOpen(all: readonly Place[], last: string | null): Place {
  return all.find((x) => x.id === last) ?? all.find((x) => x.status === 'in-progress') ?? all.find((x) => x.status === 'available') ?? all[0]!;
}

/** The mission shown there: the one asked for, where it is open; else the next to win; with all of them won, the first. */
export function missionToShow(place: Place, asked: number | null = null): Mission {
  const m = asked === null ? undefined : place.missions[asked - 1];
  return m && m.state !== 'locked' ? m : (place.missions.find((x) => x.state === 'next') ?? place.missions[0]!);
}

/** Why a sealed mission can't be played yet. */
export const sealedBy = (n: number): string => `Win mission ${n - 1} first.`;

/** What one does in a mode, as an order (Team Deathmatch's as the picture of the page has it). */
const GOALS: Record<GameMode, string> = {
  'core.tdm': 'Outscore the opposing team',
  'core.deathmatch': 'Score the most kills',
  'core.lastman': 'Be the last one alive',
  'core.roulette': 'Score the most kills, as someone new every life',
  'core.ctf': 'Capture more flags than the opposing team',
  'core.forts': 'Build your fort, then capture more flags than the opposing team',
  'core.koth': 'Hold the hill longer than the opposing team',
  'core.elim': 'Be the last team standing',
  'core.bomb': 'Plant the bomb, or keep it from going off',
  'core.hostage': 'Bring the hostages out, or guard them',
  'core.breakthrough': 'Break through the sectors, or hold them',
  'core.coop': 'Finish the mission with your squad',
  'core.zombies': 'Hold out against the zombies',
  'core.horde': 'Hold out against the waves',
  'core.discs': 'Knock your rivals into the void',
};
/** The objective: what to do, and what a first win leads to. */
export function objective(mode: GameMode, m: Extract<Mission, { map: string }>, kind: Place['kind']): string {
  if (m.state === 'done') return `${GOALS[mode]}.`;
  return `${GOALS[mode]} to ${m.last ? (kind === 'convergence' ? 'settle this convergence' : 'repair the sector') : 'open the next mission'}.`;
}

/** The time of day a match begins at, in a word, and whether the sun is up (null: no day there, a map among the stars). */
export function timeWord(hour: number | null | undefined): { word: string; sun: boolean } | null {
  if (hour === null || hour === undefined) return null;
  if (hour >= 5 && hour < 8) return { word: 'Dawn', sun: true };
  if (hour >= 8 && hour < 17) return { word: 'Day', sun: true };
  if (hour >= 17 && hour < 18.5) return { word: 'Sunset', sun: true };
  if (hour >= 18.5 && hour < 20.5) return { word: 'Dusk', sun: false };
  return { word: 'Night', sun: false };
}

/** A match's size in short: "6v6", "14v22", "12 players". */
export const sizeWord = (s: QuickSize): string => (s.teams && s.teams.length > 1 ? s.teams.join('v') : `${s.players} players`);
