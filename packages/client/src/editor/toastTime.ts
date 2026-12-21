/** How long an editor toast stays: the old 2 s (3.5 s for a warning), or long enough to read it at about 240 words a minute. */
export function toastMs(message: string, error: boolean): number {
  const words = message.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(error ? 3500 : 2000, words * 250 + 1000);
}
