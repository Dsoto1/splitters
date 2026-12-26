// What MapMaker says about a key you can change (Options → Controls) names the key as it is now: the palette's line over
// the Vehicles and the line on the tool in hand. Both were written once, the first as the page opened, the second as the
// tool was picked; a key changed in a Test's pause menu or in the menu's Options, or brought by the account, left the old
// one standing until a reload.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EditorApp as App } from '../src/editor/editorApp.ts';
import type { PaletteAtlas } from '../src/editor/paletteAtlas.ts';
import { FakeElement } from './fakeDom.ts';

/** What of MapMaker this test doesn't look at: whatever is asked of it does nothing. */
const idle: unknown = new Proxy(() => undefined, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? () => [][Symbol.iterator]() : idle), set: () => true, apply: () => idle });
const stub = <T extends object>(o: T): T => new Proxy(o, { get: (t, k, r) => (k in t ? Reflect.get(t, k, r) : idle) });
/** An element with what a palette card asks of it; what its HTML holds is one part, whichever is looked for. */
class El extends FakeElement {
  id = '';
  style: Record<string, string> = {};
  childNodes = [];
  private part: El | null = null;
  setAttribute(): void {}
  removeAttribute(): void {}
  prepend(): void {}
  closest(): null {
    return null;
  }
  override querySelector(): El {
    return (this.part ??= new El('span'));
  }
  querySelectorAll(): El[] {
    return [];
  }
  get parentElement(): El {
    return new El('div');
  }
  getContext(): unknown {
    return idle;
  }
}
const quiet = { addEventListener: () => undefined, removeEventListener: () => undefined };
/** The page's elements by id, each made as it is first asked for. */
const page = new Map<string, El>();
const byId = (id: string) => page.get(id) ?? page.set(id, new El('div')).get(id)!;
vi.stubGlobal('OffscreenCanvas', El);
vi.stubGlobal('CSS', { escape: (s: string) => s });
vi.stubGlobal('document', { createElement: (tag: string) => new El(tag), createTextNode: (t: string) => t, getElementById: byId, querySelector: () => null, querySelectorAll: () => [], hasFocus: () => true, ...quiet });
vi.stubGlobal('window', { devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720, location: { search: '', href: 'http://localhost/' }, matchMedia: () => ({ matches: false, ...quiet }), ...quiet });
// (The built-in maps' index is made by the client's build.)
vi.mock('../src/mapIndex.ts', () => ({ MAP_INDEX: [], loadBuiltInMap: async () => null, isBuiltInMap: () => false }));
vi.mock('../src/publishedMaps.ts', () => ({ publishedMaps: async () => new Map(), builtInNewerThanPublished: async () => false }));
vi.mock('../src/editor/ownerPublish.ts', async (own) => ({ ...(await own<object>()), isOwner: async () => false }));
const { EditorApp } = await import('../src/editor/editorApp.ts');
const { Palette } = await import('../src/editor/palette.ts');
const { PaletteBuilder } = await import('../src/editor/paletteBuilder.ts');
const { replaceMyKeys, resetBindings } = await import('../src/game/keyBindings.ts');

/** MapMaker in view with its palette's Vehicles and a buggy in hand; `says` is what the two lines tell about getting in. */
function maker() {
  page.clear();
  const root = new El('div');
  const stands = {
    active: true,
    tool: { kind: 'select' },
    keys: new Set<string>(),
    input: {},
    palette: new Palette(root as unknown as HTMLElement, new El('input') as unknown as HTMLInputElement, idle as PaletteAtlas, () => null),
    refresh: () => undefined,
    setOwner: () => undefined,
    toolName: () => 'Troop Buggy',
  };
  const app = stub(Object.create(EditorApp.prototype, Object.getOwnPropertyDescriptors(stands)) as App);
  new PaletteBuilder(app).buildMountPalette();
  app.setTool({ kind: 'mount', model: 'troop_buggy' });
  const key = (text: string) => /get in and out with (.+?)(?:\.|$)/.exec(text)?.[1];
  return {
    app,
    says: () => ({ heading: key(byId('ed-mounts').textContent), tool: key(byId('ed-toolhint').title) }),
  };
}

beforeEach(() => resetBindings());

describe('the keys MapMaker names', () => {
  it('are those of now when it comes back into view', () => {
    const m = maker();
    expect(m.says()).toEqual({ heading: 'F', tool: 'F' });
    m.app.hide();
    replaceMyKeys({ use: 'KeyK,' });
    m.app.show();
    expect(m.says()).toEqual({ heading: 'K', tool: 'K' });
  });

  it('are the account’s too, which come in without a word to anyone', () => {
    const m = maker();
    m.app.hide(true);
    replaceMyKeys({ use: 'KeyP,' }, true);
    m.app.show();
    expect(m.says()).toEqual({ heading: 'P', tool: 'P' });
  });
});
