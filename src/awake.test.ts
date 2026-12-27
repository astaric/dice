import { afterEach, beforeEach, expect, it, vi } from 'vitest';

class FakeLock {
  released = false;
  async release() { this.released = true; }
}

let locks: FakeLock[];
let page: EventTarget & { visibilityState: string };
let awake: typeof import('./awake');
const on = () => locks.some((l) => !l.released);
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  locks = [];
  page = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  vi.stubGlobal('document', page);
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('navigator', { wakeLock: { request: async () => { locks.push(new FakeLock()); return locks.at(-1); } } });
  awake = await import('./awake');
  awake.startAwake();
  await wait(0);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it('lets the screen sleep 10 minutes after the page opens', async () => {
  await wait(awake.AWAKE_MS - 1);
  expect(on()).toBe(true);
  await wait(1);
  expect(on()).toBe(false);
});

it('counts the 10 minutes from the last throw, and holds again after a later one', async () => {
  await wait(awake.AWAKE_MS - 1000);
  awake.stayAwake();
  await wait(awake.AWAKE_MS - 1000);
  expect(on()).toBe(true);
  await wait(1000);
  expect(on()).toBe(false);
  awake.stayAwake();
  await wait(0);
  expect(on()).toBe(true);
});

it('holds again on returning to the page, but not once the time is up', async () => {
  await locks[0].release(); // what the browser does when the page is hidden
  page.dispatchEvent(new Event('visibilitychange'));
  await wait(0);
  expect(on()).toBe(true);
  await wait(awake.AWAKE_MS);
  page.dispatchEvent(new Event('visibilitychange'));
  await wait(0);
  expect(on()).toBe(false);
});
