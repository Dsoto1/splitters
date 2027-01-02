import type { Scene } from '@babylonjs/core/scene';
import type { Animatable } from '@babylonjs/core/Animations/animatable';

/**
 * The clips of characters gone out of view, taken off the scene's list of running animations in one walk a picture
 * (`?perfoff=parkonce`: a walk each, as they go; docs/perf/2027-01-02-park-once). The list holds some 10,000 in a fight of 64,
 * and a quick turn sends twenty to sleep at once.
 *
 * The walk comes before the scene animates: a sleeping clip that the scene steps, if only once, goes on from another place
 * when it wakes. Until then a clip on the list is as good as off it, but for its own body: whatever asks which of its
 * clips are off (waking, stopping, being thrown away) has the walk done first (`settle`).
 */
export class ParkQueue {
  /** Each animation that waits, and the set of its body that takes it. */
  private readonly waiting = new Map<Animatable, Set<Animatable>>();
  private readonly bodies = new Set<Set<Animatable>>();
  /** Walks done and animations taken off (tests, tools). */
  readonly stats = { walks: 0, taken: 0 };

  constructor(private readonly scene: Scene) {
    scene.onBeforeAnimationsObservable.add(() => this.walk());
  }

  /** `asleep` go off the list at the next walk, into `parked`. */
  add(parked: Set<Animatable>, asleep: Iterable<Animatable>): void {
    for (const a of asleep) this.waiting.set(a, parked);
    this.bodies.add(parked);
  }

  /** Done at once if any of this body's wait. */
  settle(parked: Set<Animatable>): void {
    if (this.bodies.has(parked)) this.walk();
  }

  walk(): void {
    const { waiting } = this;
    if (!waiting.size) return;
    this.stats.walks++;
    const running = (this.scene as unknown as { _activeAnimatables: Animatable[] })._activeAnimatables;
    let kept = 0;
    let left = waiting.size;
    for (let i = 0; i < running.length; i++) {
      const a = running[i]!;
      const parked = left ? waiting.get(a) : undefined;
      if (parked) {
        parked.add(a);
        left--;
      } else running[kept++] = a;
    }
    this.stats.taken += running.length - kept;
    running.length = kept;
    // (One not on the list: ended or stopped. Nothing to bring back.)
    waiting.clear();
    this.bodies.clear();
  }
}

const queues = new WeakMap<Scene, ParkQueue>();

/** The scene's own queue. */
export function parkQueue(scene: Scene): ParkQueue {
  let q = queues.get(scene);
  if (!q) queues.set(scene, (q = new ParkQueue(scene)));
  return q;
}
