// Turns phone motion readings into forces on dice in a tray that is fixed to the phone.
import type { Vec } from './sim';

export interface Reading { x: number; y: number; z: number }

/**
 * Which way the readings point. In the phone's frame the dice feel "gravity minus the phone's acceleration".
 * iPhones report exactly that; the standard (Android) reports the opposite.
 * Someone looking at the screen has gravity pointing into it, which settles it unless the phone is upright.
 */
export function feltSign(withGravity: Reading, isIos: boolean): 1 | -1 {
  if (Math.abs(withGravity.z) > 3) return withGravity.z < 0 ? 1 : -1;
  return isIos ? 1 : -1;
}

/** From the phone's axes to the table's: x right, y out of the screen, z towards the bottom of the screen as it is turned now. */
export function toTable(r: Reading, sign: 1 | -1, screenAngle: number): Vec {
  const a = (screenAngle * Math.PI) / 180;
  const right = r.x * Math.cos(a) - r.y * Math.sin(a);
  const up = r.x * Math.sin(a) + r.y * Math.cos(a);
  return { x: sign * right, y: sign * r.z, z: -sign * up };
}
