// The bot measuring scripts, tools/bots/*.ts (group1.ts, walkoffs.ts, …): run by hand with tsx, imported by nothing,
// so no browser flow, perf gate or scorecard check can be changed by one. A change to them alone plans typecheck (the
// check job, as for any change that isn't docs only) and the bot unit tests (packages/shared/test/bot*), not the full
// suite that "no rule" would give (lane B's request, 2026-12-19: wip/bots-group1-counters planned everything).
//
// tools/ci/select.mjs applies it around e2e/flowMap.mjs's selectForPaths: the scripts are taken out of the paths the
// rules read, and the bot unit tests are added as one more unit job unless the plan runs them anyway (every unit test,
// or the shared package's). Other files under tools/bots (the .mjs tables, a sub-folder) have no rule: everything.
// Not `pnpm typecheck`'s business: no tsconfig includes tools/bots, so typecheck reads the packages only.
// Tested in tools/ci/test/botTools.test.mjs.

/** The scripts: tools/bots/<name>.ts. */
export const BOT_TOOL = /^tools\/bots\/[^/]+\.ts$/;
/** vitest's filter for the bot unit tests (a path prefix, as packages/shared/test/allMaps is). */
export const BOT_TOOL_TESTS = 'packages/shared/test/bot';

export const isBotTool = (p) => BOT_TOOL.test(String(p).replace(/^\.\//, ''));

/**
 * `select(paths)` (selectForPaths) on everything but the scripts. With a script changed the selection is never docs
 * only, and carries `botTools` (the scripts) and `botToolTests` (whether the bot unit tests need a job of their own).
 */
export function selectWithBotTools(paths, select) {
  const tools = paths.filter(isBotTool);
  if (!tools.length) return select(paths);
  const sel = select(paths.filter((p) => !isBotTool(p)));
  return { ...sel, docsOnly: false, botTools: tools.map((p) => p.replace(/^\.\//, '')).sort(), botToolTests: sel.unit !== 'all' && !sel.unit.includes('shared') };
}

/** The unit jobs (flowMap's unitJobs for the selection), with the bot unit tests' job when they need one. */
export const unitJobsWith = (sel, jobs) => (sel.botToolTests ? [...jobs, { name: 'bot tools', args: BOT_TOOL_TESTS }] : jobs);
/** The same for the vitest paths (flowMap's unitTestPaths). */
export const unitPathsWith = (sel, paths) => (sel.botToolTests ? [...paths, BOT_TOOL_TESTS] : paths);
