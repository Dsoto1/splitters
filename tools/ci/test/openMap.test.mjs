// The measuring tools' File → Open (tools/perf/openMap.mjs): five of them clicked the menu's hidden "Open…" and stopped
// after 30 s (GPT's audit, E07).
import { afterEach, describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { isMap, openInMapMaker, rowOf } from '../../perf/openMap.mjs';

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

it('every measuring tool that opens a map in MapMaker opens the File menu first', () => {
  const dir = new URL('../../perf/', import.meta.url);
  const straight = readdirSync(dir).filter((f) => f.endsWith('.mjs')).filter((f) => {
    const src = readFileSync(new URL(f, dir), 'utf8');
    return src.includes("click('#ed-open')") && !src.includes("'#ed-file-btn'");
  });
  expect(straight).toEqual([]);
});
