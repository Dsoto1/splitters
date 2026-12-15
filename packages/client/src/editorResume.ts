/**
 * Back to MapMaker after a reload (QUEUE bug, owner 2026-11-15). A long session can wear the tab down until a reload
 * (or Chrome's "Aw, Snap!") is the way out, and that used to land on the main menu. While MapMaker is open (its Test
 * included) this tab's session storage names the map being made; a reload of the tab opens MapMaker on it again: its
 * unsaved draft when it has one (mapSaving.ts keeps it), else the saved copy, the official map or the template it
 * was remixed from. Session storage is this tab's own (it outlives a reload and a crashed page, not the tab), so a new
 * tab, a link or the menu still start as they always did; leaving MapMaker for the menu forgets it.
 */

const KEY = 'tiletrigger.editorResume';

export interface EditorResume {
  /** The map's id (its draft, its saved copy, or the official map with that id). */
  id: string;
  name: string;
  /** The template a remix came from (a remix not yet edited has no draft or saved copy). */
  parentId?: string;
}

export function rememberEditorMap(r: EditorResume): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(r));
  } catch {
    // No storage: a reload goes to the menu, as before.
  }
}

export function forgetEditorMap(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing kept.
  }
}

/** This page load is a reload of a tab that had MapMaker open: the map to reopen, else null. */
export function editorResumeOnReload(): EditorResume | null {
  try {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    if (nav?.type !== 'reload') return null;
    const r = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as EditorResume | null;
    return r && typeof r.id === 'string' ? r : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- the editing session (docs/MAPMAKER_SAVE_RECOVERY.md)

const SESSION_KEY = 'tiletrigger.editorSession';
/** When this tab's storage can't keep it: one for this page. */
let pageSession: string | null = null;

const newSessionId = () => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/**
 * This tab's editing session: its drafts are its own (MR03). Kept in sessionStorage, so a reload keeps it; a duplicated
 * tab copies sessionStorage, so claimEditorSession gives it its own.
 */
export function editorSessionId(): string {
  try {
    let id = sessionStorage.getItem(SESSION_KEY);
    if (!id) sessionStorage.setItem(SESSION_KEY, (id = newSessionId()));
    return id;
  } catch {
    return (pageSession ??= newSessionId());
  }
}

/**
 * Hold this tab's session with a Web Lock for as long as the page lives. Another tab already holding it (a duplicated
 * tab) means this one takes a new id. Resolves the id this tab keeps (the same one without Web Locks).
 */
export async function claimEditorSession(id: string): Promise<string> {
  const locks = (globalThis.navigator as Navigator | undefined)?.locks;
  if (!locks?.request) return id;
  const claim = (name: string) =>
    new Promise<boolean>((resolve) => {
      void locks
        .request(`tiletrigger-editor-${name}`, { ifAvailable: true }, (lock) => {
          resolve(!!lock);
          // Held until the page goes.
          return lock ? new Promise<void>(() => {}) : undefined;
        })
        .catch(() => resolve(true));
    });
  if (await claim(id)) return id;
  const fresh = newSessionId();
  try {
    sessionStorage.setItem(SESSION_KEY, fresh);
  } catch {
    pageSession = fresh;
  }
  await claim(fresh);
  return fresh;
}
