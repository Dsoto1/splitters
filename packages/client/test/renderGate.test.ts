/**
 * MapMaker draws only when it needs to (editor/renderGate.ts, docs/PERF_EDITOR_IDLE_2026-11-24.md): every frame while
 * something changes, a few a second at rest with the active meshes frozen, thawed before the next changed frame.
 */
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import '@babylonjs/core/Materials/standardMaterial';
import { Scene } from '@babylonjs/core/scene';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ACTIVE_MS, AWAY_FPS, GIVE_UP_MS, IDLE_FPS, REST_MAX_MS, REST_SHARE, RenderGate, frameKind, sameSignature } from '../src/editor/renderGate.ts';

describe('frameKind', () => {
  it('draws every frame while active, then at the rest rate', () => {
    expect(frameKind(100, { activeUntil: 200, lastRender: 99 }, true)).toBe('full');
    expect(frameKind(300, { activeUntil: 200, lastRender: 290 }, true)).toBe('skip');
    expect(frameKind(290 + 1000 / IDLE_FPS, { activeUntil: 200, lastRender: 290 }, true)).toBe('idle');
    // Not focused: slower still.
    expect(frameKind(290 + 1000 / IDLE_FPS, { activeUntil: 200, lastRender: 290 }, false)).toBe('skip');
    expect(frameKind(290 + 1000 / AWAY_FPS, { activeUntil: 200, lastRender: 290 }, false)).toBe('idle');
  });

  it('compares signatures number for number', () => {
    expect(sameSignature([1, 2, NaN], [1, 2, NaN])).toBe(true);
    expect(sameSignature([1, 2], [1, 3])).toBe(false);
    expect(sameSignature([1, 2], [1, 2, 3])).toBe(false);
  });
});

describe('RenderGate', () => {
  afterEach(() => vi.restoreAllMocks());

  const setup = () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const camera = new FreeCamera('c', new Vector3(0, 5, -10), scene);
    scene.activeCamera = camera;
    CreateBox('b', {}, scene);
    const gate = new RenderGate(scene, null);
    // (A NullEngine scene never reports ready, so Babylon's own freeze would wait: count the calls instead.)
    const frozen = { on: false, freezes: 0, thaws: 0 };
    vi.spyOn(scene, 'isReady').mockReturnValue(true);
    vi.spyOn(scene, 'freezeActiveMeshes').mockImplementation(() => {
      frozen.on = true;
      frozen.freezes++;
      return scene;
    });
    vi.spyOn(scene, 'unfreezeActiveMeshes').mockImplementation(() => {
      frozen.on = false;
      frozen.thaws++;
      return scene;
    });
    return { scene, camera, gate, frozen };
  };

  it('rests and freezes once nothing changes, and thaws on a change before drawing', () => {
    const { scene, camera, gate, frozen } = setup();
    let now = 0;
    const step = (key: number[] = [0]) => {
      now += 16;
      vi.spyOn(performance, 'now').mockReturnValue(now);
      const drew = gate.frame(now, false, key);
      if (drew) scene.render();
      return drew;
    };
    // The first frames are active (the signature is new).
    expect(step()).toBe(true);
    for (let t = 0; t < ACTIVE_MS + 100; t += 16) step();
    // At rest: about IDLE_FPS frames a second, frozen.
    let drawn = 0;
    for (let t = 0; t < 1000; t += 16) if (step()) drawn++;
    expect(drawn).toBeGreaterThanOrEqual(IDLE_FPS - 2);
    expect(drawn).toBeLessThanOrEqual(IDLE_FPS + 2);
    expect(frozen.on).toBe(true);
    // Worked out afresh about once a second at rest.
    expect(frozen.freezes).toBeGreaterThanOrEqual(1);
    expect(frozen.freezes).toBeLessThanOrEqual(2);
    // The camera moves: thawed, drawn this frame.
    camera.position.x += 1;
    expect(step()).toBe(true);
    expect(frozen.on).toBe(false);
    for (let t = 0; t < ACTIVE_MS + 100; t += 16) step();
    // A mesh added, or the app's key changing (an edit), wakes it too.
    CreateBox('b2', {}, scene);
    expect(step()).toBe(true);
    expect(frozen.on).toBe(false);
    for (let t = 0; t < ACTIVE_MS + 100; t += 16) step();
    expect(step([1])).toBe(true);
    for (let t = 0; t < 100; t += 16) expect(step([1])).toBe(true);
    // Busy (a drag, a held key): every frame.
    for (let t = 0; t < ACTIVE_MS + 100; t += 16) step([1]);
    now += 16;
    expect(gate.frame(now, true, [1])).toBe(true);
    gate.dispose();
  });
});

describe('MapMaker and a slow graphics card', () => {
  afterEach(() => vi.restoreAllMocks());

  /**
   * MapMaker in front of a card that needs `ms` for a picture and works them off one after the other. `rest` and `busy` go
   * on for that long (ms) at 60 frames a second (the browser gives none while two pictures wait) and tell the pictures
   * asked for: when, and how many the card still had. `tells`: its fences are answered.
   */
  const card = (ms: number, tells = true) => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    scene.activeCamera = new FreeCamera('c', new Vector3(0, 5, -10), scene);
    vi.spyOn(scene, 'isReady').mockReturnValue(false);
    let now = 1000;
    let free = 0;
    const waiting: number[] = [];
    Object.assign(engine, {
      _gl: {
        SYNC_GPU_COMMANDS_COMPLETE: 1,
        TIMEOUT_EXPIRED: 2,
        isContextLost: () => false,
        flush: () => {},
        deleteSync: () => {},
        fenceSync: () => {
          free = Math.max(free, now) + ms;
          waiting.push(free);
          return { done: free };
        },
        clientWaitSync: (f: { done: number }) => (!tells || now < f.done ? 2 : 3),
      },
    });
    const gate = new RenderGate(scene, null);
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const run = (forMs: number, busy: boolean) => {
      const asked: { at: number; ahead: number }[] = [];
      for (const end = now + forMs; now < end; now += 16) {
        const ahead = waiting.filter((d) => d > now).length;
        if (ahead >= 2 || !gate.frame(now, busy, [0])) continue;
        asked.push({ at: now, ahead });
        gate.drawn();
      }
      return asked;
    };
    return { gate, rest: (forMs: number) => run(forMs, false), busy: (forMs: number) => run(forMs, true), pause: (forMs: number) => void (now += forMs) };
  };
  const most = (asked: { ahead: number }[]): number => Math.max(...asked.map((a) => a.ahead));
  const gaps = (asked: { at: number }[]): number[] => asked.slice(1).map((a, i) => a.at - asked[i]!.at);

  it('at rest leaves it free half of the time, and never has it draw two pictures behind each other', () => {
    const view = card(300);
    view.busy(3000);
    view.rest(4000);
    const asked = view.rest(12000);
    expect(most(asked)).toBe(0);
    expect(Math.min(...gaps(asked))).toBeGreaterThanOrEqual(300 * REST_SHARE - 4);
    // Still a picture now and then: what changes without telling shows.
    expect(Math.max(...gaps(asked))).toBeLessThanOrEqual(REST_MAX_MS + 16);
  });

  it('while something changes it gets the next picture as soon as the last is done', () => {
    const view = card(300);
    view.busy(3000);
    const asked = view.busy(6000);
    expect(most(asked)).toBe(0);
    expect(asked.length).toBeGreaterThan(17);
  });

  it('what changes while it is still at a picture is the very next one, however long that takes', () => {
    const view = card(800);
    view.busy(3000);
    view.rest(4000);
    // The next picture at rest, and a change (one frame of it) while the card is at it.
    let last: { at: number }[] = [];
    while (!last.length) last = view.rest(16);
    expect(view.rest(48)).toEqual([]);
    expect(view.gate.owes).toBe(false);
    expect(view.busy(16)).toEqual([]);
    expect(view.gate.owes).toBe(true);
    // The change is older than ACTIVE_MS once the card is free. It used to wait for the next picture at rest.
    const [next] = view.rest(3000);
    expect(next!.at - last[0]!.at).toBeGreaterThan(ACTIVE_MS);
    expect(next!.at - last[0]!.at).toBeLessThanOrEqual(800 + 32);
    expect(view.gate.owes).toBe(false);
  });

  it('a quick card is kept as busy as before', () => {
    const view = card(25);
    view.busy(1000);
    // (64 pictures of 25 ms are 1.6 s: the card never waits.)
    expect(view.busy(1600).length).toBeGreaterThanOrEqual(62);
    view.rest(ACTIVE_MS + 200);
    expect(view.rest(2000).length).toBeGreaterThanOrEqual(2 * IDLE_FPS - 6);
  });

  it('one late look (the page was busy itself) makes no slow card', () => {
    const view = card(10);
    view.rest(2000);
    view.pause(1200);
    expect(gaps(view.rest(2000)).every((g) => g < 200)).toBe(true);
  });

  it('a card that never says it is done holds nothing back for good', () => {
    const view = card(10, false);
    view.busy(100);
    const asked = view.rest(4 * GIVE_UP_MS);
    expect(asked.length).toBeGreaterThanOrEqual(3);
    expect(Math.max(...gaps(asked))).toBeLessThanOrEqual(GIVE_UP_MS + 100);
  });
});
