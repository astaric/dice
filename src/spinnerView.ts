// Moves the spinner's arrow: follows a finger, spins it and reports where it stops.
import { cryptoRandom } from './random';
import { angleAt, planSpin, SECTOR_ANGLE, sectorAt, type Sector, type Spin } from './spinner';
import { SPINNER_SVG } from './spinnerArt';

interface Point { x: number; y: number }
interface Events { onTick(): void; onStop(sector: Sector): void }

export function createSpinner(element: HTMLElement, { onTick, onStop }: Events) {
  element.innerHTML = SPINNER_SVG;
  const needle = element.querySelector('#needle')!;
  const hub = element.querySelector('#hub')!;
  let angle = 0;
  let frame = 0;
  /** While a finger holds the arrow: the finger's last angle. */
  let held = 0;

  const turn = (to: number) => {
    angle = to;
    needle.setAttribute('transform', `rotate(${to} ${hub.getAttribute('cx')} ${hub.getAttribute('cy')})`);
  };

  /** The angle of a page position around the hub. */
  const around = ({ x, y }: Point) => {
    const box = hub.getBoundingClientRect();
    return (Math.atan2(x - (box.left + box.width / 2), box.top + box.height / 2 - y) * 180) / Math.PI;
  };
  const shortest = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;

  const run = (plan: Spin) => {
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.max(0, now - start) / 1000;
      const next = angleAt(plan, t);
      if (Math.floor(next / SECTOR_ANGLE) !== Math.floor(angle / SECTOR_ANGLE)) onTick();
      turn(next);
      if (t < plan.seconds) frame = requestAnimationFrame(tick);
      else {
        frame = 0;
        onStop(sectorAt(angle));
      }
    };
    frame = requestAnimationFrame(tick);
  };

  /** Speed in degrees per second. At once: for reduced motion. */
  const spin = (speed: number, atOnce: boolean) => {
    const plan = planSpin(angle, speed, cryptoRandom);
    if (!atOnce) return run(plan);
    turn(plan.to);
    onStop(sectorAt(angle));
  };

  return {
    get busy() { return frame !== 0; },
    spin,
    grab(x: number, y: number) {
      held = around({ x, y });
    },
    drag(x: number, y: number) {
      const now = around({ x, y });
      turn(angle + shortest(now - held));
      held = now;
    },
    flick(from: Point, to: Point, seconds: number, atOnce: boolean) {
      spin(shortest(around(to) - around(from)) / seconds, atOnce);
    },
    stop() {
      cancelAnimationFrame(frame);
      frame = 0;
    },
  };
}
