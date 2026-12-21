import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AWARD_COLOURS, awardTag, awardWho, contrast } from '../src/game/awardWho.ts';

// The roster: slot 0 you, 1 another person, 2 and 3 bots, 5 the second player on this screen (split screen).
const roster = (s: number) => ({ 0: { bot: false }, 1: { bot: false }, 2: { bot: true }, 3: { bot: true }, 5: { bot: false } })[s as 0];

describe('award highlights (owner, 2026-12-13: you bright green, other humans darker green, bots plain)', () => {
  it('you, another person, a bot, and someone not on the roster', () => {
    expect(awardWho(0, [0], roster)).toBe('you');
    expect(awardWho(1, [0], roster)).toBe('human');
    expect(awardWho(2, [0], roster)).toBe('bot');
    expect(awardWho(9, [0], roster)).toBe('bot');
  });

  it('split screen: each screen player is "you", tagged with their number', () => {
    expect(awardWho(5, [0, 5], roster)).toBe('you');
    expect(awardTag('you', 0, [0, 5])).toBe('You · P1');
    expect(awardTag('you', 5, [0, 5])).toBe('You · P2');
  });

  it('never colour alone: you and other people carry a tag, bots none', () => {
    expect(awardTag('you', 0, [0])).toBe('You');
    expect(awardTag('human', 1, [0])).toBe('Human');
    expect(awardTag('bot', 2, [0])).toBeNull();
  });

  it('contrast: tags readable (4.5:1), the edges visible on the card (3:1), the two greens told apart', () => {
    const c = AWARD_COLOURS;
    expect(contrast('#ffffff', '#000000')).toBeCloseTo(21, 0);
    expect(contrast(c.youText, c.you)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.humanText, c.human)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.you, c.card)).toBeGreaterThanOrEqual(3);
    expect(contrast(c.human, c.card)).toBeGreaterThanOrEqual(3);
    expect(contrast(c.you, c.human)).toBeGreaterThanOrEqual(2);
    expect(contrast(c.text, c.card)).toBeGreaterThanOrEqual(4.5);
  });

  it('style.css draws the award highlights in these colours', () => {
    const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
    const c = AWARD_COLOURS;
    expect(css).toContain(`.award.who-you { border-left-color: ${c.you}`);
    expect(css).toContain(`.award.who-human { border-left-color: ${c.human}`);
    expect(css).toContain(`.award .aw-tag.you { background: ${c.you}; color: ${c.youText}; }`);
    expect(css).toContain(`.award .aw-tag.human { background: ${c.human}; color: ${c.humanText}; }`);
  });

  it('the scoreboard takes the same highlight (owner, 2026-12-13): rows and tags in these colours', () => {
    const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
    const c = AWARD_COLOURS;
    expect(css).toContain(`.sb-row.who-you { background: linear-gradient(90deg, rgba(62, 232, 106, 0.26), rgba(62, 232, 106, 0.1)), var(--surface-1); box-shadow: inset 3px 0 0 ${c.you}; color: ${c.you}; }`);
    expect(css).toContain(`box-shadow: inset 3px 0 0 ${c.human}; }`);
    expect(css).toContain(`.sb-tag.you { background: ${c.you}; color: ${c.youText}; }`);
    expect(css).toContain(`.sb-tag.human { background: ${c.human}; color: ${c.humanText}; }`);
    // The board's own row colour is the dark surface: the bright green reads on it.
    expect(contrast(c.you, c.card)).toBeGreaterThanOrEqual(4.5);
  });
});
