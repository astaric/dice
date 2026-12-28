import { describe, expect, it } from 'vitest';
import { angleAt, LINE_MARGIN, planSpin, SECTOR_ANGLE, sectorAt, SECTORS } from './spinner';
import { cryptoRandom } from './random';

describe('spinner', () => {
  it('reads the sector the arrow points at', () => {
    expect(SECTORS.map((_, i) => sectorAt(i * SECTOR_ANGLE + 36))).toEqual([...SECTORS]);
    expect(sectorAt(-36)).toBe('mole');
    expect(sectorAt(756)).toBe('two');
  });

  it('turns the way it was flicked, further when flicked harder, and ends where it says', () => {
    const slow = planSpin(100, 200, () => 0.5);
    const hard = planSpin(100, 5000, () => 0.5);
    const back = planSpin(100, -200, () => 0.5);
    expect(hard.to).toBeGreaterThan(slow.to);
    expect(back.to).toBeLessThan(100);
    expect(angleAt(slow, 0)).toBeCloseTo(100);
    expect(angleAt(slow, slow.seconds + 1)).toBe(slow.to);
    expect(((slow.to % 360) + 360) % 360).toBeCloseTo(180);
  });

  // The softest flick gives the shortest spin and a hard one the longest. Both start every time from the same place,
  // the hardest case: nothing but the random draw can spread the stops.
  it.each([
    { name: 'short', speed: 100, turns: 2 },
    { name: 'short anticlockwise', speed: -100, turns: 2 },
    { name: 'long', speed: 5000, turns: 5 },
    { name: 'long anticlockwise', speed: -5000, turns: 5 },
  ])('is fair on a $name spin and never stops on a line', ({ speed, turns }) => {
    const spins = 60_000;
    const parts = 3;
    // Each sector, clear of its lines, is cut in three, to see that the stops are even inside it too.
    const counts = new Array<number>(SECTORS.length * parts).fill(0);
    for (let i = 0; i < spins; i++) {
      const plan = planSpin(10, speed, cryptoRandom);
      expect(Math.floor(Math.abs(plan.to - plan.from) / 360)).toBe(turns);
      // Where the arrow is drawn when the spin is over.
      const end = angleAt(plan, plan.seconds);
      const stop = ((end % 360) + 360) % 360;
      const within = stop % SECTOR_ANGLE;
      expect(Math.min(within, SECTOR_ANGLE - within)).toBeGreaterThan(LINE_MARGIN - 0.001);
      const part = Math.min(parts - 1, Math.floor(((within - LINE_MARGIN) / (SECTOR_ANGLE - 2 * LINE_MARGIN)) * parts));
      counts[SECTORS.indexOf(sectorAt(end)) * parts + part]++;
    }
    const sectors = SECTORS.map((_, i) => counts.slice(i * parts, (i + 1) * parts).reduce((a, b) => a + b));
    expect(chiSquare(sectors)).toBeLessThan(23.5); // 4 degrees of freedom, p = 0.0001
    expect(chiSquare(counts)).toBeLessThan(42.6); // 14 degrees of freedom, p = 0.0001
  });
});

/** How far counts are from all being equal. */
function chiSquare(counts: number[]): number {
  const expected = counts.reduce((a, b) => a + b) / counts.length;
  return counts.reduce((sum, n) => sum + (n - expected) ** 2 / expected, 0);
}
