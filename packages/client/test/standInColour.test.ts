import { expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { GameView, slotColor } from '../src/game/view.ts';

/** STAND-IN-COLOUR: until a character has loaded a capsule stands there; in team modes it wears its side's colour, not its slot's. */
it("a body's stand-in wears its side's colour in team modes, its slot's elsewhere", () => {
  const scene = new Scene(new NullEngine());
  const make = (side?: (slot: number) => string | undefined, spec: object = { look: 'core.usgrunt' }) => {
    const view = Object.create(GameView.prototype) as GameView;
    // (The character never comes: the stand-in stays.)
    Object.assign(view, { scene, characters: { create: () => new Promise(() => {}), preload: () => new Promise(() => {}) }, bodyPool: new Map(), pooled: new Map(), sideColorOf: side ?? null });
    const a = (view as unknown as { createAvatar(slot: number, spec: object, key: string): { placeholder: { material: StandardMaterial } } }).createAvatar(0, spec, 'k');
    return a.placeholder.material.diffuseColor.toHexString().toLowerCase();
  };
  const own = make();
  // Slot 0's own colour is red: beside you, a team mate of the blue side was a red capsule.
  expect(own).toBe(slotColor(0));
  expect(make(() => '#3d7fe0')).toBe('#3d7fe0');
  // Free-for-all (no side), and an NPC's own colour, as before.
  expect(make(() => undefined)).toBe(own);
  expect(make(() => '#3d7fe0', { npc: { color: '#888888', scale: 1 } })).toBe('#888888');
});
