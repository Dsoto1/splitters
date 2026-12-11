// The one place that starts MapMaker's test worker (mapTestWorker.ts). Vite bundles a worker for every module that
// writes `new Worker(new URL('./mapTestWorker.ts', import.meta.url))`, and two such modules transformed at the same
// time build the whole worker graph (the match core, Rapier, the generated tables) twice at once, which ran the
// production build out of memory; every caller goes through here, so it is bundled once.
export function newMapTestWorker(name: string): Worker {
  return new Worker(new URL('./mapTestWorker.ts', import.meta.url), { type: 'module', name });
}
