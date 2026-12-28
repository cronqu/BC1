import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { fadeColour, lipColour, type Tier } from '../src/game/art/tiers';
import type { ThemeId } from '../src/game/art/style';
import { contrastRatio, rgbOf } from '../src/rules';

const THEMES = Object.keys(CONFIG.clarity.worlds) as ThemeId[];
const [WHITE, BLACK] = [0xffffff, 0x000000];
const contrast = (a: number, b: number): number => contrastRatio(rgbOf(a), rgbOf(b));

describe('the depths of the picture', () => {
  it.each(THEMES)('leaves room for the light lip in front of even the lightest backdrop: %s', (theme) => {
    for (const tier of ['backdrop', 'wall'] as Tier[]) expect(contrast(lipColour(theme), fadeColour(WHITE, tier, theme))).toBeGreaterThanOrEqual(3);
  });

  it.each(THEMES)('has less contrast inside the backdrop than at the edge of a ledge: %s', (theme) => {
    const inside = contrast(fadeColour(WHITE, 'backdrop', theme), fadeColour(BLACK, 'backdrop', theme));
    expect(inside).toBeLessThan(contrast(lipColour(theme), fadeColour(BLACK, 'backdrop', theme)));
  });

  it('keeps the order of light and dark, so shapes stay readable', () => {
    for (const theme of THEMES) {
      const [dark, middle, light] = [0x202020, 0x808080, 0xe0e0e0].map((c) => contrast(fadeColour(c, 'backdrop', theme), BLACK));
      expect(dark).toBeLessThan(middle);
      expect(middle).toBeLessThan(light);
    }
  });
});
