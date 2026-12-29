/**
 * Start Match pressed while its map is still on its way: the match starts as soon as the map is in, once, however often it
 * was pressed; and not at all when the player has moved on meanwhile (`leave`: another map picked, the screen left).
 */
export interface StartGate<M> {
  press(map: M): void;
  leave(): void;
}

export function startGate<M extends { load(): Promise<unknown> }>(o: { start(map: M): void; failed(map: M): void }): StartGate<M> {
  let waiting: { map: M } | null = null;
  return {
    press(map) {
      if (waiting?.map === map) return;
      const mine = { map };
      waiting = mine;
      /** Whether this press still counts: answered once. */
      const still = () => waiting === mine && ((waiting = null), true);
      map.load().then(() => still() && o.start(map), () => still() && o.failed(map));
    },
    leave: () => void (waiting = null),
  };
}
