import { expect, it } from 'vitest';
import { traySize } from './limits';
import { DiceSim } from './sim';
import { seeded } from './test/seeded';
import { playShake } from './test/shaking';

it('keeps the dice in the tray and always settles, however hard and at whatever tilt', async () => {
  const random = seeded(4);
  const sim = await DiceSim.create(3, 3, random);
  for (const ratio of [0.46, 2.2]) for (let n = 1; n <= 6; n++) {
    sim.setCount(n);
    const { hx, hz } = traySize(n, ratio);
    sim.resize(hx, hz);
    for (let i = 0; i < 8; i++) {
      const unit = () => {
        const v = { x: random() - 0.5, y: random() - 0.5, z: random() - 0.5 };
        const l = Math.hypot(v.x, v.y, v.z);
        return { x: v.x / l, y: v.y / l, z: v.z / l };
      };
      const down = unit();
      playShake(sim, {
        seconds: 1, strength: 15 + random() * 65, hertz: 2 + random() * 5, axis: unit(),
        tilt: { x: down.x * 9.8, y: down.y * 9.8, z: down.z * 9.8 },
      }, () => {
        for (const { p } of sim.poses) {
          expect(Math.abs(p.x)).toBeLessThan(hx);
          expect(Math.abs(p.z)).toBeLessThan(hz);
          expect(p.y).toBeGreaterThan(0.2);
          expect(p.y).toBeLessThan(5);
        }
      });
      expect(sim.state).toBe('done');
    }
  }
});

it('ignores ordinary handling of the phone', async () => {
  const sim = await DiceSim.create(3, 3, seeded(4));
  expect(sim.shake({ x: 6, y: 4, z: 3 }, { x: 0, y: -5, z: 8 })).toBe(false);
  expect(sim.state).toBe('ready');
});
