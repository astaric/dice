import { describe, expect, it } from 'vitest';
import { boardLayout } from './board';

const none = { top: 0, right: 0, bottom: 0, left: 0 };

describe('scoreboard', () => {
  it('hangs from a black strip behind the status bar', () => {
    const board = boardLayout(402, 874, { ...none, top: 62, bottom: 34 }, 0);
    expect(board.path.startsWith('M0 0H402V62H341')).toBe(true);
    expect(board.body).toEqual({ x: 81, y: 62, width: 240, height: 106 });
    const [, strip] = board.blocks;
    expect(strip.y + strip.height).toBe(62);
    expect(strip.width).toBeGreaterThan(402);
    expect(board.corner).toBe(55);
  });

  it('hangs from the top edge of a plain screen', () => {
    const board = boardLayout(1200, 800, none, 0);
    expect(board.path.startsWith('M445 0H755')).toBe(true);
    expect(board.blocks).toHaveLength(1);
    expect(board.corner).toBe(0);
  });

  it('blocks the side the island is on when the phone is held sideways', () => {
    const inset = { top: 0, right: 62, bottom: 21, left: 62 };
    const [, left] = boardLayout(874, 402, inset, 90).blocks;
    const [, right] = boardLayout(874, 402, inset, 270).blocks;
    expect(left.x + left.width).toBe(51);
    expect(right.x).toBe(874 - 51);
  });

  it('fits a narrow screen', () => {
    expect(boardLayout(320, 568, none, 0).body.width).toBe(288);
  });
});
