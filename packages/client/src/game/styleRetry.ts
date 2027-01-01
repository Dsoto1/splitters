/**
 * A lazy chunk's stylesheet asked for again after it failed (M01-css-retry; docs/perf/2026-12-20-m01-recap-retention.md,
 * "A failed stylesheet load").
 *
 * Vite's preload helper puts a chunk's stylesheet in the page as a `<link>` and remembers every stylesheet URL it has
 * asked for, before the answer: once a load fails it never asks again, and the failed link stays in the head. Without
 * this, the death recap (and the Loadout… panel, the range picker) showed unstyled for the rest of the page's life.
 *
 * One capture-phase `error` listener on the document, added once when the module loads, records stylesheet links that
 * failed. Before a lazy chunk loads (game/lazyChunks.ts; the menu's pages: frontend/menuAgain.ts), each recorded link still in the page is swapped for a fresh
 * one with the same address. The load waits only for its own chunk's (GPT's review: another panel's stalled retry must
 * not hold it): a link is the chunk's own when its file is `<chunk>-<hash>.css`, Vite's name for a chunk's stylesheet
 * (each loader names its chunk); any other (the page's own index or vendor sheet, a name it can't tell) is asked for
 * again but waited for by no load. It goes ahead once its own have loaded or failed, or after STYLE_RETRY_WAIT_MS.
 * Nothing here holds a session: the record holds links only, and each is dropped when it is swapped or has left the page.
 */

/** The parts of a `<link>` used here (a real one in the page; a stand-in in tests). */
export interface StyleLink {
  rel: string;
  crossOrigin: string | null;
  readonly isConnected: boolean;
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  addEventListener(type: 'load' | 'error', f: () => void): void;
  removeEventListener(type: 'load' | 'error', f: () => void): void;
  replaceWith(node: StyleLink): void;
}

/** The parts of the document used here. */
export interface StyleDocument {
  addEventListener(type: 'error', f: (e: { target: unknown }) => void, capture: true): void;
  createElement(tag: 'link'): StyleLink;
}

/**
 * How long a chunk's load waits at most for its fresh stylesheet: a stylesheet that neither loads nor fails (a stalled
 * connection; browsers give up on those only after minutes) must not hold the panel back. 4 s: a chunk's stylesheet is
 * a few kB, so a fetch that hasn't answered by then has stalled; and the death recap waits the respawn delay anyway.
 * Past it the panel opens, and the fresh link stays in the page: it styles the panel when it arrives.
 */
export const STYLE_RETRY_WAIT_MS = 4000;

/** Whether `href`'s file is the stylesheet of one of `chunks` (`<chunk>-<hash>.css`, query and fragment aside). */
export const ownSheet = (href: string, chunks: readonly string[]): boolean => {
  const file = href.split(/[?#]/)[0]!.split('/').pop() ?? '';
  return chunks.some((c) => file.length > c.length + 5 && file.startsWith(`${c}-`) && file.endsWith('.css') && /^[\w-]+$/.test(file.slice(c.length + 1, -4)));
};

const isStylesheetLink = (t: unknown): t is StyleLink =>
  !!t && typeof t === 'object' && (t as { tagName?: string }).tagName === 'LINK' && (t as StyleLink).rel === 'stylesheet';

/** The record of failed stylesheet links on one document, and the swap. */
export function styleRetry(doc: StyleDocument, waitMs = STYLE_RETRY_WAIT_MS, isLink: (t: unknown) => t is StyleLink = isStylesheetLink) {
  const failed = new Set<StyleLink>();
  /** Swaps in flight, by address: a second load at the same time waits for the first one's link (one link an address). */
  const swapping = new Map<string, Promise<void>>();
  const prune = () => {
    for (const l of failed) if (!l.isConnected) failed.delete(l);
  };
  // The same function for the page's life; it keeps the failed link only (not the event).
  const onError = (e: { target: unknown }) => {
    const t = e.target;
    if (!isLink(t)) return;
    prune();
    failed.add(t);
  };
  doc.addEventListener('error', onError, true);

  const swap = (old: StyleLink, href: string): Promise<void> =>
    new Promise<void>((resolve) => {
      const fresh = doc.createElement('link');
      fresh.rel = 'stylesheet';
      if (old.crossOrigin !== null) fresh.crossOrigin = old.crossOrigin;
      const nonce = old.getAttribute('nonce');
      if (nonce) fresh.setAttribute('nonce', nonce);
      fresh.setAttribute('href', href);
      let timer: ReturnType<typeof setTimeout> | undefined;
      const done = () => {
        fresh.removeEventListener('load', done);
        fresh.removeEventListener('error', done);
        if (timer !== undefined) clearTimeout(timer);
        resolve();
      };
      fresh.addEventListener('load', done);
      fresh.addEventListener('error', done);
      timer = setTimeout(done, waitMs);
      old.replaceWith(fresh);
    });

  return {
    /**
     * Before the lazy chunk `chunks` names loads: every recorded link swapped; null when none of its own is being asked
     * for (the load goes ahead as it would), else the end of its own swaps. `chunks` null (a page of the menu, whose sheets are shared among
     * several): every one is its own.
     */
    retry(chunks: readonly string[] | null): Promise<void> | null {
      prune();
      if (!failed.size && !swapping.size) return null;
      for (const link of [...failed]) {
        failed.delete(link);
        const href = link.getAttribute('href');
        if (!href || swapping.has(href)) continue;
        const p = swap(link, href).finally(() => swapping.delete(href));
        swapping.set(href, p);
      }
      const own = [...swapping].filter(([href]) => !chunks || ownSheet(href, chunks)).map(([, p]) => p);
      return own.length ? Promise.all(own).then(() => undefined) : null;
    },
    /** How many failed links are recorded (tests). */
    recorded: () => failed.size,
    /** The listener (tests: it stays the same function). */
    listener: onError,
  };
}

/** The page's one record, made when this module loads (with the menu); none without a document (tests that import session code). */
export const pageStyles = typeof document === 'undefined' ? null : styleRetry(document as unknown as StyleDocument);
