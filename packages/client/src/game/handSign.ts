/** Inputs (60 a second) between two signs of the same kind: each costs bytes on the wire. */
export const SIGN_EVERY = 60;

/**
 * Whether a hand turned the view, told to the host with the inputs (PlayerInput `sp`; the idle and away rules,
 * Match.noteActivity): 1 as a hand turns it, at once and then at most once a second; 0 once a second while none does. The
 * host can't tell by the view alone: aim assist and the car somebody sits in turn it with nobody there. One a player.
 */
export class HandSigns {
  private sinceHand = SIGN_EVERY;
  private sinceAny = SIGN_EVERY;
  private hand = false;

  /** This input's sign; undefined: none with this one. `hand`: a hand turned the view since the last input (InputState.takeHandLook). */
  next(hand: boolean): 0 | 1 | undefined {
    this.hand ||= hand;
    this.sinceHand++;
    this.sinceAny++;
    if (this.hand && this.sinceHand >= SIGN_EVERY) {
      this.hand = false;
      this.sinceHand = this.sinceAny = 0;
      return 1;
    }
    if (this.sinceAny < SIGN_EVERY) return undefined;
    this.sinceAny = 0;
    return 0;
  }
}
