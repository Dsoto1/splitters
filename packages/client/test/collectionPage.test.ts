import { readFileSync } from 'node:fs';
import { CORE_LOOKS, getLook } from '@tiletrigger/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CollectionOptions, CollectionPage } from '../src/frontend/design/collection.ts';
import type { Lock } from '../src/frontend/design/characterCard.ts';
import { CHARACTER_ART } from '../src/frontend/design/characterArt.generated.ts';
import { PAD } from '../src/inputMode.ts';
import { body, El, media, page, pageDom, win } from './pageDom.ts';

/**
 * Characters' page beyond its looks (design/collection.ts, characterList.ts, characterCard.ts, stage.ts): showing someone never makes them yours, whatever is
 * pressed in a hurry; what stands there is always the one shown last; the focus stays where it was.
 */

const BALAM = 'core.aztecjaguar';
const JUNO = 'core.crewpilot';
const QUARTZ = 'core.crystalalien';
const RIO = 'core.flamingo';
const ZIGGY = 'core.chimp';
const NINJA = 'core.chimp_ninja';
/** Two without a painting, for these tests (nearly everybody has one: theirs are taken away here, so that it stays so whoever is painted next). */
const ELDER = 'core.elder';
const GLADIATOR = 'core.gladiator';
for (const id of [ELDER, GLADIATOR]) delete (CHARACTER_ART as Record<string, unknown>)[id];
/** Four sections, the last one with a place kept for somebody unknown. */
const SECTIONS = [
  { id: 'historical', label: 'Historical', looks: [BALAM, GLADIATOR, ELDER], unknown: 0 },
  { id: 'animals', label: 'Animals', looks: [RIO, ZIGGY], unknown: 0 },
  { id: 'space', label: 'Space', looks: [QUARTZ], unknown: 0 },
  { id: 'chrono', label: 'Chrono Crew', looks: [JUNO], unknown: 1 },
].map((s) => ({ ...s, looks: s.looks.map((id) => ({ id, name: getLook(id).name })) }));

const none = () => undefined;
const settled = () => new Promise((r) => setTimeout(r));
const scene = { setLook: vi.fn(), setShot: vi.fn(), cover: vi.fn(), setLoadBar: vi.fn(), prefetch: vi.fn(), spin: vi.fn(), ready: () => Promise.resolve() };
const asked = { looked: vi.fn(), equip: vi.fn(), armory: vi.fn(), place: vi.fn() };
let make: typeof import('../src/frontend/design/collection.ts').collection;
let ui: CollectionPage | null = null;
let gone: AbortController | null = null;
/** The paintings asked for, each there once its test says so. */
let paintings: { src: string; there: () => void; missing: () => void }[] = [];
/** Every picture asked for, the ones fetched ahead too. */
let pictures: { src: string }[] = [];

pageDom();
vi.stubGlobal('innerWidth', 1600);
const kept = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
vi.stubGlobal('Image', class {
  src = '';
  constructor() {
    pictures.push(this);
  }
  decode(): Promise<void> {
    return new Promise((there, missing) => paintings.push({ src: this.src, there, missing }));
  }
});
/** Who asked whether an element is in view, to be told by a test. */
let sights: { of: El; tell: (seen: boolean) => void }[] = [];
vi.stubGlobal('IntersectionObserver', class {
  constructor(private readonly told: (es: { isIntersecting: boolean }[]) => void) {}
  observe(of: El): void {
    sights.push({ of, tell: (isIntersecting) => this.told([{ isIntersecting }]) });
  }
  disconnect(): void {}
});
/** Who asked for an element's size, to be told by a test that it is another. */
let sizes: { of: El; tell: () => void }[] = [];
vi.stubGlobal('ResizeObserver', class {
  constructor(private readonly told: () => void) {}
  observe(of: El): void {
    sizes.push({ of, tell: this.told });
  }
  disconnect(): void {}
});
page.getElementById = ((id: string) => body.querySelector(`#${id}`)) as never;

beforeAll(async () => {
  await (await import('../src/weaponTableLoader.ts')).loadWeaponTable();
  make = (await import('../src/frontend/design/collection.ts')).collection;
}, 60000);
afterAll(() => {
  page.getElementById = () => null;
});

const open = (more: Partial<CollectionOptions> = {}): CollectionPage => {
  ui?.leave();
  gone?.abort();
  gone = new AbortController();
  body.replaceChildren();
  page.activeElement = null;
  paintings = [];
  pictures = [];
  sights = [];
  sizes = [];
  const o = {
    home: none,
    back: { label: 'Home', tip: '', go: none },
    player: { name: 'Player', level: 1, picture: Promise.resolve(''), open: none },
    scene,
    portraits: { get: (look: string) => Promise.resolve(`portrait:${look}`), still: () => Promise.resolve(null), rest: none },
    sections: SECTIONS,
    yours: BALAM,
    shown: null,
    kept: { query: '', favsOnly: false },
    name: (id: string) => getLook(id).name,
    recent: [],
    lock: () => null,
    open: () => true,
    match: { setup: { mode: 'core.deathmatch', stats: true, sizes: true }, map: null },
    gone: gone.signal,
    ...asked,
    ...more,
  };
  ui = make(o as unknown as CollectionOptions);
  body.append(ui.root as unknown as El);
  layOut();
  return ui;
};
/** The page as it lies in a window of 1600 × 900: two portraits a row at the left, who is shown beside them, the tabs above, a line under them. */
const layOut = (row = 2): void => {
  const lie = (e: El | undefined, left: number, top: number, width: number, height: number) => e && Object.assign(e, { spot: { left, top, width, height }, offsetTop: top - 300, offsetHeight: height });
  for (const b of all('button, input')) lie(b, -500, -500, 10, 10);
  let top = 300;
  for (const s of all('.char-sec')) {
    const own = s.querySelectorAll('.char-tile');
    own.forEach((t, i) => lie(t, 55 + (i % row) * 330, top + Math.floor(i / row) * 160, 320, 148));
    lie(s, 55, top, 650, Math.ceil(own.length / row) * 160);
    top += Math.ceil(own.length / row) * 160;
  }
  lie(one('.char-grid'), 55, 300, 650, 2000);
  Object.assign(one('.char-grid'), { clientHeight: 2000, scrollHeight: 2000 });
  lie(one('#char-tab-armory'), 219, 240, 100, 40);
  lie(one('#char-eras'), 55, 2310, 100, 40);
  lie(all('.c-acts button')[0], 783, 650, 180, 51);
};
const all = (s: string): El[] => body.querySelectorAll(s);
const one = (s: string): El => {
  const e = body.querySelector(s);
  if (!e) throw new Error(`nothing here is ${s}`);
  return e;
};
const says = (s: string): string => one(s).textContent;
const tile = (look: string): El => all('.char-tile').find((t) => t.dataset.look === look)!;
/** What a browser sends when something is pressed: by mouse or finger (once, or the second time in a row), by Enter or a controller's A. */
const press = (e: El, by: 'pointer' | 'key' = 'pointer') => e.dispatch('click', { detail: by === 'key' ? 0 : 1, stopPropagation: none, preventDefault: none });
const enter = (more: Partial<KeyboardEvent> = {}): boolean => ui!.key({ key: 'Enter', repeat: false, target: body, preventDefault: none, ...more } as unknown as KeyboardEvent);
const lit = (): (string | undefined)[] => all('.previewing').map((t) => t.dataset.look);

beforeEach(() => {
  for (const f of [...Object.values(asked), scene.setLook, scene.prefetch, scene.spin]) f.mockClear();
  kept.clear();
  open();
});

describe('showing someone and playing as them', () => {
  it('are two things: only EQUIP, a double-click or a second Enter make them yours', () => {
    press(tile(JUNO));
    press(tile(JUNO));
    expect(scene.setLook.mock.calls).toEqual([[JUNO]]);
    expect(asked.looked).toHaveBeenLastCalledWith(JUNO);
    expect(says('#char-name')).toBe('Juno Hartwell');
    expect(lit()).toEqual([JUNO]);
    expect(says('.c-plate')).toBe('Preview/Chrono Crew');
    expect(asked.equip).not.toHaveBeenCalled();

    press(one('#char-choose'));
    expect(asked.equip.mock.calls).toEqual([[JUNO]]);
    tile(QUARTZ).dispatch('dblclick');
    expect(asked.equip).toHaveBeenCalledTimes(1);
    press(tile(QUARTZ));
    press(tile(QUARTZ));
    tile(QUARTZ).dispatch('dblclick');
    expect(asked.equip).toHaveBeenLastCalledWith(QUARTZ);
    press(tile(RIO), 'key');
    expect(asked.equip).toHaveBeenCalledTimes(2);
    press(tile(RIO), 'key');
    expect(asked.equip).toHaveBeenLastCalledWith(RIO);
  });

  it('Enter off a button plays as the one picked here, and never by itself: not as the page opens, not held down', () => {
    expect(enter()).toBe(false);
    press(tile(JUNO));
    expect(enter({ repeat: true })).toBe(true);
    expect(enter({ target: tile(RIO) } as never)).toBe(false);
    expect(asked.equip).not.toHaveBeenCalled();
    expect(enter()).toBe(true);
    expect(asked.equip.mock.calls).toEqual([[JUNO]]);
  });

  it('a hurry through everyone, and through the variants of one of them, equips nobody', () => {
    for (const { looks } of [...SECTIONS, ...SECTIONS]) for (const l of looks) press(tile(l.id));
    press(tile(ZIGGY));
    for (const v of all('.char-variant')) press(one(`#${v.id}`));
    expect(asked.equip).not.toHaveBeenCalled();
    expect(scene.setLook.mock.calls.length).toBeGreaterThan(20);
  });

  it('somebody locked says how they open where EQUIP stands, in reach of the focus', () => {
    const lock = (id: string): Lock | null => (id === JUNO ? { how: 'Reach level 4', why: 'Reach level 4 to unlock Juno.' } : null);
    open({ lock });
    press(tile(JUNO));
    expect(says('.c-plate')).toBe('Locked/Chrono Crew');
    expect(says('#char-choose')).toBe('Locked: Reach level 4');
    expect(one('#char-choose').getAttribute('aria-disabled')).toBe('true');
    expect(one('#char-choose').disabled).toBe(false);
    expect(all('#char-choose-again')).toEqual([]);
    // (No painting on their tile: a dark shape, cut from the portrait.)
    expect(all('.art').map((p) => p.parentElement!.dataset.look)).toEqual([BALAM, RIO, ZIGGY, QUARTZ]);
    // Once open, the slim bar has the button too.
    press(tile(RIO));
    expect(says('#char-choose-again')).toBe('Equip Rio');
  });
});

describe('who is shown', () => {
  it('yours: their weapon, and the way to it in the Armory; no EQUIP', () => {
    expect(says('.c-plate')).toBe('Equipped/Historical');
    expect(all('.c-equip')).toEqual([]);
    expect(says('#char-weapon')).toBe('Signature weaponSpearArmory');
    press(one('#char-weapon'));
    expect(asked.armory).toHaveBeenLastCalledWith('core.spear');
    press(one('#char-tab-armory'));
    expect(asked.armory).toHaveBeenLastCalledWith();
  });

  it('you, in the header: painted, whoever is; everyone else as they always were, and so is somebody painted whose file does not come', async () => {
    const header = async (yours: string) => {
      open({ yours, player: { name: 'Player', level: 1, picture: Promise.resolve('the portrait'), open: none } });
      await settled();
      return one('.d-who img') as El & { src: string };
    };
    expect((await header(ELDER)).src).toBe('the portrait');
    const img = await header(BALAM);
    expect(img.src).toContain(CHARACTER_ART[BALAM]!.tile);
    img.dispatch('error');
    await settled();
    expect(img.src).toBe('the portrait');
  });

  it('leads to whom they belong with: Billy and Suzy FunFun', () => {
    const DOLLS = { id: 'toys', label: 'Toys', looks: ['core.rustydoll', 'core.tatterdoll'].map((id) => ({ id, name: getLook(id).name })), unknown: 0 };
    open({ sections: [...SECTIONS, DOLLS] });
    expect(one('#char-kin').hidden).toBe(true);
    press(tile('core.rustydoll'));
    expect(says('#char-kin')).toBe('FunFun DollsSuzy');
    press(one('#char-kin-core-tatterdoll'));
    expect(lit()).toEqual(['core.tatterdoll']);
    expect(says('#char-kin')).toBe('FunFun DollsBilly');
    expect(asked.equip).not.toHaveBeenCalled();
  });

  it('a variant: its own name and words, the tile of its base lit, and the focus still on what was pressed', () => {
    press(tile(ZIGGY));
    expect(all('.char-variant')).toHaveLength(CORE_LOOKS.filter((l) => l.variantOf === ZIGGY).length + 1);
    const ninja = all('.char-variant').find((v) => v.dataset.look === NINJA)!;
    ninja.focus();
    press(ninja);
    expect(scene.setLook).toHaveBeenLastCalledWith(NINJA);
    expect(says('#char-name')).toBe('Ninja Ziggy');
    expect(says('#char-choose')).toBe('Equip Ninja Ziggy');
    expect(says('.c-plate')).toBe('Preview/Animals');
    expect(lit()).toEqual([ZIGGY]);
    expect(page.activeElement).toBe(one(`#${ninja.id}`));
    expect(page.activeElement!.dataset.look).toBe(NINJA);
    expect(page.activeElement!.getAttribute('aria-pressed')).toBe('true');
    // Somebody without any has none, and the focus in the list stays there.
    tile(JUNO).focus();
    press(tile(JUNO));
    expect(one('.c-variants').hidden).toBe(true);
    expect(page.activeElement).toBe(tile(JUNO));
  });

  it('in a window of another size the list stays at the one shown, or else at who stood first in it', () => {
    const list = one('.char-grid');
    // (As in a browser: never over its top, and not at all while it isn't laid out.)
    let down = 0;
    Object.defineProperty(list, 'scrollTop', { get: () => (list.clientWidth ? down : 0), set: (to: number) => list.clientWidth && (down = Math.max(0, to)) });
    const scrolled = (to: number) => {
      list.scrollTop = to;
      list.dispatch('scroll');
    };
    const turned = (row: number, clientWidth: number, clientHeight: number) => {
      layOut(row);
      Object.assign(list, { clientWidth, clientHeight });
      sizes.find((x) => x.of === list)!.tell();
      return list.scrollTop;
    };
    // Two to a row, two rows in view; Balam is shown.
    turned(2, 650, 320);
    scrolled(320);
    // One to a row (a narrow window): Rio, who stood first, still does (with 4 px over them for the focus ring).
    expect(turned(1, 320, 320)).toBe(tile(RIO).offsetTop - 4);
    expect(tile(RIO).offsetTop).toBe(480);
    // Ziggy shown, in the second row in view: there again with two to a row, whatever stands over it now.
    press(tile(ZIGGY));
    scrolled(480);
    expect(turned(2, 650, 320)).toBe(tile(ZIGGY).offsetTop - 160);
    // The menu away for a match, and back: as it was, in a browser that forgets where a hidden list stood too.
    for (const t of all('.char-tile')) Object.assign(t, { offsetTop: 0, offsetHeight: 0 });
    Object.assign(list, { clientWidth: 0, clientHeight: 0 });
    sizes.find((x) => x.of === list)!.tell();
    down = 0;
    expect(turned(2, 650, 320)).toBe(160);
    // A phone turned on its side is lower: whole in view all the same.
    expect(turned(1, 320, 200)).toBe(tile(ZIGGY).offsetTop + 148 + 4 - 200);
    // Juno searched for, the search cleared again: the list is at its top, and stays there.
    const frames: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => frames.push(f));
    const searched = (words: string) => {
      one('#char-search').value = words;
      one('#char-search').dispatch('input');
    };
    searched('juno');
    tile(JUNO).offsetTop = 4;
    for (const f of frames.splice(0)) f();
    searched('');
    layOut(1);
    Object.assign(list, { clientHeight: 200 });
    for (const f of frames.splice(0)) f();
    vi.stubGlobal('requestAnimationFrame', none);
    expect(turned(2, 650, 320)).toBe(0);
  });

  it('on a phone the list shows down to the slim bar: who is pressed comes whole over it, and so does yours as the page opens', () => {
    // The list begins 500 down in a window of 900 and runs on under its edge, where the page keeps 64 free for the bar (collection.css): 336 of it show, two rows.
    const phone = (more: Partial<CollectionOptions> = {}, high = 900, free = '64px', listed = 480): El => {
      vi.stubGlobal('innerHeight', high);
      vi.stubGlobal('getComputedStyle', () => ({ scrollPaddingBottom: free }));
      const frames: (() => void)[] = [];
      vi.stubGlobal('requestAnimationFrame', (f: () => void) => frames.push(f));
      open(more);
      const list = one('.char-grid');
      Object.assign(list, { scrollTop: 0, clientHeight: listed, spot: { ...list.spot, top: 500, height: listed } });
      for (const f of frames.splice(0)) f();
      return list;
    };
    Object.assign(media, { matches: true }); // (Reduced motion: it is there at once.)
    const list = phone();
    expect(list.scrollTop).toBe(0);
    press(tile('core.elder'));
    expect(list.scrollTop).toBe(0);
    press(tile(RIO));
    expect(tile(RIO).offsetTop).toBe(320);
    expect(list.scrollTop).toBe(320 + 148 + 4 - 336);
    // Two quick taps on one place, the list moving in between: the second shows whoever stands there now, and nobody plays as them.
    press(tile(QUARTZ));
    tile(QUARTZ).dispatch('dblclick');
    expect(asked.equip).not.toHaveBeenCalled();
    // Yours, in the third row and in the fifth; in a window with no room for a row at all, from the list's top on.
    expect(phone({ yours: RIO }).scrollTop).toBe(320 + 148 + 4 - 336);
    expect(phone({ yours: JUNO }).scrollTop).toBe(640 + 148 + 4 - 336);
    expect(phone({ yours: JUNO }, 560).scrollTop).toBe(640 - 4);
    // Where the whole list shows, a click never moves it: a mouse may click twice on a portrait that is half cut.
    const desk = phone({}, 900, 'auto', 300);
    press(tile(RIO));
    expect(desk.scrollTop).toBe(0);
    Object.assign(media, { matches: false });
    vi.stubGlobal('innerHeight', 900);
    vi.stubGlobal('getComputedStyle', () => ({ scrollPaddingBottom: 'auto' }));
    vi.stubGlobal('requestAnimationFrame', none);
  });

  it('the sheet behind the "i" of a look nobody painted stands where the words do, whole in a narrow window and clear of a notch', () => {
    // (Every dialog has a least width from the editor's style sheet: told less, it would run out of the window by the rest.)
    ui!.tell(ELDER);
    const least = /^dialog \{[^}]*min-width: min\((\d+)px, (\d+)vw\)/m.exec(readFileSync(new URL('../src/editor/editor.css', import.meta.url), 'utf8'))!;
    for (const [wide, notch, words, at] of [
      [1600, 0, { left: 783, width: 435 }, 783],
      [1000, 0, { left: 500, width: 260 }, 500],
      [800, 0, { left: 414, width: 240 }, 366],
      [780, 0, { left: 388, width: 236 }, 346],
      [844, 47, { left: 414, width: 236 }, 377],
      [390, 0, { left: 14, width: 362 }, 14],
      [320, 0, { left: 14, width: 292 }, 14],
    ] as const) {
      vi.stubGlobal('innerWidth', wide);
      one('#char-info').spot = { ...words, top: 205, height: 150 };
      press(one('#char-more'));
      const { left, width } = (one('#char-about') as unknown as { style: Record<string, string> }).style;
      const told = Number.parseFloat(width!);
      const sum = left!.replaceAll('100vw', String(wide)).replaceAll('env(safe-area-inset-right)', String(notch)).replaceAll('px', '').replace(/\b(max|min)\(/g, 'Math.$1(');
      expect((new Function(`return ${sum}`) as () => number)(), `${wide} wide`).toBe(at);
      expect(told, `${wide} wide`).toBeGreaterThanOrEqual(Math.max(words.width, Math.min(Number(least[1]), (wide * Number(least[2])) / 100)));
      expect(at + told, `${wide} wide`).toBeLessThanOrEqual(wide - Math.max(14, notch));
      press(one('#char-about-close'));
    }
    vi.stubGlobal('innerWidth', 1600);
  });

  it('a painted look has their own whole painting in it, asked for only as it opens; one nobody painted has the sheet as it was', () => {
    const told = () => ({ art: body.querySelector('#char-painting') as unknown as HTMLImageElement | null, wide: one('#char-about').classList.contains('c-painted'), stats: all('#char-about .c-stat').length });
    const sees = (look: string) => {
      ui!.tell(look);
      expect(body.querySelector('#char-painting'), `${look}: nothing of it before the info opens`).toBeNull();
      press(one('#char-more'));
      return told();
    };
    // (A variant's is its own, not its base's.)
    for (const look of [BALAM, ZIGGY, NINJA]) {
      const { art, wide, stats } = sees(look);
      expect([art?.src, art?.alt, wide], look).toEqual([`/art/characters/${CHARACTER_ART[look]!.backdrop}`, `${getLook(look).name}, painted`, true]);
      expect(CHARACTER_ART[look]!.backdrop.startsWith(`${look}.webp`)).toBe(true);
      expect(stats, look).toBeGreaterThan(3);
      press(one('#char-about-close'));
    }
    const plain = sees(ELDER);
    expect([plain.art, plain.wide, plain.stats > 3]).toEqual([null, false, true]);
    expect(one('#char-about').classList.contains('d-sheet')).toBe(true);
    press(one('#char-about-close'));
    // It didn't come: the sheet as it is without one, everything else still told.
    sees(BALAM);
    one('#char-painting').dispatch('error');
    const without = told();
    expect([without.art, without.wide, without.stats > 3, !!(one('#char-about').style as Record<string, string>).left]).toEqual([null, false, true, true]);
    press(one('#char-about-close'));
  });

  it('the sheet names the key that throws a grenade, and a touch screen, which has none, leaves it out', () => {
    press(one('#char-more'));
    const key = one('.c-kit').querySelector('.c-keys');
    expect(key?.textContent).toMatch(/^ \(\S+\)$/);
    expect(readFileSync(new URL('../src/frontend/design/collection.css', import.meta.url), 'utf8')).toMatch(/^html\.touch #menu \.tt-design \.c-keys \{ display: none; \}$/m);
    press(one('#char-about-close'));
  });

  it('a row of variants wider than its place fades at the end where more of them are, and has the one shown in view', () => {
    press(tile(ZIGGY));
    const row = one('.c-variants');
    const chips = all('.char-variant');
    const place = { top: 280, height: 50 };
    /** As a phone on its side has it: the words end at 636, the row 27 px further on, the chips 70 px wide. */
    const laid = () => chips.forEach((c, i) => (c.spot = { ...place, left: 403 + i * 74 - row.scrollLeft, width: 70 }));
    const turned = () => {
      laid();
      win.dispatchEvent(new Event('resize'));
      return ['before', 'after'].filter((c) => row.classList.contains(c));
    };
    const slid = (px: number) => {
      row.scrollLeft = px;
      row.dispatch('scroll');
      return ['before', 'after'].filter((c) => row.classList.contains(c));
    };
    expect(turned()).toEqual([]);
    Object.assign(row, { spot: { ...place, left: 400, width: 263 }, clientWidth: 263, scrollWidth: 30 + chips.length * 74 });
    expect(turned()).toEqual(['after']);
    expect(slid(200)).toEqual(['before', 'after']);
    expect(slid(row.scrollWidth - 263)).toEqual(['before']);
    // The one shown stands whole before the fade: the sixth from out of sight, the fourth from under the fade alone.
    for (const [n, from] of [[5, 0], [3, 40]] as const) {
      slid(from);
      chips.forEach((c, i) => c.classList.toggle('on', i === n));
      expect(turned()).toEqual(['before', 'after']);
      expect(403 + n * 74 - row.scrollLeft + 70).toBe(636);
    }
    // And so does the one the Tab key or a controller has gone to: the seventh from under the fade, the second from beyond the row's left end.
    for (const [n, from, left] of [[6, 180, 636 - 70], [1, 200, 413]] as const) {
      slid(from);
      laid();
      row.dispatch('focusin', { target: chips[n] });
      expect(403 + n * 74 - row.scrollLeft).toBe(left);
    }
  });

  it('has the painting of the one shown last, however the paintings come in', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
    try {
      const behind = () => String(one('.c-paint').style.backgroundImage ?? '');
      for (const look of [JUNO, QUARTZ, ELDER, RIO]) press(tile(look));
      expect(behind()).toBe('');
      expect(paintings).toHaveLength(4); // (Balam's too, from the page's opening; the elder has none.)
      for (const p of paintings.reverse()) {
        p.there();
        // (Time enough for the rest between two paintings to be over.)
        for (const ms of [0, 1000]) {
          await vi.advanceTimersByTimeAsync(ms);
          expect(behind()).toBe(`url("/art/characters/${CHARACTER_ART[RIO]!.backdrop}")`);
        }
      }
      // On to somebody without one: nothing of Rio stays behind them, not for a moment.
      press(tile(ELDER));
      expect(behind()).toBe('');
      expect(one('.c-stage').classList.contains('painted')).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
  it('every variant has a painting of its own behind it, at a place of its own; its base stands lit in the list and lends it no picture', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
    try {
      press(tile(ZIGGY));
      const family = all('.char-variant').map((v) => v.dataset.look!);
      expect(family).toHaveLength(11);
      expect(family[0]).toBe(ZIGGY);
      const paint = one('.c-paint').style as unknown as Record<string, string>;
      const seen: string[] = [];
      for (const look of family) {
        if (look !== ZIGGY) press(all('.char-variant').find((v) => v.dataset.look === look)!);
        expect(paint.backgroundImage).toBe('');
        paintings.at(-1)!.there();
        await vi.advanceTimersByTimeAsync(1000);
        const art = CHARACTER_ART[look]!;
        // (How large and where in a window, and on a phone on its side and upright.)
        expect([paint.backgroundImage, ...['--c-w', '--c-r', '--c-cut-top', '--c-low', '--c-phone'].map((v) => paint[v])], look).toEqual([`url("/art/characters/${art.backdrop}")`, ...art.at.map(String), art.side, art.phone]);
        expect(lit()).toEqual([ZIGGY]);
        seen.push(art.backdrop, `${art.at} ${art.side} ${art.phone}`);
      }
      expect(new Set(seen).size).toBe(22);
    } finally {
      vi.useRealTimers();
    }
  });
  it('a variant the pointer or the focus rests on is fetched ahead, painting and figure; going over them fetches nothing', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      press(tile(ZIGGY));
      const chip = (look: string) => all('.char-variant').find((v) => v.dataset.look === look)!;
      const ahead = () => pictures.filter((p) => !paintings.some((q) => q.src === p.src)).map((p) => p.src);
      scene.prefetch.mockClear();
      for (const look of ['core.chimp_disco', 'core.chimp_roman', NINJA]) chip(look).dispatch('pointerenter');
      expect(ahead()).toEqual([]);
      vi.advanceTimersByTime(200);
      expect(ahead()).toEqual([`/art/characters/${CHARACTER_ART[NINJA]!.backdrop}`]);
      expect(scene.prefetch.mock.calls).toEqual([[NINJA, []]]);
      // The one that is shown has its files; one that was left again needs none.
      chip(ZIGGY).dispatch('focus');
      vi.advanceTimersByTime(200);
      chip('core.chimp_roman').dispatch('pointerenter');
      chip('core.chimp_roman').dispatch('pointerleave');
      vi.advanceTimersByTime(200);
      expect(scene.prefetch).toHaveBeenCalledTimes(1);
      chip('core.chimp_disco').dispatch('focus');
      vi.advanceTimersByTime(200);
      expect(ahead().at(-1)).toContain(CHARACTER_ART['core.chimp_disco']!.backdrop);
    } finally {
      vi.useRealTimers();
    }
  });
  it('a painting that does not come leaves the close-up that somebody without one has, for whoever is shown by then', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
    try {
      const still = vi.fn(() => Promise.resolve(null));
      open({ portraits: { get: (look: string) => Promise.resolve(`portrait:${look}`), still, rest: none } as never });
      press(tile(RIO));
      press(tile(ZIGGY));
      const [rio, ziggy] = paintings.slice(-2);
      rio!.missing();
      await vi.advanceTimersByTimeAsync(1000);
      expect(still).not.toHaveBeenCalled();
      expect(one('.c-stage').classList.contains('painted')).toBe(true);
      ziggy!.missing();
      await vi.advanceTimersByTimeAsync(1000);
      expect(still.mock.calls.map((c) => (c as unknown[])[0])).toEqual([ZIGGY]);
      expect(one('.c-stage').classList.contains('painted')).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
  it('goes from painting to painting without a flicker, however fast: the next one 0.4 s after the last at the soonest', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
    try {
      const behind = () => one('.c-paint').style.backgroundImage;
      const came: number[] = [];
      // (Ten changes in a second, for three; each painting is there the moment it is asked for.)
      for (let t = 0; t < 3000; t += 10) {
        if (t % 100 === 0) {
          press(tile(t % 200 ? JUNO : RIO));
          expect(behind()).toBe('');
          paintings.at(-1)!.there();
        }
        const dark = !behind();
        await vi.advanceTimersByTimeAsync(t % 100 === 0 ? 0 : 10);
        if (dark && behind()) came.push(performance.now());
      }
      expect(came.length).toBeGreaterThan(3);
      expect(Math.min(...came.slice(1).map((t, i) => t - came[i]!))).toBeGreaterThanOrEqual(400);
    } finally {
      vi.useRealTimers();
    }
  });
  it('a tile whose picture fails asks for it again without a new visit: the square of the painting first, then the portrait', async () => {
    const frames: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => frames.push(f));
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    const said = vi.spyOn(console, 'warn').mockImplementation(none);
    try {
      open();
      const pic = tile(BALAM).querySelector('.c-pic')!;
      const img = pic.querySelector('img')! as unknown as HTMLImageElement;
      const asked: string[] = [];
      let line = false;
      img.decode = () => (asked.push(img.src.replace(/^.*\//, '').replace(/\?.*$/, '')), line ? Promise.resolve() : Promise.reject(new Error('no line')));
      for (const f of frames.splice(0)) f();
      await vi.advanceTimersByTimeAsync(0);
      const once = [`${BALAM}.tile.webp`, `portrait:${BALAM}`];
      expect(asked).toEqual(once);
      // The list doesn't wait for it.
      expect(one('.char-grid').getAttribute('aria-busy')).toBeNull();
      await vi.advanceTimersByTimeAsync(1500);
      expect(asked).toEqual([...once, ...once]);
      line = true;
      await vi.advanceTimersByTimeAsync(5000);
      expect(asked).toEqual([...once, ...once, once[0]]);
      expect(pic.classList.contains('art')).toBe(true);
      // There: nothing more is asked for. And nothing is for a list that is gone.
      await vi.advanceTimersByTimeAsync(200_000);
      expect(asked).toHaveLength(5);
      open();
      const other = tile(BALAM).querySelector('img')! as unknown as HTMLImageElement;
      let tries = 0;
      other.decode = () => (tries++, Promise.reject(new Error('no line')));
      for (const f of frames.splice(0)) f();
      await vi.advanceTimersByTimeAsync(0);
      ui!.leave();
      await vi.advanceTimersByTimeAsync(200_000);
      expect(tries).toBe(2);
    } finally {
      said.mockRestore();
      vi.useRealTimers();
      vi.stubGlobal('requestAnimationFrame', none);
    }
  });
  it('comes before the portraits out of view: those wait for it, however long the list', async () => {
    const frames: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => frames.push(f));
    try {
      open();
      // (A window that shows the first section and nobody else.)
      one('.char-grid').clientHeight = 300;
      for (const f of frames.splice(0)) f();
      const there = () => all('.char-tile').filter((t) => (t.querySelector('img') as unknown as HTMLImageElement).src).map((t) => t.dataset.look);
      await settled();
      expect(there()).toEqual(SECTIONS[0]!.looks.map((l) => l.id));
      paintings[0]!.there();
      await settled();
      expect(there()).toEqual(SECTIONS.flatMap((s) => s.looks.map((l) => l.id)));
    } finally {
      vi.stubGlobal('requestAnimationFrame', none);
    }
  });
});

describe('the portraits further down the list', () => {
  it('are asked for as one comes near them, and where the next section begins; each once', async () => {
    const frames: ((now: number) => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (f: (now: number) => void) => frames.push(f));
    try {
      open();
      const grid = one('.char-grid');
      const tiles = all('.char-tile');
      expect(tiles.length).toBeGreaterThan(5);
      // (One to a row, each as high as the list: in view one, and two more either way are near.)
      grid.clientHeight = 300;
      tiles.forEach((t, i) => Object.assign(t, { offsetTop: i * 300 + 10, offsetHeight: 280 }));
      grid.scrollHeight = tiles.length * 300;
      tiles.forEach((t, i) => {
        const box = t.closest('.char-sec')!;
        if (box !== tiles[i - 1]?.closest('.char-sec')) box.offsetTop = i * 300;
      });
      const asked: string[] = [];
      for (const t of tiles) {
        const img = t.querySelector('img')! as unknown as HTMLImageElement;
        img.decode = () => (asked.push(t.dataset.look!), Promise.resolve());
      }
      const looks = tiles.map((t) => t.dataset.look!);
      for (const f of frames.splice(0)) f(0);
      await settled();
      expect(asked).toEqual(looks.slice(0, 1));
      paintings[0]!.there();
      await settled();
      // (And who begins the next section and the last one, where Q or E would go.)
      const by = (...at: number[]) => at.map((i) => looks[i]!).sort();
      expect([...asked].sort()).toEqual(by(0, 1, 2, 3, 6));
      // Nothing twice.
      grid.dispatch('scroll');
      await settled();
      expect(asked).toHaveLength(5);
      grid.scrollTop = 600;
      grid.dispatch('scroll');
      await settled();
      expect([...asked].sort()).toEqual(by(0, 1, 2, 3, 4, 6));
      // And nothing for a list that is gone.
      ui!.leave();
      grid.scrollTop = (tiles.length - 1) * 300;
      grid.dispatch('scroll');
      await settled();
      expect(asked).toHaveLength(6);
    } finally {
      vi.stubGlobal('requestAnimationFrame', none);
    }
  });
});

describe('the stage', () => {
  it('has nothing drawn while a phone shows another part of the page', async () => {
    await settled();
    const { tell } = sights.find((s) => s.of === one('.c-view'))!;
    for (const seen of [true, false, true]) tell(seen);
    // (Out of sight because the page has gone: the next page's scene is not to rest.)
    ui!.leave();
    tell(false);
    expect(scene.cover.mock.calls).toEqual([[false], [true], [false]]);
  });

  it('a figure that can not be had is said in its place, with another try; there after all, nothing is said', () => {
    const its = Object.assign(scene, { again: vi.fn(), missing: false, onMissing: null as (() => void) | null });
    const tell = (missing: boolean) => (Object.assign(its, { missing }), its.onMissing!());
    try {
      open();
      expect(one('.c-failed').hidden).toBe(true);
      press(tile(RIO));
      tell(true);
      expect(one('.c-failed').hidden).toBe(false);
      expect(says('.c-failed')).toMatch(/^The 3D figure did not load/);
      press(one('#char-again'));
      expect(its.again.mock.calls).toEqual([[RIO]]);
      tell(false);
      expect(one('.c-failed').hidden).toBe(true);
      // Opened while it is missing: said at once. The page gone, nobody is told; and the one before never takes it from the next.
      its.missing = true;
      const before = ui!;
      gone = null;
      ui = null;
      open();
      expect(one('.c-failed').hidden).toBe(false);
      before.leave();
      expect(its.onMissing).not.toBeNull();
      ui!.leave();
      expect(its.onMissing).toBeNull();
    } finally {
      its.missing = false;
    }
  });
});

describe('the list', () => {
  const names = () => all('.char-tile').filter((t) => !t.closest('[hidden]')).map((t) => t.dataset.look);

  it('a star keeps a favourite, and however fast it is pressed neither shows nor plays as them', () => {
    const star = tile(JUNO).querySelector('.char-fav')!;
    const stops = vi.fn();
    for (const type of ['pointerdown', 'click', 'pointerdown', 'click', 'dblclick', 'click']) star.dispatch(type, { detail: 1, stopPropagation: stops, preventDefault: none });
    expect(stops).toHaveBeenCalledTimes(6);
    expect(JSON.parse(kept.get('tiletrigger.charFavs')!)).toEqual([JUNO]);
    expect(star.getAttribute('aria-pressed')).toBe('true');
    expect(scene.setLook).not.toHaveBeenCalled();
    // The one shown has its own under the list.
    expect(says('#char-fav-shown')).toBe('Set favourite');
    press(tile(JUNO));
    expect(says('#char-fav-shown')).toBe('Favourite');
    // (What another tab has kept meanwhile stays.)
    kept.set('tiletrigger.charFavs', JSON.stringify([JUNO, RIO]));
    press(one('#char-fav-shown'));
    expect(JSON.parse(kept.get('tiletrigger.charFavs')!)).toEqual([RIO]);
  });

  it('a star is set and goes again in a browser that keeps nothing', () => {
    const shut = () => {
      throw new Error('no storage here');
    };
    const there = localStorage;
    vi.stubGlobal('localStorage', { getItem: shut, setItem: shut });
    try {
      open();
      const star = tile(JUNO).querySelector('.char-fav')!;
      const flip = () => star.dispatch('click', { stopPropagation: none, preventDefault: none });
      const on = [1, 2, 3].map(() => (flip(), star.getAttribute('aria-pressed')));
      expect(on).toEqual(['true', 'false', 'true']);
    } finally {
      vi.stubGlobal('localStorage', there);
    }
  });

  it('search and Favourites only leave who fits, say how many, and are still there on the way back', () => {
    kept.set('tiletrigger.charFavs', JSON.stringify([RIO, JUNO]));
    const words = { query: '', favsOnly: false };
    open({ kept: words });
    expect(says('#char-count')).toBe('7 shown');
    expect(one('#char-search').hidden).toBe(true);
    press(one('#char-find'));
    expect(page.activeElement).toBe(one('#char-search'));
    one('#char-search').value = 'NIGHT';
    one('#char-search').dispatch('input');
    expect(names()).toEqual([BALAM]);
    expect(says('#char-count')).toBe('1 shown');
    expect(one('.char-unknown').hidden).toBe(true);
    one('#char-search').value = '';
    one('#char-search').dispatch('input');
    press(one('#char-favs-only'));
    expect(names()).toEqual([RIO, JUNO]);
    expect(words).toEqual({ query: '', favsOnly: true });
    open({ kept: words });
    expect(names()).toEqual([RIO, JUNO]);
    one('#char-search').value = 'balam';
    one('#char-search').dispatch('input');
    expect(names()).toEqual([]);
    expect(says('.char-empty')).toBe('No characters match "balam" among your favourites.');
  });

  it('says how many of a section are open, lists only those, and shows a favourite by chance without making them yours', () => {
    kept.set('tiletrigger.charFavs', JSON.stringify([RIO, ZIGGY]));
    const visit = { query: '', favsOnly: false };
    const lock = (id: string) => (id === ZIGGY ? { how: 'Reach level 4', why: 'Reach level 4 to unlock them.' } : null);
    open({ lock, kept: visit });
    expect(all('.char-sec-head').map((h) => h.textContent)).toEqual(['Historical3/3', 'Animals1/2', 'Space1/1', 'Chrono Crew1/1']);
    press(one('#char-open-only'));
    expect(all('.char-tile').filter((t) => !t.hidden).map((t) => t.dataset.look)).toEqual([BALAM, GLADIATOR, ELDER, RIO, QUARTZ, JUNO]);
    expect(says('#char-count')).toBe('6 shown');
    press(one('#char-open-only'));
    // (Ziggy is starred too, but locked; the one shown already is all there is the second time.)
    for (let i = 0; i < 3; i++) press(one('#char-random-fav'));
    expect(lit()).toEqual([RIO]);
    expect(asked.equip).not.toHaveBeenCalled();
    expect(body.querySelector('#char-no-favourite')).toBeNull();
    kept.set('tiletrigger.charFavs', JSON.stringify([ZIGGY]));
    open({ lock });
    press(one('#char-random-fav'));
    expect(says('#char-no-favourite')).toContain('all still locked');
    expect(lit()).toEqual([BALAM]);
    kept.delete('tiletrigger.charFavs');
    open();
    press(one('#char-random-fav'));
    expect(says('#char-no-favourite')).toContain('No favourites yet');
  });

  it('lists who was unlocked lately, newest first, and everyone in their section again after', () => {
    const lock = (id: string) => (id === ZIGGY ? { how: 'Reach level 4', why: '' } : null);
    // (A variant stands for its base; one locked again, after a fresh start, and one nobody knows are not listed.)
    open({ recent: [QUARTZ, ZIGGY, 'core.nosuch', BALAM], lock });
    const order = () => all('.char-tile').filter((t) => !t.hidden && !t.parentElement!.parentElement!.hidden).map((t) => t.dataset.look);
    const before = all('.char-tile').map((t) => t.dataset.look);
    press(one('#char-eras'));
    press(one('#char-section-recent'));
    expect(order()).toEqual([QUARTZ, BALAM]);
    expect([says('#char-eras'), says('#char-count')]).toEqual(['Recently unlocked', '2 shown']);
    press(one('#char-eras'));
    press(one('#char-section-animals'));
    expect(all('.char-tile').map((t) => t.dataset.look)).toEqual(before);
    expect(says('#char-eras')).toBe('Animals');
    // Searched, it is still that list: its name stands, and somebody not on it isn't said to be missing from the game.
    press(one('#char-eras'));
    press(one('#char-section-recent'));
    Object.assign(one('#char-search'), { value: 'flamingo' });
    one('#char-search').dispatch('input', {});
    expect([says('#char-eras'), says('.char-empty')]).toEqual(['Recently unlocked', 'No characters match "flamingo" among the recently unlocked.']);
    press(one('#char-favs-only'));
    expect(says('#char-eras')).toBe('Recently unlocked');
    press(one('#char-favs-only'));
    // Nobody known: it says so.
    open();
    press(one('#char-eras'));
    press(one('#char-section-recent'));
    expect(says('.char-empty')).toBe('Nobody yet: characters a match unlocks in this browser are listed here.');
    ui!.step(1);
    expect(order()).toHaveLength(7);
  });

  it("has a phone's stage make room while one types; whoever is pressed, it is back, and the keyboard goes", () => {
    const search = one('#char-search');
    const finding = () => ui!.root.classList.contains('c-finding');
    press(one('#char-find'));
    expect([page.activeElement === search, finding()]).toEqual([true, true]);
    search.value = 'rio';
    search.dispatch('input');
    press(tile(RIO));
    expect([page.activeElement === search, finding()]).toEqual([false, false]);
    expect(scene.setLook.mock.calls).toEqual([[RIO]]);
    // Enter: on to what was found, nobody shown or played as by it.
    press(one('#char-find'));
    expect(finding()).toBe(true);
    search.dispatch('keydown', { key: 'Enter', preventDefault: none });
    expect(page.activeElement).toBe(tile(RIO));
    expect(scene.setLook).toHaveBeenCalledTimes(1);
    expect(asked.equip).not.toHaveBeenCalled();
  });

  it('shuts a search left empty, but not before a press elsewhere has gone through', () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    try {
      const search = one('#char-search');
      press(one('#char-find'));
      const open = () => [!search.hidden, ui!.root.classList.contains('c-finding')];
      // (Back in it at once, one goes on.)
      search.blur();
      vi.advanceTimersByTime(100);
      search.focus();
      vi.advanceTimersByTime(300);
      expect(open()).toEqual([true, true]);
      search.blur();
      vi.advanceTimersByTime(100);
      expect(open()).toEqual([true, true]);
      vi.advanceTimersByTime(300);
      expect(open()).toEqual([false, false]);
      // With words in it, it stays.
      press(one('#char-find'));
      search.value = 'rio';
      search.blur();
      vi.advanceTimersByTime(300);
      expect(search.hidden).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('goes from section to section and round, the focus on its first one; the line under it says where', () => {
    expect(says('#char-eras')).toBe('All eras');
    const at: (string | undefined)[] = [];
    for (let i = 0; i < 4; i++) {
      ui!.step(1);
      at.push(`${says('#char-eras')}: ${page.activeElement!.dataset.look}`);
    }
    expect(at).toEqual([`Animals: ${RIO}`, `Space: ${QUARTZ}`, `Chrono Crew: ${JUNO}`, `Historical: ${BALAM}`]);
    ui!.step(-1);
    expect(says('#char-eras')).toBe('Chrono Crew');
    // The list of them all, for a mouse or a finger.
    press(one('#char-eras'));
    expect(says('#char-sections .on')).toBe('Chrono Crew1/1');
    press(one('#char-section-animals'));
    expect(all('#char-sections')).toEqual([]);
    expect(says('#char-eras')).toBe('Animals');
    expect(page.activeElement).toBe(tile(RIO));
    expect(scene.setLook).not.toHaveBeenCalled();
  });

  it('the Tab key stops in it once: at the one shown, then at the one last in focus', () => {
    const stops = () => all('.char-tile').filter((t) => t.tabIndex === 0).map((t) => t.dataset.look);
    expect(stops()).toEqual([BALAM]);
    open({ yours: QUARTZ });
    expect(stops()).toEqual([QUARTZ]);
    tile(RIO).focus();
    expect(stops()).toEqual([RIO]);
    one('#char-search').value = 'juno';
    one('#char-search').dispatch('input');
    expect(stops()).toEqual([JUNO]);
  });
});

describe('a controller', () => {
  const at = () => page.activeElement?.dataset.look ?? page.activeElement?.id;
  const go = (...buttons: number[]) => buttons.map((b) => (ui!.pad(b), at()));

  it('goes row by row in the card: from EQUIP up to the "i" beside the name, and back', () => {
    press(tile(JUNO));
    layOut();
    Object.assign(one('#char-more'), { spot: { left: 1300, top: 400, width: 44, height: 44 } });
    // (A tab stands straight over EQUIP, further up: the ring went there, past it.)
    Object.assign(one('#char-tab-armory'), { spot: { left: 820, top: 40, width: 100, height: 40 } });
    tile(JUNO).focus();
    expect(go(PAD.right, PAD.up, PAD.down)).toEqual(['char-choose', 'char-more', 'char-choose']);
  });

  it("walks the portraits, off a row's right end onto EQUIP and back, and over the list to the tabs", () => {
    press(tile(JUNO));
    layOut();
    expect(go(PAD.a)).toEqual([JUNO]);
    tile(BALAM).focus();
    expect(go(PAD.right, PAD.right)).toEqual(['core.gladiator', 'char-choose']);
    expect(go(PAD.left)).toEqual([JUNO]);
    expect(go(PAD.up, PAD.up, PAD.up, PAD.up, PAD.up)).toEqual([QUARTZ, RIO, 'core.elder', BALAM, 'char-tab-armory']);
    expect(asked.equip).not.toHaveBeenCalled();
  });

  it('goes on in Recently unlocked when the one shown is not among them, or nobody is', () => {
    // (Their tile, away with its section, measures nothing in a browser: it passed for one in view, and the ring's first step there failed.)
    for (const [recent, first] of [[[QUARTZ], QUARTZ], [[], 'char-tab-armory']] as const) {
      open({ recent });
      press(one('#char-eras'));
      press(one('#char-section-recent'));
      layOut();
      Object.assign(tile(BALAM), { offsetTop: 0, offsetHeight: 0 });
      Object.assign(one('#char-tab-armory'), { spot: { left: 55, top: 240, width: 100, height: 40 } });
      one('#char-eras').focus();
      expect(go(PAD.up)).toEqual([first]);
    }
  });

  it('turns them, goes from section to section, opens the list of them, stars; the page scrolls under the right stick', () => {
    layOut();
    go(PAD.rt, PAD.lt);
    expect(scene.spin.mock.calls.map(([, flick]) => Math.sign(flick as number))).toEqual([1, -1]);
    expect(go(PAD.rb, PAD.rb, PAD.lb)).toEqual([RIO, QUARTZ, RIO]);
    go(PAD.y);
    expect(JSON.parse(kept.get('tiletrigger.charFavs')!)).toEqual([RIO]);
    go(PAD.x);
    expect(one('#char-sections').open).toBe(true);
    // (B, Start and a press on what is in focus are every screen's.)
    expect([PAD.b, PAD.start, PAD.a].map((b) => ui!.pad(b))).toEqual([false, false, false]);
  });
});

it('the canvas goes back over the window and the bar is given up as the page goes', async () => {
  open();
  // (The engine makes its canvas the first thing the Tab key stops at: not here.)
  expect((one('.c-view') as unknown as HTMLElement).inert).toBe(true);
  Object.assign(one('.c-view'), { clientWidth: 985, clientHeight: 750 });
  await settled();
  expect(asked.place).toHaveBeenLastCalledWith(one('.c-view'));
  expect(scene.setShot).toHaveBeenLastCalledWith('stage', expect.any(Function));
  ui!.leave();
  expect(asked.place).toHaveBeenLastCalledWith(null);
  asked.place.mockClear();
  ui!.leave();
  expect(asked.place).not.toHaveBeenCalled();
});
