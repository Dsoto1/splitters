import { HOST_GONE_CONFIRM_MS, HOST_GONE_CONFIRM_WITHIN_MS, type GoneSoFar } from '@tiletrigger/shared';

/**
 * A browser host silent this long: the page that would take the match over starts asking the broker whether the host's
 * code still exists. The broker answers 5 to 6 s after each question, and two answers are needed, so from here both are
 * in by the time the host counts as gone (HOST_SILENT_MS), while the checkpoint is still fresh (CHECKPOINT_MAX_AGE_SECONDS).
 */
export const HOST_ASK_MS = 6_000;

/**
 * The successor's questions to the broker while its host is silent (docs/MULTIPLAYER_PROTOCOL.md, "Dropped"). Asking
 * takes nothing over: what comes of it is only used once the host's link has gone. The broker answers a question about a
 * code nobody hosts on, and says nothing about one that is open. Anything the host sends throws the answers away, and so
 * does a question left unanswered: two in a row, HOST_GONE_CONFIRM_MS apart, are the proof (audit HC03).
 */
export class HostGoneAsk {
  private askedAt: number | null = null;
  private answers = 0;
  private answeredAt = 0;

  /** Each second, with when the host was last heard from: whether to ask now. */
  tick(now: number, heardAt: number): boolean {
    if (now - heardAt < HOST_ASK_MS) {
      this.reset();
      return false;
    }
    if (this.askedAt !== null) {
      if (now - this.askedAt < HOST_GONE_CONFIRM_WITHIN_MS) return false;
      this.answers = 0;
    }
    this.askedAt = now;
    return true;
  }

  /** The broker says nobody hosts on the code. Heard from the host since we asked: that answer is about a blip. */
  gone(now: number, heardAt: number): void {
    if (this.askedAt === null) return;
    if (heardAt >= this.askedAt) return this.reset();
    this.askedAt = null;
    // Too soon after the one before (questions of others about the same code may bring it early): it counts for nothing.
    if (this.answers && now - this.answeredAt < HOST_GONE_CONFIRM_MS) return;
    this.answers++;
    this.answeredAt = now;
  }

  /** What is known once the link has gone; undefined: nothing. */
  soFar(now: number, heardAt: number): GoneSoFar | undefined {
    return this.answers && heardAt < this.answeredAt ? { answers: this.answers, ago: now - this.answeredAt } : undefined;
  }

  private reset(): void {
    this.askedAt = null;
    this.answers = 0;
  }
}
