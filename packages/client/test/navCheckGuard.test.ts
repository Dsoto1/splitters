import { beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage } from './memoryIndexedDb.ts';
import { clearNavCheck, markNavCheck, takeCrashedCheck } from '../src/editor/navCheckGuard.ts';

/**
 * The navigation check's crash-loop guard (docs/perf/2026-11-29-mapmaker-stjasper.md fix 1a): a mark while a check
 * runs, taken away when it answers, is stopped or the page closes; MapMaker started with the mark still there (the
 * last session crashed in a check) opens with navigation checks off and a notice that turns them back on.
 */
describe('crash-loop guard', () => {
  it('marks a running check and finds it at the next start only if it never finished', () => {
    const s = memoryStorage();
    expect(takeCrashedCheck(s)).toBe(null);
    markNavCheck('map_a', s);
    clearNavCheck(s);
    expect(takeCrashedCheck(s)).toBe(null);
    markNavCheck('map_a', s);
    // (The tab died here.)
    expect(takeCrashedCheck(s)).toMatchObject({ map: 'map_a' });
    // One safe start per crash: the next start is a normal one.
    expect(takeCrashedCheck(s)).toBe(null);
  });

  describe('in MapMaker', () => {
    const posted: unknown[] = [];
    let worker: { onmessage?: (e: { data: unknown }) => void; terminate: () => void; postMessage: (m: unknown) => void; ended: boolean } | null = null;
    const listeners: Record<string, (e?: unknown) => void> = {};

    beforeEach(() => {
      vi.resetModules();
      posted.length = 0;
      vi.stubGlobal('localStorage', memoryStorage());
      vi.stubGlobal('window', { setTimeout, clearTimeout, addEventListener: (k: string, f: (e?: unknown) => void) => (listeners[k] = f) });
      vi.stubGlobal(
        'Worker',
        class {
          onmessage?: (e: { data: unknown }) => void;
          ended = false;
          constructor() {
            worker = this;
          }
          postMessage(m: unknown) {
            posted.push(m);
          }
          terminate() {
            this.ended = true;
          }
        },
      );
    });

    async function checks() {
      const { MapChecks } = await import('../src/editor/mapChecks.ts');
      const notices: string[] = [];
      const doc = { metadata: { id: 'map_a' } };
      const app = {
        doc,
        hints: { computedOn: false, setComputed: () => {} },
        notice: (text: string) => void notices.push(text),
        hideNotice: () => {},
      };
      const c = new MapChecks(app as never);
      c.renderIssues = () => {};
      const nav = (c as unknown as { checkNavigation(d: unknown, t: number): void }).checkNavigation.bind(c);
      return { c, app, doc, notices, nav };
    }

    it('marks a check while it runs, and clears it when it answers or the page closes', async () => {
      const { c, doc, nav } = await checks();
      c.startGuard();
      expect(c.navOff).toBe(false);
      nav(doc, c.navToken);
      expect(posted).toHaveLength(1);
      expect(localStorage.getItem('tiletrigger.editor.navCheck')).toContain('map_a');
      worker!.onmessage!({ data: { k: 'nav', token: c.navToken, result: { issues: [] }, build: { grid: { width: 2010, height: 1510 }, triangles: 1, spans: 1, bbMin: [0, 0, 0], bbMax: [0, 0, 0], wasm: { before: 0, heightfield: 0, compact: 0, done: 0 } } } });
      expect(localStorage.getItem('tiletrigger.editor.navCheck')).not.toBe(null);
      worker!.onmessage!({ data: { k: 'pads', token: c.navToken, issues: [] } });
      expect(localStorage.getItem('tiletrigger.editor.navCheck')).toBe(null);
      // A big map's check (3 M cells): its worker is ended, and its memory with it.
      expect(worker!.ended).toBe(true);
      expect(c.navEnded).toBe(1);
      // A check running as the page closes normally (a reload, the tab closed) is not a crash.
      nav(doc, c.navToken);
      expect(localStorage.getItem('tiletrigger.editor.navCheck')).not.toBe(null);
      listeners.pagehide!();
      expect(localStorage.getItem('tiletrigger.editor.navCheck')).toBe(null);
    });

    it('takes away a mark written before a normal reload during a check (why the e2e writes it as the page starts)', async () => {
      const { doc, nav, c } = await checks();
      nav(doc, c.navToken);
      // The e2e flow's old way: the mark written by hand, then a reload while the map's own check runs.
      markNavCheck('map_a');
      listeners.pagehide!();
      expect(takeCrashedCheck()).toBe(null);
    });

    it('marks a check again when its page comes back from the back/forward cache', async () => {
      const { doc, nav, c } = await checks();
      nav(doc, c.navToken);
      listeners.pagehide!();
      expect(localStorage.getItem('tiletrigger.editor.navCheck')).toBe(null);
      listeners.pageshow!({ persisted: false });
      expect(localStorage.getItem('tiletrigger.editor.navCheck')).toBe(null);
      listeners.pageshow!({ persisted: true });
      expect(takeCrashedCheck()).toMatchObject({ map: 'map_a' });
      // No check running: nothing marked.
      worker!.onmessage!({ data: { k: 'pads', token: c.navToken, issues: [] } });
      listeners.pageshow!({ persisted: true });
      expect(localStorage.getItem('tiletrigger.editor.navCheck')).toBe(null);
    });

    it('opens with navigation checks off after a crash in one, says so, and turns them back on', async () => {
      markNavCheck('map_a');
      const { c, doc, notices, nav } = await checks();
      const validate = vi.spyOn(c, 'validate').mockImplementation(() => {});
      c.startGuard();
      expect(c.navOff).toBe(true);
      expect(notices[0]).toMatch(/closed unexpectedly while it was checking navigation.*checks off/);
      expect(c.navIssues.map((i) => i.code)).toEqual(['nav.off']);
      nav(doc, c.navToken);
      expect(posted).toHaveLength(0);
      c.turnNavOn();
      expect(c.navOff).toBe(false);
      expect(validate).toHaveBeenCalled();
      nav(doc, c.navToken);
      expect(posted).toHaveLength(1);
    });
  });
});
