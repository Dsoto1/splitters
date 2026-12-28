// ARMS-RUST: with the arms drawn alone (a split screen, Arms only, a seat) a whole-body character wears shared arms dyed in
// its own colours. They came out rust-red on Cai and too dark on nearly everyone: the hands' picture is skin already and
// was multiplied by the character's skin, the sleeves were shaded against the whole outfit instead of the arms, and the
// gloves took the upper arm's colour (Cai's red cuffs).
import { describe, expect, it } from 'vitest';
import { ARM_PICTURES, armDyes, handTint, shaded } from '../src/content/dye.ts';

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const srgb = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055) * 255;

describe('shared first-person arms in a character\'s own colours', () => {
  it('hands: the hands\' picture times the tint is the character\'s skin, a white glove white and a grey one grey', () => {
    for (const body of ['male', 'female'] as const) {
      for (const skin of ['#c88b70', '#e8e8e8', '#5a6068', '#6a8f3c']) {
        const drawn = handTint(skin, body).map((t, i) => srgb(t * ARM_PICTURES.hands[body][i]!));
        drawn.forEach((v, i) => expect(Math.abs(v - rgb(skin)[i]!)).toBeLessThan(1));
      }
    }
  });

  it('sleeves: a place of the arms\' own middle lightness is the character\'s colour, a darker one the same colour darker', () => {
    const cloth = '#dc9d7d';
    expect(shaded(cloth, ARM_PICTURES.cloth, ARM_PICTURES.cloth).map(Math.round)).toEqual(rgb(cloth));
    const fold = shaded(cloth, ARM_PICTURES.cloth * 0.7, ARM_PICTURES.cloth);
    const share = fold.map((v, i) => v / rgb(cloth)[i]!);
    expect(Math.max(...share) - Math.min(...share)).toBeLessThan(0.001);
    expect(share[0]).toBeLessThan(0.85);
    // (A bright place keeps its hue too: none of the three is cut off alone.)
    const bright = shaded(cloth, ARM_PICTURES.cloth * 3, ARM_PICTURES.cloth);
    expect(Math.max(...bright)).toBeLessThanOrEqual(255);
    expect(bright[1]! / bright[0]!).toBeCloseTo(rgb(cloth)[1]! / rgb(cloth)[0]!, 3);
  });

  it('gloves: the hand\'s colour, not the upper arm\'s; a colour set by hand in the manifest goes first', () => {
    const read = { skin: '#c88b70', cloth: '#dc9d7d' };
    expect(armDyes({}, read)).toEqual({ skin: '#c88b70', cloth: '#dc9d7d', trim: '#c88b70' });
    expect(armDyes({ trim: '#112233' }, read).trim).toBe('#112233');
    expect(armDyes({ skin: '#445566' }, read)).toEqual({ skin: '#445566', cloth: '#dc9d7d', trim: '#445566' });
    expect(armDyes({}, undefined)).toEqual({ skin: null, cloth: null, trim: null });
  });
});
