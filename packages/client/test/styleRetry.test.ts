import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STYLE_RETRY_WAIT_MS, styleRetry, type StyleDocument, type StyleLink } from '../src/game/styleRetry.ts';

/**
 * M01-css-retry (docs/perf/2026-12-20-m01-recap-retention.md, "A failed stylesheet load"): a lazy chunk's stylesheet
 * that failed once is asked for again before the next load, by a fresh <link> in place of the failed one. The e2e flow
 * `sceneretention` shows it in a browser (the next recap styled, one link, no scene held); these pin the record and the
 * swap on a stand-in page: what is kept, one link an address, the wait's bound, the one listener.
 */
class FakeLink implements StyleLink {
  tagName = 'LINK';
  rel = '';
  crossOrigin: string | null = null;
  isConnected = false;
  attrs = new Map<string, string>();
  listeners = { load: new Set<() => void>(), error: new Set<() => void>() };
  constructor(private page: FakePage) {}
  getAttribute(n: string) {
    return this.attrs.get(n) ?? null;
  }
  setAttribute(n: string, v: string) {
    this.attrs.set(n, v);
  }
  addEventListener(t: 'load' | 'error', f: () => void) {
    this.listeners[t].add(f);
  }
  removeEventListener(t: 'load' | 'error', f: () => void) {
    this.listeners[t].delete(f);
  }
  replaceWith(n: StyleLink) {
    const i = this.page.head.indexOf(this);
    this.page.head.splice(i, 1, n as FakeLink);
    this.isConnected = false;
    (n as FakeLink).isConnected = true;
  }
  /** The browser's answer: the event to the page's capture listeners first, then the link's own. */
  settle(t: 'load' | 'error') {
    if (t === 'error') for (const f of this.page.capture) f({ target: this });
    for (const f of [...this.listeners[t]]) f();
  }
}

class FakePage implements StyleDocument {
  head: FakeLink[] = [];
  capture: ((e: { target: unknown }) => void)[] = [];
  addEventListener(type: 'error', f: (e: { target: unknown }) => void, capture: true) {
    if (type === 'error' && capture) this.capture.push(f);
  }
  createElement(): FakeLink {
    return new FakeLink(this);
  }
  /** A stylesheet link as Vite's helper adds it. */
  addSheet(href: string): FakeLink {
    const l = this.createElement();
    l.rel = 'stylesheet';
    l.crossOrigin = '';
    l.setAttribute('href', href);
    l.isConnected = true;
    this.head.push(l);
    return l;
  }
  links(href: string) {
    return this.head.filter((l) => l.getAttribute('href') === href);
  }
}

/** The chunks the loads in these cases belong to (each loader names its own, game/lazyChunks.ts). */
const ME = ['deathRecap', 'a', 'slow', 'gone'];
const isFake = (t: unknown): t is StyleLink => t instanceof FakeLink && t.rel === 'stylesheet';
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('a lazy chunk\'s failed stylesheet asked for again (M01-css-retry)', () => {
  beforeEach(() => vi.useRealTimers());
  afterEach(() => vi.useRealTimers());

  it('with no failure there is nothing to wait for: the load goes ahead as before', () => {
    const page = new FakePage();
    const s = styleRetry(page, STYLE_RETRY_WAIT_MS, isFake);
    page.addSheet('/assets/deathRecap-DXlP0AVN.css').settle('load');
    expect(s.retry(ME)).toBeNull();
    expect(s.recorded()).toBe(0);
  });

  it('a failed link is swapped for a fresh one at the same address; the load waits for it; the record is empty after', async () => {
    const page = new FakePage();
    const s = styleRetry(page, STYLE_RETRY_WAIT_MS, isFake);
    const failed = page.addSheet('/assets/deathRecap-DXlP0AVN.css');
    failed.setAttribute('nonce', 'n1');
    failed.settle('error');
    expect(s.recorded()).toBe(1);
    let loaded = false;
    const ready = s.retry(ME)!;
    void ready.then(() => (loaded = true));
    const [fresh] = page.links('/assets/deathRecap-DXlP0AVN.css');
    expect(page.links('/assets/deathRecap-DXlP0AVN.css')).toHaveLength(1);
    expect(fresh).not.toBe(failed);
    expect(failed.isConnected).toBe(false);
    expect(fresh!.rel).toBe('stylesheet');
    expect(fresh!.crossOrigin).toBe('');
    expect(fresh!.getAttribute('nonce')).toBe('n1');
    expect(s.recorded()).toBe(0);
    await flush();
    expect(loaded).toBe(false);
    fresh!.settle('load');
    await ready;
    expect(loaded).toBe(true);
    // Its wait's listeners are gone, and nothing is left to retry.
    expect(fresh!.listeners.load.size + fresh!.listeners.error.size).toBe(0);
    expect(s.recorded()).toBe(0);
    expect(s.retry(ME)).toBeNull();
  });

  it('a fresh link that fails too lets the load go ahead, and is asked for again next time', async () => {
    const page = new FakePage();
    const s = styleRetry(page, STYLE_RETRY_WAIT_MS, isFake);
    page.addSheet('/assets/a-B1x_2.css').settle('error');
    const ready = s.retry(ME)!;
    const [fresh] = page.links('/assets/a-B1x_2.css');
    fresh!.settle('error');
    await ready;
    expect(s.recorded()).toBe(1);
    const again = s.retry(ME)!;
    expect(page.links('/assets/a-B1x_2.css')).toHaveLength(1);
    page.links('/assets/a-B1x_2.css')[0]!.settle('load');
    await again;
    expect(s.recorded()).toBe(0);
  });

  it('two loads at once make one link for one address, and both wait for it', async () => {
    const page = new FakePage();
    const s = styleRetry(page, STYLE_RETRY_WAIT_MS, isFake);
    page.addSheet('/assets/deathRecap-DXlP0AVN.css').settle('error');
    const first = s.retry(ME)!;
    const second = s.retry(ME);
    expect(second).not.toBeNull();
    expect(page.links('/assets/deathRecap-DXlP0AVN.css')).toHaveLength(1);
    let done = 0;
    void first.then(() => done++);
    void second!.then(() => done++);
    await flush();
    expect(done).toBe(0);
    page.links('/assets/deathRecap-DXlP0AVN.css')[0]!.settle('load');
    await Promise.all([first, second]);
    expect(done).toBe(2);
    expect(page.head).toHaveLength(1);
  });

  it('a link that never answers holds the load STYLE_RETRY_WAIT_MS at most; the link stays in the page', async () => {
    vi.useFakeTimers();
    const page = new FakePage();
    const s = styleRetry(page, STYLE_RETRY_WAIT_MS, isFake);
    page.addSheet('/assets/slow-Q9.css').settle('error');
    let loaded = false;
    void s.retry(ME)!.then(() => (loaded = true));
    await vi.advanceTimersByTimeAsync(STYLE_RETRY_WAIT_MS - 1);
    expect(loaded).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(loaded).toBe(true);
    const [fresh] = page.links('/assets/slow-Q9.css');
    expect(fresh!.isConnected).toBe(true);
    expect(fresh!.listeners.load.size + fresh!.listeners.error.size).toBe(0);
    expect(STYLE_RETRY_WAIT_MS).toBeLessThanOrEqual(5000);
  });

  it('keeps only stylesheet links, drops one that has left the page, and holds no event', () => {
    const page = new FakePage();
    const s = styleRetry(page, STYLE_RETRY_WAIT_MS, isFake);
    const script = page.createElement();
    script.rel = 'modulepreload';
    script.isConnected = true;
    page.capture[0]!({ target: script });
    page.capture[0]!({ target: { tagName: 'IMG' } });
    expect(s.recorded()).toBe(0);
    const gone = page.addSheet('/assets/gone-Z0.css');
    gone.settle('error');
    expect(s.recorded()).toBe(1);
    page.head.splice(page.head.indexOf(gone), 1);
    gone.isConnected = false;
    expect(s.retry(ME)).toBeNull();
    expect(s.recorded()).toBe(0);
    expect(page.links('/assets/gone-Z0.css')).toHaveLength(0);
  });

  it('adds one capture listener, once, the same function for the page\'s life', async () => {
    const page = new FakePage();
    const s = styleRetry(page, STYLE_RETRY_WAIT_MS, isFake);
    expect(page.capture).toEqual([s.listener]);
    page.addSheet('/assets/a-B1x_2.css').settle('error');
    const r = s.retry(ME)!;
    page.links('/assets/a-B1x_2.css')[0]!.settle('load');
    await r;
    expect(page.capture).toEqual([s.listener]);
  });

  // GPT's review (MASTER 20 Dec 03:28 UTC): a load waits only for its own chunk's stylesheets. Each loader names its chunk
  // (game/lazyChunks.ts); a failed link is its own when the file is `<chunk>-<hash>.css` (Vite's name for a chunk's
  // stylesheet). Any other failed link is asked for again too, but no load waits for it.
  it("a stalled retry of one panel's stylesheet doesn't hold another panel's load", async () => {
    vi.useFakeTimers();
    const page = new FakePage();
    const s = styleRetry(page, STYLE_RETRY_WAIT_MS, isFake);
    page.addSheet('/assets/deathRecap-DXlP0AVN.css').settle('error');
    let recap = false;
    void s.retry(['deathRecap'])!.then(() => (recap = true));
    // The recap's fresh link stalls; the range picker opens meanwhile, nothing of its own failed: no wait.
    expect(s.retry(['rangePicker'])).toBeNull();
    await vi.advanceTimersByTimeAsync(10);
    expect(recap).toBe(false);
    expect(page.links('/assets/deathRecap-DXlP0AVN.css')).toHaveLength(1);
  });

  it("with both failed, each load waits for its own stylesheet only", async () => {
    vi.useFakeTimers();
    const page = new FakePage();
    const s = styleRetry(page, STYLE_RETRY_WAIT_MS, isFake);
    page.addSheet('/assets/deathRecap-DXlP0AVN.css').settle('error');
    page.addSheet('/assets/rangePicker-DDm97bFs.css').settle('error');
    let recap = false;
    let picker = false;
    void s.retry(['deathRecap'])!.then(() => (recap = true));
    void s.retry(['rangePicker'])!.then(() => (picker = true));
    expect(page.head).toHaveLength(2);
    page.links('/assets/rangePicker-DDm97bFs.css')[0]!.settle('load');
    await vi.advanceTimersByTimeAsync(10);
    expect(picker).toBe(true);
    expect(recap).toBe(false);
    page.links('/assets/deathRecap-DXlP0AVN.css')[0]!.settle('load');
    await vi.advanceTimersByTimeAsync(0);
    expect(recap).toBe(true);
  });

  it("a failed stylesheet no chunk owns (the page's own, a name it can't tell) is asked for again, and no load waits for it", async () => {
    const page = new FakePage();
    const s = styleRetry(page, STYLE_RETRY_WAIT_MS, isFake);
    const shared = page.addSheet('/assets/index-bermLw3Z.css');
    shared.settle('error');
    // (Its name only starts like the chunk's: deathRecapExtra-… is not deathRecap's.)
    const like = page.addSheet('/assets/deathRecapExtra-AA.css');
    like.settle('error');
    expect(s.retry(['deathRecap'])).toBeNull();
    expect(shared.isConnected).toBe(false);
    expect(page.links('/assets/index-bermLw3Z.css')).toHaveLength(1);
    expect(page.links('/assets/deathRecapExtra-AA.css')).toHaveLength(1);
    expect(s.recorded()).toBe(0);
  });

  it('a page of the menu waits for every one that failed: its sheets are shared among several (menuAgain.ts)', async () => {
    const page = new FakePage();
    const s = styleRetry(page, STYLE_RETRY_WAIT_MS, isFake);
    expect(s.retry(null)).toBeNull();
    page.addSheet('/assets/collectionFrame-DmEP0FdQ.css').settle('error');
    page.addSheet('/assets/armoryPage-DTdAwArE.css').settle('error');
    let ready = false;
    void s.retry(null)!.then(() => (ready = true));
    page.links('/assets/armoryPage-DTdAwArE.css')[0]!.settle('load');
    await new Promise((r) => setTimeout(r, 0));
    expect(ready).toBe(false);
    page.links('/assets/collectionFrame-DmEP0FdQ.css')[0]!.settle('load');
    await new Promise((r) => setTimeout(r, 0));
    expect(ready).toBe(true);
  });
});
