/**
 * The match's loading screen (index.html `#loading-screen`, docs/LOADING.md "Starting a match"), staged: from Start
 * match's click the map's card (picture, name, mode) and the progress bar; partway through the match's info (the
 * goal) and the Tab board join it (game/session.ts); then it fades into the countdown. Kept tiny and free of game
 * code: the menu's chunk shows it before the match code has loaded.
 */

import { orShot } from './frontend/mapThumbs.ts';

const $ = (id: string): HTMLElement | null => document.getElementById(id);

export interface LoadingCard {
  name: string;
  /** The mode's label ("Team Deathmatch"). */
  mode?: string;
  /** The map's picture, when there is one. */
  picture?: string | null;
}

/** A map's picture for its card: its maker's own (a map of a player's may carry a built-in map's id), else what ships for its id (`shipped`), else none. */
export const cardPicture = (map: { id: string; thumbnail?: string }, shipped: ((id: string) => string | null) | undefined): string | null => map.thumbnail ?? shipped?.(map.id) ?? null;

/** How long the loading screen takes to fade into the first view (ms; style.css `.ls-out`): `calm` with Reduce flashing on. */
export const LOADING_FADE_MS = { plain: 350, calm: 800 } as const;
export const loadingFadeMs = (): number => LOADING_FADE_MS[document.documentElement.classList.contains('calm') ? 'calm' : 'plain'];

/** Show the loading screen on its own (the rest of the HUD hidden until the match lets us in), with the map's card. */
export function showLoadingScreen(card: LoadingCard | null, progress = 0): void {
  const hud = $('hud');
  const screen = $('loading-screen');
  if (!hud || !screen) return;
  hud.classList.add('only-loading');
  hud.classList.remove('ls-staged');
  screen.classList.remove('ls-out');
  hud.hidden = false;
  screen.hidden = false;
  if (card) setLoadingCard(card);
  setLoadingProgress(progress);
  setLoadingDetail('');
}

/** The picture the card was last given. */
const asked = new WeakMap<HTMLImageElement, string | null>();
/** The card's name, mode and picture (missing fields are kept as they are). */
export function setLoadingCard(card: Partial<LoadingCard> & { goal?: string }): void {
  const screen = $('loading-screen');
  if (!screen) return;
  const set = (sel: string, text: string | undefined) => {
    const el = screen.querySelector<HTMLElement>(sel);
    if (el && text !== undefined) el.textContent = text;
  };
  set('b', card.name);
  set('.ls-mode', card.mode);
  set('.ls-goal', card.goal);
  const img = screen.querySelector<HTMLImageElement>('.ls-pic');
  if (img && card.picture !== undefined) {
    // (The match says its card again once its map is in: the picture that stands there, or stands in for it, is left alone.)
    if (!card.picture) {
      img.hidden = true;
      asked.set(img, null);
    } else if (asked.get(img) !== card.picture) {
      if (!asked.has(img)) orShot(img, () => (img.hidden = true));
      asked.set(img, card.picture);
      // (Not the last match's picture until this one is in.)
      img.removeAttribute('src');
      img.src = card.picture;
      img.hidden = false;
    }
  }
}

/** The bar: 0..1 (it never goes back). */
export function setLoadingProgress(progress: number): void {
  const bar = $('loading-screen')?.querySelector<HTMLElement>('.bar i');
  if (!bar) return;
  const now = Number.parseFloat(bar.style.width) || 0;
  const want = Math.round(Math.min(1, Math.max(0, progress)) * 100);
  if (want >= now || want === 0) bar.style.width = `${want}%`;
}

/** The line under the bar naming what the start still waits for ("" clears it: game/spawnView.ts spawnGateLine). */
export function setLoadingDetail(text: string): void {
  const el = $('loading-screen')?.querySelector<HTMLElement>('.ls-detail');
  if (el && el.textContent !== text) el.textContent = text;
}

/** Why a session ended when the player left a slow start (game/startProgress.ts): their choice, not a failure. */
export const START_CANCELLED = 'Start cancelled';

/** How the menu's status line shows a session's end: the player's own choice as a note, anything else as an error. */
export function menuStatusKind(text: string): 'note' | 'error' {
  return text === START_CANCELLED ? 'note' : 'error';
}

/** Start match failed before the match began: take the screen down (the menu comes back). */
export function hideLoadingScreen(): void {
  const hud = $('hud');
  const screen = $('loading-screen');
  if (screen) screen.hidden = true;
  if (hud?.classList.contains('only-loading')) {
    hud.classList.remove('only-loading', 'ls-staged');
    hud.hidden = true;
  }
}
