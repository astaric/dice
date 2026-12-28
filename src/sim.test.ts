import { describe, expect, it } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { boardLayout, furnitureFor } from './board';
import { readTop, SIDE_VALUES } from './faces';
import { traySize } from './limits';
import { DiceSim, MAX_SPEED } from './sim';
import { seeded } from './test/seeded';

/** Narrowest, square and widest tray. */
const RATIOS = [0.46, 1, 2.2];

describe('reading a die', () => {
  it('reads all 24 flat orientations', () => {
    const axes = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((a) => new Vector3(...a));
    const up = new Vector3(0, 1, 0);
    axes.forEach((axis, side) => {
      for (let turn = 0; turn < 4; turn++) {
        const q = new Quaternion().setFromAxisAngle(up, (turn * Math.PI) / 2 + 0.3)
          .multiply(new Quaternion().setFromUnitVectors(axis, up));
        const top = readTop(q);
        expect(top.value).toBe(SIDE_VALUES[side]);
        expect(top.flatness).toBeCloseTo(1);
      }
    });
  });

  it('has opposite sides that sum to 7', () => {
    for (let i = 0; i < 6; i += 2) expect(SIDE_VALUES[i] + SIDE_VALUES[i + 1]).toBe(7);
  });
});

describe('throwing', () => {
  it('always settles flat on the table, for any count, direction and speed', async () => {
    const random = seeded(1);
    for (const ratio of RATIOS) {
      const sim = await DiceSim.create(3, 3, random);
      for (let n = 1; n <= 6; n++) {
        const { hx, hz } = traySize(n, ratio);
        sim.resize(hx, hz);
        sim.setCount(n);
        for (let t = 0; t < 40; t++) {
          const a = random() * 2 * Math.PI;
          const speed = t % 2 ? MAX_SPEED * 2 : random() * MAX_SPEED;
          sim.grab((random() * 2 - 1) * 20, (random() * 2 - 1) * 20);
          sim.release(Math.cos(a) * speed, Math.sin(a) * speed);
          sim.finish();
          expect(sim.state).toBe('done');
          expect(sim.values).toHaveLength(n);
          for (const { p, q } of sim.poses) {
            expect(readTop(q).flatness).toBeGreaterThan(0.99);
            expect(Math.abs(p.x)).toBeLessThan(hx);
            expect(Math.abs(p.z)).toBeLessThan(hz);
            expect(p.y).toBeCloseTo(0.5, 1);
          }
        }
      }
    }
  });

  it('comes to rest in a reasonable time', async () => {
    const { hx, hz } = traySize(6, 0.46);
    const sim = await DiceSim.create(hx, hz, seeded(3));
    sim.setCount(6);
    const times: number[] = [];
    for (let t = 0; t < 200; t++) {
      sim.grab(0, 3);
      sim.release(0, -14);
      let s = 0;
      while (sim.state === 'rolling') { sim.advance(1 / 60); s += 1 / 60; }
      times.push(s);
    }
    times.sort((a, b) => a - b);
    console.log('median', times[100].toFixed(2), 'p95', times[190].toFixed(2), 'max', times[199].toFixed(2));
    expect(times[100]).toBeLessThan(3);
  });

  it('brings dice tossed in from off the screen to rest inside the tray', async () => {
    const random = seeded(7);
    for (const ratio of RATIOS) {
      const sim = await DiceSim.create(3, 3, random);
      for (let n = 1; n <= 6; n++) {
        const { hx, hz } = traySize(n, ratio);
        sim.resize(hx, hz);
        sim.setCount(n);
        for (const beyond of [0, 2, 5, 12, 30]) {
          sim.toss(hx + beyond);
          expect(sim.poses.every(({ p }) => p.x > hx)).toBe(true);
          sim.finish();
          expect(sim.state).toBe('done');
          for (const { p } of sim.poses) {
            expect(Math.abs(p.x)).toBeLessThan(hx);
            expect(Math.abs(p.z)).toBeLessThan(hz);
            expect(p.y).toBeCloseTo(0.5, 1);
          }
        }
      }
    }
  });

  it('keeps the faces when the table shrinks under resting dice', async () => {
    const sim = await DiceSim.create(6, 6, seeded(5));
    sim.setCount(4);
    sim.grab(5, 5);
    sim.release(20, 20);
    sim.finish();
    const before = sim.values;
    sim.resize(3.2, 3);
    expect(sim.values).toEqual(before);
    for (const { p } of sim.poses) expect(Math.abs(p.x)).toBeLessThan(3.2);
  });

  it('keeps dice off the scoreboard and the island', async () => {
    const random = seeded(9);
    const screens = [
      { w: 402, h: 874, inset: { top: 62, right: 0, bottom: 34, left: 0 }, angle: 0 },
      { w: 874, h: 402, inset: { top: 0, right: 62, bottom: 21, left: 62 }, angle: 270 },
    ];
    for (const { w, h, inset, angle } of screens) {
      for (let n = 1; n <= 6; n++) {
        const { hx, hz } = traySize(n, w / h);
        const furniture = furnitureFor(w, h, hz, boardLayout(w, h, inset, angle, n !== 3)); // three as in Catan, on the wide board
        const sim = await DiceSim.create(hx, hz, random);
        sim.resize(hx, hz, furniture);
        sim.setCount(n);
        for (let t = 0; t < 30; t++) {
          if (t === 0) sim.toss(hx + 2);
          else {
            sim.grab((random() * 2 - 1) * 20, -20);
            sim.release((random() * 2 - 1) * 20, -MAX_SPEED);
          }
          sim.finish();
          expect(sim.state).toBe('done');
          for (const { p } of sim.poses) {
            for (const b of furniture.blocks) {
              const clear = Math.max(Math.abs(p.x - b.x) - b.hx, Math.abs(p.z - b.z) - b.hz);
              // A die may sit closer at a rounded edge.
              expect(clear).toBeGreaterThan(0.2);
            }
          }
        }
      }
    }
  });
});
