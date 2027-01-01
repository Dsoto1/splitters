// The picture Match Setup stands on (frontend/design/backdrop.ts): one at a time, a late one dropped, a few kept, none after the page went.
import { expect, it } from 'vitest';
import type { MapSource } from '../src/frontend/mapThumbs.ts';
import { El, made, pageDom } from './pageDom.ts';
pageDom();
const { backdrop, backdropSource, KEPT } = await import('../src/frontend/design/backdrop.ts');

const map = (id: string, thumbnail?: string) => ({ metadata: { id, name: id, thumbnail } }) as unknown as MapSource;
/** A page's picture: `come(id)` is its file coming in, decoded (`false`: it does not come). */
const page = () => {
  const box = new El('div');
  const gone = new AbortController();
  const waits = new Map<string, { yes(): void; no(): void }>();
  (El.prototype as unknown as { decode(): Promise<void> }).decode = function (this: El) {
    return new Promise((yes, no) => waits.set(String((this as unknown as { src: string }).src).split('/').pop()!, { yes: () => (Object.assign(this, { complete: true, naturalWidth: 640 }), yes()), no }));
  };
  // (As in a browser: without the attribute it has no address.)
  El.prototype.removeAttribute = function (this: El, name: string) {
    if (name === 'src') (this as unknown as { src?: string }).src = undefined;
  };
  const none: string[] = [];
  const back = backdrop(box as unknown as HTMLElement, () => false, gone.signal);
  return {
    gone,
    none,
    show: (id: string) => back.show(map(id), true, () => none.push(id)),
    come: async (file: string, ok = true) => {
      waits.get(file)![ok ? 'yes' : 'no']();
      await new Promise((r) => setTimeout(r));
    },
    shown: () => (box.querySelector('.d-shot') as unknown as { src: string } | null)?.src.split('/').pop() ?? null,
    under: () => String((box.style as unknown as { backgroundImage: string }).backgroundImage),
  };
};

it('St. Jasper’s has a painting, one for the page and one for a phone; another map its own picture; a maker’s picture goes before both', () => {
  expect([false, true].map((narrow) => backdropSource(map('st_johns'), true, narrow)!.split('/').pop())).toEqual(['st_johns.webp', 'st_johns-phone.webp']);
  expect(backdropSource(map('sandgate'), true, false)).toMatch(/shots\/sandgate\.jpg$/);
  expect(backdropSource(map('st_johns', 'data:own'), true, false)).toBe('data:own');
  expect(backdropSource(map('mine'), false, false)).toBeNull();
});

it('the small picture stands there until the large one is decoded; one that comes after another map was picked is dropped', async () => {
  const p = page();
  p.show('st_johns');
  expect([p.shown(), p.under()]).toEqual([null, expect.stringMatching(/cards\/st_johns\.webp/)]);
  p.show('sandgate');
  await p.come('st_johns.webp');
  expect(p.shown()).toBeNull();
  await p.come('sandgate.jpg');
  expect(p.shown()).toBe('sandgate.jpg');
  // One that doesn't come: the map's plan can stand there.
  p.show('canyon');
  await p.come('canyon.jpg', false);
  expect([p.none, p.shown()]).toEqual([['canyon'], null]);
});

it(`of many maps gone through no more than ${KEPT} pictures are kept, and none once the page went`, async () => {
  const p = page();
  const from = made.length;
  for (const id of ['a', 'b', 'c', 'd', 'e']) {
    p.show(id);
    await p.come(`${id}.jpg`);
  }
  const held = () => made.slice(from).filter((e) => (e as unknown as { src?: string }).src).length;
  expect([p.shown(), held()]).toEqual(['e.jpg', KEPT]);
  // Back to one that was kept: there at once.
  p.show('d');
  expect(p.shown()).toBe('d.jpg');
  p.show('f');
  p.gone.abort();
  await p.come('f.jpg');
  expect([held(), p.none]).toEqual([0, []]);
});

it('an illustration that doesn’t come: the map’s automatic picture, and only then its plan', async () => {
  const p = page();
  p.show('st_johns');
  await p.come('st_johns.webp', false);
  expect([p.none, p.shown()]).toEqual([[], null]);
  await p.come('st_johns.jpg');
  expect(p.shown()).toBe('st_johns.jpg');
  // (Asked for again, nothing is fetched anew.)
  p.show('st_johns');
  expect(p.shown()).toBe('st_johns.jpg');
});
