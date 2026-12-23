import { VOTE_RESULT_SECONDS, VOTE_SECONDS } from '@tiletrigger/shared';

/** After a match the scoreboard is up at least this long (ms)… */
export const PROGRESS_BOARD_MS = 2000;
/** …then the post-match screen (progressScreen.ts) for the pause's last seconds. */
export const PROGRESS_SECS = 5;

/**
 * When the post-match screen takes the scoreboard's place: for the pause's last seconds, and once there till the pause
 * ends. One for each match's end, asked every frame of the pause.
 *
 * A vote on the next map makes the pause longer, and a page hears of that after the match's end: at once on a quick
 * one, a frame of a second or two later on a slow one. That page brought the card up on the pause's old end and kept it,
 * so there was no scoreboard for the whole vote (CARD-BEFORE-VOTE). So a vote this page has asked for counts as open from
 * then on, the pause lasts at least as long as the vote and its result, and a card that is up goes back when a vote opens.
 */
export class CardTurn {
  /** Up once: it stays (but for Tab) till the pause ends. */
  private seen = false;
  private voting = false;

  /** `at`: when the board has had its time (ms); `askedAt`: when this page asked the host for a vote (null: it didn't). */
  constructor(
    private readonly at: number,
    private readonly askedAt: number | null = null,
  ) {}

  /**
   * Whether the card is up now. `timeLeft`: the pause's seconds as last heard; `voteLeft`: the vote's until it closes
   * (null: none on the screen); `hold`: offline, the pause waits for your choice on the card.
   */
  up(now: number, timeLeft: number, voteLeft: number | null, hold: boolean): boolean {
    if (voteLeft !== null && !this.voting) {
      this.voting = true;
      this.seen = false;
    }
    if (now < this.at) return false;
    const vote = voteLeft ?? (this.askedAt !== null && !this.voting ? VOTE_SECONDS - (now - this.askedAt) / 1000 : null);
    const left = vote === null ? timeLeft : Math.max(timeLeft, vote + VOTE_RESULT_SECONDS);
    return (this.seen ||= hold || left <= PROGRESS_SECS);
  }
}
