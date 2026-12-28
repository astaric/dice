import './style.css';
import { startAwake, stayAwake } from './awake';
import { allowShake, canShake, listen, listenMotion } from './input';
import { initLang, setLang, t } from './i18n';
import { CATAN_DICE, HOLD_HEIGHT, MAX_DICE, type Lang, type Mode, type Player } from './limits';
import { TableScene } from './scene';
import { loadSettings, saveSettings } from './settings';
import { knock, tick as click, unlockAudio } from './sfx';
import { currentTurn, firstTurn, passTurn } from './turns';
import { clearHistory, onHint, onHistory, onPass, onPlayers, placeBoard, retranslate, showFailure, showHint, showMode, showNote, showPlayers, showResult, showRolling, showSpin, showTurn, showUpdate, translate, ui } from './ui';
import { watchForUpdate } from './update';
import { createSpinner } from './spinnerView';

const settings = loadSettings();
const $note = document.getElementById('note')!;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

initLang(settings.lang);
translate();
showMode(settings.count, settings.mode);
startAwake();

const spinning = () => settings.mode === 'spinner';
// Until colours are chosen, nobody takes turns and the dice are white.
const taking = () => settings.mode === 'turns' && settings.players.length > 0;
const player = (): Player => (taking() ? settings.players[currentTurn(settings.players.length)] : 'white');
// The spinner has no dice; the hidden tray is laid out as for one.
const diceCount = () => (spinning() ? 1 : settings.mode === 'catan' ? CATAN_DICE : settings.count);

// Catan shows more than a total, and a spin shows pictures.
const narrowBoard = () => !spinning() && settings.mode !== 'catan';

const nextFrame = () => new Promise<number>(requestAnimationFrame);

/** Resolves when the tray has kept its place for a moment: an app on an iPhone learns its safe areas a little late. */
async function layoutSettled(): Promise<void> {
  const place = () => JSON.stringify([placeBoard(narrowBoard()), window.innerWidth, window.innerHeight]);
  let last = place();
  const began = performance.now();
  let changed = began;
  for (let now = began; now - changed < 300 && now - began < 1000; ) {
    now = await nextFrame();
    const next = place();
    if (next !== last) [last, changed] = [next, now];
  }
}

/** Fades the page in. Resolves when it is completely visible. */
async function reveal(): Promise<void> {
  document.body.classList.add('shown');
  await nextFrame();
  await Promise.allSettled(document.body.getAnimations().map((fade) => fade.finished));
}

async function start(): Promise<void> {
  // Lets the dark page be painted: building the scene holds up drawing.
  await nextFrame();
  await new Promise((resolve) => setTimeout(resolve));

  const scene = new TableScene(ui.canvas);
  const layout = () => scene.layout(diceCount(), placeBoard(narrowBoard()), ui.gear.getBoundingClientRect(), ui.tray.getBoundingClientRect());
  const spinnerElement = document.getElementById('spinner')!;
  /** Shows the dice tray or the spinner. */
  const setTable = () => {
    scene.showTray(!spinning());
    spinnerElement.hidden = !spinning();
  };
  setTable();
  // The physics is the largest download, so the table is shown without waiting for it.
  const physics = import('./sim');
  await layoutSettled();
  layout();
  scene.render([]);
  const revealed = reveal();

  const { DiceSim } = await physics;
  const sim = await DiceSim.create(scene.hx, scene.hz);
  sim.resize(scene.hx, scene.hz, scene.furniture);
  sim.setCount(diceCount());
  let onTable = false;
  const putDice = () => {
    onTable = true;
    scene.setDice(settings.mode === 'spinner' ? 0 : diceCount(), settings.mode === 'spinner' ? 'ivory' : settings.mode, player());
  };
  /** The wait before the dice make way for the next player's. */
  let handOver = 0;
  /** Shows on the dice and the scoreboard whose turn it is. */
  const showPlayer = (seconds = 0) => {
    clearTimeout(handOver);
    const n = settings.players.length;
    showTurn(taking() ? player() : null, taking() ? settings.players[(currentTurn(n) + 1) % n] : null);
    if (taking()) scene.turnDice(player(), calm.matches ? 0 : seconds);
  };
  /** Scores the dice at rest. */
  const score = () => {
    if (settings.mode === 'spinner') return;
    if (!taking()) return showResult(sim.values, settings.mode);
    const thrower = player();
    passTurn(settings.players.length);
    showResult(sim.values, settings.mode, thrower, player());
    // The result is seen on the thrower's dice before they make way.
    if (settings.players.length > 1) handOver = window.setTimeout(() => showPlayer(0.8), 1500);
  };
  onHint((text) => {
    scene.setHint(text);
    scene.render(sim.poses);
  });
  /** Prints how to play on the table, until the first throw. */
  const showInstructions = () => {
    scene.showHint();
    showHint(settings.mode);
  };
  showInstructions();
  onHistory((past) => {
    scene.showPast(past);
    scene.render(sim.poses);
  });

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
    if (rolling && sim.state === 'done') score();
    if (sim.state === 'rolling' || sim.state === 'shaken' || sim.state === 'held') frame = requestAnimationFrame(tick);
  };

  /** With reduced motion the dice are simply shown where they come to rest. */
  const release = (vx: number, vz: number) => {
    sim.release(vx, vz);
    if (!calm.matches) return;
    sim.finish();
    scene.render(sim.poses);
    score();
  };

  const spinner = createSpinner(spinnerElement, {
    onTick: () => { if (settings.sound && !calm.matches) click(); },
    onStop: showSpin,
  });

  const ready = () => (spinning() ? !spinner.busy : sim.state === 'ready' || sim.state === 'done');

  const beginThrow = () => {
    // The table starts empty: the first throw brings the dice.
    if (!onTable) putDice();
    scene.fadeHint(calm.matches ? 0 : 0.8);
    showRolling();
    // A throw before the dice have passed on is still the next player's.
    showPlayer();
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
  const throwAnywhere = () => {
    if (!spinning()) return throwAt((Math.random() - 0.5) * scene.hx, -scene.hz * 0.5);
    beginThrow();
    spinner.spin(900 + Math.random() * 900, calm.matches);
  };

  listen(ui.canvas, {
    ready: () => ready() && !ui.menu.matches(':popover-open'),
    tap: (x, y) => {
      if (spinning()) return throwAnywhere();
      const p = scene.pick(x, y, 0);
      throwAt(Math.max(-scene.hx, Math.min(scene.hx, p.x)), p.z);
    },
    grab: (x, y) => {
      if (spinning()) {
        beginThrow();
        return spinner.grab(x, y);
      }
      const p = scene.pick(x, y, HOLD_HEIGHT);
      beginThrow();
      sim.grab(p.x, p.z);
      wake();
    },
    drag: (x, y) => {
      if (spinning()) return spinner.drag(x, y);
      const p = scene.pick(x, y, HOLD_HEIGHT);
      sim.moveHold(p.x, p.z);
    },
    flick: (from, to, seconds) => {
      if (spinning()) return spinner.flick(from, to, seconds, calm.matches);
      const a = scene.pick(from.x, from.y, HOLD_HEIGHT);
      const b = scene.pick(to.x, to.y, HOLD_HEIGHT);
      release((b.x - a.x) / seconds, (b.z - a.z) / seconds);
      wake();
    },
    key: throwAnywhere,
  });
  ui.throwButton.addEventListener('click', () => { if (ready()) throwAnywhere(); });

  /** Lines up a fresh set after the number of dice or the game has changed. */
  const newGame = () => {
    saveSettings(settings);
    scoop = null;
    spinner.stop();
    setTable();
    layout();
    sim.setCount(diceCount());
    sim.resize(scene.hx, scene.hz, scene.furniture);
    putDice();
    scene.render(sim.poses);
    showMode(settings.count, settings.mode);
    clearHistory();
    showPlayer();
    showInstructions();
  };
  const setCount = (n: number) => {
    if (n < 1 || n > MAX_DICE || n === settings.count) return;
    settings.count = n;
    newGame();
  };
  for (const input of ui.modes) {
    input.checked = input.value === settings.mode;
    input.addEventListener('change', () => {
      settings.mode = input.value as Mode;
      // The players are picked afresh each time, in the order they sit.
      if (settings.mode === 'turns') setPlayers([]);
      else newGame();
    });
  }
  /** A change of players starts a new game with the first of them. */
  const setPlayers = (players: Player[]) => {
    settings.players = players;
    showPlayers(players);
    firstTurn();
    newGame();
  };
  showPlayers(settings.players);
  onPlayers(() => settings.players, setPlayers);
  onPass((by) => {
    passTurn(settings.players.length, by);
    showPlayer(0.6);
    return player();
  });
  ui.fewer.addEventListener('click', () => setCount(settings.count - 1));
  ui.more.addEventListener('click', () => setCount(settings.count + 1));

  for (const input of ui.languages) {
    input.addEventListener('change', () => {
      settings.lang = input.value as Lang;
      saveSettings(settings);
      // A `?lang=` in the address would undo the choice on the next load.
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      window.history.replaceState(null, '', url);
      setLang(settings.lang);
      retranslate(settings.count, settings.mode);
      if ($note.textContent) showNote(t.shakeDenied);
    });
  }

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
      if (calm.matches || spinning()) {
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

  const relayout = () => {
    layout();
    sim.resize(scene.hx, scene.hz, scene.furniture);
    scene.render(sim.poses);
  };
  new ResizeObserver(relayout).observe(ui.canvas);
  // Turning a phone from one side to the other moves the island without changing the size.
  screen.orientation?.addEventListener('change', relayout);

  if (import.meta.env.DEV) Object.assign(window, { __dice: { sim, scene } });

  await revealed;
  // Unless a throw or another game got there first.
  if (!onTable) showPlayer();
  scene.render(sim.poses);
}

// Only in a build: the dev server has no sw.js, and must never serve saved files.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  watchForUpdate(showUpdate).catch((error) => console.warn('No offline support:', error));
}

start().catch((error) => {
  console.error(error);
  void reveal();
  showFailure();
});
