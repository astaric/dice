import { expect } from 'vitest';
import { boardLayout, furnitureFor } from '../src/board';
import { traySize } from '../src/limits';
import { DiceSim } from '../src/sim';
import { seeded } from '../src/test/seeded';

/** Makes 1500 throws of six dice and checks that all values come up equally often and do not depend on the last throw. */
export async function expectFair(throwDice: (sim: DiceSim, random: () => number) => void): Promise<void> {
  const random = seeded(7);
  const { hx, hz } = traySize(6, 402 / 874);
  const sim = await DiceSim.create(hx, hz, random);
  sim.resize(hx, hz, furnitureFor(402, 874, hz, boardLayout(402, 874, { top: 62, right: 0, bottom: 34, left: 0 }, 0)));
  sim.setCount(6);
  const counts = [0, 0, 0, 0, 0, 0];
  const throws = 1500;
  let same = 0;
  for (let t = 0; t < throws; t++) {
    const before = sim.values;
    throwDice(sim, random);
    expect(sim.state).toBe('done');
    sim.values.forEach((v, i) => {
      counts[v - 1]++;
      if (v === before[i]) same++;
    });
  }
  const chi = counts.reduce((sum, c) => sum + (c - throws) ** 2 / throws, 0);
  console.log(counts.join(' '), 'chi-square', chi.toFixed(2), 'same as before', ((same / (throws * 6)) * 100).toFixed(1) + '%');
  expect(chi).toBeLessThan(20.5); // 5 degrees of freedom, p = 0.001
  // 1 in 6, within 4 standard deviations.
  expect(Math.abs(same / (throws * 6) - 1 / 6)).toBeLessThan(0.016);
}
