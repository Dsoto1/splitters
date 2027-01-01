// A map's illustration wherever its picture is shown (owner, 1 January 2027): lists, Home, loading, votes; what stands in
// when a picture doesn't come; and the loading screen's card, said twice as a match starts, fetched once.
import { beforeEach, expect, it } from 'vitest';
import type { MapSource } from '../src/frontend/mapThumbs.ts';
import { readdirSync } from 'node:fs';
import { pageDom } from './pageDom.ts';
pageDom();
const { cardSizedPicture, orShot, PAINTED, pictureAfter, pictureSource, shippedPicture } = await import('../src/frontend/mapThumbs.ts');
const { cardPicture, setLoadingCard } = await import('../src/loadingScreen.ts');

const map = (id: string, thumbnail?: string) => ({ metadata: { id, name: id, thumbnail } }) as unknown as MapSource;
/** A picture as the browser has it: every address it is given is fetched. */
class Picture {
  hidden = true;
  asked: string[] = [];
  private at: string | null = null;
  private heard: (() => void)[] = [];
  get src(): string {
    return this.at ? new URL(this.at, 'https://game.test/').href : '';
  }
  set src(v: string) {
    this.at = v;
    this.asked.push(v);
  }
  getAttribute = () => this.at;
  removeAttribute = () => void (this.at = null);
  addEventListener = (_: string, f: () => void) => void this.heard.push(f);
  fail = () => this.heard.forEach((f) => f());
}

it('a map with an illustration shows it wherever a picture of it is asked for; a maker’s own goes before', () => {
  expect(shippedPicture('st_johns')).toMatch(/cards\/st_johns\.webp$/);
  expect(pictureSource(map('st_johns'), true)).toBe(shippedPicture('st_johns'));
  expect(shippedPicture('sandgate')).toMatch(/shots\/sandgate\.jpg$/);
  expect(pictureSource(map('st_johns', 'data:own'), true)).toBe('data:own');
});

it('a loading screen’s card: the large illustration on a fine screen, where the small copy would be soft; a phone and a plain screen the small one', () => {
  const on = (width: number, dots: number) => {
    Object.assign(globalThis, { innerWidth: width, devicePixelRatio: dots });
    return [cardSizedPicture('st_johns'), cardSizedPicture('sandgate')].map((s) => s.split('/maps/')[1]);
  };
  expect(on(1920, 2)).toEqual(['backdrops/st_johns.webp', 'shots/sandgate.jpg']);
  for (const [w, d] of [[1920, 1], [390, 3]] as const) expect(on(w, d)).toEqual(['cards/st_johns.webp', 'shots/sandgate.jpg']);
});

it('the list of illustrations is the folder’s', () => {
  const files = readdirSync(new URL('../public/maps/backdrops', import.meta.url)).filter((f) => !f.includes('-phone')).map((f) => f.replace('.webp', ''));
  expect([...PAINTED].sort()).toEqual(files.sort());
});

it('one that doesn’t come gives way to the automatic picture, then to what stands for none', () => {
  expect(['cards/st_johns', 'backdrops/st_johns', 'backdrops/st_johns-phone'].map((f) => pictureAfter(`https://game.test/maps/${f}.webp`)?.split('/').pop())).toEqual(Array(3).fill('st_johns.jpg'));
  expect([pictureAfter('https://game.test/maps/shots/st_johns.jpg'), pictureAfter('data:own')]).toEqual([null, null]);
  const img = new Picture();
  let none = 0;
  orShot(img as unknown as HTMLImageElement, () => none++);
  img.src = '/maps/cards/st_johns.webp';
  img.fail();
  expect([img.src, none]).toEqual(['https://game.test/maps/shots/st_johns.jpg', 0]);
  img.fail();
  expect(none).toBe(1);
});

it('the loading card of a player’s map with a built-in map’s id shows the maker’s picture', () => {
  const built = (id: string) => (id === 'st_johns' ? shippedPicture(id) : null);
  expect(cardPicture({ id: 'st_johns', thumbnail: 'data:own' }, built)).toBe('data:own');
  expect([cardPicture({ id: 'st_johns' }, built), cardPicture({ id: 'mine' }, built), cardPicture({ id: 'mine' }, undefined)]).toEqual([shippedPicture('st_johns'), null, null]);
});

let pic = new Picture();
beforeEach(() => {
  pic = new Picture();
  const screen = { querySelector: (s: string) => (s === '.ls-pic' ? pic : null) };
  (document as unknown as { getElementById(id: string): unknown }).getElementById = (id) => (id === 'loading-screen' ? screen : null);
});

it('the loading screen fetches its picture once, though the match says its card again; another map’s takes its place', () => {
  setLoadingCard({ name: 'a', picture: '/maps/cards/st_johns.webp' });
  setLoadingCard({ name: 'a', picture: '/maps/cards/st_johns.webp' });
  expect([pic.asked, pic.hidden]).toEqual([['/maps/cards/st_johns.webp'], false]);
  setLoadingCard({ name: 'b', picture: '/maps/shots/sandgate.jpg' });
  expect(pic.asked).toHaveLength(2);
  setLoadingCard({ name: 'c', picture: null });
  expect(pic.hidden).toBe(true);
});

it('the loading screen’s picture that doesn’t come: the automatic one, then none', () => {
  setLoadingCard({ name: 'a', picture: '/maps/cards/st_johns.webp' });
  pic.fail();
  expect([pic.asked.at(-1), pic.hidden]).toEqual(['/maps/shots/st_johns.jpg', false]);
  // (The match says the card again: the one that failed isn't asked for a second time.)
  setLoadingCard({ name: 'a', picture: '/maps/cards/st_johns.webp' });
  expect([pic.asked.at(-1), pic.hidden]).toEqual(['/maps/shots/st_johns.jpg', false]);
  pic.fail();
  expect(pic.hidden).toBe(true);
});

it('the vote: a card whose illustration doesn’t come shows the automatic picture; the others stay', async () => {
  const fetched: { src?: string; onerror?: () => void }[] = [];
  const Kept = globalThis.Image;
  globalThis.Image = class {
    constructor() {
      fetched.push(this);
    }
  } as unknown as typeof Image;
  const { MapVoteHud } = await import('../src/game/mapVoteHud.ts');
  const maps = ['st_johns', 'sandgate'];
  const pics = maps.map(() => ({ style: {} as { backgroundImage?: string } }));
  // (Its panel as the page would have it once the cards' words are in: fakeDom reads no HTML.)
  const el = () => ({ style: {}, dataset: {}, classList: { toggle: () => undefined }, setAttribute: () => undefined, querySelector: el, textContent: '' });
  const panel = { ...el(), innerHTML: '', offsetHeight: 0, hidden: true, querySelectorAll: (s: string) => (s === '.mv-pic' ? pics : []) };
  const hud = Object.create(MapVoteHud.prototype) as { update(v: unknown): void };
  Object.assign(hud, { panel, picture: shippedPicture, pad: { cursor: 0 }, layout: () => undefined });
  const vote = { o: maps.map((map) => ({ map, name: map, mode: 'core.tdm' as const })), n: [0, 0], left: 9 };
  hud.update(vote);
  expect(panel.innerHTML).toContain('cards/st_johns.webp');
  // Only the one with something to fall back to is listened to.
  expect(fetched.map((f) => f.src)).toEqual([shippedPicture('st_johns')]);
  fetched[0]!.onerror!();
  expect(pics.map((p) => p.style.backgroundImage)).toEqual([expect.stringMatching(/shots\/st_johns\.jpg/), undefined]);
  globalThis.Image = Kept;
});
