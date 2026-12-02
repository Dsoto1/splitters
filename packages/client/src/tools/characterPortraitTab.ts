import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { PortraitRenderer, loadFramings, savedFraming, type PortraitStage } from '../frontend/portraits.ts';
import { PORTRAIT_LIMITS, PORTRAIT_POSES, PORTRAIT_POSE_LABELS, portraitDirection, samePortrait, tidyPortrait, type PortraitFraming } from '../../../../tools/content/portrait-framing.mjs';

/**
 * The Character Manager's Portrait tab (docs/FEATURES.md, "Character Manager", Portrait; loaded with `import()` only
 * when the tab opens): the picked character in a live view drawn by the portrait renderer itself
 * (frontend/portraits.ts, a PortraitStage), so what the owner frames is what Character Select ships. Drag turns it
 * (yaw, and a little pitch), the wheel zooms, Shift-drag or right-drag pans; the pose is standing, the menu's idle or a
 * frame of a clip. The crop and its safe area are drawn over a wider view, and the previews show the crop as Character
 * Select's tiles do (120 px and 46 px). Every change becomes the look's `portrait` edit (null: back to automatic).
 */

const CSS = `
#cm-portrait { overflow: auto; padding: 10px 14px 30px; }
#cm-portrait h2 { margin: 0 0 6px; font: 600 17px 'Chakra Petch', sans-serif; }
.cmp-view { position: relative; width: 100%; max-width: 384px; aspect-ratio: 1; margin: 0 auto; background: radial-gradient(circle at 50% 35%, #26303a, #0d1012 75%); border-radius: 8px; overflow: hidden; touch-action: none; cursor: grab; outline: none; }
.cmp-view:focus-visible { box-shadow: 0 0 0 2px var(--cm-accent); }
.cmp-view.cmp-dragging { cursor: grabbing; }
.cmp-view canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.cmp-crop { position: absolute; inset: 18.75%; box-shadow: 0 0 0 999px rgba(8, 10, 12, 0.55); border: 1px solid rgba(224, 160, 64, 0.9); pointer-events: none; }
.cmp-safe { position: absolute; left: 7.6%; right: 7.6%; top: 4.3%; bottom: 11%; border: 1px dashed rgba(255, 255, 255, 0.55); pointer-events: none; }
.cmp-namebar { position: absolute; left: 0; right: 0; bottom: 0; height: 17%; background: linear-gradient(0deg, rgba(8, 11, 19, 0.75), rgba(8, 11, 19, 0)); }
.cmp-eyes { position: absolute; left: 0; right: 0; top: 38%; border-top: 1px dotted rgba(122, 208, 138, 0.6); }
.cmp-loading { position: absolute; inset: auto 0 8px; text-align: center; color: var(--cm-muted); font-size: 12px; pointer-events: none; }
.cmp-hint { color: var(--cm-muted); font-size: 11.5px; text-align: center; margin: 4px 0 8px; }
.cmp-previews { display: flex; gap: 14px; align-items: flex-end; justify-content: center; margin: 6px 0 10px; }
.cmp-previews figure { flex: none; margin: 0; text-align: center; color: var(--cm-muted); font-size: 11px; }
.cmp-tile { position: relative; margin: 0 auto 3px; aspect-ratio: 1; overflow: hidden; border-radius: 3px; background: linear-gradient(160deg, #2a3a55, #121827 70%); border: 1px solid #2b3a4f; }
.cmp-tile canvas { position: absolute; inset: 0; width: 100%; height: 100%; transform: scale(1.18); transform-origin: 50% 28%; }
.cmp-tile span { position: absolute; left: 0; right: 0; bottom: 0; padding: 3px 5px; font: 600 11px 'Chakra Petch', sans-serif; letter-spacing: 0.05em; text-transform: uppercase; color: #e8ecef; background: linear-gradient(0deg, rgba(8, 11, 19, 0.92), rgba(8, 11, 19, 0)); text-align: left; white-space: nowrap; overflow: hidden; }
.cmp-badge { border-radius: 4px; background: linear-gradient(160deg, #2a3a55, #121827); }
.cmp-badge canvas { transform: none; }
#cm-portrait label { display: grid; grid-template-columns: 70px minmax(0, 1fr) 52px; gap: 8px; align-items: center; margin: 5px 0; color: var(--cm-ink2); font-size: 13px; }
#cm-portrait label output { color: var(--cm-muted); font-size: 12px; text-align: right; }
#cm-portrait label select { grid-column: 2 / 4; }
#cm-portrait input[type=range] { width: 100%; padding: 0; }
.cmp-state { margin: 8px 0; font-size: 12.5px; color: var(--cm-ink2); }
.cmp-state b { color: var(--cm-accent); }
`;

export interface PortraitTabHost {
  /** The look's framing as the page has it: its edit if any (null: automatic), else the game's. */
  framing(look: string): PortraitFraming | null;
  /** The game's framing for it (its manifest's `portrait`), null when automatic. */
  inGame(look: string): PortraitFraming | null;
  name(look: string): string;
  /** A new framing for the look (null: back to automatic). */
  change(look: string, framing: PortraitFraming | null): void;
}

export interface PortraitTab {
  show(look: string): void;
  /** Keep a change still waiting for its commit (before Send). */
  flush(): void;
  close(): void;
}

const WIDE = 1.6;
const VIEW = 384;
const PREVIEW = 256;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** RGBA rows bottom first (a render target's) into a canvas. */
function paint(canvas: HTMLCanvasElement, px: Uint8Array, size: number): void {
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  const img = g.createImageData(size, size);
  const row = size * 4;
  for (let y = 0; y < size; y++) img.data.set(px.subarray((size - 1 - y) * row, (size - y) * row), y * row);
  g.putImageData(img, 0, 0);
}

/** A short hash of pixels (tests: did the preview change). */
function hash(px: Uint8Array): string {
  let h = 2166136261;
  for (let i = 0; i < px.length; i += 7) h = Math.imul(h ^ px[i]!, 16777619);
  return (h >>> 0).toString(16);
}

export function mountPortraitTab(engine: AbstractEngine, host: HTMLElement, ctx: PortraitTabHost): PortraitTab {
  void loadFramings(); // the owner's framings (lazy, portraits.ts) for the `saved` hook below
  if (!document.getElementById('cmp-style')) {
    const style = document.createElement('style');
    style.id = 'cmp-style';
    style.textContent = CSS;
    document.head.append(style);
  }
  const renderer = new PortraitRenderer(engine);
  let look = '';
  let stage: PortraitStage | null = null;
  let stageKey = '';
  let opening: Promise<void> | null = null;
  /** The framing being shown (the automatic one until the owner moves it). */
  let f: PortraitFraming | null = null;
  let draws = 0;
  let previewHash = '';
  let drawing = false;
  let again = false;
  let commitTimer = 0;
  /** The change waiting for its commit (a drag commits 250 ms after it stops): kept, not lost, on a pick, a tab switch or Send. */
  let pending: (() => void) | null = null;
  const flush = () => {
    clearTimeout(commitTimer);
    const p = pending;
    pending = null;
    p?.();
  };
  const drop = () => {
    clearTimeout(commitTimer);
    pending = null;
  };

  host.innerHTML = `
    <h2 id="cmp-title"></h2>
    <div class="cmp-view" id="cmp-view" tabindex="0" aria-label="Portrait framing: drag to turn, Shift-drag to pan, scroll to zoom; arrow keys pan, + and - zoom">
      <canvas id="cmp-canvas" width="${VIEW}" height="${VIEW}"></canvas>
      <div class="cmp-crop"><div class="cmp-safe"><div class="cmp-namebar"></div><div class="cmp-eyes"></div></div></div>
      <div class="cmp-loading" id="cmp-loading"></div>
    </div>
    <div class="cmp-hint">Drag: turn · Shift-drag or right-drag: move · Scroll: zoom. Orange: the picture; dashed: what a Character Select tile shows (name along the bottom; the dotted line is a good eye line).</div>
    <div class="cmp-previews">
      <figure><div class="cmp-tile" style="width:120px"><canvas id="cmp-large"></canvas><span id="cmp-large-name"></span></div>Character Select (120 px)</figure>
      <figure><div class="cmp-tile cmp-badge" style="width:46px"><canvas id="cmp-small"></canvas></div>Small (46 px)</figure>
    </div>
    <label>Turn <input type="range" id="cmp-yaw" min="-${PORTRAIT_LIMITS.yaw}" max="${PORTRAIT_LIMITS.yaw}" step="0.5"><output id="cmp-yaw-v"></output></label>
    <label>Tilt <input type="range" id="cmp-pitch" min="-${PORTRAIT_LIMITS.pitch}" max="${PORTRAIT_LIMITS.pitch}" step="0.5"><output id="cmp-pitch-v"></output></label>
    <label>Zoom <input type="range" id="cmp-zoom" min="${-Math.log(PORTRAIT_LIMITS.distance[1])}" max="${-Math.log(PORTRAIT_LIMITS.distance[0])}" step="0.01"><output id="cmp-zoom-v"></output></label>
    <label>Height <input type="range" id="cmp-height" min="-${PORTRAIT_LIMITS.offset}" max="${PORTRAIT_LIMITS.offset}" step="0.005"><output id="cmp-height-v"></output></label>
    <label>Pose <select id="cmp-pose">${PORTRAIT_POSES.map((p) => `<option value="${p}">${PORTRAIT_POSE_LABELS[p]}</option>`).join('')}</select></label>
    <label id="cmp-clip-row" hidden>Clip <select id="cmp-clip"></select></label>
    <label id="cmp-time-row" hidden>Time <input type="range" id="cmp-time" min="0" max="1" step="0.01"><output id="cmp-time-v"></output></label>
    <p class="cmp-state" id="cmp-state" role="status"></p>
    <div class="cm-bar"><button type="button" class="cm-btn" id="cmp-auto">Reset to automatic</button> <button type="button" class="cm-btn" id="cmp-game">Back to the game's</button></div>`;
  const $ = <T extends HTMLElement>(id: string) => host.querySelector<T>(`#${id}`)!;
  const view = $<HTMLElement>('cmp-view');
  const canvas = $<HTMLCanvasElement>('cmp-canvas');
  const large = $<HTMLCanvasElement>('cmp-large');
  const small = $<HTMLCanvasElement>('cmp-small');
  const loading = $<HTMLElement>('cmp-loading');

  const poseKey = (p: PortraitFraming) => `${look}|${p.pose}|${p.pose === 'clip' ? `${p.clip}|${p.time}` : ''}`;

  /** Open (or re-open, for another pose) the stage the view draws. */
  function ensureStage(): Promise<void> {
    const want = f ? poseKey(f) : `${look}|idle|`;
    if (stage && stageKey === want) return Promise.resolve();
    if (opening && stageKey === want) return opening;
    stageKey = want;
    const forLook = look;
    loading.textContent = `Loading ${ctx.name(look)}…`;
    stage?.dispose();
    stage = null;
    const p = f ? { pose: f.pose, clip: f.clip, time: f.time } : { pose: 'idle' as const };
    opening = renderer.openStage(look, p).then(
      (s) => {
        if (stageKey !== want || forLook !== look) return s.dispose();
        stage = s;
        // Nothing saved: start from the automatic framing (exactly what ships today).
        f ??= structuredClone(s.base.auto);
        loading.textContent = '';
        fillClips();
        controls();
        redraw();
      },
      (e: unknown) => {
        if (stageKey === want) loading.textContent = `Couldn't load it: ${String(e)}`;
      },
    );
    return opening;
  }

  function fillClips(): void {
    const sel = $<HTMLSelectElement>('cmp-clip');
    sel.innerHTML = (stage?.clips ?? []).map((c) => `<option value="${c}">${c.slice(5).replace(/_/g, ' ')}</option>`).join('');
  }

  /** Draw the wide view and the previews with the current framing (one draw at a time; the latest wins). */
  function redraw(): void {
    if (!stage || !f) return;
    if (drawing) {
      again = true;
      return;
    }
    drawing = true;
    const s = stage;
    const fr = structuredClone(f);
    void Promise.all([s.draw(fr, VIEW, WIDE), s.draw(fr, PREVIEW, 1)])
      .then(([wide, exact]) => {
        if (s !== stage) return;
        paint(canvas, wide, VIEW);
        paint(large, exact, PREVIEW);
        paint(small, exact, PREVIEW);
        previewHash = hash(exact);
        draws++;
      })
      .catch((e: unknown) => {
        if (s === stage) loading.textContent = `Couldn't draw it: ${String(e)}`;
      })
      .finally(() => {
        drawing = false;
        if (again) {
          again = false;
          redraw();
        }
      });
  }

  /** The sliders, pose and state line from the framing. */
  function controls(): void {
    if (!f) return;
    const set = (id: string, v: number, text: string) => {
      $<HTMLInputElement>(id).value = String(v);
      $<HTMLOutputElement>(`${id}-v`).textContent = text;
    };
    set('cmp-yaw', f.yaw, `${f.yaw.toFixed(0)}°`);
    set('cmp-pitch', f.pitch, `${f.pitch.toFixed(0)}°`);
    set('cmp-zoom', -Math.log(f.distance), `×${(1 / f.distance).toFixed(2)}`);
    set('cmp-height', f.offset[1], `${(f.offset[1] * 100).toFixed(0)} cm`);
    $<HTMLSelectElement>('cmp-pose').value = f.pose;
    $<HTMLElement>('cmp-clip-row').hidden = f.pose !== 'clip';
    $<HTMLElement>('cmp-time-row').hidden = f.pose !== 'clip';
    if (f.pose === 'clip') {
      $<HTMLSelectElement>('cmp-clip').value = f.clip ?? '';
      const len = stage?.clipSeconds[f.clip ?? ''] ?? 1;
      const time = $<HTMLInputElement>('cmp-time');
      time.max = String(Math.max(0.01, Math.min(PORTRAIT_LIMITS.time, len)));
      set('cmp-time', f.time ?? 0, `${(f.time ?? 0).toFixed(2)} s`);
    }
    const game = ctx.inGame(look);
    const saved = ctx.framing(look);
    const mine = samePortrait(saved, game) ? null : saved;
    $<HTMLElement>('cmp-state').innerHTML = mine
      ? '<b>Your framing</b>: in the change set (Send changes).'
      : saved
        ? 'The game uses a saved framing for this character.'
        : 'Automatic framing (what ships today). Move it to make it yours.';
    $<HTMLButtonElement>('cmp-auto').disabled = !saved;
    $<HTMLButtonElement>('cmp-game').disabled = samePortrait(saved, game);
  }

  /** The framing changed (by the owner): draw it now, keep it as the look's edit a moment later. */
  function changed(commitNow = false): void {
    if (!f) return;
    f = tidyPortrait(f);
    controls();
    void ensureStage().then(redraw);
    redraw();
    drop();
    const forLook = look;
    const fr = f;
    pending = () => {
      ctx.change(forLook, fr);
      if (forLook === look) controls();
    };
    if (commitNow) flush();
    else commitTimer = window.setTimeout(flush, 250);
  }

  // ---------------------------------------------------------------- the view: drag, pan, zoom
  let drag: { x: number; y: number; pan: boolean; id: number } | null = null;
  view.addEventListener('contextmenu', (e) => e.preventDefault());
  view.addEventListener('pointerdown', (e) => {
    if (!f) return;
    view.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, pan: e.shiftKey || e.button === 2 || e.button === 1, id: e.pointerId };
    view.classList.add('cmp-dragging');
    view.focus();
  });
  view.addEventListener('pointermove', (e) => {
    if (!drag || !f || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (drag.pan) pan(dx, dy);
    else {
      // Dragging turns the character with the pointer (the camera goes round the other way); tilt is kept gentle.
      f.yaw = ((((f.yaw - dx * 0.5 + 180) % 360) + 360) % 360) - 180;
      f.pitch = clamp(f.pitch + dy * 0.25, -PORTRAIT_LIMITS.pitch, PORTRAIT_LIMITS.pitch);
    }
    changed();
  });
  const end = (e: PointerEvent) => {
    if (drag?.id !== e.pointerId) return;
    drag = null;
    view.classList.remove('cmp-dragging');
  };
  view.addEventListener('pointerup', end);
  view.addEventListener('pointercancel', end);
  view.addEventListener(
    'wheel',
    (e) => {
      if (!f) return;
      e.preventDefault();
      zoom(Math.exp(e.deltaY * 0.0015));
    },
    { passive: false },
  );
  view.addEventListener('keydown', (e) => {
    if (!f) return;
    const step = 12;
    const k: Record<string, () => void> = {
      ArrowLeft: () => pan(-step, 0),
      ArrowRight: () => pan(step, 0),
      ArrowUp: () => pan(0, -step),
      ArrowDown: () => pan(0, step),
      '+': () => zoom(1 / 1.08),
      '=': () => zoom(1 / 1.08),
      '-': () => zoom(1.08),
    };
    const act = k[e.key];
    if (!act) return;
    e.preventDefault();
    act();
    changed();
  });

  /** Move the aim point with the picture: `dx`, `dy` screen pixels of the view. */
  function pan(dx: number, dy: number): void {
    if (!f || !stage) return;
    // Metres per view pixel at the aim point.
    const m = (2 * Math.tan(0.21) * WIDE * stage.base.dist * f.distance) / view.clientWidth;
    const d = portraitDirection(f.yaw, f.pitch);
    // The camera's right (a left-handed view looking back along d) and its up.
    const right = [-d[2], 0, d[0]];
    const rl = Math.hypot(right[0]!, right[2]!) || 1;
    const o = f.offset;
    const lim = PORTRAIT_LIMITS.offset;
    f.offset = [clamp(o[0] - (right[0]! / rl) * dx * m, -lim, lim), clamp(o[1] + dy * m, -lim, lim), clamp(o[2] - (right[2]! / rl) * dx * m, -lim, lim)];
  }
  function zoom(k: number): void {
    if (!f) return;
    f.distance = clamp(f.distance * k, PORTRAIT_LIMITS.distance[0], PORTRAIT_LIMITS.distance[1]);
    changed();
  }

  // ---------------------------------------------------------------- the controls
  host.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (!f) return;
    const v = Number(t.value);
    if (t.id === 'cmp-yaw') f.yaw = v;
    else if (t.id === 'cmp-pitch') f.pitch = v;
    else if (t.id === 'cmp-zoom') f.distance = Math.exp(-v);
    else if (t.id === 'cmp-height') f.offset = [f.offset[0], v, f.offset[2]];
    else if (t.id === 'cmp-time') f.time = v;
    else return;
    changed();
  });
  host.addEventListener('change', (e) => {
    const t = e.target as HTMLSelectElement;
    if (!f) return;
    if (t.id === 'cmp-pose') {
      const pose = t.value as PortraitFraming['pose'];
      if (pose === 'clip') {
        const clip = stage?.clips.includes('clip_idle') ? 'clip_idle' : (stage?.clips[0] ?? 'clip_walk');
        f = { ...f, pose, clip, time: 0 };
      } else {
        const { clip: _c, time: _t, ...rest } = f;
        f = { ...rest, pose };
      }
    } else if (t.id === 'cmp-clip') f = { ...f, clip: t.value, time: 0 };
    else return;
    changed(true);
  });
  host.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b) return;
    if (b.id === 'cmp-auto') {
      drop();
      ctx.change(look, null);
      f = null;
      reload();
    } else if (b.id === 'cmp-game') {
      drop();
      ctx.change(look, ctx.inGame(look));
      f = ctx.inGame(look) ? structuredClone(ctx.inGame(look)) : null;
      reload();
    }
  });

  /** Show the look's framing afresh (its pose may need another stage). */
  function reload(): void {
    stageKey = '';
    controls();
    void ensureStage().then(() => {
      controls();
      redraw();
    });
  }

  const tab: PortraitTab = {
    show(next: string): void {
      flush();
      look = next;
      $<HTMLElement>('cmp-title').textContent = `Portrait: ${ctx.name(look)}`;
      $<HTMLElement>('cmp-large-name').textContent = ctx.name(look);
      const saved = ctx.framing(look);
      f = saved ? structuredClone(saved) : null;
      reload();
    },
    flush,
    close(): void {
      flush();
      stage?.dispose();
      stage = null;
      stageKey = '';
    },
  };
  (window as unknown as { __portraitTab: unknown }).__portraitTab = {
    framing: () => (f ? structuredClone(f) : null),
    ready: () => !!stage && draws > 0,
    draws: () => draws,
    previewHash: () => previewHash,
    /** The renderer's own picture for a framing (as capture-portraits.mjs ships it): a PNG data URL. */
    renderLive: (l: string, fr?: PortraitFraming) => renderer.renderLive(l, fr),
    saved: (l: string) => savedFraming(l),
  };
  return tab;
}
