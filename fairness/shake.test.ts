import { it } from 'vitest';
import { expectFair } from './expect-fair';
import { playShake } from '../src/test/shaking';

const FLAT = { x: 0, y: -9.8, z: 0 };

it('is fair with a side-to-side shake', () => expectFair((sim, random) =>
  playShake(sim, { seconds: 0.5 + random() * 0.3, strength: 22, hertz: 4, axis: { x: 1, y: 0, z: 0 }, tilt: FLAT })));
