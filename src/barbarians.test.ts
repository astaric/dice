import { expect, test } from 'vitest';
import { sail, startOver, stepBack, stepsLeft, TRACK } from './barbarians';

test('the barbarians attack on the seventh move and set out again', () => {
  startOver();
  expect(stepsLeft()).toBe(TRACK);
  const left = Array.from({ length: 8 }, sail);
  expect(left).toEqual([6, 5, 4, 3, 2, 1, 0, 6]);
});

test('a move can be taken back, but not past the start', () => {
  startOver();
  sail();
  expect(stepBack()).toBe(TRACK);
  expect(stepBack()).toBe(TRACK);
});
