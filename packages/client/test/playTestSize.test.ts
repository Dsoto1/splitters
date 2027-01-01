import { describe, expect, it } from 'vitest';
import { BROWSER_MAX_PLAYERS, mapTeams, newMapDocument, type MapDocument, type MapEntity } from '@tiletrigger/shared';
import { AUTO_BOTS } from '../src/editor/playTestBots.ts';
import { customRange, customSize, recommendedSize, sizeWarning, sizeWords, testRules } from '../src/editor/playTestSize.ts';

/** A map whose main mode is `mode`, with these saved teams and room for so many. */
const map = (mode: string, sizes?: number[], max = 12, spawns = 16): MapDocument => {
  const d = newMapDocument('Sizes');
  const spawn = d.entities.find((e) => e.kind === 'spawn')!;
  return {
    ...d,
    metadata: { ...d.metadata, supportedModes: [mode] as MapDocument['metadata']['supportedModes'], recommendedPlayers: { min: 2, max } },
    ...(sizes ? { teamSetup: { ...d.teamSetup, sizes } as MapDocument['teamSetup'] } : {}),
    entities: [
      ...Array.from({ length: spawns }, (_, i) => ({ ...spawn, id: `s${i}`, position: [i * 2, 0, 0] as [number, number, number] })),
      // (Capture the Flag needs its flags.)
      ...(mode === 'core.ctf' ? mapTeams(d, 2).map((t, i) => ({ id: `f${i}`, kind: 'flag', position: [i * 20, 0, 9], team: t.id }) as unknown as MapEntity) : []),
    ],
  };
};
const DESK = { max: BROWSER_MAX_PLAYERS, name: 'this computer' };
const PHONE = { max: 16, name: 'this phone' };

describe("a Play test's size (CUSTOM-SIZE)", () => {
  it("Recommended is what a Play test always was: the map's saved teams, or the bots picked", () => {
    expect(recommendedSize(map('core.tdm', [6, 6]), AUTO_BOTS, DESK)).toEqual({ teams: [6, 6], players: 12 });
    // (The bots picked don't change a team map's.)
    expect(recommendedSize(map('core.tdm', [6, 6]), '2', DESK)).toEqual({ teams: [6, 6], players: 12 });
    expect(recommendedSize(map('core.tdm', [20, 20]), AUTO_BOTS, DESK).players).toBe(32);
    expect(recommendedSize(map('core.ctf', [5, 5, 5]), AUTO_BOTS, DESK)).toEqual({ teams: [5, 5], players: 10 });
    expect(recommendedSize(map('core.deathmatch'), AUTO_BOTS, DESK)).toEqual({ teams: null, players: 4 });
    expect(recommendedSize(map('core.deathmatch'), '7', DESK)).toEqual({ teams: null, players: 8 });
  });

  it('Recommended holds to what this device runs, the teams made smaller alike', () => {
    expect(recommendedSize(map('core.tdm', [12, 12]), AUTO_BOTS, PHONE)).toEqual({ teams: [8, 8], players: 16 });
    expect(recommendedSize(map('core.tdm', [20, 12]), AUTO_BOTS, PHONE)).toEqual({ teams: [10, 6], players: 16 });
    // (Never over, where it doesn't divide.)
    expect(recommendedSize(map('core.tdm', [10, 10, 10]), AUTO_BOTS, PHONE)).toEqual({ teams: [5, 5, 5], players: 15 });
    expect(recommendedSize(map('core.tdm', [8, 8]), AUTO_BOTS, PHONE)).toEqual({ teams: [8, 8], players: 16 });
  });

  it('Custom size starts from it and goes to what this device runs, every team alike; free-for-all counts everyone', () => {
    const tdm = map('core.tdm', [6, 6]);
    expect(customRange(tdm, AUTO_BOTS, DESK)).toEqual({ start: 6, min: 1, max: 32, label: 'Per team' });
    expect(customSize(tdm, 16, DESK)).toEqual({ teams: [16, 16], players: 32 });
    expect(customSize(tdm, 32, DESK)).toEqual({ teams: [32, 32], players: 64 });
    expect(customSize(tdm, 99, DESK)).toEqual({ teams: [32, 32], players: 64 });
    expect(customSize(tdm, 99, PHONE)).toEqual({ teams: [8, 8], players: 16 });
    expect(customSize(map('core.tdm', [4, 4, 4, 4]), 10, DESK)).toEqual({ teams: [10, 10, 10, 10], players: 40 });
    const dm = map('core.deathmatch');
    expect(customRange(dm, AUTO_BOTS, DESK)).toEqual({ start: 4, min: 1, max: 64, label: 'Players' });
    expect(customSize(dm, 40, DESK)).toEqual({ teams: null, players: 40 });
    // Zombies takes 16 at most, on a desktop too.
    expect(customSize(map('core.zombies'), 40, DESK).players).toBe(16);
  });

  it('the match gets those teams; the map keeps its own', () => {
    const tdm = map('core.tdm', [6, 6]);
    const was = JSON.stringify(tdm);
    expect(testRules(tdm, customSize(tdm, 16, DESK)).teamSizes).toEqual([16, 16]);
    expect(JSON.stringify(tdm)).toBe(was);
    expect(testRules(map('core.deathmatch'), customSize(map('core.deathmatch'), 9, DESK)).teamSizes).toEqual(testRules(map('core.deathmatch'), { teams: null, players: 4 }).teamSizes);
  });

  it('says the real total, and warns when it is crowded', () => {
    expect(sizeWords({ teams: [16, 16], players: 32 })).toBe('16v16: 32 players, you + 31 bots');
    expect(sizeWords({ teams: null, players: 9 })).toBe('9 players, you + 8 bots');
    expect(sizeWords({ teams: null, players: 1 })).toBe('1 player, you alone');
    const tdm = map('core.tdm', [6, 6]);
    expect(sizeWarning(tdm, recommendedSize(tdm, AUTO_BOTS, DESK), DESK)).toBeNull();
    expect(sizeWarning(tdm, customSize(tdm, 10, DESK), DESK)).toMatch(/made for 2–12 players: 20 will be crowded/);
    expect(sizeWarning(tdm, customSize(tdm, 32, DESK), DESK)).toMatch(/64 is far more than that/);
  });
});
