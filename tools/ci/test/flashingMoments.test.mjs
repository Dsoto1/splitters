// The flicker check by hand (docs/LOOK.md, "The flicker check"): E2E_FLASH_MOMENTS picks a flow's moments. A list that
// picks none of them made the flow pass in three seconds with nothing measured (FLASH-EMPTY-PASS, 2026-12-24).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const runner = readFileSync(new URL('../../../e2e/run.mjs', import.meta.url), 'utf8');
/** The text of run.mjs from `start` to the end of that statement (its closing line in the first column). */
const cut = (start, end) => {
  const at = runner.indexOf(start);
  expect(at, start).toBeGreaterThan(0);
  return runner.slice(at, runner.indexOf(end, at) + end.length);
};
const parts = () => new Function(`${cut('const FLASHING_PARTS = {', '\n};')} return FLASHING_PARTS;`)();
/** run.mjs's own flow, with a scene that only notes the moments it was asked to play. */
function play(part, list) {
  const played = [];
  const scene = async (_browser, _scene, names, { only = null } = {}) => {
    if (only && !names.some((name) => only.includes(name))) return;
    played.push(...names.filter((name) => !only || only.includes(name)));
  };
  const body = `${cut('const FLASHING_PARTS = {', '\n};')}\n${cut('const flashingFlow = (part) =>', '\n};')}\n${cut('function askedMoments(', '\n}')}\nreturn flashingFlow;`;
  const flow = new Function('flashingScene', 'couchFlickerScene', 'loadingFadeScene', 'hitMarksScene', 'FLASHING_DAY', 'FLASHING_FALL', 'process', body)(scene, (browser, names, o) => scene(browser, null, names, o), (browser, names, o) => scene(browser, null, names, o), (browser, names, o) => scene(browser, null, names, o), {}, {}, { env: list === undefined ? {} : { E2E_FLASH_MOMENTS: list } });
  return flow(part)(null).then(() => played);
}

describe('the moments a flicker flow plays by hand', () => {
  it('nothing asked for, or an empty list: all of its own', async () => {
    for (const list of [undefined, '', ',', ' ']) {
      for (const [part, scenes] of Object.entries(parts())) expect((await play(part, list)).sort(), `${part} ${JSON.stringify(list)}`).toEqual(Object.values(scenes).flat().sort());
    }
  });

  it('a list: those of its moments, in every scene it has, and no other', async () => {
    expect(await play('flashing', 'blast,arc')).toEqual(['arc', 'blast']);
    expect(await play('flashing4', 'clouds, alarm')).toEqual(['alarm', 'clouds']);
    // (A list for several flows at once: each plays its own.)
    expect(await play('flashing4', 'arc,clouds')).toEqual(['clouds']);
    expect(await play('flashing', 'arc,clouds')).toEqual(['arc']);
  });

  it("a list with none of the flow's moments fails, and says which flow has them", async () => {
    await expect(play('flashing13', 'arc')).rejects.toThrow(/flashing13 has none of the moments asked for.*arc: flashing, flashingSplit2/);
    for (const part of Object.keys(parts())) {
      const others = [...new Set(Object.values(parts()).flatMap((p) => Object.values(p).flat()))].filter((name) => !Object.values(parts()[part]).flat().includes(name));
      await expect(play(part, others.join(',')), part).rejects.toThrow(/would measure nothing/);
    }
  });

  it('a name the flicker check does not have fails, also beside right ones', async () => {
    await expect(play('flashing', 'arcs')).rejects.toThrow(/no moment of the flicker check is called arcs/);
    await expect(play('flashing', 'arc,blasts')).rejects.toThrow(/called blasts/);
  });

  it('a run told to play flows but given no name fails too', () => {
    expect(runner).toMatch(/if \(only && !only\.length\) throw new Error\('E2E_ONLY is set but names no flow/);
  });
});
