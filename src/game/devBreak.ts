/**
 * Development only: how the browser playtests get past the get-ready break. Set sessionStorage
 * "coin-chase-dev-break" to "off" (the break never shows) or to a number up to 1 (its times are that share of
 * the real ones). flow.ts and BreakScene ask here. In a build `import.meta.env.DEV` is false, so this whole
 * reading is left out: nothing typed, tapped, stored or put in the address can skip or shorten the break.
 */
export function devBreak(): { off: boolean; timeShare: number } {
  if (import.meta.env.DEV) {
    const value = window.sessionStorage.getItem('coin-chase-dev-break');
    if (value === 'off') return { off: true, timeShare: 1 };
    const share = Number(value);
    if (share > 0 && share <= 1) return { off: false, timeShare: share };
  }
  return { off: false, timeShare: 1 };
}
