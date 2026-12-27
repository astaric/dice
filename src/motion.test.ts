import { expect, it } from 'vitest';
import { feltSign, toTable } from './motion';

const close = (v: { x: number; y: number; z: number }, x: number, y: number, z: number) => {
  expect(v.x).toBeCloseTo(x);
  expect(v.y).toBeCloseTo(y);
  expect(v.z).toBeCloseTo(z);
};

it('finds gravity pointing into the table on a phone lying face up, on both platforms', () => {
  for (const [z, ios] of [[-9.8, true], [9.8, false]] as const) {
    const r = { x: 0, y: 0, z };
    close(toTable(r, feltSign(r, ios), 0), 0, -9.8, 0);
  }
});

it('pulls dice to the bottom of the screen when the phone is upright, whichever way it is turned', () => {
  // iPhone readings: gravity points at the edge that is down.
  close(toTable({ x: 0, y: -9.8, z: 0 }, 1, 0), 0, 0, 9.8);
  close(toTable({ x: -9.8, y: 0, z: 0 }, 1, 90), 0, 0, 9.8);
  close(toTable({ x: 9.8, y: 0, z: 0 }, 1, 270), 0, 0, 9.8);
});
