import { readFileSync } from 'node:fs';
import { CORE_LOOKS, emptyCareer, getLook, getWeapon, xpAtLevel, type Career, type WeaponDefinition } from '@tiletrigger/shared';
import { attachmentChoices, attachmentKey } from '@tiletrigger/shared/attachments';
import { thematicLoadout } from '@tiletrigger/shared/characterLoadouts';
import { gunPieceKey } from '@tiletrigger/shared/gunPieces';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArmoryOptions, ArmoryPage } from '../src/frontend/design/armoryPage.ts';
import type { Lock } from '../src/frontend/design/characterCard.ts';
import { WEAPON_PICTURES } from '../src/frontend/weaponPictureIndex.ts';
import { replaceMyOptics, resetOpticPrefsCache } from '../src/opticPrefs.ts';
import { PAD } from '../src/inputMode.ts';
import { body, El, media, page, pageDom } from './pageDom.ts';

/**
 * The Armory's page beyond its looks (design/armoryPage.ts, weaponStage.ts, weaponCard.ts, the Gunsmith in it): looking at a weapon and trying it are two
 * things, whatever is pressed in a hurry or held down; what stands on the stage is the one asked for or nothing; a sight or an attachment picked anywhere is
 * the one shown everywhere.
 */

const SPEAR = 'core.spear';
const RIFLE = 'core.rifle';
const SMG = 'core.micro_uzi';
const REVOLVER = 'core.revolver';
const BALAM = 'core.aztecjaguar';
/** Where the rifle's attachments are kept. */
const MUZZLE = attachmentKey(RIFLE, 'muzzle');

const none = () => undefined;
const settled = () => new Promise((r) => setTimeout(r));

/** The models asked for, each there (or not to be had) once its test says so. */
interface Asked {
  id: string;
  comes(): Promise<void>;
  fails(): Promise<void>;
  /** Once it came: is it to be seen, which way round, how far it reaches (m), how often was it freed and dressed. */
  node: { on: boolean; rotation: { y: number } };
  reach: number;
  freed: number;
  dressed: number;
  /** Whether everything fitted on it can be had (or will turn out to be). */
  whole: boolean | Promise<boolean>;
}
let models: Asked[] = [];
const soon = vi.fn();
const letGo = vi.fn();
vi.mock('../src/frontend/weaponModels.ts', () => ({
  SHOW_SIZE: 0.95,
  WeaponModels: class {
    soon = soon;
    letGo = letGo;
    progress = () => null;
    get(d: WeaponDefinition) {
      return new Promise((there) => {
        const a: Asked = {
          id: d.id,
          node: { on: false, rotation: { y: 0 } },
          reach: 0.475,
          freed: 0,
          dressed: 0,
          whole: true,
          async comes() {
            there({ id: d.id, tall: 0.3, facing: Math.PI / 2, reach: () => a.reach, node: { position: { set: none }, rotation: a.node.rotation, setEnabled: (on: boolean) => (a.node.on = on) }, dress: async () => (a.dressed++, a.whole), dressed: Promise.resolve(a.whole), free: () => void a.freed++ });
            await settled();
          },
          async fails() {
            there(null);
            await settled();
          },
        };
        models.push(a);
      });
    }
  },
}));

/** What the scene does before each picture it draws. */
const frames = new Set<() => void>();
const drawn = (pictures: number) => {
  for (let i = 0; i < pictures; i++) for (const f of frames) f();
};
const scene = {
  setShot: vi.fn(),
  cover: vi.fn(),
  hideHero: false,
  characters: { fetcher: null },
  /** Where the canvas is in the window. */
  canvas: { left: 0, top: 0, width: 985, height: 750 },
  scene: { onBeforeRenderObservable: { add: (f: () => void) => (frames.add(f), f), remove: (f: () => void) => frames.delete(f) }, getEngine: () => ({ getDeltaTime: () => 16, getRenderingCanvasClientRect: () => scene.canvas }) },
};
const asked = { play: vi.fn(), loadout: vi.fn(), say: vi.fn(), characters: vi.fn(), place: vi.fn() };
const audio = { unlock: vi.fn(), ensure: vi.fn(async () => undefined), play: vi.fn() };
let make: typeof import('../src/frontend/design/armoryPage.ts').armoryPage;
let sections: ReturnType<typeof import('../src/frontend/armoryData.ts').armorySections> = [];
let ui: ArmoryPage | null = null;
let gone: AbortController | null = null;

pageDom();
vi.stubGlobal('innerWidth', 1600);
const kept = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
/** Who watches an element (its size, whether it is in view), and whether they still do. */
let watching: { of: El; tell: (seen?: boolean) => void; ended: boolean }[] = [];
const watcher = class {
  private readonly own: { of: El; tell: (seen?: boolean) => void; ended: boolean }[] = [];
  constructor(private readonly told: (es: { isIntersecting: boolean }[]) => void) {}
  observe(of: El): void {
    const w = { of, tell: (seen = true) => this.told([{ isIntersecting: seen }]), ended: false };
    this.own.push(w);
    watching.push(w);
  }
  disconnect(): void {
    for (const w of this.own) w.ended = true;
  }
};
vi.stubGlobal('IntersectionObserver', watcher);
vi.stubGlobal('ResizeObserver', watcher);
page.getElementById = ((id: string) => body.querySelector(`#${id}`)) as never;
const screen: { fullscreenElement: unknown } = Object.assign(page, { fullscreenElement: null as unknown });

beforeAll(async () => {
  await (await import('../src/weaponTableLoader.ts')).loadWeaponTable();
  make = (await import('../src/frontend/design/armoryPage.ts')).armoryPage;
  sections = (await import('../src/frontend/armoryData.ts')).armorySections();
}, 60000);
afterAll(() => {
  page.getElementById = () => null;
});

const words = { query: '', favsOnly: false, shown: '' };
const open = (more: Partial<ArmoryOptions> = {}): ArmoryPage => {
  ui?.leave();
  gone?.abort();
  gone = new AbortController();
  body.replaceChildren();
  page.activeElement = null;
  models = [];
  watching = [];
  const o = {
    home: none,
    back: { label: 'Home', tip: '', go: none },
    player: { name: 'Player', level: 1, picture: Promise.resolve(''), open: none },
    scene,
    audio,
    yours: BALAM,
    crew: [BALAM, ...CORE_LOOKS.filter((l) => l.id !== BALAM).map((l) => l.id)].map((id) => ({ id, name: getLook(id).name })),
    shown: null,
    gunsmith: false,
    kept: Object.assign(words, { query: '', favsOnly: false, shown: '' }),
    lock: () => null,
    match: { setup: { mode: 'core.deathmatch', stats: true, sizes: true }, map: null },
    gone: gone.signal,
    ...asked,
    ...more,
  };
  ui = make(o as unknown as ArmoryOptions);
  body.append(ui.root as unknown as El);
  // (A page with a size: without one the menu counts as away.)
  Object.assign(one('.screen'), { clientWidth: 1600 });
  Object.assign(one('.c-view'), { clientWidth: 985, clientHeight: 750 });
  return ui;
};
const all = (s: string): El[] => body.querySelectorAll(s);
const one = (s: string): El => {
  const e = body.querySelector(s);
  if (!e) throw new Error(`nothing here is ${s}`);
  return e;
};
const says = (s: string): string => one(s).textContent;
const tile = (weapon: string): El => all('.char-tile').find((t) => t.dataset.weapon === weapon)!;
const press = (e: El, by: 'pointer' | 'key' = 'pointer') => e.dispatch('click', { detail: by === 'key' ? 0 : 1, stopPropagation: none, preventDefault: none });
const key = (k: string, more: Partial<KeyboardEvent> = {}): boolean => ui!.key({ key: k, repeat: false, target: body, preventDefault: none, ...more } as unknown as KeyboardEvent);
const lit = () => all('.previewing').map((t) => t.dataset.weapon);
const stands = () => one('.screen').dataset.shown;
const picks = () => JSON.parse(kept.get('tiletrigger.optics') ?? '{}') as Record<string, string>;
/** Another choice in one of the sheet's lists. */
const choose = (field: string, value: string) => {
  one(field).value = value;
  one(field).dispatch('change');
};
const slot = (id: string) => press(all('.gunsmith-slot').find((s) => s.dataset.slot === id)!);
const choice = (id: string) => press(all('.gunsmith-choice').find((s) => s.dataset.choice === id)!);

beforeEach(() => {
  for (const f of [...Object.values(asked), ...Object.values(audio), scene.setShot, scene.cover, soon]) f.mockClear();
  kept.clear();
  resetOpticPrefsCache();
  replaceMyOptics({}, true);
  open();
});

describe('looking at a weapon and trying it', () => {
  it('are two things: only TRY IT, a double-click or a second Enter go into the range', () => {
    press(tile(RIFLE));
    press(tile(RIFLE));
    expect(says('#armory-name')).toBe(getWeapon(RIFLE).displayName);
    expect(lit()).toEqual([RIFLE]);
    expect(asked.play).not.toHaveBeenCalled();
    press(one('#armory-try'));
    expect(asked.play.mock.calls).toEqual([[RIFLE]]);
    tile(SMG).dispatch('dblclick');
    expect(asked.play).toHaveBeenCalledTimes(1);
    press(tile(SMG));
    press(tile(SMG));
    tile(SMG).dispatch('dblclick');
    expect(asked.play).toHaveBeenLastCalledWith(SMG);
    press(tile(REVOLVER), 'key');
    expect(asked.play).toHaveBeenCalledTimes(2);
    press(tile(REVOLVER), 'key');
    expect(asked.play).toHaveBeenLastCalledWith(REVOLVER);
  });

  it('Enter never tries one by itself: not as the page opens, not held down since the screen before; after a pick it does', () => {
    expect(key('Enter')).toBe(false);
    expect(key('Enter', { repeat: true })).toBe(true);
    press(tile(RIFLE));
    expect(key('Enter', { repeat: true })).toBe(true);
    expect(asked.play).not.toHaveBeenCalled();
    expect(key('Enter')).toBe(true);
    expect(asked.play.mock.calls).toEqual([[RIFLE]]);
    // (One asked for from elsewhere, Characters' card or the range, counts as picked.)
    open({ shown: REVOLVER });
    key('Enter');
    expect(asked.play).toHaveBeenLastCalledWith(REVOLVER);
  });

  it('a hurry through every weapon tries none, and the last one is the one that comes', async () => {
    for (const { weapons } of sections) for (const d of weapons) press(tile(d.id));
    expect(asked.play).not.toHaveBeenCalled();
    const last = sections.at(-1)!.weapons.at(-1)!.id;
    expect(models.length).toBeGreaterThan(80);
    for (const m of [...models].reverse()) await m.comes();
    expect(models.filter((m) => m.node.on).map((m) => m.id)).toEqual([last]);
    expect(models.filter((m) => !m.freed).map((m) => m.id)).toEqual([last]);
    expect(stands()).toBe(last);
  });
});

describe('the list', () => {
  it('has every weapon of the wheel by its category, the one you start with ticked and shown', () => {
    expect(all('.char-sec').map((s) => s.dataset.section)).toEqual(sections.map((s) => s.id));
    expect(all('.char-tile').map((t) => t.dataset.weapon)).toEqual(sections.flatMap((s) => s.weapons.map((d) => d.id)));
    expect(says('#armory-count')).toBe(`${all('.char-tile').length} shown`);
    expect(all('.char-tile.on').map((t) => t.dataset.weapon)).toEqual([SPEAR]);
    expect(lit()).toEqual([SPEAR]);
    expect(says('.a-plate')).toBe('Equipped/Melee & gadgets');
    expect(says('#armory-info .c-bio')).toMatch(/^Signature weapon of Balam Nightclaw and \d+ more\.$/);
    press(tile(RIFLE));
    expect(says('.a-plate')).toBe('Preview/Rifles');
  });

  it('opens on the one asked for, else on the one shown last, and no other than there is', () => {
    open({ shown: RIFLE });
    expect(lit()).toEqual([RIFLE]);
    open({ kept: { query: '', favsOnly: false, shown: REVOLVER } });
    expect(lit()).toEqual([REVOLVER]);
    open({ shown: 'core.nosuch', kept: { query: '', favsOnly: false, shown: '' } });
    expect(lit()).toEqual([SPEAR]);
    // Somebody without a weapon of their own starts with the set's.
    const plain = CORE_LOOKS.find((l) => !thematicLoadout(l.id))!.id;
    open({ yours: plain, crew: [{ id: plain, name: 'You' }] });
    expect(says('.a-plate')).toMatch(/^Equipped\//);
    expect(says('#armory-info .c-bio')).not.toMatch(/Signature/);
  });

  it("looks for a name, never for a lock's words, and keeps the search for the way back", () => {
    const lock = (id: string): Lock | null => (id === RIFLE ? { how: 'Reach level 3', why: 'Reach level 3 to unlock it.' } : null);
    const visit = { query: '', favsOnly: false, shown: '' };
    open({ lock, kept: visit });
    const found = (q: string) => {
      one('#armory-search').value = q;
      one('#armory-search').dispatch('input');
      return all('.char-tile').filter((t) => !t.closest('[hidden]')).map((t) => t.dataset.weapon);
    };
    expect(tile(RIFLE).classList.contains('locked')).toBe(true);
    expect(tile(RIFLE).getAttribute('aria-label')).toContain('Reach level 3');
    expect(found('level')).toEqual([]);
    expect(says('.char-empty')).toBe('No weapons match "level".');
    expect(found('REVOLVER')).toContain(REVOLVER);
    expect(found('assault rifle')).toEqual([RIFLE]);
    open({ lock, kept: visit });
    expect(says('#armory-count')).toBe('1 shown');
    // One asked for from elsewhere stands in the list, whatever was looked for before.
    open({ shown: RIFLE, kept: visit });
    expect(says('#armory-count')).toBe('1 shown');
    open({ shown: REVOLVER, kept: visit });
    expect(visit.query).toBe('');
    expect(tile(REVOLVER).closest('[hidden]')).toBeNull();
  });

  it('keeps its favourites apart from the characters', () => {
    press(tile(RIFLE));
    press(one('#armory-fav-shown'));
    expect(JSON.parse(kept.get('tiletrigger.armoryFavs')!)).toEqual([RIFLE]);
    expect([...kept.keys()]).toEqual(['tiletrigger.armoryFavs']);
    press(one('#armory-favs-only'));
    expect(says('#armory-count')).toBe('1 shown');
  });
});

describe('a locked weapon', () => {
  const why = 'Reach level 3 to unlock the Assault Rifle.';
  beforeEach(() => {
    open({ lock: (id) => (id === RIFLE ? { how: 'Reach level 3', why } : null) });
    press(tile(RIFLE));
  });

  it('says how it opens where TRY IT stands, in reach of the focus, and goes nowhere', () => {
    expect(says('.a-plate')).toBe('Locked/Rifles');
    expect(says('#armory-try')).toBe('Locked: Reach level 3');
    expect(one('#armory-try').getAttribute('aria-disabled')).toBe('true');
    expect(one('#armory-try').disabled).toBe(false);
    press(one('#armory-try'));
    press(tile(RIFLE), 'key');
    key('Enter');
    expect(asked.play).not.toHaveBeenCalled();
    expect(asked.say.mock.calls).toEqual([[why], [why], [why]]);
    expect(all('#armory-try-again')).toEqual([]);
  });

  it('has no Gunsmith, but tells everything about itself', () => {
    expect(all('#armory-gunsmith')).toEqual([]);
    expect(key('g')).toBe(true);
    expect(one('#gunsmith').hidden).toBe(true);
    press(one('#armory-more'));
    expect(all('#armory-stats .stat-row').map((r) => r.dataset.stat)).toContain('damage');
  });

  it('is never the one you start with', () => {
    open({ lock: () => ({ how: 'Reach level 3', why }) });
    expect(lit()).toEqual([SPEAR]);
    expect(says('.a-plate')).toMatch(/^Equipped/);
    press(one('#armory-try'));
    expect(asked.play).toHaveBeenLastCalledWith(SPEAR);
  });
});

describe('the stage', () => {
  const picture = () => {
    const img = one('.a-still img') as unknown as HTMLImageElement;
    return img.hidden ? '' : img.src;
  };

  it("has the weapon's picture until its model stands there, and says which one does", async () => {
    await settled();
    expect(stands()).toBeUndefined();
    expect(picture()).toMatch(/weapon-pictures\/.*spear/);
    await models[0]!.comes();
    expect(stands()).toBe(SPEAR);
    expect(models[0]!.node.on).toBe(true);
    expect(picture()).toBe('');
    // The next one: the one before goes at once, not when its follower is there.
    press(tile(RIFLE));
    expect(models[0]!.freed).toBe(1);
    expect(stands()).toBeUndefined();
    await settled();
    expect(picture()).toMatch(/weapon-pictures\/.*ak47/);
  });

  it("the picture is as large as its model will be; one that doesn't come leaves its place to the small one, one that comes late to nobody", async () => {
    await settled();
    const [, long, tall] = WEAPON_PICTURES[getWeapon(SPEAR).view.model]!;
    expect([one('.a-still').style['--a-of'], one('.a-still').style['--a-up']]).toEqual([String(long), String(tall)]);
    const decode = vi.spyOn(El.prototype, 'decode').mockImplementationOnce(() => Promise.reject(new Error('404')));
    press(tile(RIFLE));
    await settled();
    expect(picture()).toMatch(/weapon-icons\/.*ak47/);
    let late = () => {};
    decode.mockImplementationOnce(() => new Promise((r) => (late = r)));
    press(tile(SMG));
    press(tile(REVOLVER));
    late();
    await settled();
    expect(picture()).toMatch(/weapon-pictures\/.*revolver/);
    decode.mockRestore();
  });

  it('never has another one than the one asked for: a model that comes late is dropped', async () => {
    press(tile(RIFLE));
    press(tile(REVOLVER));
    const [, rifle, revolver] = models;
    await revolver!.comes();
    await rifle!.comes();
    expect(stands()).toBe(REVOLVER);
    expect([rifle!.node.on, rifle!.freed]).toEqual([false, 1]);
    expect([revolver!.node.on, revolver!.freed]).toEqual([true, 0]);
  });

  it('a model that can not be had: nothing of the one before, its own picture, a word, and another try', async () => {
    await models[0]!.comes();
    press(tile(RIFLE));
    await models[1]!.fails();
    expect(models[0]!.freed).toBe(1);
    expect(stands()).toBeUndefined();
    expect(picture()).toMatch(/ak47/);
    expect((one('.a-still img') as unknown as HTMLImageElement).alt).toBe(getWeapon(RIFLE).displayName);
    expect(one('.a-failed').hidden).toBe(false);
    expect(says('.a-failed')).toMatch(/did not load/);
    // (Everything else about it is there all the same.)
    expect(says('#armory-name')).toBe(getWeapon(RIFLE).displayName);
    press(one('#armory-again'));
    expect(one('.a-failed').hidden).toBe(true);
    expect(models.at(-1)!.id).toBe(RIFLE);
    await models.at(-1)!.comes();
    expect(stands()).toBe(RIFLE);
    // Another one after a failure: its word is gone.
    press(tile(SMG));
    await models.at(-1)!.fails();
    press(tile(REVOLVER));
    expect(one('.a-failed').hidden).toBe(true);
  });

  it('a part fitted on it that can not be had: the weapon without it, a word, and another try for that alone', async () => {
    press(tile(RIFLE));
    const rifle = models[1]!;
    rifle.whole = false;
    await rifle.comes();
    expect(stands()).toBe(RIFLE);
    expect(says('.a-failed')).toMatch(/part fitted on it did not load/);
    expect(one('.a-failed').hidden).toBe(false);
    rifle.whole = true;
    press(one('#armory-again'));
    expect(one('.a-failed').hidden).toBe(true);
    await settled();
    expect(one('.a-failed').hidden).toBe(true);
    expect([rifle.dressed, rifle.freed, models.length]).toEqual([1, 0, 2]);
    // Of two picks in a row only the last one counts, whichever is known first.
    let late = (_: boolean) => {};
    rifle.whole = new Promise((r) => (late = r));
    press(one('#armory-more'));
    choose('#armory-attach-muzzle', 'suppressor');
    rifle.whole = true;
    choose('#armory-attach-muzzle', '');
    late(false);
    await settled();
    expect(one('.a-failed').hidden).toBe(true);
  });

  it('has on it what was picked while it was still on its way', async () => {
    press(tile(RIFLE));
    press(one('#armory-more'));
    choose('#armory-optic', 'reddot');
    await models[1]!.comes();
    expect(models[1]!.dressed).toBe(1);
    press(tile(REVOLVER));
    await models[2]!.comes();
    expect(models[2]!.dressed).toBe(0);
  });

  it('is drawn as long as its place says, and smaller where what is fitted on it would end past the window', async () => {
    await settled();
    await models[0]!.comes();
    const place = scene.setShot.mock.calls.at(-1)![1] as () => { x: number; metre: number };
    const stage = { left: 600, top: 0, width: 1000, height: 750 };
    one('.c-stand').spot = { left: 1000, top: 60, width: 400, height: 300 };
    one('.c-stage').spot = stage;
    scene.canvas = stage;
    // Its middle at 1200, 400 from the window's side: a weapon of 0.95 m is 400 long there.
    expect(place()).toMatchObject({ x: 600 });
    expect(place().metre).toBeCloseTo(400 / 0.95);
    // (A suppressor as long as the pistol it is on.)
    models[0]!.reach = 1.4;
    expect(place().metre * 1.4).toBeGreaterThan(365);
    expect(place().metre * 1.4).toBeLessThan(385);
  });

  it('keeps clear of the turn signs that stand beside it, and pays those under it no heed', async () => {
    await settled();
    await models[0]!.comes();
    const place = scene.setShot.mock.calls.at(-1)![1] as () => { metre: number };
    one('.c-stand').spot = { left: 1000, top: 60, width: 400, height: 300 };
    one('.c-stage').spot = { left: 600, top: 0, width: 1000, height: 750 };
    models[0]!.reach = 0.6;
    const signs = all('.spin-btn');
    const at = (top: number) => signs.forEach((s, i) => (s.spot = { left: i ? 1400 : 960, top, width: 40, height: 40 }));
    // Its middle is 210 down; it is 0.3 m tall there, 126 at its full size. The signs' inner edges are 200 from its middle.
    at(290);
    expect(place().metre).toBeCloseTo(400 / 0.95);
    at(190);
    expect(place().metre * 0.6).toBeGreaterThan(185);
    expect(place().metre * 0.6).toBeLessThan(200);
  });

  it("stays as it is while a phone's page searches, and gives its weapon up while the menu is away for a match", async () => {
    await settled();
    await models[0]!.comes();
    const size = watching.find((w) => w.of === one('.c-view'))!;
    Object.assign(one('.c-view'), { clientWidth: 0, clientHeight: 0 });
    size.tell();
    letGo.mockClear();
    expect(models[0]!.freed).toBe(0);
    Object.assign(one('.screen'), { clientWidth: 0 });
    size.tell();
    expect([models[0]!.freed, letGo.mock.calls.length]).toEqual([1, 1]);
    expect(stands()).toBeUndefined();
    Object.assign(one('.screen'), { clientWidth: 1600 });
    Object.assign(one('.c-view'), { clientWidth: 985, clientHeight: 750 });
    size.tell();
    expect(models.map((m) => m.id)).toEqual([SPEAR, SPEAR]);
    await models[1]!.comes();
    expect(stands()).toBe(SPEAR);
  });

  it('goes with its page: the canvas, the figure and everything that watched the page', async () => {
    await settled();
    expect(scene.hideHero).toBe(true);
    expect(asked.place).toHaveBeenLastCalledWith(one('.c-view'));
    expect(scene.setShot).toHaveBeenLastCalledWith('stage', expect.any(Function));
    await models[0]!.comes();
    expect(watching.length).toBeGreaterThan(2);
    expect(watching.filter((w) => w.ended)).toEqual([]);
    letGo.mockClear();
    ui!.leave();
    expect(watching.filter((w) => !w.ended)).toEqual([]);
    expect([models[0]!.freed, letGo.mock.calls.length]).toEqual([1, 1]);
    expect(scene.hideHero).toBe(false);
    expect(asked.place).toHaveBeenLastCalledWith(null);
    asked.place.mockClear();
    ui!.leave();
    expect(asked.place).not.toHaveBeenCalled();
    // (One still on its way as the page goes is dropped.)
    open();
    ui!.leave();
    await models[0]!.comes();
    expect([models[0]!.node.on, models[0]!.freed]).toEqual([false, 1]);
  });
});

describe('its sight and attachments', () => {
  const rifle = async () => {
    press(tile(RIFLE));
    await models.at(-1)!.comes();
    press(one('#armory-more'));
  };

  it('are picked in the sheet behind the "i", on the gun at once, and there again on the way back', async () => {
    await rifle();
    choose('#armory-optic', 'reddot');
    choose('#armory-attach-muzzle', 'suppressor');
    expect(picks()).toEqual({ [RIFLE]: 'reddot', [MUZZLE]: 'suppressor' });
    expect(models.at(-1)!.dressed).toBe(2);
    expect(says('#armory-attach-hint')).toMatch(/^Suppressor: /);
    open({ shown: RIFLE });
    press(one('#armory-more'));
    expect([one('#armory-optic').value, one('#armory-attach-muzzle').value]).toEqual(['reddot', 'suppressor']);
    // The same picks in the Gunsmith, and the other way round.
    press(one('#armory-about-close'));
    key('g');
    expect(all('.gunsmith-choice.on').map((c) => c.dataset.choice)).toEqual(['reddot']);
    expect(says('.a-plate')).toBe('1 of 3 attachments');
    slot('muzzle');
    choice('');
    expect(picks()).toEqual({ [RIFLE]: 'reddot' });
    key('Escape');
    press(one('#armory-more'));
    expect(one('#armory-attach-muzzle').value).toBe('');
  });

  it('are at most three: a fourth is refused, and says why, there and in the Gunsmith', async () => {
    const choices = attachmentChoices(RIFLE);
    const FULL = choices.slice(0, 3).map((c) => [attachmentKey(RIFLE, c.slot), c.kinds[0]!.id]);
    const fourth = choices[3]!;
    const field = `#armory-attach-${fourth.slot}`;
    replaceMyOptics(Object.fromEntries(FULL), true);
    await rifle();
    choose(field, fourth.kinds[0]!.id);
    expect(one(field).value).toBe('');
    expect(says('#armory-attach-hint')).toBe('At most 3 attachments on a gun: take one off first.');
    press(one('#armory-about-close'));
    key('g');
    expect(says('.a-plate')).toBe('3 of 3 attachments');
    slot(fourth.slot);
    choice(fourth.kinds[0]!.id);
    expect(says('#gunsmith-hint')).toBe('At most 3 attachments on a gun: take one off first.');
    expect(picks()).toEqual(Object.fromEntries(FULL));
    expect(models.at(-1)!.dressed).toBe(0);
  });

  it('a weapon without a choice says what it has', () => {
    press(one('#armory-more'));
    expect(all('#armory-optic')).toEqual([]);
    expect(says('.armory-sights')).toBe('SightNone');
  });
});

describe('a gun item not earned yet', () => {
  const [STOCK, FINISH] = [gunPieceKey(RIFLE, 'stock'), gunPieceKey(RIFLE, 'finish')];
  const row = (id: string) => all('.gunsmith-choice').find((c) => c.dataset.choice === id)!;
  const option = (field: string, value: string) => (one(field).children as El[]).find((o) => (o as unknown as { value: string }).value === value) as unknown as { textContent: string; disabled: boolean; selected: boolean };
  const played = (c: Partial<Career>) => void kept.set('tiletrigger.career', JSON.stringify({ ...emptyCareer(), ...c }));
  const enter = async (list: Record<string, string> = {}) => {
    replaceMyOptics(list, true);
    open({ shown: RIFLE });
    await models[0]!.comes();
    key('g');
  };
  beforeEach(() => {
    kept.set('tiletrigger.gunitems', '1');
    resetOpticPrefsCache();
    played({ weaponKills: { [RIFLE]: 37 } });
  });

  it('stands in the Gunsmith with a padlock, what it asks and how far you are; pressed, it fits nothing and says so', async () => {
    await enter();
    expect(all('.gunsmith-slot').map((c) => c.dataset.slot)).toEqual(expect.arrayContaining(['sights', 'muzzle', 'stock', 'finish']));
    slot('stock');
    const stock = row('heavystock');
    expect(stock.querySelectorAll('svg')).toHaveLength(1);
    expect(stock.querySelector('.gunsmith-need')!.textContent).toBe('Locked: 100 rifle downs (37 of 100)');
    expect((stock.querySelector('.gunsmith-far')!.children as El[])[0]!.style).toMatchObject({ width: '37%' });
    expect([stock.getAttribute('aria-disabled'), stock.getAttribute('aria-selected')]).toEqual(['true', 'false']);
    press(stock);
    expect(picks()).toEqual({});
    expect(models[0]!.dressed).toBe(0);
    expect(says('#gunsmith-hint')).toBe('Heavy stock opens with 100 rifle downs, 37 of 100 so far.');
    expect(one('#gunsmith-hint').getAttribute('role')).toBe('status');
    // One that only asks for a level has no bar; those open from the start are as any other choice.
    slot('sights');
    expect(row('compact').querySelector('.gunsmith-need')!.textContent).toBe('Locked: Level 10');
    expect(row('compact').querySelector('.gunsmith-far')).toBeNull();
    expect(row('reddot').querySelector('svg')).toBeNull();
    slot('finish');
    expect(['stock', 'finish'].map((id) => all('.gunsmith-slot').find((c) => c.dataset.slot === id)!.querySelector('b')!.textContent)).toEqual(['Its own', 'Its own']);
    expect(row('sand').querySelector('svg')).toBeNull();
    choice('sand');
    expect(picks()).toEqual({ [FINISH]: 'sand' });
    expect(models[0]!.dressed).toBe(1);
    expect(says('#armory-info .c-bio')).toBe('Iron sights · Sand finish');
    expect(says('.a-plate')).toBe('0 of 3 attachments');
  });

  it('is in reach of the arrows and of a controller, and Enter there changes nothing', async () => {
    await enter();
    const ids = all('.gunsmith-choice').map((c) => c.dataset.choice);
    for (let i = 0; i <= ids.indexOf('compact'); i++) ui!.pad(PAD.down);
    expect(page.activeElement?.dataset.choice).toBe('compact');
    press(row('compact'), 'key');
    expect(page.activeElement?.dataset.choice).toBe('compact');
    expect(picks()).toEqual({});
  });

  it("stands in the sheet's lists with the same words, and can not be picked there", async () => {
    await enter();
    key('Escape');
    press(one('#armory-more'));
    const told = (field: string, value: string) => [option(field, value).textContent, option(field, value).disabled];
    expect(told('#armory-attach-stock', 'heavystock')).toEqual(['Heavy stock · Locked: 100 rifle downs (37 of 100)', true]);
    expect(told('#armory-optic', 'compact')).toEqual(['Compact scope · Locked: Level 10', true]);
    expect(told('#armory-optic', 'reddot')).toEqual(['Red dot', false]);
    choose('#armory-attach-finish', 'sand');
    expect(picks()).toEqual({ [FINISH]: 'sand' });
  });

  it('picked before, it waits: the gun and its words are without it, your list keeps it, and it is on once earned', async () => {
    const list = { [RIFLE]: 'compact', [STOCK]: 'heavystock' };
    await enter(list);
    expect(all('.gunsmith-choice.on').map((c) => c.dataset.choice)).toEqual(['irons']);
    expect(row('compact').querySelector('.gunsmith-need')!.textContent).toBe('Locked: Level 10 · kept for you');
    expect(says('#armory-info .c-bio')).toBe('Iron sights');
    press(row('compact'));
    expect(says('#gunsmith-hint')).toBe('Compact scope opens at Level 10. It is kept for you until then.');
    key('Escape');
    press(one('#armory-more'));
    expect([one('#armory-optic').value, one('#armory-attach-stock').value]).toEqual(['irons', '']);
    expect(option('#armory-attach-stock', 'heavystock').textContent).toBe('Heavy stock · Locked: 100 rifle downs (37 of 100) · kept for you');
    expect(says('#armory-attach-hint')).toMatch(/^One for each place/);
    // Earned meanwhile.
    played({ weaponKills: { [RIFLE]: 100 }, points: xpAtLevel(10) });
    await enter(list);
    expect(all('.gunsmith-choice.on').map((c) => c.dataset.choice)).toEqual(['compact']);
    expect(says('#armory-info .c-bio')).toBe('Compact scope · Heavy stock');
  });

  it('is no attachment: with three on, a stock, a finish and the compact scope still go on', async () => {
    played({ points: xpAtLevel(10) });
    const three = Object.fromEntries(attachmentChoices(RIFLE).slice(0, 3).map((x) => [attachmentKey(RIFLE, x.slot), x.kinds[0]!.id]));
    await enter(three);
    expect(says('.a-plate')).toBe('3 of 3 attachments');
    for (const [place, id] of [['sights', 'compact'], ['stock', 'lightstock'], ['finish', 'sand']] as const) {
      slot(place);
      choice(id);
      expect(all('.gunsmith-choice.on').map((c) => c.dataset.choice)).toEqual([id]);
    }
    expect(picks()).toEqual({ ...three, [RIFLE]: 'compact', [STOCK]: 'lightstock', [FINISH]: 'sand' });
    expect(says('.a-plate')).toBe('3 of 3 attachments');
  });

  it('is nowhere while the gun items are off: camo to come, and nothing of yours touched', async () => {
    kept.delete('tiletrigger.gunitems');
    resetOpticPrefsCache();
    played({ points: xpAtLevel(10) });
    const list = { [RIFLE]: 'compact', [STOCK]: 'lightstock' };
    await enter(list);
    expect(all('.gunsmith-slot').map((c) => c.dataset.slot).slice(-1)).toEqual(['camo']);
    expect(all('.gunsmith-slot').map((c) => c.dataset.slot)).not.toContain('stock');
    expect(all('.gunsmith-choice').map((c) => c.dataset.choice)).not.toContain('compact');
    expect(says('#armory-info .c-bio')).toBe('Iron sights');
    slot('muzzle');
    choice('suppressor');
    expect(picks()).toEqual({ ...list, [MUZZLE]: 'suppressor' });
  });
});

describe('the Gunsmith', () => {
  const away = () => [one('.char-grid').hidden, one('.c-foot').hidden, one('#gunsmith').hidden];
  beforeEach(async () => {
    open({ shown: RIFLE });
    await models[0]!.comes();
  });

  it("takes the list's place and gives it back; Esc held down closes it, never the page after it", () => {
    expect(away()).toEqual([false, false, true]);
    press(one('#armory-gunsmith'));
    expect(away()).toEqual([true, true, false]);
    expect(all('.gunsmith-slot').map((s) => s.dataset.slot)).toEqual(expect.arrayContaining(['sights', 'muzzle', 'magazine']));
    expect(page.activeElement).toBe(one('.gunsmith-slot.on'));
    expect(key('Escape')).toBe(true);
    expect(away()).toEqual([false, false, true]);
    key('G');
    expect(away()).toEqual([true, true, false]);
    // (The key that closed it, still down; and one that leaves fullscreen, the browser's own.)
    expect(key('Escape', { repeat: true })).toBe(true);
    screen.fullscreenElement = body;
    expect(key('Escape')).toBe(true);
    screen.fullscreenElement = null;
    expect(away()).toEqual([true, true, false]);
    press(one('#gunsmith-back'));
    expect(away()).toEqual([false, false, true]);
    // Closed, Esc is every screen's: back.
    expect(key('Escape')).toBe(false);
    expect(key('g', { repeat: true })).toBe(true);
    expect(away()).toEqual([false, false, true]);
  });

  it("says what the arrows do there, and on a slot its sight's name alone", () => {
    const keys = () => (one('.d-keys').children as El[]).map((s) => s.textContent);
    const list = keys();
    expect(list[0]).toContain('Weapon');
    key('g');
    expect(keys().join()).toMatch(/Slot.*Choice.*Turn.*Back/);
    expect(keys().join()).not.toContain('Weapon');
    expect(all('.gunsmith-slot')[0]!.querySelector('b')!.textContent).toBe('Iron sights');
    expect(all('.gunsmith-choice')[0]!.querySelector('b')!.textContent).toBe('Iron sights (its own)');
    key('Escape');
    expect(keys()).toEqual(list);
  });

  it('changes the gun, its stats and what is said of it with every pick, taking off too', async () => {
    key('g');
    const rate = () => one('#armory-stats').querySelectorAll('.stat-row').filter((r) => r.dataset.change !== '0').map((r) => r.dataset.stat);
    expect(rate()).toEqual([]);
    slot('muzzle');
    choice('suppressor');
    expect(models[0]!.dressed).toBe(1);
    expect(rate().length).toBeGreaterThan(0);
    expect(says('#armory-info .c-bio')).toContain('Suppressor');
    expect(page.activeElement?.dataset.choice).toBe('suppressor');
    choice('');
    expect(models[0]!.dressed).toBe(2);
    expect(rate()).toEqual([]);
    expect(says('#armory-info .c-bio')).not.toContain('Suppressor');
    // TRY IT takes it as it is now.
    press(one('#armory-try'));
    expect(asked.play).toHaveBeenLastCalledWith(RIFLE);
  });

  it('walks by arrows and by a controller: through the places, down their choices, on to TRY IT and back; B closes it', () => {
    ui!.leave();
    open({ shown: RIFLE, gunsmith: true });
    return settled().then(() => {
      expect(one('#gunsmith').hidden).toBe(false);
      const on = () => all('.gunsmith-slot.on').map((s) => s.dataset.slot)[0];
      expect(on()).toBe('sights');
      key('ArrowRight');
      expect(on()).toBe('muzzle');
      ui!.pad(PAD.lb);
      expect(on()).toBe('sights');
      const choices = all('.gunsmith-choice').map((c) => c.dataset.choice);
      for (let i = 0; i < choices.length; i++) ui!.pad(PAD.down);
      expect(page.activeElement?.id).toBe('armory-try');
      key('ArrowUp');
      expect(page.activeElement?.dataset.choice).toBe(choices.at(-1));
      expect(asked.play).not.toHaveBeenCalled();
      expect(ui!.pad(PAD.b)).toBe(true);
      expect(one('#gunsmith').hidden).toBe(true);
      expect(ui!.pad(PAD.b)).toBe(false);
    });
  });

  it('brings what goes into a place into view, up to six of it and the place itself still there, and whatever the arrows come to', () => {
    const seen: string[] = [];
    const scrolls = vi.spyOn(El.prototype, 'scrollIntoView').mockImplementation(function (this: El) {
      seen.push(this.id || (this.dataset.choice ?? this.dataset.slot ?? ''));
    });
    key('g');
    for (const place of ['sights', 'muzzle']) {
      seen.length = 0;
      slot(place);
      // (The last one asked for wins: the one that is on, which has the focus.)
      expect(seen).toEqual([all('.gunsmith-choice').slice(0, 6).at(-1)!.dataset.choice, place, page.activeElement!.dataset.choice]);
    }
    key('ArrowDown');
    expect(seen.at(-1)).toBe(page.activeElement!.dataset.choice);
    expect(seen).toHaveLength(4);
    for (let i = 0; i < 9 && page.activeElement?.id !== 'armory-try'; i++) key('ArrowDown');
    expect(seen.at(-1)).toBe('armory-try');
    scrolls.mockRestore();
  });

  it('turns by itself there and nowhere else, never where less motion is asked for; a drag holds it', async () => {
    const turns = () => {
      const { rotation } = models.at(-1)!.node;
      const before = rotation.y;
      drawn(30);
      return Math.abs(rotation.y - before) > 0.05;
    };
    expect(turns()).toBe(false);
    key('g');
    expect(turns()).toBe(true);
    const zone = one('.char-spin');
    Object.assign(zone, { setPointerCapture: none });
    zone.dispatch('pointerdown', { pointerId: 1, clientX: 900, timeStamp: 0 });
    expect(turns()).toBe(false);
    zone.dispatch('pointerup', { timeStamp: 500 });
    expect(turns()).toBe(true);
    // Back at the list it comes back to its side, the short way, and rests there; whoever takes hold of it meanwhile has it.
    const side = Math.PI / 2 - 0.12;
    drawn(600);
    key('Escape');
    const { rotation } = models.at(-1)!.node;
    drawn(1);
    expect(Math.abs(rotation.y - side)).toBeLessThan(Math.PI);
    drawn(200);
    expect(rotation.y).toBeCloseTo(side, 3);
    expect(turns()).toBe(false);
    key('g');
    drawn(200);
    key('Escape');
    drawn(5);
    zone.dispatch('pointerdown', { pointerId: 1, clientX: 900, timeStamp: 0 });
    expect(turns()).toBe(false);
    expect(Math.abs(rotation.y - side)).toBeGreaterThan(0.1);
    zone.dispatch('pointerup', { timeStamp: 500 });
    Object.assign(media, { matches: true });
    open({ shown: RIFLE });
    await models[0]!.comes();
    key('g');
    expect(turns()).toBe(false);
    key('Escape');
    expect(turns()).toBe(false);
    key('g');
    Object.assign(media, { matches: false });
    // (Its keys turn it all the same, and it comes to rest.)
    key('.');
    expect(turns()).toBe(true);
    drawn(400);
    expect(turns()).toBe(false);
  });
});

describe('the page', () => {
  it('has no id twice, not in the slim bar, not with its windows open, not in the Gunsmith', () => {
    const every = () => body.all().flatMap((e) => (e instanceof El && e.id ? [e.id] : []));
    const doubled = () => every().filter((id, i, ids) => ids.indexOf(id) !== i);
    expect(doubled()).toEqual([]);
    press(tile(RIFLE));
    press(one('#armory-more'));
    expect(every()).toContain('armory-try-again');
    expect(doubled()).toEqual([]);
    press(one('#armory-about-close'));
    press(one('#armory-where'));
    expect(doubled()).toEqual([]);
    press(one(`#armory-section-${sections[0]!.id}`));
    key('g');
    expect(doubled()).toEqual([]);
  });

  it('plays the shot, by its button and by a controller, takes your whole loadout along, and leads to the characters', async () => {
    press(tile(RIFLE));
    press(one('#armory-sound'));
    await settled();
    expect(audio.unlock).toHaveBeenCalledTimes(1);
    expect(audio.play).toHaveBeenCalledTimes(1);
    ui!.pad(PAD.x);
    await settled();
    expect(audio.play).toHaveBeenCalledTimes(2);
    press(one('#armory-test-loadout'));
    expect(asked.loadout).toHaveBeenCalledTimes(1);
    press(one('#armory-tab-characters'));
    expect(asked.characters).toHaveBeenCalledTimes(1);
  });

  it('goes through the categories and round, and back to one from the list of them', () => {
    // (It opens at the Spear, in the last of them.)
    expect(says('#armory-where')).toBe('Weapons');
    const at = [1, 1, -1, -1].map((dir) => (ui!.step(dir as 1 | -1), says('#armory-where')));
    expect(at).toEqual([0, 1, 0, sections.length - 1].map((i) => sections[i]!.label));
    press(one('#armory-where'));
    expect(all('#armory-sections button').length).toBeGreaterThanOrEqual(sections.length);
    press(one(`#armory-section-${sections.at(-1)!.id}`));
    expect(says('#armory-where')).toBe(sections.at(-1)!.label);
    expect(page.activeElement).toBe(tile(sections.at(-1)!.weapons[0]!.id));
    expect(lit()).toEqual([SPEAR]);
  });

  it('keeps the keyboard where it was as what stands there is made anew', () => {
    press(tile(RIFLE));
    one('#armory-try').focus();
    press(tile(REVOLVER));
    expect(page.activeElement?.id).toBe('armory-try');
    expect(says('#armory-name')).toBe(getWeapon(REVOLVER).displayName);
  });
});

it('nothing of the page needs a picture that is not shipped: every weapon listed has its own', () => {
  const index = readFileSync(new URL('../src/frontend/weaponIconIndex.ts', import.meta.url), 'utf8');
  for (const { weapons } of sections) for (const d of weapons) expect(index.includes(`'${d.view.model}'`) || d.view.model.startsWith('procedural/'), d.id).toBe(true);
});
