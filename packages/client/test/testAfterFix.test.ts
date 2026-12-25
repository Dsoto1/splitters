// Test pressed right after the edit that mends the map (editor/mapChecks.ts, `askAgain`): the navigation check answers
// about a second after an edit, and until 2026-12-25 its last answer counted, so a zipline just moved clear of a wall
// kept the Test shut ("Fix 1 error before testing"). The map is checked at once instead, and the Test starts with the
// answer. A map whose errors are still there is refused as before.
import { EditHistory, applyCommand, initPhysics, newMapDocument, type EditCommand, type MapDocument } from '@tiletrigger/shared';
import { initNavigation } from '@tiletrigger/shared/match';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EditorApp as App } from '../src/editor/editorApp.ts';
import { runMapTest, type FromMapTest, type ToMapTest } from '../src/editor/mapTestWorkerCore.ts';
import { FakeElement } from './fakeDom.ts';
import { memoryStorage } from './memoryIndexedDb.ts';

/** What of MapMaker this test doesn't look at (panels, the view's parts): whatever is asked of it does nothing. */
const idle: unknown = new Proxy(() => undefined, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? () => [][Symbol.iterator]() : idle), set: () => true, apply: () => idle });
const stub = <T extends object>(o: T): T => new Proxy(o, { get: (t, k, r) => (k in t ? Reflect.get(t, k, r) : idle) });
class El extends FakeElement {
  id = '';
  override value = '0';
  style: Record<string, string> = {};
  setAttribute(): void {}
  getContext(): unknown {
    return idle;
  }
}
const els = new Map<string, El>();
const byId = (id: string): El => {
  if (!els.has(id)) els.set(id, new El('div'));
  return els.get(id)!;
};
const quiet = { addEventListener: () => undefined, removeEventListener: () => undefined };
vi.stubGlobal('localStorage', memoryStorage());
vi.stubGlobal('OffscreenCanvas', El);
vi.stubGlobal('document', { createElement: (tag: string) => new El(tag), createTextNode: (t: string) => Object.assign(new El('text'), { textContent: t }), getElementById: byId, hasFocus: () => true, ...quiet });
// (Its timers are whatever stands in for them, the fake clock below; the physics engine reads the time from `window` when there is one.)
vi.stubGlobal('window', { performance, devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720, location: { search: '', href: 'http://localhost/' }, matchMedia: () => ({ matches: false, ...quiet }), setTimeout: (f: () => void, ms: number) => setTimeout(f, ms), clearTimeout: (t: number) => clearTimeout(t), ...quiet });
vi.mock('../src/mapIndex.ts', () => ({ MAP_INDEX: [], loadBuiltInMap: async () => null, isBuiltInMap: () => false }));
vi.mock('../src/publishedMaps.ts', () => ({ publishedMaps: async () => new Map(), builtInNewerThanPublished: async () => false }));

/** The check workers, their work done here: each answers once `answers()` is awaited. */
const work: Promise<void>[] = [];
const asked: string[] = [];
vi.mock('../src/editor/newMapTestWorker.ts', () => ({
  newMapTestWorker: () => {
    const w = {
      onmessage: null as ((e: { data: FromMapTest }) => void) | null,
      ended: false,
      terminate: () => void (w.ended = true),
      postMessage: (m: ToMapTest) => {
        asked.push(m.k);
        work.push(runMapTest(structuredClone(m), (a) => !w.ended && w.onmessage?.({ data: a })));
      },
    };
    return w;
  },
}));
const { EditorApp } = await import('../src/editor/editorApp.ts');
const { MapChecks } = await import('../src/editor/mapChecks.ts');

const ZIP = 'zipline1';
const through = { position: [0, 0, 0], end: [0, 0, 16] } as const;
const clear = { position: [24, 0, -12], end: [2, 0, 24] } as const;
const short = { position: [24, 0, -12], end: [0, 0, 1] } as const;

/** MapMaker with one room at the origin on a yard, a start beside it, and a zipline through the room's wall. */
function maker() {
  const blank = newMapDocument('Zipline');
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = -3; x <= 5; x++) for (let y = -4; y <= 4; y++) tiles.push({ id: `t_${x}_${y}`, tile: x || y ? 'core.yard' : 'core.room', x, y, z: 0, rotation: 0 } as MapDocument['classicStructure']['tiles'][number]);
  const entities = [
    { id: 'spawn_one', kind: 'spawn', position: [20, 0, -20], yaw: 0, faction: null },
    { id: ZIP, kind: 'zipline', ...through },
  ] as unknown as MapDocument['entities'];
  const history = new EditHistory({ ...blank, classicStructure: { ...blank.classicStructure, tiles }, entities });
  const started: MapDocument[] = [];
  const said: string[] = [];
  const stands = {
    history,
    active: true,
    issuesNow: [],
    setPieceLib: new Map(),
    level: 0,
    selection: { tiles: [], entities: [], setPieces: [] },
    designer: { on: false },
    terrain: stub({ autoPaint: false }),
    pieces: stub({ myPieces: new Map() }),
    outliner: stub({ flagsRev: 0, shown: (d: MapDocument) => d }),
    saving: { scheduleAutosave: () => undefined },
    view: stub({}),
    hints: { computedOn: false, setComputed: () => undefined },
    mapTest: { issues: () => [] },
    mapBoxes: () => [],
    shownGround: null,
    updateSelectionVisuals: () => undefined,
    renderLevels: () => undefined,
    adoptSelection: () => false,
    setPartPick: () => undefined,
    keepInPlace: () => undefined,
    host: stub({ startTest: (r: { map: MapDocument }) => void started.push(r.map) }),
    toast: (text: string) => void said.push(text),
  };
  const app = stub(Object.create(EditorApp.prototype, Object.getOwnPropertyDescriptors(stands)) as App);
  const checks = new MapChecks(app);
  Object.defineProperty(app, 'checks', { value: checks });
  const line = (z: { position: readonly number[]; end: readonly number[] }): EditCommand => {
    const before = app.doc.entities.find((e) => e.id === ZIP)!;
    return { kind: 'updateEntities', before: [before], after: [{ ...before, ...z } as typeof before] };
  };
  return {
    app,
    checks,
    started,
    said,
    /** What MapMaker does each frame. */
    frame: () => app.refresh(false),
    move: (z: Parameters<typeof line>[0]) => app.run('Move', line(z)),
    /** Where the zipline of the map the Test was given starts. */
    played: () => started.map((m) => (m.entities.find((e) => e.id === ZIP) as { position: number[] }).position[0]),
  };
}
/** So long passes (ms), with whatever the workers were given in it done. */
const pass = async (ms: number): Promise<void> => {
  vi.advanceTimersByTime(ms);
  while (work.length) await work.shift();
};
/** An edit checked to the end: the map's own checks, then navigation. */
const checked = async (): Promise<void> => {
  await pass(120);
  await pass(900);
};

beforeAll(async () => {
  await Promise.all([initPhysics(), initNavigation()]);
});
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  work.length = asked.length = 0;
});
afterEach(() => vi.useRealTimers());

describe('Test right after the edit that mends the map', () => {
  it('a zipline through a wall is refused, with the reason', async () => {
    const m = maker();
    m.frame();
    await checked();
    m.app.test();
    expect([m.started.length, m.said]).toEqual([0, ['Fix 1 error before testing: Zipline 1: something solid is in the way of the cable or of riders hanging under it (raise the posts or move them)']]);
  });

  for (const [when, between] of [
    ['before the next frame', async () => undefined],
    ['a frame later', async (m) => m.frame()],
    ['while its check waits', async (m) => (m.frame(), await pass(500))],
  ] as [string, (m: ReturnType<typeof maker>) => Promise<void>][])
    it(`moved clear, Test ${when}: the map is checked at once, and the Test starts on it`, async () => {
      const m = maker();
      m.frame();
      await checked();
      m.move(clear);
      await between(m);
      m.app.test();
      expect([m.started.length, m.said]).toEqual([0, ['Checking your last edit first…']]);
      m.frame();
      // (No second to wait: the clock hardly moves.)
      for (let i = 0; i < 4; i++) await pass(1);
      expect(m.played()).toEqual([24]);
      expect(m.said).toHaveLength(1);
      expect(m.checks.allIssues().filter((i) => i.severity === 'error')).toEqual([]);
    });

  it('moved, but still through the wall: refused once it is checked', async () => {
    const m = maker();
    m.frame();
    await checked();
    m.move({ position: [0.5, 0, 0], end: [0, 0, 16] });
    m.frame();
    m.app.test();
    for (let i = 0; i < 4; i++) await pass(1);
    expect(m.started).toEqual([]);
    expect(m.said).toEqual(['Checking your last edit first…', expect.stringMatching(/^Fix 1 error before testing: Zipline 1: something solid/)]);
  });

  it('an edit made meanwhile drops it; so does leaving MapMaker', async () => {
    const m = maker();
    m.frame();
    await checked();
    m.move(clear);
    m.frame();
    m.app.test();
    m.move({ ...clear, position: [23, 0, -12] });
    m.frame();
    await checked();
    expect(m.started).toEqual([]);
    m.move(through);
    m.frame();
    await checked();
    m.move(clear);
    m.frame();
    m.app.test();
    (m.app as { active: boolean }).active = false;
    await checked();
    expect(m.started).toEqual([]);
  });

  it("the map's own errors are those of the map as it is, a frame after the edit or not", async () => {
    const m = maker();
    m.frame();
    await checked();
    m.move(short);
    m.app.test();
    expect([m.started.length, m.said]).toEqual([0, [expect.stringMatching(/^Fix 1 error before testing: Zipline 1 is 1\.0 m long/)]]);
    m.move(clear);
    m.app.test();
    for (let i = 0; i < 4; i++) await pass(1);
    expect(m.played()).toEqual([24]);
  });

  it('nothing in the way: the Test starts at once, whatever is still to be checked', async () => {
    const m = maker();
    m.move(clear);
    m.frame();
    await checked();
    m.move({ ...clear, position: [22, 0, -12] });
    m.app.test();
    expect([m.played(), m.said]).toEqual([[22], []]);
  });
});
