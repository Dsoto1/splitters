import { DEFAULT_RULES, isGameMode, isTeamMode, mapPlayerCaps, stageSides, type GameMode, type MapDocument, type MatchSetup, type StageMatch } from '@tiletrigger/shared';
import { quickSetup, quickSize, type QuickMode, type QuickSize, type QuickSkill } from '../frontend/quickPlay.ts';

/** The mode a Story map is played in: its own where the map plays it, else Team Deathmatch, else Deathmatch. */
export function stageMode(stage: StageMatch, modes: readonly GameMode[]): GameMode {
  if (stage.mode && isGameMode(stage.mode) && modes.includes(stage.mode)) return stage.mode;
  return modes.includes('core.tdm') ? 'core.tdm' : 'core.deathmatch';
}

/** The mode a Story map takes its size from where the campaign names none. */
const sizedAs = (mode: GameMode): QuickMode => (mode === 'core.deathmatch' ? 'core.deathmatch' : 'core.tdm');

/**
 * How big it is on a device that runs at most `deviceMax` players: what Story's page says and what the match starts with, one sum for both. Your side is the
 * picked crew plus the local allies, the other side the enemies, both scaled down alike where the device runs fewer (a 14 v 50 stays lopsided on a phone);
 * where the campaign names no size, as many as the map recommends (`recommended`, known before the map is loaded).
 */
export function stageSize(stage: StageMatch, crew: number, mode: GameMode, recommended: (mode: QuickMode) => number, deviceMax: number): QuickSize {
  const own = () => quickSize(sizedAs(mode), recommended(sizedAs(mode)), deviceMax);
  if (!isTeamMode(mode)) return { players: stage.enemies === undefined ? own().players : Math.max(1, Math.min(deviceMax - 1, stage.enemies)) + 1 };
  const sides = stageSides(stage, crew);
  if (!sides) return own();
  let [friends, enemies] = sides;
  const total = friends + enemies;
  if (total > deviceMax) {
    const k = deviceMax / total;
    friends = Math.max(1, Math.floor(friends * k));
    enemies = Math.max(1, Math.min(deviceMax - friends, Math.floor(enemies * k)));
  }
  return { players: friends + enemies, teams: [friends, enemies] };
}

/**
 * A Story map's match (docs/CAMPAIGN.md, "A map's match"): a normal bot match, set up like Quick Play's, with the
 * campaign map's own mode and size where it gives them (owner, 2026-11-25), as `stageMode` and `stageSize` say.
 * Waves are kept in the data for the encounter step: nothing plays them yet.
 */
export function storyStageSetup(stage: StageMatch, crew: number, map: MapDocument, key: string, modes: readonly GameMode[], deviceMax: number, skill?: QuickSkill | 'hard'): MatchSetup {
  const mode = stageMode(stage, modes);
  const size = stageSize(stage, crew, mode, (m) => mapPlayerCaps(map, m).recommended, deviceMax);
  const base = quickSetup(sizedAs(mode), map, key, deviceMax);
  const own: MatchSetup = { ...base, mode, bots: size.players - 1, scoreLimit: DEFAULT_RULES[mode].scoreLimit, teams: size.teams };
  // (Sides of the campaign's own are fixed, and you are on the first.)
  return stageSides(stage, crew) && isTeamMode(mode) ? { ...own, assign: 'fixed', playerTeam: 0 } : own;
}
