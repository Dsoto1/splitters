import { applyConfig, initializeWebWorker, workerFunction } from '@babylonjs/core/Misc/khronosTextureContainer2Worker';
import { AutoReleaseWorkerPool } from '@babylonjs/core/Misc/workerPool';
import { retrying } from './retryLoad.ts';

/**
 * The workers that decode KTX2 textures (every character's), for a connection that goes away for a moment.
 *
 * Babylon ends a worker after a second without work and starts another with the next texture, and each start asks the
 * network for the decoder's own script. Where it didn't come, the texture waited for it for ever (its file neither came
 * nor failed, so nothing asked again), the worker's place was gone for as long as the page lived, and the crash panel
 * opened over a lost connection. After as many as the machine has workers (two on four cores) no character showed any
 * more, in the menu or in a match, until the page was loaded anew (the e2e flow armorypage met it, 2026-12-27).
 *
 * So the page fetches the script itself, once, tried again as any file is (retryLoad.ts), and every worker starts from
 * memory. Where it doesn't come after all, the texture fails, and its file is asked for again by whoever wanted it.
 */
export function decoderPool(config: Readonly<Record<string, string | null>> & { jsDecoderModule: string }, size: number, ask: (url: string) => Promise<string> = text): AutoReleaseWorkerPool {
  // (Whole addresses: a worker made from memory has none of its own for them to be relative to.)
  const at = (url: string) => new URL(url, location.href).href;
  const urls = Object.fromEntries(Object.entries(config).flatMap(([k, u]) => (u ? [[k, at(u)]] : []))) as Parameters<typeof initializeWebWorker>[2];
  const make = async (decoder: Promise<string>) => URL.createObjectURL(new Blob([await decoder, `\n${applyConfig}(${workerFunction})()`], { type: 'text/javascript' }));
  let script: Promise<string> | null = null;
  return new DecoderPool(size, async () => {
    const from = (script ??= make(retrying(() => ask(at(config.jsDecoderModule)), () => true)));
    try {
      return await initializeWebWorker(new Worker(await from), undefined, urls);
    } catch (e) {
      // (Asked for again with the next texture.)
      if (script === from) script = null;
      return new NoWorker((e as Error).message) as unknown as Worker;
    }
  });
}

async function text(url: string): Promise<string> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.text();
}

/** In the place of a worker that didn't start: the texture it is given fails, as one that wouldn't decode does. */
class NoWorker extends EventTarget {
  constructor(private readonly why: string) {
    super();
  }
  postMessage({ action }: { action: string }): void {
    if (action === 'decode') this.dispatchEvent(new MessageEvent('message', { data: { action: 'decoded', success: false, msg: `the texture decoder didn't start (${this.why})` } }));
  }
  terminate(): void {}
}

type Work = Parameters<AutoReleaseWorkerPool['push']>[0];
interface Place {
  workerPromise: Promise<Worker>;
  idle: boolean;
  timeoutId?: ReturnType<typeof setTimeout>;
}

/** Babylon's pool, but a worker that failed at a texture is ended, not asked again: one keeps a transcoder that didn't come for as long as it lives. */
class DecoderPool extends AutoReleaseWorkerPool {
  protected override _execute(place: Place, work: Work): void {
    super._execute(place, (worker, done) => {
      let failed = false;
      const told = (e: Event) => void (failed ||= e.type === 'error' || (e as MessageEvent<{ success?: boolean }>).data.success === false);
      // (Before Babylon's own, which end the work.)
      worker.addEventListener('message', told);
      worker.addEventListener('error', told);
      work(worker, () => {
        worker.removeEventListener('message', told);
        worker.removeEventListener('error', told);
        if (!failed) return done();
        worker.terminate();
        this._workerInfos.splice(this._workerInfos.indexOf(place), 1);
        const next = this._pendingActions.shift();
        if (next) this.push(next);
      });
    });
  }
}
