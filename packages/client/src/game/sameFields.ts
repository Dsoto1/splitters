/**
 * Whether two plain descriptions (texts, numbers, marks, and objects of those) say the same, as comparing their JSON would,
 * without writing it: a crowd's looks are compared in every picture. False where only the order of their fields differs is
 * fine: whoever asks compares the texts then.
 */
export function sameFields(p: object, q: object): boolean {
  for (const k in p) {
    const u = (p as Record<string, unknown>)[k];
    const v = (q as Record<string, unknown>)[k];
    if (u === v) continue;
    if (!u || !v || typeof u !== 'object' || typeof v !== 'object' || !sameFields(u, v)) return false;
  }
  for (const k in q) if ((q as Record<string, unknown>)[k] !== undefined && (p as Record<string, unknown>)[k] === undefined) return false;
  return true;
}
