import type { DiceSim, Vec } from '../sim';

export interface Shake { seconds: number; strength: number; hertz: number; axis: Vec; tilt: Vec }

/** Plays a back-and-forth shake as a phone reports it, 60 times a second, then runs until the dice rest. */
export function playShake(sim: DiceSim, s: Shake, check: () => void = () => {}): void {
  const still = { x: 0, y: 0, z: 0 };
  for (let t = 0; t < 12; t += 1 / 60) {
    const a = t < s.seconds ? s.strength * Math.cos(2 * Math.PI * s.hertz * t) : 0;
    sim.shake(a ? { x: s.axis.x * a, y: s.axis.y * a, z: s.axis.z * a } : still, s.tilt);
    sim.advance(1 / 60);
    check();
    if (t > s.seconds && sim.state === 'done') return;
  }
}
