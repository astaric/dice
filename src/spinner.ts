// The carrot spinner's logic: where the arrow goes and what it points at. No drawing, so it is tested headless.
// Angles are in degrees, clockwise from straight up.

/** Clockwise from the top. */
export const SECTORS = ['two', 'plank', 'three', 'bridge', 'mole'] as const;
export type Sector = (typeof SECTORS)[number];
export const SECTOR_ANGLE = 360 / SECTORS.length;
/** The arrow never rests closer than this to a line between two sectors. */
export const LINE_MARGIN = 3;

export interface Spin { from: number; to: number; seconds: number }

const mod = (a: number) => ((a % 360) + 360) % 360;

export function sectorAt(angle: number): Sector {
  return SECTORS[Math.floor(mod(angle) / SECTOR_ANGLE) % SECTORS.length];
}

/**
 * A spin from `from`. The speed of the flick (degrees per second, negative is anticlockwise) sets the direction and the
 * number of turns only. Where the arrow stops is drawn uniformly, so neither the flick nor the start can steer it.
 * A stop on a line is drawn again, which takes the same share from every sector.
 */
export function planSpin(from: number, speed: number, random: () => number): Spin {
  const direction = speed < 0 ? -1 : 1;
  const turns = 2 + Math.min(3, Math.floor(Math.abs(speed) / 700));
  let end: number;
  do end = random() * 360;
  while (Math.min(end % SECTOR_ANGLE, SECTOR_ANGLE - (end % SECTOR_ANGLE)) < LINE_MARGIN);
  const rest = mod(direction * (end - from));
  return { from, to: from + direction * (turns * 360 + rest), seconds: 0.8 + turns * 0.2 };
}

/** The arrow `t` seconds into a spin, slowing down as it goes. */
export function angleAt({ from, to, seconds }: Spin, t: number): number {
  const left = 1 - Math.min(1, Math.max(0, t / seconds));
  return to - (to - from) * left ** 3;
}
