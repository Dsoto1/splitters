import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { creatorLine } from '../src/frontend/design/matchSetup.ts';
import { sizeWords } from '../src/frontend/design/setupTabs.ts';

// The menus' design (docs/design/MENU_REDESIGN.md) comes screen by screen: its look may not touch a screen that hasn't had
// its turn. So every rule of its sheet stands under `.tt-design`, checked here by the sheet itself.
const root = new URL('../../../', import.meta.url);
const read = (file: string) => readFileSync(new URL(`../src/frontend/design/${file}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const sheet = read('menuDesign.css');
/** Every sheet of the design: the shared parts' and Match Setup's, and those that come with their page: Change Mode's, the Bots window's, the Collection's (Characters, and what both its tabs share), the Armory's, Story's, Home's. */
const sheets = { 'menuDesign.css': sheet, 'modeBrowser.css': read('modeBrowser.css'), 'botsWindow.css': read('botsWindow.css'), 'collection.css': read('collection.css'), 'armoryPage.css': read('armoryPage.css'), 'atlas.css': read('atlas.css'), 'home.css': read('home.css') };

/** A sheet's rules: their selector, at any depth of @media, and whether one stands inside another. */
function rules(css: string): { selector: string; nested: boolean }[] {
  const out: { selector: string; nested: boolean }[] = [];
  const open: ('group' | 'at' | 'rule')[] = [];
  let from = 0;
  for (const m of css.matchAll(/[{};]/g)) {
    const head = css.slice(from, m.index).trim();
    from = m.index + 1;
    if (m[0] === '}') open.pop();
    if (m[0] !== '{') continue;
    const kind = /^@(media|supports)\b/.test(head) ? 'group' : head.startsWith('@') ? 'at' : 'rule';
    if (kind === 'rule' && !open.includes('at')) out.push({ selector: head, nested: open.includes('rule') });
    open.push(kind);
  }
  return out;
}
/** A selector list's parts (commas inside :is() and :where() are theirs). */
function parts(list: string): string[] {
  const out = [''];
  let depth = 0;
  for (const c of list) {
    if (c === '(') depth++;
    if (c === ')') depth--;
    if (c === ',' && !depth) out.push('');
    else out[out.length - 1] += c;
  }
  return out.map((s) => s.trim());
}

describe("the design's sheets (frontend/design/menuDesign.css, modeBrowser.css, botsWindow.css, collection.css, armoryPage.css, atlas.css, home.css)", () => {
  it('reads selectors at any depth', () => {
    const css = "@font-face { font-family: 'a'; } .a, .b:is(.c, .d) { color: red } @media (x) { .e { .f { top: 0 } } }";
    expect(rules(css)).toEqual([{ selector: '.a, .b:is(.c, .d)', nested: false }, { selector: '.e', nested: false }, { selector: '.f', nested: true }]);
    expect(parts('.a, .b:is(.c, .d)')).toEqual(['.a', '.b:is(.c, .d)']);
  });

  it('has no rule that could touch another screen', () => {
    const all = Object.values(sheets).flatMap((css) => rules(css).flatMap((r) => parts(r.selector)));
    expect(all.length).toBeGreaterThan(400);
    expect(all.filter((s) => !/#menu\b.*\.tt-design\b/.test(s))).toEqual([]);
  });

  it("shares no name of a part that only one page has: each page's own begin with its own letter, and stand in its own sheet", () => {
    // (The names two sheets have in common are the shared parts', of menuDesign.css. A part of Characters' stage was once called as Match Setup's body is: 28 px of
    // padding came with the name, and the figure stood that far beside its ring.)
    const names = (css: string, letter: string) => new Set([...css.matchAll(new RegExp(`\\.(${letter}-[a-z-]+)`, 'g'))].map((m) => m[1]!));
    const collection = names(sheets['collection.css'], 'c');
    expect(collection.size).toBeGreaterThan(30);
    // (The Armory is the Collection's other tab: it has the same parts, and names of its own only where it has more.)
    const others = (own: string, letter: string, but: string[] = []) => Object.entries(sheets).flatMap(([file, css]) => (file === own ? [] : [...names(css, letter)].filter((n) => !but.includes(file) || !collection.has(n)).map((n) => `${file}: ${n}`)));
    expect(others('collection.css', 'c', ['armoryPage.css'])).toEqual([]);
    expect(names(sheets['armoryPage.css'], 'a').size).toBeGreaterThan(10);
    expect(others('armoryPage.css', 'a')).toEqual([]);
    expect(names(sheets['atlas.css'], 't').size).toBeGreaterThan(30);
    expect(others('atlas.css', 't')).toEqual([]);
    expect(names(sheets['home.css'], 'h').size).toBeGreaterThan(20);
    expect(others('home.css', 'h')).toEqual([]);
    const shared = names(sheets['menuDesign.css'], 'd');
    for (const page of ['collection.css', 'atlas.css', 'home.css'] as const) expect([...names(sheets[page], 'd')].filter((n) => !shared.has(n)), page).toEqual([]);
  });

  it('is flat (the build targets browsers without nested rules)', () => {
    for (const css of Object.values(sheets)) expect(rules(css).filter((r) => r.nested)).toEqual([]);
  });

  it('moves and blinks nothing (Reduce flashing, docs/LOOK.md)', () => {
    for (const css of Object.values(sheets)) expect(css).not.toMatch(/@keyframes|\banimation\b|\btransition\b/);
  });

  it('brings three faces, each from a package whose licence is recorded', () => {
    const urls = [...sheet.matchAll(/url\('([^']+\.woff2)'\)/g)].map((m) => m[1]!);
    expect(urls).toHaveLength(3);
    const sources = readFileSync(new URL('docs/ASSET_SOURCES.md', root), 'utf8');
    for (const u of urls) {
      expect(existsSync(new URL(`packages/client/node_modules/${u}`, root)), u).toBe(true);
      expect(sources).toContain(u.includes('barlow-condensed') ? 'Barlow Condensed' : 'IBM Plex Mono');
    }
  });
});

describe("Match Setup's words (frontend/design/matchSetup.ts, setupTabs.ts)", () => {
  it('names whose map it is as the map has it, nobody when the map names nobody', () => {
    expect(creatorLine('Tile Trigger')).toBe('Map by Tile Trigger');
    expect(creatorLine('  Ana Mapper ')).toBe('Map by Ana Mapper');
    // (Whatever they call themselves, the game's own old name too: nobody's author line is rewritten.)
    expect(creatorLine('ChronoSplit')).toBe('Map by ChronoSplit');
    expect(creatorLine('  ')).toBe('');
    expect(creatorLine(undefined)).toBe('');
  });

  it("says the match's size in a word", () => {
    const say = (p: Partial<Parameters<typeof sizeWords>[0]>) => sizeWords({ team: false, coop: false, sizes: [], players: 0, ...p } as Parameters<typeof sizeWords>[0]);
    expect(say({ team: true, sizes: [8, 8], players: 16 })).toBe('8v8');
    expect(say({ team: true, sizes: [4, 4, 4, 4], players: 16 })).toBe('4v4v4v4');
    expect(say({ team: true, sizes: [2, 2, 2, 2, 2, 2], players: 12 })).toBe('6 teams');
    expect(say({ players: 12 })).toBe('12 players');
    expect(say({ players: 1 })).toBe('1 player');
    expect(say({ coop: true, players: 4 })).toBe('Squad of 4');
    expect(say({ coop: true, players: 1 })).toBe('Solo');
  });
});
