import { pageStyles } from '../game/styleRetry.ts';
import { el } from './setupControls.ts';

/**
 * A part of the menu that is a file of its own and did not come (docs/LOADING.md, "When a page of the menu doesn't load"): Characters, the Armory,
 * Story, Change Mode, the Bots window, Match Setup's sectors and combat rules, Options' list of keys, and Profile's weapon table. In its place stand a
 * sentence and one button, the same for all.
 * A press asks for the file again. A browser that keeps a failed import for as long as the page lives (Chromium 141 does, 159 doesn't) can't have it
 * that way: there the game is loaded anew and the menu opens the same page again, with what stood only in memory. Never by itself, and never while
 * the site doesn't answer: offline a reload would lose the page.
 */
const KEY = 'tiletrigger.menuAgain';
/** What starts something else than the menu from the address (main.ts): it goes, or an invite played before would be played again. */
const STARTS = ['mode', 'tutorial', 'range', 'offline', 'join', 'party', 'autojoin'];

/** A file of the menu asked for; a style sheet that failed before comes first (Vite asks for each only once: game/styleRetry.ts). */
export function withLook<T>(load: () => Promise<T>): Promise<T> {
  const sheets = pageStyles?.retry(null);
  return sheets ? sheets.then(load) : load();
}

/** Loads the game anew; its menu opens `place` again (placeBefore). False: the site doesn't answer, and nothing was done. */
async function loadAnew(place: object, wanted: () => boolean): Promise<boolean> {
  const answers = await fetch(location.pathname, { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(8000) }).then(() => true, () => false);
  if (!answers || !wanted()) return answers;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(place));
  } catch {
    // No storage: the menu opens on its main page.
  }
  const at = new URL(location.href);
  for (const k of STARTS) at.searchParams.delete(k);
  history.replaceState(history.state, '', at);
  location.reload();
  return true;
}

/** Where the menu was as the game was loaded anew, or null. Used once. */
export function placeBefore(): object | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw !== null) sessionStorage.removeItem(KEY);
    const place: unknown = JSON.parse(raw ?? 'null');
    return typeof place === 'object' ? place : null;
  } catch {
    return null;
  }
}

/**
 * The sentence and its button. `what` did not load; `load` asks for it again, `open` shows it once it is there; `place`: where the menu is, for the
 * game loaded anew; null over a match (the pause menu), which that would leave: there it is only asked for again. `id`: the button's, where another
 * part may be missing on the same page.
 */
export function didNotLoad(o: { what: string; load(): Promise<unknown>; open(): void; place: (() => object) | null; id?: string }): { line: HTMLElement; button: HTMLButtonElement } {
  const say = el('p', { class: 'hint d-note', role: 'alert', textContent: `${o.what} did not load: check your connection and try again.` });
  const button = el('button', { type: 'button', class: 'primary d-chip on', id: o.id ?? 'load-again', textContent: 'Try again', title: 'If your browser can’t ask for it again, the game loads anew and comes back here' });
  let asking = false;
  const ask = async () => {
    asking = true;
    button.textContent = 'Loading…';
    const came = await o.load().then(() => true, () => false);
    if (came) return o.open();
    // (Gone from the page meanwhile: the player is somewhere else, and stays there.)
    const wanted = () => button.isConnected;
    if (!wanted() || (o.place && (await loadAnew(o.place(), wanted)))) return;
    asking = false;
    button.textContent = 'Try again';
    say.textContent = o.place ? 'Still no connection. Nothing is lost here: check it and try again.' : 'Still not there. The match goes on without it.';
  };
  button.addEventListener('click', () => !asking && void ask());
  // (Enter held down since the press that opened the page is no answer to it.)
  button.addEventListener('keydown', (e) => e.repeat && e.preventDefault());
  return { line: el('div', { class: 'late' }, say, button), button };
}
