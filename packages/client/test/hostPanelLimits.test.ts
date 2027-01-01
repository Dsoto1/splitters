import { DEFAULT_RULES, type GameMode, type HostState } from '@tiletrigger/shared';
import { beforeAll, expect, it } from 'vitest';
import { El, pageDom } from './pageDom.ts';

/** What a dedicated server's admin is offered under "To win" (hostPanel.ts, the panel's own fields; a host of their own gets Match Setup's tabs). */
pageDom();
// (The page's stand-in copies nothing; what is copied here is a tag.)
Object.assign(El.prototype, { cloneNode: () => new El('span') });
let HostPanel: typeof import('../src/game/hostPanel.ts').HostPanel;
beforeAll(async () => void ({ HostPanel } = await import('../src/game/hostPanel.ts')));

const ids = (mode: GameMode): string[] => {
  const r = DEFAULT_RULES[mode];
  const rules = { scoreLimit: r.scoreLimit, timeLimitSeconds: r.timeLimitSeconds, friendlyFire: 'off', respawnDelayTicks: r.respawnDelayTicks, mixPickups: false, dropWeapons: true, breakthroughPool: 100, breakthroughSectorSeconds: 240, breakthroughSwap: false, weaponSet: null, weather: null, dayCycle: null };
  const state = { fill: 8, teamSize: 4, teams: 2, sizes: [4, 4], max: 16, skill: 'normal', style: 'mixed', map: 'm', mode, rules, pending: {} } as unknown as HostState;
  const panel = new HostPanel({ command: () => undefined, login: () => undefined }, 'Admin');
  panel.setState(state);
  const all: string[] = [];
  const walk = (n: El) => {
    if (n.id) all.push(n.id);
    for (const c of n.children as unknown as El[]) walk(c);
  };
  walk(panel.root as unknown as El);
  return all;
};

it('a time limit in every mode that ends on one; none in Fort Wars, which plays to its score', () => {
  expect(ids('core.ctf')).toEqual(expect.arrayContaining(['hc-score', 'hc-minutes']));
  expect(ids('core.forts')).toContain('hc-score');
  expect(ids('core.forts')).not.toContain('hc-minutes');
});
