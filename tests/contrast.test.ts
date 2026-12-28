import { describe, expect, it } from 'vitest';
import { contrastRatio, luminance, median, rgbOf } from '../src/rules';

describe('luminance contrast', () => {
  it('goes from 1 for the same colour to 21 for black on white', () => {
    expect(contrastRatio([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5);
    expect(contrastRatio([90, 120, 30], [90, 120, 30])).toBe(1);
  });

  it('is the same in either order', () => {
    const [a, b] = [rgbOf(0x336699), rgbOf(0xffe0a0)];
    expect(contrastRatio(a, b)).toBe(contrastRatio(b, a));
  });

  it('agrees with published values', () => {
    // #767676 on white is the well known grey that only just reaches 4.5.
    expect(contrastRatio(rgbOf(0x767676), rgbOf(0xffffff))).toBeCloseTo(4.54, 2);
    expect(contrastRatio(rgbOf(0xff0000), rgbOf(0xffffff))).toBeCloseTo(4.0, 2);
  });

  it('counts green as lighter than red, and red as lighter than blue', () => {
    expect(luminance([0, 255, 0])).toBeGreaterThan(luminance([255, 0, 0]));
    expect(luminance([255, 0, 0])).toBeGreaterThan(luminance([0, 0, 255]));
    expect(luminance([255, 255, 255])).toBeCloseTo(1, 5);
  });

  it('takes the middle of a list', () => {
    expect(median([9, 1, 4])).toBe(4);
    expect(median([4, 1, 9, 6])).toBe(5);
    expect(median([])).toBe(0);
  });
});
