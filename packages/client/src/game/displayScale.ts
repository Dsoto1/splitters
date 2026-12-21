import { effectiveRenderRatio, type RenderScale } from './graphicsSettings.ts';

/**
 * The one place that decides how many pixels the game draws (GPT audit DS01, docs/audits/gpt/DISPLAY.md): the
 * setting (Auto, Native, Standard, Performance) on this screen's device pixel ratio, under a split match's cap
 * (graphicsSettings.ts setRenderRatioCap), applied again whenever the window's size **or its pixel ratio** changes.
 *
 * Babylon's own device-ratio adaptation (`adaptToDeviceRatio`, on for the game's WebGL engine) multiplies the
 * hardware scaling level by old ÷ new pixel ratio on its next resize (abstractEngine.pure.js 1197–1221). The game's
 * level is already in CSS pixels, so that multiplication came on top of it: moving a window from a 1x to a 2x
 * screen drew Performance and Standard at twice the size asked for (four times the pixels), Auto past its 1.25
 * ceiling, and the other way round half. It is switched off here; this applies the level itself.
 */
export interface ScaledEngine {
  adaptToDeviceRatio: boolean;
  setHardwareScalingLevel(level: number): void;
  resize(forceSetSize?: boolean): void;
}

export interface DisplayScaleOptions {
  /** The setting now (read each time: Options changes it). */
  scale: () => RenderScale;
  /** The window to watch (tests pass their own). */
  win?: Pick<Window, 'devicePixelRatio' | 'addEventListener' | 'removeEventListener'> & { matchMedia?: Window['matchMedia'] };
}

/** Pixels drawn per CSS pixel and why, for the recorder and tests. */
export interface DisplayScaleState {
  ratio: number;
  dpr: number;
  scale: RenderScale;
}

/**
 * Takes over `engine`'s scale: applies it now, on every window resize, on every change of the window's pixel ratio
 * (zoom, a move to another screen: `matchMedia('(resolution: Xdppx)')`, which fires even when the size stays) and on
 * `tiletrigger:render-scale` (a new setting, or the split cap). Returns `apply` (to call after anything else that
 * resizes) and `dispose`.
 */
export function watchDisplayScale(engine: ScaledEngine, o: DisplayScaleOptions): { apply(): DisplayScaleState; dispose(): void; state(): DisplayScaleState } {
  const win = o.win ?? window;
  engine.adaptToDeviceRatio = false;
  let last: DisplayScaleState = { ratio: 1, dpr: 1, scale: o.scale() };
  const apply = (): DisplayScaleState => {
    const dpr = win.devicePixelRatio || 1;
    const scale = o.scale();
    const ratio = effectiveRenderRatio(scale, dpr);
    // (setHardwareScalingLevel resizes too: the canvas is set from its CSS size and this level once.)
    engine.setHardwareScalingLevel(1 / ratio);
    last = { ratio, dpr, scale };
    return last;
  };
  // The pixel ratio: a query for the current one, armed again after each change.
  let media: MediaQueryList | null = null;
  const onRatio = () => {
    apply();
    armRatio();
  };
  const armRatio = () => {
    media?.removeEventListener('change', onRatio);
    media = win.matchMedia ? win.matchMedia(`(resolution: ${win.devicePixelRatio || 1}dppx)`) : null;
    media?.addEventListener('change', onRatio);
  };
  const onResize = () => apply();
  win.addEventListener('resize', onResize);
  win.addEventListener('tiletrigger:render-scale' as keyof WindowEventMap, onResize);
  armRatio();
  apply();
  return {
    apply,
    state: () => last,
    dispose() {
      win.removeEventListener('resize', onResize);
      win.removeEventListener('tiletrigger:render-scale' as keyof WindowEventMap, onResize);
      media?.removeEventListener('change', onRatio);
      media = null;
    },
  };
}
