// The browser's own match (offline play, MapMaker TEST, Host game) in a dedicated
// worker: the simulation (bots, navigation, physics, rules) runs on its own core
// while the page renders. Physics (Rapier) and navigation (Recast) load their
// WebAssembly here. LocalTransport is the page's side.
//
// This entry only loads simWorkerCore.ts (see there why nothing else may live in it) and hands it the
// page's messages in order.
import type { FromSimHost, MatchHost, ToSimHost } from './matchHost.ts';

/** The worker's global scope (typed by hand: the client is typed for the page). */
const scope = self as unknown as { postMessage(m: FromSimHost, transfer?: Transferable[]): void; onmessage: ((e: MessageEvent<ToSimHost>) => void) | null; close(): void; reportError?(err: unknown): void };
const post = (m: FromSimHost, transfer?: Transferable[]) => scope.postMessage(m, transfer ?? []);
const core = import('./simWorkerCore.ts');
let host: MatchHost | null = null;
/** The match has welcomed the page (its start resolved). */
let welcomed = false;
/** One-tap Play's navmesh warm-ups not yet over (a `start` behind one waits for it in the queue). */
let warming = 0;
/** A `start` has come and waits in the queue (the page is on its loading screen). */
let startWaiting = false;
/** Messages are handled one after another, in arrival order, once the core is loaded. It never rejects (see run). */
let queue: Promise<unknown> = core.then(
  () => undefined,
  () => undefined,
);

function handle(c: Awaited<typeof core>, m: ToSimHost): void | Promise<void> {
  if (m.k === 'warm') {
    // Started ahead of time: load what a match needs now (MatchHost.start finds it ready).
    void Promise.all([c.loadMatch().then((mod) => mod.initNavigation()), c.initPhysics()]).catch((err: unknown) => console.warn('match worker warm-up failed', err));
    return;
  }
  if (m.k === 'warmnav') {
    // One-tap Play's preload: the next match's navmesh, built while the menu is up (kept in this worker). The match's
    // `start` waits for it in the queue (a Play mid-build takes the rest of it rather than building a second one).
    return c.warmNav(m.map, m.rules).catch((err: unknown) => console.warn('navmesh warm-up failed', err));
  }
  if (m.k === 'start') {
    host = new c.MatchHost(m.map, m.opts, c.sinkTo(post, { snap: m.snap }));
    host.setHidden(m.hidden);
    host.start().then(
      () => void (welcomed = true),
      (err: Error) => post({ k: 'failed', error: err.message }),
    );
    return;
  }
  if (!host) return;
  try {
    c.dispatchToHost(host, m, post);
  } finally {
    if (m.k === 'stop') {
      host = null;
      scope.close();
    }
  }
}

/**
 * One message, start to end, its failure included, so the next message is handled exactly once whatever this one
 * did (GPT audit WK02: a rejection left for the next message's handler took that message with it).
 * - The core didn't load: a `start` fails the match (the page closes it with the reason); nothing else can run.
 * - A `start` that throws: the match fails the same way (there is no match to go on with).
 * - Any other command that throws (one player's input, Ready, a seat, a friend's message): that command is lost, the
 *   match goes on (its loop doesn't run in this queue: a match whose loop stopped is the page's to end, LocalTransport's
 *   tick watch). The error is reported: once the match has welcomed the page, as this worker's error, which the page
 *   raises as its own (the crash report offers it); before that only to the console, because a worker error before the
 *   welcome makes the page start the match again on its own thread.
 */
async function run(m: ToSimHost): Promise<void> {
  let c: Awaited<typeof core>;
  try {
    c = await core;
  } catch (err) {
    if (m.k === 'start') post({ k: 'failed', error: `the match code didn't load: ${(err as Error).message}` });
    return;
  }
  try {
    await handle(c, m);
  } catch (err) {
    if (m.k === 'start') return post({ k: 'failed', error: (err as Error).message });
    console.error(`match worker: the page's '${m.k}' failed (the match goes on)`, err);
    if (!welcomed) return;
    if (scope.reportError) scope.reportError(err);
    else
      setTimeout(() => {
        throw err;
      });
  }
}

scope.onmessage = (e: MessageEvent<ToSimHost>) => {
  const m = e.data;
  // The page's loading screen hears where the start is (startProgress.ts): behind a warm-up (Preparing the map), or
  // starting. Said as the start arrives, not when the queue reaches it: the queue is what it would wait behind.
  if (m.k === 'warmnav') warming++;
  if (m.k === 'start') {
    startWaiting = true;
    post({ k: 'stage', stage: warming ? 'warmup' : 'physics' });
  }
  queue = queue.then(async () => {
    if (m.k === 'start') startWaiting = false;
    try {
      await run(m);
    } finally {
      if (m.k === 'warmnav' && --warming === 0 && startWaiting) post({ k: 'stage', stage: 'warmed' });
    }
  });
};
