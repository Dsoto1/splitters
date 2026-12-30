import type { MapPath, WorldBox } from '@tiletrigger/shared';

/** What stands in or beside these rivers, block by block: what decides how deep their water looks over it. */
export function riverBedKey(rivers: readonly MapPath[], boxes: readonly WorldBox[]): string {
  const round = rivers.map((r) => {
    const reach = r.width / 2 + 4;
    return [Math.min(...r.points.map((q) => q[0])) - reach, Math.max(...r.points.map((q) => q[0])) + reach, Math.min(...r.points.map((q) => q[2])) - reach, Math.max(...r.points.map((q) => q[2])) + reach] as const;
  });
  return boxes.filter((b) => b.kind !== 'trim' && round.some(([x0, x1, z0, z1]) => b.max[0] > x0 && b.min[0] < x1 && b.max[2] > z0 && b.min[2] < z1)).map((b) => `${b.min.join()}:${b.max.join()}`).join(';');
}
