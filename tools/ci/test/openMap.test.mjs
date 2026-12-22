// The measuring tools' File → Open (tools/perf/openMap.mjs): five of them clicked the menu's hidden "Open…" and stopped
// after 30 s (GPT's audit, E07).
import { afterEach, describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { isMap, matchAsAsked, openInMapMaker, rowOf, startTest, testWithBots } from '../../perf/openMap.mjs';

const LIST = ['Sandgate', 'Rockfall Canyon', 'Iron Maw', 'Iron Coast', "St. Jasper's Military Academy", "St. Jasper's High"];

/** MapMaker as a tool's page sees it: a File menu, its hidden items, the Open dialog's rows (the map's name, then a line about it). */
function mapMaker({ list = LIST, opens = (name) => `${name} Remix`, menuOpen = false } = {}) {
  const clicks = [];
  const editor = { doc: { metadata: { id: 'starter', name: 'Untitled' } } };
  globalThis.window = { __editor: editor };
  let dialog = false;
  const click = (what) => {
    if (what === '#ed-file-btn') menuOpen = !menuOpen;
    else if (what === '#ed-open') {
      if (!menuOpen) throw new Error('page.click: Timeout 30000ms exceeded: #ed-open is not visible');
      dialog = true;
    }
    clicks.push(what);
  };
  const rows = {
    first: () => ({ waitFor: async () => { if (!dialog) throw new Error('no dialog'); } }),
    evaluateAll: async (fn) => fn(list.map((name) => ({ firstChild: { textContent: name } }))),
    nth: (i) => ({ click: async () => { clicks.push(list[i]); editor.doc = { metadata: { id: `map_${i}`, name: opens(list[i]) } }; } }),
  };
  const page = {
    getAttribute: async () => String(menuOpen),
    click: async (what) => click(what),
    locator: () => rows,
    evaluate: async (fn) => fn(),
    waitForFunction: async (fn, arg) => { if (!fn(arg)) throw new Error('page.waitForFunction: Timeout exceeded'); },
  };
  return { page, clicks };
}

afterEach(() => { delete globalThis.window; });

describe('openInMapMaker', () => {
  it('opens the File menu before it picks Open…, then the map asked for', async () => {
    const { page, clicks } = mapMaker();
    expect(await openInMapMaker(page, 'Iron Maw')).toMatchObject({ name: 'Iron Maw Remix' });
    expect(clicks).toEqual(['#ed-file-btn', '#ed-open', 'Iron Maw']);
  });

  it('leaves a File menu that is open already as it is', async () => {
    const { page, clicks } = mapMaker({ menuOpen: true });
    await openInMapMaker(page, 'Sandgate');
    expect(clicks).toEqual(['#ed-open', 'Sandgate']);
  });

  it('takes the map itself (the owner) and a remix under a shorter name', async () => {
    expect(await openInMapMaker(mapMaker({ opens: (n) => n }).page, "St. Jasper's Military Academy")).toMatchObject({ name: "St. Jasper's Military Academy" });
    expect(await openInMapMaker(mapMaker({ opens: () => 'Canyon Remix' }).page, 'Rockfall Canyon')).toMatchObject({ name: 'Canyon Remix' });
  });

  it('stops, naming the maps there are, when none is the one asked for', async () => {
    await expect(openInMapMaker(mapMaker().page, 'Maple Court')).rejects.toThrow(/lists no map "Maple Court".*Sandgate, Rockfall Canyon/);
  });

  it('stops when another map opened', async () => {
    await expect(openInMapMaker(mapMaker({ opens: () => 'Sandgate Remix' }).page, 'Iron Maw')).rejects.toThrow('asked MapMaker for "Iron Maw", and "Sandgate Remix" opened');
  });
});

describe('rowOf', () => {
  it('takes the map called just that before one with it in its name', () => {
    expect(rowOf(['Old Sandgate', 'Sandgate'], 'sandgate')).toBe(1);
    expect(rowOf(LIST, 'Canyon')).toBe(1);
  });

  it('takes none where two would do', () => {
    expect(rowOf(LIST, 'Iron')).toBe(-1);
    expect(rowOf(LIST, "St. Jasper's")).toBe(-1);
  });
});

it('isMap: no name is no map', () => {
  expect(isMap('', 'Sandgate')).toBe(false);
  expect(isMap(' Remix', 'Sandgate')).toBe(false);
});

describe('the match a reading is of', () => {
  const page = { evaluate: async (fn, arg) => fn(arg) };
  const playing = (over = {}) => {
    const m = { map: 'maple_court', mode: 'core.tdm', players: 9, watching: false, ...over };
    globalThis.window = { __cs: { map: m.map, rules: () => ({ mode: m.mode }), roster: () => Array(m.players).fill({}), spec: () => ({ spectator: m.watching }) } };
  };
  const want = { map: 'maple_court', mode: 'core.tdm', players: 9 };

  it('goes on when it is the one asked for', async () => {
    playing();
    expect(await matchAsAsked(page, want)).toMatchObject(want);
  });

  it('stops, saying what differs: the crowd, the map, or nobody at the controls', async () => {
    playing({ players: 16 });
    await expect(matchAsAsked(page, want)).rejects.toThrow('not the match asked for: players is 16, not 9');
    playing({ map: 'sandgate', mode: 'core.deathmatch' });
    await expect(matchAsAsked(page, want)).rejects.toThrow('map is sandgate, not maple_court; mode is core.deathmatch, not core.tdm');
    playing({ watching: true });
    await expect(matchAsAsked(page, want)).rejects.toThrow('watching is true, not false');
  });

  it("a map MapMaker won't Test stops the tool with its errors, not after a wait", async () => {
    let tests = 0;
    const issues = [{ severity: 'warning', message: 'over the prop budget' }];
    globalThis.window = { __editor: { checks: { allIssues: () => issues }, test: () => { tests++; } } };
    await startTest(page);
    expect(tests).toBe(1);
    issues.push({ severity: 'error', message: 'Block Hall overlaps Block Annex' });
    await expect(startTest(page)).rejects.toThrow("the map has errors, so Test won't start: Block Hall overlaps Block Annex");
    expect(tests).toBe(1);
  });

  it("a Test takes the bots asked for, not the map's team sizes, and the rest of the request as it was", async () => {
    const asked = [];
    const host = { startTest(req) { asked.push(req); } };
    globalThis.window = { __editor: { host } };
    await testWithBots(page, 8);
    host.startTest({ map: 'm', botFill: 16, difficulty: 'hard' });
    expect(asked).toEqual([{ map: 'm', botFill: 9, difficulty: 'hard' }]);
  });
});

it('every measuring tool that opens a map in MapMaker opens the File menu first', () => {
  const dir = new URL('../../perf/', import.meta.url);
  const straight = readdirSync(dir).filter((f) => f.endsWith('.mjs')).filter((f) => {
    const src = readFileSync(new URL(f, dir), 'utf8');
    return src.includes("click('#ed-open')") && !src.includes("'#ed-file-btn'");
  });
  expect(straight).toEqual([]);
});
