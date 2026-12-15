// A local match's start as the page shows it (GPT audit WK03; docs/LOADING.md, "A start that takes long"): the
// stages the match says as it starts (matchHost.ts `stage` messages), each a line under the loading screen's bar.
// Kept free of game code: session.ts and the match's own files both read it.

/**
 * Where a local match's start is, as the match tells the page (FromSimHost `stage`; a page from before ignores it, a
 * match from before never says it):
 * - `warmup`: the match waits for One-tap Play's navmesh warm-up, started while the menu was up;
 * - `warmed`: that warm-up is over;
 * - `physics`: loading the match code, physics and navigation;
 * - `navmesh`: making the match (the map's navmesh, unless one is kept);
 * - `made`: the match is made; its welcome comes next.
 */
export type StartStage = 'warmup' | 'warmed' | 'physics' | 'navmesh' | 'made';

const LINES: Record<StartStage, string> = {
  warmup: 'Preparing the map',
  warmed: 'Starting the match',
  physics: 'Starting the match: physics',
  navmesh: "Starting the match: the bots' paths",
  made: 'Starting the match: almost ready',
};

/** The loading screen's detail line for a stage. */
export function startStageLine(stage: StartStage): string {
  return LINES[stage] ?? '';
}
