/**
 * The structures in view of the spawn (docs/LOADING.md, "The structures in view of the spawn"; QUEUE Bugs "St. Jasper's
 * on an iPad: what's left", item 5). On a first visit the match could start with the buildings round your spawn still
 * on their way: on an iPad-like line (12 Mbit) St. Jasper's went to play with a third of them drawn, because the map's
 * kit and set pieces were asked for behind the match's guns and the start gate's caps (the client's 25 s, the server's
 * wait) ran out first. Now, for any map:
 *
 * - the map's structures near any spawn (props bigger than clutter, within SPAWN_VIEW_RADIUS) are asked for first among
 *   the models (`ModelLibrary.load(…, 'spawn')`: ahead of the guns and the rest of the map; character files still lead);
 * - the start gate also waits for those round your own team's spawns (`SpawnGate`), with a line on the loading screen
 *   ("Buildings round your spawn 34 / 52"), up to SPAWN_GATE_CAP_MS from the load's start; a file that fails, or a
 *   line too slow, never holds the start past it;
 * - the rest of the map comes in after the start as before (late props dither in: propBatches `live`).
 *
 * Engine-wide: decided from the map's data as it loads, nothing per map.
 */

/** How far from a spawn a structure counts as in view of it (m, along the ground). */
export const SPAWN_VIEW_RADIUS = 90;
/** The longest the start waits for the structures in view of your spawn, from the load's start (ms). */
export const SPAWN_GATE_CAP_MS = 40_000;

type Vec = readonly number[];

export interface SpawnLike {
  kind: string;
  position: Vec;
  faction?: string | null;
}

/**
 * Where a player of `team` may spawn, as the match picks (shared sim/spawns.ts): a team with spawns of its own uses only
 * those; free-for-all, or a team with none of its own, the shared ones (no team), or every spawn if the map has none.
 */
export function teamSpawns(entities: readonly { kind: string }[], team: string | null): Vec[] {
  const spawns = entities.filter((e): e is SpawnLike => e.kind === 'spawn' && Array.isArray((e as SpawnLike).position));
  const own = team ? spawns.filter((s) => s.faction === team) : [];
  if (own.length) return own.map((s) => s.position);
  const shared = spawns.filter((s) => !s.faction);
  return (shared.length ? shared : spawns).map((s) => s.position);
}

/** Whether `p` is within `radius` of one of `spawns`, along the ground. */
export function nearSpawn(p: Vec, spawns: readonly Vec[], radius = SPAWN_VIEW_RADIUS): boolean {
  const r2 = radius * radius;
  for (const s of spawns) if ((p[0]! - s[0]!) ** 2 + (p[2]! - s[2]!) ** 2 <= r2) return true;
  return false;
}

/** A structure of the map as built (GameView.buildMap): where it stands, and once its model is in (batched or its own copy). */
export interface Structure {
  position: Vec;
  ready: Promise<unknown>;
}

/**
 * The start gate's wait for the structures in view of the spawn: how many are in, out of how many, and once all are
 * (a failed one counts as in: it is tried again in the background, and never holds the start).
 */
export class SpawnGate {
  done = 0;
  readonly total: number;
  /** Settles once every structure is in (or failed). */
  readonly all: Promise<void>;

  constructor(structures: readonly Structure[], onProgress: (done: number, total: number) => void = () => {}) {
    this.total = structures.length;
    const one = () => {
      this.done++;
      onProgress(this.done, this.total);
    };
    this.all = Promise.all(structures.map((s) => s.ready.then(one, one))).then(() => undefined);
  }

  /** The structures round these spawns. */
  static of(structures: readonly Structure[], spawns: readonly Vec[], onProgress?: (done: number, total: number) => void, radius = SPAWN_VIEW_RADIUS): SpawnGate {
    return new SpawnGate(spawns.length ? structures.filter((s) => nearSpawn(s.position, spawns, radius)) : [], onProgress);
  }

  /** Every structure in, or `capMs` passed (from `t0`, a performance.now()). Resolves true when all came in. */
  wait(capMs = SPAWN_GATE_CAP_MS, t0 = performance.now(), now: () => number = () => performance.now()): Promise<boolean> {
    const left = Math.max(0, t0 + capMs - now());
    let timer: ReturnType<typeof setTimeout> | undefined;
    return Promise.race([this.all.then(() => true), new Promise<boolean>((r) => (timer = setTimeout(() => r(false), left)))]).finally(() => clearTimeout(timer));
  }

  state(): { done: number; total: number } {
    return { done: this.done, total: this.total };
  }
}

/** The loading screen's line for it ("" when there is nothing to wait for, or all of it is in). */
export function spawnGateLine(done: number, total: number): string {
  if (total <= 0 || done >= total) return '';
  return `Buildings round your spawn ${done} / ${total}`;
}
