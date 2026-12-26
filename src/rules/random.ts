export type Rng = () => number;

/** Returns a whole number from 0 up to, but not including, count. */
export function randomIndex(rng: Rng, count: number): number {
  return Math.min(count - 1, Math.max(0, Math.floor(rng() * count)));
}

/** Fisher-Yates shuffle that leaves the input alone. */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomIndex(rng, i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
