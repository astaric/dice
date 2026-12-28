import { expect, test } from 'vitest';
import { currentTurn, firstTurn, passTurn } from './turns';

test('the players take turns and start over', () => {
  firstTurn();
  expect(currentTurn(3)).toBe(0);
  expect(Array.from({ length: 4 }, () => passTurn(3))).toEqual([1, 2, 0, 1]);
});

test('a turn can be taken back, round to the last player', () => {
  firstTurn();
  expect(passTurn(3, -1)).toBe(2);
});
