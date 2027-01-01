import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LEGACY_PACK_PROPS, PLACED } from '@tiletrigger/shared';
import { atlasManifest, type AtlasIndex } from '../src/editor/paletteAtlas.ts';

// The result card without a network: a weapon's picture that couldn't load was the browser's broken-picture frame,
// while a character's gave way to its letter (docs/ancient-suns/2026-12-24-one-mission.md).

/** The little of a page the pictures need: elements that hold others, and pictures the test lets fail. */
class El extends EventTarget {
  children: El[] = [];
  parent: El | null = null;
  className = '';
  text = '';
  src = '';
  alt = '';
  classes = new Set<string>();
  classList = { add: (c: string) => void this.classes.add(c), remove: (c: string) => void this.classes.delete(c) };
  constructor(readonly tag: string) {
    super();
  }
  get firstChild(): El | string | null {
    return this.children[0] ?? (this.text || null);
  }
  set textContent(t: string) {
    this.children = [];
    this.text = t;
  }
  append(...e: El[]): void {
    for (const c of e) (this.children.push(c), (c.parent = this));
  }
  remove(): void {
    if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }
  setAttribute(): void {}
}
vi.stubGlobal('document', { createElement: (t: string) => new El(t) });
const icon = vi.hoisted(() => ({ make: (() => null) as () => unknown }));
vi.mock('../src/frontend/weaponIcons.ts', () => ({ weaponIcon: () => icon.make() }));
vi.mock('../src/frontend/modeIcons.ts', () => ({ modeIcon: () => new El('svg') }));
const { packPictureKey, portraitsFirst, unlockPicture } = await import('../src/game/unlockPicture.ts');
const picture = (kind: 'weapon' | 'character', id: string, portrait?: () => Promise<string>) => unlockPicture(kind, id, portrait) as unknown as El;

afterEach(() => void (icon.make = () => null));

describe("an unlock's picture that doesn't load", () => {
  it("a weapon's: its letter, no broken picture", () => {
    icon.make = () => new El('img');
    const box = picture('weapon', 'core.shotgun');
    expect([box.children.length, box.text]).toEqual([1, '']);
    box.children[0]!.dispatchEvent(new Event('error'));
    expect([box.children.length, box.text, box.classes.has('none')]).toEqual([0, 'W', true]);
  });

  it("a weapon's that loads stays", () => {
    icon.make = () => new El('img');
    const box = picture('weapon', 'core.shotgun');
    box.children[0]!.dispatchEvent(new Event('load'));
    expect([box.children.length, box.text, box.classes.has('none')]).toEqual([1, '', false]);
  });

  it("a character's: its letter, as before", () => {
    const box = picture('character', 'core.usgrunt');
    box.children[0]!.dispatchEvent(new Event('error'));
    expect([box.children.length, box.text]).toEqual([0, 'C']);
  });
});

// On 3 Mbit/s a painted squad mate's place in the squad list was empty for 5 s: their portrait, no longer fetched by the menu, came behind every body.
describe('the portraits of the squad list', () => {
  const who = (slot: number, look: string, team: string | null) => ({ slot, look, team });
  const asked = (players: ReturnType<typeof who>[], seats: number[]) => {
    const made: El[] = [];
    vi.stubGlobal('document', { createElement: (t: string) => (made.push(new El(t)), made.at(-1)) });
    portraitsFirst(players, seats);
    vi.stubGlobal('document', { createElement: (t: string) => new El(t) });
    return made.map((e) => `${e.src.replace(/^.*portraits\/|\.webp.*$/g, '')} ${(e as unknown as HTMLImageElement).fetchPriority}`);
  };

  it("are asked for ahead of other files, each once: your side's, and the other seat's in split screen", () => {
    const players = [who(0, 'core.abe', 'red'), who(1, 'core.knight', 'red'), who(2, 'core.cheetah', 'blue'), who(3, 'core.knight', 'red'), who(4, 'nobody', 'red')];
    expect(asked(players, [])).toEqual([]);
    expect(asked(players, [0])).toEqual(['core.abe high', 'core.knight high']);
    expect(asked(players, [0, 2])).toEqual(['core.cheetah high']);
    expect(asked([who(0, 'core.usgrunt', null), who(1, 'core.chimp', null)], [0])).toEqual([]);
  });

  it("are asked for before the bodies when the match's players are known", () => {
    const session = readFileSync(new URL('../src/game/session.ts', import.meta.url), 'utf8');
    const roster = session.slice(session.indexOf("case 'roster':"), session.indexOf("case 'snapshot': {"));
    expect(roster).toMatch(/portraitsFirst\([^;]*;\s*for \(const p of msg\.players\) this\.view\.characters\.preload/);
  });
});

// Neon Megacity (level 4) was pictured by its first tile, a tower of an old asset pack that left the palette and its
// pictures (OLD-TILES-OFFERED): without a piece of its own named, the card would show a letter.
describe("a Style Pack's picture", () => {
  it('is a piece of the pack that the palette has a picture of, for every pack to unlock', () => {
    const { items } = atlasManifest(JSON.parse(readFileSync(new URL('../public/thumbs/palette.json', import.meta.url), 'utf8')) as AtlasIndex);
    const packs = PLACED.filter((u) => u.kind === 'tileset').map((u) => u.id);
    expect(packs).toEqual(['neon', 'gothic', 'orbital']);
    const keys = packs.map((id) => packPictureKey(id, Object.keys(items)));
    expect(keys).toEqual(['prop:prop.nc_holo_kiosk', 'tile:gothic.library', 'tile:orbital.hangar']);
    expect(LEGACY_PACK_PROPS).not.toContain('prop.nc_holo_kiosk');
    expect(packPictureKey('nowhere', Object.keys(items))).toBeUndefined();
  });
});
