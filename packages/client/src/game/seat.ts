import { Hud } from './hud.ts';
import type { InputState } from './input.ts';
import type { LocalPlayer } from './prediction.ts';

/**
 * One local player on this screen (split screen, docs/SPLIT_SCREEN.md): its HUD, its input, its place in the match
 * and its predicted self. A session has one today; the session's `hud`, `input`, `slot` and `local` are seat 0's.
 */
export class Seat {
  readonly hud: Hud;
  /** Made by the session once it has the canvas. */
  input!: InputState;
  /** The match's slot for this seat (-1 before the welcome). */
  slot = -1;
  local: LocalPlayer | null = null;

  /** `hudRoot`: where this seat's HUD elements are (the page for seat 0; a seat's own box later). */
  constructor(readonly index: number, hudRoot: ParentNode = document) {
    this.hud = Hud.within(hudRoot);
  }
}
