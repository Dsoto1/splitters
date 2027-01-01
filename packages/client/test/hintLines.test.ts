// The lines that stand on the screen and name a button (the tutorial, the tips, the key card, Roulette's cards) are
// written again when the player takes up another device (keyBindings.ts hintDevice).
import { afterEach, describe, expect, it, vi } from 'vitest';

let mode = 'kbm';
let model: string | null = 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)';
vi.mock('../src/inputMode.ts', () => ({ hintMode: () => mode, hintPadId: () => model, fingerLast: () => false }));
const { CoachHud } = await import('../src/game/coachHud.ts');
const { KeyCardHud } = await import('../src/game/keyCard.ts');
const { RouletteHud } = await import('../src/game/rouletteHud.ts');
const { TUTORIAL_STEPS } = await import('../src/game/tutorial.ts');
const { TIP_IDS, tipText } = await import('../src/game/tips.ts');

const box = () => ({ innerHTML: '', textContent: '', className: '', hidden: false, style: {}, dataset: {} as Record<string, string>, classList: { toggle: vi.fn() } });
const words = (html: string) => html.replace(/<[^>]+>/g, '');
const DS4 = 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)';
afterEach(() => {
  mode = 'kbm';
  model = null;
});

describe('the lines that name a button follow the device in hand', () => {
  it('the tutorial’s step, each of them in the controller’s own words', () => {
    const parts = new Map<string, ReturnType<typeof box>>();
    const part = (q: string) => (parts.has(q) || parts.set(q, box()), parts.get(q)!);
    const panel = { ...box(), querySelector: part, querySelectorAll: () => [] };
    const coach = Object.assign(Object.create(CoachHud.prototype) as object, { panel, touch: false, drawn: '', justDone: 0 }) as unknown as InstanceType<typeof CoachHud>;
    const say = (index: number) => {
      coach.tutorial({ step: TUTORIAL_STEPS[index] ?? null, index, progress: 0 } as never, false, 0);
      return words(part('.tut-text').innerHTML);
    };
    expect(say(1)).toBe('Walk with W A S D');
    mode = 'pad';
    expect(say(1)).toBe('Walk with the left stick');
    expect(part('.tut-skip small').textContent).toBe('Menu pauses');
    for (let i = 0; i <= TUTORIAL_STEPS.length; i++) expect(say(i), String(i)).not.toMatch(/\bEsc\b|[Mm]ouse|W A S D|—/);
    model = DS4;
    expect(say(6)).toBe('Press Square to reload');
    expect(say(TUTORIAL_STEPS.length)).toContain('Options then Leave');
    mode = 'kbm';
    expect(say(TUTORIAL_STEPS.length)).toContain('Esc then Leave');
  });

  it('a tip that is up; one that has gone keeps its words as it fades', () => {
    const tip = box();
    const coach = Object.assign(Object.create(CoachHud.prototype) as object, { tip, touch: false, shownTip: null, tipDevice: '' }) as unknown as InstanceType<typeof CoachHud>;
    coach.setTip('reload');
    expect(words(tip.innerHTML)).toContain('press R to reload');
    mode = 'pad';
    coach.setTip('reload');
    expect(words(tip.innerHTML)).toContain('press X to reload');
    coach.setTip(null);
    mode = 'kbm';
    coach.setTip(null);
    expect(words(tip.innerHTML)).toContain('press X to reload');
    for (const id of TIP_IDS) expect(tipText(id, false)).not.toMatch(/\[[^@]/);
  });

  it('the key card', () => {
    const el = box();
    const card = Object.assign(Object.create(KeyCardHud.prototype) as object, { el, touch: false, on: false, drawn: '' }) as unknown as InstanceType<typeof KeyCardHud>;
    card.show(true);
    expect(words(el.innerHTML)).toContain('PauseEsc');
    mode = 'pad';
    model = DS4;
    card.show(true);
    expect(words(el.innerHTML)).toMatch(/MoveLeft stick.*ShootR2.*PauseOptions/);
  });

  it('Roulette’s cards: the one the d-pad is on is marked, on a controller only', () => {
    const cards = [0, 1, 2].map(() => ({ on: false, classList: { toggle(_: string, on: boolean) { this.owner.on = on; }, owner: null as unknown as { on: boolean } } }));
    for (const c of cards) c.classList.owner = c;
    const input = { rouletteCursor: 1 };
    const hud = Object.assign(Object.create(RouletteHud.prototype) as object, { pick: { querySelectorAll: () => cards }, input }) as unknown as { markCard(): void };
    hud.markCard();
    expect(cards.map((c) => c.on)).toEqual([false, false, false]);
    mode = 'pad';
    hud.markCard();
    expect(cards.map((c) => c.on)).toEqual([false, true, false]);
  });
});
