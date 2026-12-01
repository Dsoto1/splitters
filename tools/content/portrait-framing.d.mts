// Types for portrait-framing.mjs (a character's own Character Select portrait framing).

export type PortraitPose = 'idle' | 'bind' | 'menu' | 'clip';
export interface PortraitFraming {
  yaw: number;
  pitch: number;
  distance: number;
  offset: [number, number, number];
  pose: PortraitPose;
  clip?: string;
  time?: number;
}
export const PORTRAIT_POSES: readonly PortraitPose[];
export const PORTRAIT_POSE_LABELS: Record<PortraitPose, string>;
export const PORTRAIT_LIMITS: { yaw: number; pitch: number; distance: [number, number]; offset: number; time: number };
export const PORTRAIT_KEYS: readonly string[];
export function portraitProblems(p: unknown, at?: string): string[];
export function tidyPortrait(p: PortraitFraming): PortraitFraming;
export function samePortrait(a: PortraitFraming | null | undefined, b: PortraitFraming | null | undefined): boolean;
export function portraitDirection(yaw: number, pitch: number): [number, number, number];
export function directionAngles(d: readonly [number, number, number] | number[]): { yaw: number; pitch: number };
export function portraitCamera(at: readonly number[], dist: number, p: PortraitFraming): { position: [number, number, number]; target: [number, number, number] };
