/**
 * Play test's bots (the ▾ beside ▶ PLAY TEST). "Auto", the default: a walk alone while the map has fewer than two
 * spawn points (everyone would appear on the one spot: the house walkthrough, 2026-12-12, was killed at its only
 * spawn 17 s in, before a look round), three bots once it has two. A number chosen by hand is used as it is.
 */
export const AUTO_BOTS = 'auto';
/** Bots Auto gives a map with room for them. */
export const AUTO_BOT_COUNT = 3;

/** How many bots a Play test starts with: the choice (`auto` or a number) on a map with this many spawn points. */
export function playTestBots(choice: string, spawns: number): number {
  if (choice !== AUTO_BOTS) return Math.max(0, Math.min(15, Math.floor(Number(choice)) || 0));
  return spawns >= 2 ? AUTO_BOT_COUNT : 0;
}

/** Who a Play test starts with, in words: "you alone (one spawn point: add another, or pick bots here)". */
export function playTestWho(choice: string, spawns: number): string {
  const n = playTestBots(choice, spawns);
  const who = n === 0 ? 'you alone' : `you and ${n} bot${n === 1 ? '' : 's'}`;
  if (choice !== AUTO_BOTS) return who;
  return n === 0 ? `${who} (Auto: the map has ${spawns === 1 ? 'one spawn point' : 'no spawn point'}, so no bots yet; pick a number to fight anyway)` : `${who} (Auto)`;
}
