// Ways to throw: tap, drag and flick, keyboard, shake.
import { feltSign, toTable, type Reading } from './motion';
import type { Vec } from './sim';

export interface ThrowInput {
  /** False while a throw cannot start. */
  ready(): boolean;
  tap(x: number, y: number): void;
  grab(x: number, y: number): void;
  drag(x: number, y: number): void;
  /** Lets go. The two points and the seconds between them give the speed of the flick. */
  flick(from: { x: number; y: number }, to: { x: number; y: number }, seconds: number): void;
  key(): void;
}

const DRAG_START = 10;
const FLICK_WINDOW = 90;

export function listen(surface: HTMLElement, on: ThrowInput): void {
  let id: number | null = null;
  let holding = false;
  let trail: { x: number; y: number; t: number }[] = [];

  surface.addEventListener('pointerdown', (e) => {
    if (id !== null || e.button !== 0 || !on.ready()) return;
    id = e.pointerId;
    holding = false;
    trail = [{ x: e.clientX, y: e.clientY, t: e.timeStamp }];
    surface.setPointerCapture(id);
  });
  surface.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    const start = trail[0];
    if (!holding && Math.hypot(e.clientX - start.x, e.clientY - start.y) > DRAG_START) {
      if (!on.ready()) return;
      holding = true;
      on.grab(e.clientX, e.clientY);
    }
    trail.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
    if (holding) {
      while (trail.length > 2 && e.timeStamp - trail[0].t > FLICK_WINDOW) trail.shift();
      on.drag(e.clientX, e.clientY);
    }
  });
  const end = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = null;
    if (holding) {
      const to = { x: e.clientX, y: e.clientY, t: e.timeStamp };
      const from = trail.find((p) => e.timeStamp - p.t <= FLICK_WINDOW) ?? to;
      on.flick(from, to, Math.max(0.016, (to.t - from.t) / 1000));
    } else if (e.type === 'pointerup' && on.ready()) on.tap(e.clientX, e.clientY);
  };
  surface.addEventListener('pointerup', end);
  surface.addEventListener('pointercancel', end);

  window.addEventListener('keydown', (e) => {
    if ((e.key !== ' ' && e.key !== 'Enter') || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    // A focused control keeps its own keys.
    if (e.target instanceof HTMLElement && e.target.closest('button, input, label')) return;
    e.preventDefault();
    if (on.ready()) on.key();
  });
}

type MotionEvents = typeof DeviceMotionEvent & { requestPermission?: () => Promise<PermissionState> };

export const canShake = 'DeviceMotionEvent' in window && matchMedia('(pointer: coarse)').matches;

/** Some browsers (iOS, newer Chrome) only allow motion after a question they show on a tap, and may ask again on later visits. */
export async function allowShake(): Promise<boolean> {
  try {
    const ask = (DeviceMotionEvent as MotionEvents).requestPermission;
    return !ask || (await ask.call(DeviceMotionEvent)) === 'granted';
  } catch {
    return false;
  }
}

/** Reports the push and the gravity that dice in the phone would feel, in table axes (m/s²). */
export function listenMotion(onMotion: (push: Vec, tilt: Vec) => void): void {
  // Every iOS browser has Apple's sign convention. An iPad may call itself a Mac, but Macs have no touch screen.
  const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  let sign: 1 | -1 | null = null;
  window.addEventListener('devicemotion', (e) => {
    const all = read(e.accelerationIncludingGravity);
    const push = read(e.acceleration);
    if (!all || !push) return;
    const gravity = { x: all.x - push.x, y: all.y - push.y, z: all.z - push.z };
    sign ??= feltSign(gravity, isIos);
    const angle = screen.orientation?.angle ?? 0;
    onMotion(toTable(push, sign, angle), toTable(gravity, sign, angle));
  });
}

function read(a: DeviceMotionEventAcceleration | null): Reading | null {
  return a && a.x !== null && a.y !== null && a.z !== null ? { x: a.x, y: a.y, z: a.z } : null;
}
