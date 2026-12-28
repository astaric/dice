// Where the scoreboard goes, in CSS pixels, around the Dynamic Island or notch. A page cannot ask what the screen
// is shaped like, so it is worked out from the safe-area insets.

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
  /** Radius of the screen's corners, 0 where they are square. */
  corner: number;
}

const WIDTH = 310;
const HEIGHT = 106;
const ROUND = 34;
/** The island is 126 x 37, and ends 48 below its top where the safe area begins (within a few pixels). */
const ISLAND = { width: 126, height: 37, round: 18.5, below: 48, minInset: 51 };
const NOTCH = { width: 162, height: 33, minInset: 44 };

export function boardLayout(width: number, height: number, inset: Insets, angle: number): Board {
  const landscape = width > height;
  const top = landscape ? 0 : inset.top;
  const island = top >= ISLAND.minInset;
  const notch = !island && top >= NOTCH.minInset;
  const w = Math.min(WIDTH, width - 32);
  const left = (width - w) / 2;
  const right = left + w;
  const cx = width / 2;
  const islandTop = top - ISLAND.below;
  // Below the island or notch; without either, the board hangs from the top edge.
  const bodyTop = island ? islandTop + 44 : notch ? top + 8 : 0;
  const bottom = island || notch ? bodyTop + HEIGHT : inset.top + HEIGHT;
  const textTop = island || notch ? bodyTop : inset.top;

  const lower = `V${bottom - ROUND}A${ROUND} ${ROUND} 0 0 1 ${right - ROUND} ${bottom}H${left + ROUND}A${ROUND} ${ROUND} 0 0 1 ${left} ${bottom - ROUND}`;
  let path: string;
  if (island || notch) {
    const half = (island ? ISLAND.width : NOTCH.width) / 2;
    const r = island ? ISLAND.round : 0;
    const y = island ? islandTop : 0;
    // The neck flares out below the clock and battery.
    const from = bodyTop - 20;
    const flare = bodyTop - 7;
    path = `M${cx - half + r} ${y}H${cx + half - r}${r ? `A${r} ${r} 0 0 1 ${cx + half} ${y + r}` : ''}`
      + `V${from}C${cx + half} ${flare} ${cx + half + 8} ${bodyTop} ${cx + half + 24} ${bodyTop}`
      + `H${right - ROUND}A${ROUND} ${ROUND} 0 0 1 ${right} ${bodyTop + ROUND}${lower}`
      + `V${bodyTop + ROUND}A${ROUND} ${ROUND} 0 0 1 ${left + ROUND} ${bodyTop}`
      + `H${cx - half - 24}C${cx - half - 8} ${bodyTop} ${cx - half} ${flare} ${cx - half} ${from}`
      + `${r ? `V${y + r}A${r} ${r} 0 0 1 ${cx - half + r} ${y}` : `V${y}`}Z`;
  } else {
    path = `M${left} 0H${right}${lower}Z`;
  }

  // Reaches up past the screen edge, so that no die gets between the board and the top.
  const blocks = [{ x: left, y: -ROUND, width: w, height: bottom + ROUND, round: ROUND }];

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
  return { path, body: { x: left, y: textTop, width: w, height: bottom - textTop }, blocks, corner };
}

/** The same in table units, for a screen of this size showing a table of half depth `hz`. */
export function furnitureFor(width: number, height: number, hz: number, board: Board): Furniture {
  const unit = (2 * hz) / height;
  return {
    corner: board.corner * unit,
    blocks: board.blocks.map((b) => ({
      x: (b.x + b.width / 2 - width / 2) * unit,
      z: (b.y + b.height / 2 - height / 2) * unit,
      hx: (b.width / 2) * unit,
      hz: (b.height / 2) * unit,
      round: b.round * unit,
    })),
  };
}
