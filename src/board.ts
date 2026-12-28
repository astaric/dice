// Where the scoreboard goes, in CSS pixels. A page cannot ask what the screen is shaped like, so it is worked out from
// the safe-area insets. Under a Dynamic Island or notch the whole strip behind the status bar is black and the board
// hangs from it: an app on an iPhone Home Screen blurs what is there, which smears any shape but leaves plain black.

import type { Furniture } from './limits';

export interface Insets { top: number; right: number; bottom: number; left: number }
export interface Rect { x: number; y: number; width: number; height: number }

export interface Board {
  /** The scoreboard's black shape, as an SVG path over the whole screen. */
  path: string;
  /** The part of it that holds the text. */
  body: Rect;
  /** What dice bounce off. */
  blocks: (Rect & { round: number })[];
  /** The rounded inner corners under the black strip, which dice bounce off too. `toward` is the side the black is on. */
  nooks: { x: number; y: number; round: number; toward: -1 | 1 }[];
  /** Radius of the screen's corners, 0 where they are square. */
  corner: number;
}

const WIDTH = 310;
/** Narrower where it hangs from the black strip. */
const TAB_WIDTH = 240;
/** Where only a total is shown, with or without a strip. */
const NARROW_WIDTH = 126;
const HEIGHT = 106;
/** Every rounded corner of the black shape, the felt's under the strip included. */
const ROUND = 34;
/** The island is 126 x 37, and ends 48 below its top where the safe area begins (within a few pixels). */
const ISLAND = { width: 126, height: 37, below: 48, minInset: 51 };
const NOTCH = { width: 162, height: 33, minInset: 44 };

export function boardLayout(width: number, height: number, inset: Insets, angle: number, narrow = false): Board {
  const landscape = width > height;
  const top = landscape ? 0 : inset.top;
  const strip = top >= NOTCH.minInset;
  const w = Math.min(narrow ? NARROW_WIDTH : strip ? TAB_WIDTH : WIDTH, width - 32);
  const left = (width - w) / 2;
  const right = left + w;
  // Below the strip; without one, the board hangs from the top edge.
  const textTop = strip ? top : inset.top;
  const bottom = textTop + HEIGHT;

  // Smaller on a screen too narrow for the two curves beside the board.
  const r = strip ? Math.min(ROUND, left / 2) : ROUND;
  const arc = (sweep: 0 | 1, x: number, y: number) => `A${r} ${r} 0 0 ${sweep} ${x} ${y}`;
  const lower = `V${bottom - r}${arc(1, right - r, bottom)}H${left + r}${arc(1, left, bottom - r)}`;
  const path = strip
    ? `M0 0H${width}V${top + r}${arc(0, width - r, top)}H${right + r}${arc(0, right, top + r)}${lower}`
      + `V${top + r}${arc(0, left - r, top)}H${r}${arc(0, 0, top + r)}Z`
    : `M${left} 0H${right}${lower}Z`;
  const nooks: Board['nooks'] = strip
    ? ([[0, -1], [left, 1], [right, -1], [width, 1]] as const).map(([x, toward]) => ({ x, y: top, round: r, toward }))
    : [];

  // Blocks reach past the screen edges, so that no die gets between them and the edge.
  const blocks = [{ x: left, y: -ROUND, width: w, height: bottom + ROUND, round: r }];
  if (strip) blocks.push({ x: -ROUND, y: -ROUND, width: width + 2 * ROUND, height: top + ROUND, round: 1 });

  // Held sideways, the island or notch is at one side. Which one, only the screen's angle tells.
  const side = Math.max(inset.left, inset.right);
  if (landscape && side >= NOTCH.minInset) {
    const big = side >= ISLAND.minInset;
    const depth = big ? side - ISLAND.below + ISLAND.height : NOTCH.height;
    const length = big ? ISLAND.width : NOTCH.width;
    const onLeft = angle === 90;
    blocks.push({ x: onLeft ? -ROUND : width - depth, y: (height - length) / 2, width: depth + ROUND, height: length, round: 16 });
  }

  const corner = Math.max(top, side) >= NOTCH.minInset ? 55 : inset.bottom > 0 ? 18 : 0;
  return { path, body: { x: left, y: textTop, width: w, height: bottom - textTop }, blocks, nooks, corner };
}

/** The same in table units, for a screen of this size showing a table of half depth `hz`. */
export function furnitureFor(width: number, height: number, hz: number, board: Board): Furniture {
  const unit = (2 * hz) / height;
  return {
    corner: board.corner * unit,
    nooks: board.nooks.map((n) => ({
      x: (n.x - width / 2) * unit,
      z: (n.y - height / 2) * unit,
      round: n.round * unit,
      toward: n.toward,
    })),
    blocks: board.blocks.map((b) => ({
      x: (b.x + b.width / 2 - width / 2) * unit,
      z: (b.y + b.height / 2 - height / 2) * unit,
      hx: (b.width / 2) * unit,
      hz: (b.height / 2) * unit,
      round: b.round * unit,
    })),
  };
}
