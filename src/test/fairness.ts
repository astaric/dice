import { expect } from 'vitest';
import { traySize } from '../limits';
import { DiceSim } from '../sim';
import { seeded } from './seeded';

/** Throws six dice 1500 times and checks that all six values come up equally often. */
export async function expectFair(speed: number): Promise<void> {
  const { hx, hz } = traySize(6, 0.64);
  const sim = await DiceSim.create(hx, hz, seeded(7));
  sim.setCount(6);
  const counts = [0, 0, 0, 0, 0, 0];
  const throws = 1500;
  for (let t = 0; t < throws; t++) {
    sim.grab(0, 3);
    sim.release(0, -speed);
    sim.finish();
    for (const v of sim.values) counts[v - 1]++;
  }
  const chi = counts.reduce((sum, c) => sum + (c - throws) ** 2 / throws, 0);
  console.log(counts.join(' '), 'chi-square', chi.toFixed(2));
  expect(chi).toBeLessThan(20.5); // 5 degrees of freedom, p = 0.001
}
