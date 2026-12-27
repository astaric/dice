import { it } from 'vitest';
import { expectFair } from './test/fairness';

// In its own file so that Vitest runs the slow fairness checks side by side.
it('is fair with just letting go', () => expectFair((sim) => {
  sim.grab(0, 3);
  sim.release(0, -0);
  sim.finish();
}));
