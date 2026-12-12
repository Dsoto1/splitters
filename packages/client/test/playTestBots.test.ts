import { describe, expect, it } from 'vitest';
import { AUTO_BOTS, playTestBots, playTestWho } from '../src/editor/playTestBots.ts';

describe("Play test's bots", () => {
  it('Auto: a walk alone on a map with one spawn, three bots once it has two', () => {
    expect(playTestBots(AUTO_BOTS, 0)).toBe(0);
    expect(playTestBots(AUTO_BOTS, 1)).toBe(0);
    expect(playTestBots(AUTO_BOTS, 2)).toBe(3);
    expect(playTestBots(AUTO_BOTS, 16)).toBe(3);
  });
  it('a number chosen by hand is used as it is, one spawn or not', () => {
    expect(playTestBots('0', 8)).toBe(0);
    expect(playTestBots('3', 1)).toBe(3);
    expect(playTestBots('15', 1)).toBe(15);
    expect(playTestBots('99', 1)).toBe(15);
    expect(playTestBots('junk', 4)).toBe(0);
  });
  it('says who plays, and why Auto gives no bots', () => {
    expect(playTestWho(AUTO_BOTS, 1)).toMatch(/^you alone \(Auto: the map has one spawn point/);
    expect(playTestWho(AUTO_BOTS, 4)).toBe('you and 3 bots (Auto)');
    expect(playTestWho('1', 1)).toBe('you and 1 bot');
    expect(playTestWho('0', 4)).toBe('you alone');
  });
});
