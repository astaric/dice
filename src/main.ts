import './style.css';
import { startAwake, stayAwake } from './awake';
import { allowShake, canShake, listen, listenMotion } from './input';
import { t } from './i18n';
import { CATAN_DICE, HOLD_HEIGHT, MAX_DICE, type DiceStyle } from './limits';
import { TableScene } from './scene';
import { loadSettings, saveSettings } from './settings';
import { knock, unlockAudio } from './sfx';
import { clearHistory, showCount, showFailure, showHint, showNote, showResult, showRolling, translate, ui } from './ui';

const settings = loadSettings();
const calm = matchMedia('(prefers-reduced-motion: reduce)');

translate();
showCount(settings.count, settings.style);
startAwake();

const diceCount = () => (settings.style === 'catan' ? CATAN_DICE : settings.count);

async function start(): Promise<void> {
  const scene = new TableScene(ui.canvas);
  const layout = () => scene.layout(ui.tray.getBoundingClientRect(), diceCount());
  layout();
  scene.render([]);

  // The physics is the largest download, so the table is on screen before it arrives.
  const { DiceSim } = await import('./sim');
  const sim = await DiceSim.create(scene.hx, scene.hz);
  sim.setCount(diceCount());
  scene.setDice(diceCount(), settings.style);
  scene.render(sim.poses);
  showHint();

  let frame = 0;
  let previous = 0;
  /** A tap scoops the dice up first and lets go after this long. */
  let scoop: { left: number; vx: number; vz: number } | null = null;

  sim.onImpact = (strength) => {
    if (calm.matches) return;
    if (settings.sound) knock(Math.min(1, strength / 22));
    if (strength > 9 && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(8);
  };

  // Draws only while something moves.
  const wake = () => {
    if (frame) return;
    previous = performance.now();
    frame = requestAnimationFrame(tick);
  };
  const tick = (now: number) => {
    frame = 0;
    const dt = Math.max(0, now - previous) / 1000;
    previous = now;
    if (scoop && (scoop.left -= dt) <= 0) {
      sim.release(scoop.vx, scoop.vz);
      scoop = null;
    }
    const rolling = sim.state === 'rolling' || sim.state === 'shaken';
    sim.advance(dt);
    scene.render(sim.poses);
    if (rolling && sim.state === 'done') showResult(sim.values, settings.style);
    if (sim.state === 'rolling' || sim.state === 'shaken' || sim.state === 'held') frame = requestAnimationFrame(tick);
  };

  /** With reduced motion the dice are simply shown where they come to rest. */
  const release = (vx: number, vz: number) => {
    sim.release(vx, vz);
    if (!calm.matches) return;
    sim.finish();
    scene.render(sim.poses);
    showResult(sim.values, settings.style);
  };

  const ready = () => sim.state === 'ready' || sim.state === 'done';

  const beginThrow = () => {
    showRolling();
    stayAwake();
  };

  /** Throws from the near edge towards a point on the table. */
  const throwAt = (x: number, z: number) => {
    beginThrow();
    sim.grab(x * 0.3, scene.hz);
    const dz = Math.min(z - scene.hz, -2);
    const dx = x * 0.7;
    // In proportion to the tray, so the dice spread over it instead of piling up at the far side.
    const speed = ((1.6 + Math.random() * 1.2) * scene.hz) / Math.hypot(dx, dz);
    if (calm.matches) return release(dx * speed, dz * speed);
    scoop = { left: 0.2, vx: dx * speed, vz: dz * speed };
    wake();
  };
  const throwAnywhere = () => throwAt((Math.random() - 0.5) * scene.hx, -scene.hz * 0.5);

  listen(ui.canvas, {
    ready: () => ready() && !ui.menu.matches(':popover-open'),
    tap: (x, y) => {
      const p = scene.pick(x, y, 0);
      throwAt(Math.max(-scene.hx, Math.min(scene.hx, p.x)), p.z);
    },
    grab: (x, y) => {
      const p = scene.pick(x, y, HOLD_HEIGHT);
      beginThrow();
      sim.grab(p.x, p.z);
      wake();
    },
    drag: (x, y) => {
      const p = scene.pick(x, y, HOLD_HEIGHT);
      sim.moveHold(p.x, p.z);
    },
    flick: (from, to, seconds) => {
      const a = scene.pick(from.x, from.y, HOLD_HEIGHT);
      const b = scene.pick(to.x, to.y, HOLD_HEIGHT);
      release((b.x - a.x) / seconds, (b.z - a.z) / seconds);
      wake();
    },
    key: throwAnywhere,
  });
  ui.throwButton.addEventListener('click', () => { if (ready()) throwAnywhere(); });

  /** Lines up a fresh set after the number or kind of dice has changed. */
  const newDice = () => {
    saveSettings(settings);
    scoop = null;
    layout();
    sim.setCount(diceCount());
    sim.resize(scene.hx, scene.hz);
    scene.setDice(diceCount(), settings.style);
    scene.render(sim.poses);
    showCount(settings.count, settings.style);
    clearHistory();
    showHint();
  };
  const setCount = (n: number) => {
    if (n < 1 || n > MAX_DICE || n === settings.count) return;
    settings.count = n;
    newDice();
  };
  for (const input of ui.styles) {
    input.checked = input.value === settings.style;
    input.addEventListener('change', () => {
      settings.style = input.value as DiceStyle;
      newDice();
    });
  }
  ui.fewer.addEventListener('click', () => setCount(settings.count - 1));
  ui.more.addEventListener('click', () => setCount(settings.count + 1));

  // Browsers allow sound only after a tap or key press.
  for (const type of ['pointerup', 'keydown']) window.addEventListener(type, unlockAudio);
  ui.sound.checked = settings.sound;
  ui.sound.addEventListener('change', () => {
    settings.sound = ui.sound.checked;
    saveSettings(settings);
    if (settings.sound) knock(0.6);
  });

  let shaking = false;
  const startShake = async () => {
    if (shaking || !(await allowShake())) return shaking;
    shaking = true;
    listenMotion((push, tilt) => {
      if (!settings.shake || ui.menu.matches(':popover-open')) return;
      if (calm.matches) {
        if (ready() && Math.hypot(push.x, push.y, push.z) > 17) throwAnywhere();
      } else if (sim.shake(push, tilt)) {
        beginThrow();
        wake();
      }
    });
    return true;
  };
  ui.shake.closest('label')!.hidden = !canShake;
  ui.shake.checked = settings.shake;
  ui.shake.addEventListener('change', async () => {
    settings.shake = ui.shake.checked;
    const ok = !settings.shake || (await startShake());
    if (!ok) ui.shake.checked = settings.shake = false;
    showNote(ok ? '' : t.shakeDenied);
    saveSettings(settings);
  });
  if (canShake && settings.shake) window.addEventListener('pointerup', () => void startShake(), { once: true });

  new ResizeObserver(() => {
    layout();
    sim.resize(scene.hx, scene.hz);
    scene.render(sim.poses);
  }).observe(ui.tray);

  if (import.meta.env.DEV) Object.assign(window, { __dice: { sim, scene } });
}

start().catch((error) => {
  console.error(error);
  showFailure();
});
