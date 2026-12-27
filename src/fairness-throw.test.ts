import { it } from 'vitest';
import { expectFair } from './test/fairness';

// In its own file so that Vitest runs the slow fairness checks side by side.
it('is fair with a normal throw', () => expectFair(12));
