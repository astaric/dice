/** The screen may sleep again after this long without a throw. */
export const AWAKE_MS = 10 * 60_000;

let lock: WakeLockSentinel | null = null;
let asking = false;
let until = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

async function hold(): Promise<void> {
  if (asking || (lock && !lock.released) || Date.now() >= until || document.visibilityState !== 'visible') return;
  asking = true;
  try {
    lock = await navigator.wakeLock.request('screen');
  } catch {
    /* refused, for example in battery saver: the next tap or return to the page asks again */
  } finally {
    asking = false;
  }
}

/** Keeps the screen on for the next AWAKE_MS. Call on every throw. */
export function stayAwake(): void {
  if (!('wakeLock' in navigator)) return;
  until = Date.now() + AWAKE_MS;
  clearTimeout(timer);
  timer = setTimeout(() => void lock?.release(), AWAKE_MS);
  void hold();
}

/** Starts keeping the screen on while the page is in view. Needs HTTPS (or localhost). */
export function startAwake(): void {
  stayAwake();
  // The browser lets go whenever the page is hidden, and some only allow asking on a tap.
  document.addEventListener('visibilitychange', () => void hold());
  window.addEventListener('pointerup', () => void hold());
}
