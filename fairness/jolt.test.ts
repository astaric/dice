import { it } from 'vitest';
import { expectFair } from './expect-fair';
import { playShake } from '../src/test/shaking';

it('is fair with the shortest jolt that counts', () => expectFair((sim) =>
  playShake(sim, { seconds: 0.03, strength: 15, hertz: 4, axis: { x: 0, y: 0, z: 1 }, tilt: { x: 0, y: -9.8, z: 0 } })));
