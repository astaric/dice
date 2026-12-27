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

  it('is fair and never stops on a line', () => {
    const counts = new Map<string, number>(SECTORS.map((s) => [s, 0]));
    const spins = 50_000;
    let angle = 0;
    for (let i = 0; i < spins; i++) {
      angle = planSpin(angle, i % 2 ? 900 : -300, cryptoRandom).to;
      const within = (((angle % SECTOR_ANGLE) + SECTOR_ANGLE) % SECTOR_ANGLE);
      expect(Math.min(within, SECTOR_ANGLE - within)).toBeGreaterThan(LINE_MARGIN - 0.001);
      counts.set(sectorAt(angle), counts.get(sectorAt(angle))! + 1);
    }
    const expected = spins / SECTORS.length;
    const chi = [...counts.values()].reduce((sum, n) => sum + (n - expected) ** 2 / expected, 0);
    expect(chi).toBeLessThan(23.5); // 4 degrees of freedom, p = 0.0001
  });
});
