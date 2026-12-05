// A vehicle's id as a map names it, and the retired ids (sim/mounts.ts re-exports these). Apart from mounts.ts so
// that map code the menu loads (map/track.ts) can read them without bringing the vehicle table
// (content/mounts.generated.ts) into the menu's first JS (docs/LOADING.md, "The budget").
import type { MOUNT_MODELS } from '../content/mounts.generated.ts';

type MountModel = (typeof MOUNT_MODELS)[number];

/**
 * Retired vehicles (owner, 2026-11-12: "we can retire the go-kart and ice cream truck"): each id and the vehicle
 * that took its place. Their definitions, models and palette entries are gone, but a map names a vehicle by id, so
 * the ids stay readable for good (map/mountAliases.ts): a map that names one is still a valid file, and plays with
 * the replacement. Never reuse a retired id.
 * - `kart` (Go-Kart: one seat, quick, no gun) -> `hover_bike` (one rider, quick, no gun).
 * - `ice_cream_truck` (a van for four, no mounted gun, riders shoot their own weapons) -> `troop_buggy` (the same
 *   idea for six), so a map gains no mounted weapon it was not made with.
 * - `buggy` (owner, 2026-11-13: one id per body; the id had been the Off-Road Beast, then the sci-fi buggy) ->
 *   `troop_buggy` (the Off-Road Beast, six aboard), so a map's buggies stay troop carriers. The sci-fi body is the
 *   Supply Buggy, `supply_buggy`.
 */
export const RETIRED_MOUNTS = { kart: 'hover_bike', ice_cream_truck: 'troop_buggy', buggy: 'troop_buggy' } as const satisfies Readonly<Record<string, MountModel>>;
export type RetiredMountModel = keyof typeof RETIRED_MOUNTS;
export const RETIRED_MOUNT_MODELS = ['kart', 'ice_cream_truck', 'buggy'] as const satisfies readonly RetiredMountModel[];
/** What the retired ones were called (MapMaker says what a map still names). */
export const RETIRED_MOUNT_NAMES: Readonly<Record<RetiredMountModel, string>> = { kart: 'Go-Kart', ice_cream_truck: 'Ice Cream Truck', buggy: 'Buggy' };
/** A vehicle id as a map file may name it: a placeable one, or a retired one. */
export type PlacedMountModel = MountModel | RetiredMountModel;
export const isRetiredMount = (id: unknown): id is RetiredMountModel => typeof id === 'string' && Object.hasOwn(RETIRED_MOUNTS, id);
/** The vehicle a map's id stands for today: a retired one's replacement, anything else as it is. */
export function liveMount<T extends string>(id: T): T extends RetiredMountModel ? (typeof RETIRED_MOUNTS)[T] : T {
  return (isRetiredMount(id) ? RETIRED_MOUNTS[id] : id) as T extends RetiredMountModel ? (typeof RETIRED_MOUNTS)[T] : T;
}

