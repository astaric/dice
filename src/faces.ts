export interface Quat { x: number; y: number; z: number; w: number }

/** Values on the +x, -x, +y, -y, +z, -z sides (the order of Three.js box materials). Opposite sides sum to 7. */
export const SIDE_VALUES = [1, 6, 2, 5, 3, 4] as const;

/** The value facing up, and how flat the die lies: 1 is perfectly flat, lower is tilted. */
export function readTop({ x, y, z, w }: Quat): { value: number; flatness: number } {
  // World-up component of each of the die's own axes (second row of the rotation matrix).
  const up = [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)];
  let axis = 0;
  for (let i = 1; i < 3; i++) if (Math.abs(up[i]) > Math.abs(up[axis])) axis = i;
  return { value: SIDE_VALUES[axis * 2 + (up[axis] > 0 ? 0 : 1)], flatness: Math.abs(up[axis]) };
}

/** The Cities & Knights event die: three faces with the barbarian ship, one with each colour of city gate. */
export type CatanEvent = 'ship' | 'trade' | 'politics' | 'science';
const EVENTS: CatanEvent[] = ['ship', 'ship', 'ship', 'trade', 'politics', 'science'];
/** The event die is an ordinary die with other pictures: this is what the face with `value` pips shows instead. */
export const catanEvent = (value: number): CatanEvent => EVENTS[value - 1];
