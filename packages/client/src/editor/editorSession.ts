/**
 * MapMaker's editing session (docs/MAPMAKER_SAVE_RECOVERY.md), apart from editorResume.ts: main.ts reads that one as
 * the menu starts, and only MapMaker needs this (docs/LOADING.md: the menu's first JS holds only what the menu draws).
 */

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
