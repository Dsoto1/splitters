// firm.mts: the trial's question, asked only when jump is pressed on the ground: is any of it no steeper than a player walks?
// Straight down at the middle and at eight places round the feet, from just over a step up to just under one down.
const COS = Math.cos((50.5 * Math.PI) / 180), DOWN = { x: 0, y: -1, z: 0 };
export function firm(physics: any, at: { x: number; y: number; z: number }, r: number): boolean {
  const ask = (dx: number, dz: number) => { const hit = physics.raycastNormal({ x: at.x + dx, y: at.y + 0.35, z: at.z + dz }, DOWN, 0.7); return !!hit && Math.abs(hit.normal.y) >= COS; };
  if (ask(0, 0)) return true;
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; if (ask(Math.sin(a) * r * 0.9, Math.cos(a) * r * 0.9)) return true; }
  return false;
}

/** Is a mantle's top (the point its own ray found, `down` under `over`) one a player can stand on? */
export function top(physics: any, over: { x: number; y: number; z: number }, down: number): boolean {
  const hit = physics.raycastNormal({ x: over.x, y: over.y - down + 0.05, z: over.z }, DOWN, 0.2);
  return !hit || hit.normal.y >= COS;
}

/** The trial's rules, one on top of the other. */
export const RULES = ['today', 'jump', 'jump+mantle', 'jump+mantle+creep'];
export function use(TRIAL: any, rule: string): void {
  const n = RULES.indexOf(rule);
  if (n < 0) throw new Error('rules: ' + RULES.join(', '));
  if (n && !TRIAL) throw new Error('apply trial.patch first');
  if (!TRIAL) return;
  TRIAL.firm = n >= 1 ? firm : null;
  TRIAL.top = n >= 2 ? top : null;
  TRIAL.creep = n >= 3 ? firm : null;
}
