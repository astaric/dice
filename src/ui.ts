import { sail, startOver, stepBack } from './barbarians';
import { boardLayout, type Board } from './board';
import { gateSvg, shipSvg } from './catanArt';
import { catanEvent, type CatanEvent } from './faces';
import { lang, t } from './i18n';
import { CATAN_DICE, MAX_DICE, PLAYERS, PLAYER_COLOURS, type DiceStyle, type Mode, type Player } from './limits';
import type { Sector } from './spinner';
import { RESULT_ICONS, type Use } from './spinnerArt';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export const ui = {
  canvas: $<HTMLCanvasElement>('scene'),
  gear: $('gear'),
  tray: $('tray'),
  fewer: $<HTMLButtonElement>('fewer'),
  more: $<HTMLButtonElement>('more'),
  throwButton: $<HTMLButtonElement>('throw'),
  menu: $('menu'),
  modes: [...document.querySelectorAll<HTMLInputElement>('input[name="mode"]')],
  languages: [...document.querySelectorAll<HTMLInputElement>('input[name="language"]')],
  stepper: $('stepper'),
  sound: $<HTMLInputElement>('sound'),
  shake: $<HTMLInputElement>('shake'),
};

/** A result is kept as a function, so that it can be written again in another language. */
type Result = () => { big: string; spin: Sector | null; used?: Use; event: { kind: CatanEvent; text: string; red: number; left: number } | null; player?: Player; robber?: boolean; spoken: string; short: string };

/** A throw as it is printed on the table; in Catan with what the event die showed. A spin is printed as pictures. */
export interface Past { text: string; mark: CatanEvent | null; red?: number; left?: number; robber?: boolean; player?: Player; spin?: { sector: Sector; used?: Use } }

const history: Result[] = [];
/** Notes what was used of the last spin. */
let noteUse: (use: Use) => void = () => {};
/** Corrects the count shown by the last ship. */
let noteLeft: (left: number) => void = () => {};
let hintMode: Mode = 'ivory';
let print: (past: Past[]) => void = () => {};
let printHint: (text: string) => void = () => {};

/** `draw` is called with the instructions whenever they are written. */
export function onHint(draw: (text: string) => void): void {
  printHint = draw;
}

/** `draw` is called with the throws so far, oldest first, whenever they change. */
export function onHistory(draw: (past: Past[]) => void): void {
  print = draw;
  writeResult();
}

/** Draws the scoreboard to suit the screen and returns where it went. */
export function placeBoard(narrow: boolean): Board {
  const style = getComputedStyle($('insets'));
  const px = (side: string) => parseFloat(style.getPropertyValue(`padding-${side}`)) || 0;
  const insets = { top: px('top'), right: px('right'), bottom: px('bottom'), left: px('left') };
  const board = boardLayout(ui.canvas.clientWidth, ui.canvas.clientHeight, insets, screen.orientation?.angle ?? 0, narrow);
  $('board-shape').setAttribute('d', board.path);
  const { x, y, width, height } = board.body;
  Object.assign($('readout').style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
  document.documentElement.style.setProperty('--board-bottom', `${y + height}px`);
  return board;
}

export function translate(): void {
  document.documentElement.lang = lang;
  document.title = t.title;
  $('gear').setAttribute('aria-label', t.settings);
  ui.fewer.setAttribute('aria-label', t.fewer);
  ui.more.setAttribute('aria-label', t.more);
  $('count-label').textContent = t.count;
  $('mode-label').textContent = t.mode;
  for (const input of ui.modes) input.nextElementSibling!.textContent = t.modes[input.value as Mode];
  $('players-label').textContent = t.players;
  for (const [colour, button] of swatches) button.setAttribute('aria-label', t.colours[colour]);
  $('previous').setAttribute('aria-label', t.previousPlayer);
  $('next').setAttribute('aria-label', t.nextPlayer);
  writeTurn();
  $('sound-label').textContent = t.sound;
  $('shake-label').textContent = t.shake;
  $('history').setAttribute('aria-label', t.history);
  $('language-label').textContent = t.language;
  $('step-back').textContent = t.stepBack;
  $('start-over').textContent = t.startOver;
  $('update-text').textContent = t.updateReady;
  $('reload').textContent = t.reload;
  for (const input of ui.languages) input.checked = input.value === lang;
}

/** Catan always takes its own three dice, so the number cannot be changed. The spinner takes none. */
export function showMode(n: number, mode: Mode): void {
  const catan = mode === 'catan';
  $('count').textContent = String(catan ? CATAN_DICE : n);
  ui.fewer.disabled = catan || n === 1;
  ui.more.disabled = catan || n === MAX_DICE;
  ui.stepper.hidden = mode === 'spinner';
  $('players').hidden = mode !== 'turns';
  ui.throwButton.textContent = mode === 'spinner' ? t.spin : t.throw;
}

function writeHint(): void {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const [touch, keys] = hintMode === 'spinner' ? [t.spinHint, t.spinHintKeys] : [t.hint, t.hintKeys];
  const text = coarse ? touch : keys;
  // For screen readers: it is printed on the table (scene.ts).
  $('hint').textContent = text;
  printHint(text);
}

export function showHint(mode: Mode): void {
  hintMode = mode;
  writeHint();
  $('panel').dataset.view = 'hint';
  writeTurn();
}

/** While the dice roll the last result fades, so it is never mistaken for the new one. */
export function showRolling(): void {
  showCorrections(false);
  // A shake can take over a throw that is still rolling.
  grow = $('panel').dataset.view !== 'rolling';
  $('panel').dataset.view = 'rolling';
}

export function showResult(dice: number[], style: DiceStyle, player?: Player, next?: Player): void {
  // In Catan the third die is not a number: only red and yellow add up.
  const values = style === 'catan' ? dice.slice(0, 2) : [...dice];
  const event = style === 'catan' ? catanEvent(dice[2]) : null;
  const sum = values.reduce((a, b) => a + b, 0);
  // A 7 in Catan moves the robber: it is marked, so that nobody forgets.
  const robber = style === 'catan' && sum === 7;
  let left = 0;
  if (event === 'ship') {
    left = sail();
    noteLeft = (next) => {
      left = next;
      writeResult();
    };
  }
  if (next) turn = next;
  show(() => {
    const text = !event ? '' : event === 'ship' ? t.barbarians(left) : t.events[event];
    return {
      big: String(sum),
      spin: null,
      event: event ? { kind: event, text, red: values[0], left } : null,
      robber,
      player,
      spoken: t.total(sum, values) + (robber ? `. ${t.robber}` : '') + (text ? `. ${text}` : '') + (next ? `. ${t.turn(t.colours[next])}` : ''),
      short: String(sum),
    };
  });
}

export function showSpin(sector: Sector): void {
  let used: Use | undefined;
  noteUse = (use) => {
    used = use;
    writeResult();
  };
  show(() => {
    const [number, words, short] = t.sectors[sector];
    // No number on the board: the pictures show how many steps.
    return { big: '', spin: sector, used, event: null, spoken: `${number} ${words}`.trim(), short: used ? t.used[used] : short };
  });
}

function show(result: Result): void {
  showCorrections(false);
  history.push(result);
  $('panel').dataset.view = 'result';
  writeTurn();
  writeResult();
  $('announce').textContent = '';
  requestAnimationFrame(() => { $('announce').textContent = result().spoken; });
}

/** The last result, and the list of all of them. */
function writeResult(): void {
  const last = history.at(-1)?.();
  $('total').textContent = last?.big ?? '';
  $('total').classList.toggle('robber', !!last?.robber);
  // The dice show their own numbers, so only a spin has anything beside the big one.
  writeSpin(last?.spin ?? null, last?.used);
  // Pictures on the board; the words are for the list and for screen readers.
  writeEvent(last?.event ?? null);
  if ($('panel').dataset.view !== 'rolling') showThrower(last?.player);
  // The current throw too. More than any screen has room for; the print leaves out what does not fit.
  const past = history.slice(-40).map((result) => result());
  $('history').replaceChildren(...past.map(({ short, event, player }) => {
    const li = document.createElement('li');
    li.textContent = [short, event?.text, player && t.colours[player]].filter(Boolean).join(', ');
    return li;
  }));
  print(past.map(({ short, event, robber, spin, used, player }) => ({
    robber,
    player,
    text: short,
    mark: event?.kind ?? null,
    red: event?.red,
    left: event?.left,
    spin: spin ? { sector: spin, used } : undefined,
  })));
}

/** A gate, or the ship as a button that opens the corrections. Kept while it is a ship, so that it stays focused. */
function writeEvent(event: ReturnType<Result>['event']): void {
  const box = $('event');
  if (event?.kind !== 'ship') {
    box.innerHTML = event ? gateSvg(event.kind, event.red) : '';
    return;
  }
  let button = box.querySelector('button');
  if (!button) {
    button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', 'barbarians');
    box.replaceChildren(button);
  }
  button.setAttribute('aria-label', event.text);
  button.innerHTML = shipSvg(event.left);
}

/** The buttons that correct the count of the barbarians, beside the ship in place of the total. */
function showCorrections(open: boolean): void {
  if (!open) showArrows(false);
  $('panel').toggleAttribute('data-correcting', open);
  $('event').querySelector('button')?.setAttribute('aria-expanded', String(open));
}

function correct(left: number): void {
  noteLeft(left);
  $('announce').textContent = t.barbarians(left);
}

$('event').addEventListener('click', (e) => {
  const button = (e.target as Element).closest('button');
  if (!button) return;
  showCorrections(!$('panel').hasAttribute('data-correcting'));
  if (e.detail) button.blur();
});
for (const [id, apply] of [['step-back', stepBack], ['start-over', startOver]] as const) {
  $(id).addEventListener('click', (e) => {
    correct(apply());
    if (e.detail) $(id).blur();
  });
}

/** Whose turn it is, or null where nobody takes turns, and who comes after them. */
let turn: Player | null = null;
let after: Player | null = null;
/** Set by a throw, until the small die has been sent on its way to the thrower's place. */
let grow = false;

export function showTurn(player: Player | null, next: Player | null = null): void {
  turn = player;
  after = next;
  $('panel').toggleAttribute('data-turns', !!player);
  if (!player) showArrows(false);
  // While the dice roll, it is the thrower's turn.
  const rolling = $('panel').dataset.view === 'rolling';
  if (rolling) showThrower(player ?? undefined);
  writeTurn();
  if (rolling && grow && player) growDie();
  grow = false;
}

/** The total is written on a die of the thrower's colour. */
function showThrower(player?: Player): void {
  if (!player) return;
  $('total').style.setProperty('--player', PLAYERS[player].body);
  $('total').toggleAttribute('data-light', !PLAYERS[player].dark);
}

/** The small die is the one who throws next; while the dice roll, the one after the thrower. */
function writeTurn(): void {
  const button = $('turn');
  const player = $('panel').dataset.view === 'rolling' ? after : turn;
  button.hidden = !player;
  if (!player) return;
  button.style.setProperty('--player', PLAYERS[player].body);
  button.setAttribute('aria-label', t.turn(t.colours[player]));
}

/** The small die slides left and grows into the thrower's, and the next one appears where it was. */
function growDie(): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const big = $('total').getBoundingClientRect();
  const button = $('turn').getBoundingClientRect();
  if (!big.width || !button.width) return;
  // The small square is 17 wide, 2 in from the right end of its button.
  const shift = button.right - 2 - 17 / 2 - (big.left + big.width / 2);
  $('total').animate([{ transform: `translateX(${shift}px) scale(${17 / big.width})` }, { transform: 'none' }], { duration: 350, easing: 'ease-in-out' });
  $('turn').animate([{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1 }], { duration: 500 });
}

/** The arrows that correct whose turn it is, in place of the total. */
function showArrows(open: boolean): void {
  $('panel').toggleAttribute('data-passing', open);
  $('turn').setAttribute('aria-expanded', String(open));
}

/** `pass` is called when the turn is corrected, and returns whose it is then. */
export function onPass(pass: (by: 1 | -1) => Player): void {
  for (const [id, by] of [['previous', -1], ['next', 1]] as const) {
    $(id).addEventListener('click', (e) => {
      const player = pass(by);
      showTurn(player);
      $('announce').textContent = t.turn(t.colours[player]);
      if (e.detail) $(id).blur();
    });
  }
}

$('turn').addEventListener('click', (e) => {
  showArrows(!$('panel').hasAttribute('data-passing'));
  if (e.detail) $('turn').blur();
});

const swatches = new Map(PLAYER_COLOURS.map((colour) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.style.setProperty('--player', PLAYERS[colour].body);
  button.toggleAttribute('data-light', !PLAYERS[colour].dark);
  $('players').append(button);
  return [colour, button];
}));

/** Numbers the chosen colours in turn order. */
export function showPlayers(players: Player[]): void {
  for (const [colour, button] of swatches) {
    const place = players.indexOf(colour) + 1;
    button.textContent = place ? String(place) : '';
    button.setAttribute('aria-pressed', String(place > 0));
  }
}

/** `change` gets the players after a tap on a colour: it joins at the end, or leaves. */
export function onPlayers(players: () => Player[], change: (players: Player[]) => void): void {
  for (const [colour, button] of swatches) {
    button.addEventListener('click', () => {
      const now = players();
      change(now.includes(colour) ? now.filter((c) => c !== colour) : [...now, colour]);
    });
  }
}

/** The pictures of a spin. Kept while it is the same one, so that a focused button stays. */
function writeSpin(spin: Sector | null, used?: Use): void {
  const parts = $('parts');
  const html = spin ? RESULT_ICONS[spin] : '';
  if (parts.dataset.html !== html) parts.innerHTML = parts.dataset.html = html;
  for (const button of parts.querySelectorAll('button')) {
    const use = button.dataset.use as Use;
    button.setAttribute('aria-label', t.use[use]);
    button.setAttribute('aria-pressed', String(use === used));
  }
}

$('parts').addEventListener('click', (e) => {
  const button = (e.target as Element).closest('button');
  if (!button) return;
  noteUse(button.dataset.use as Use);
  // After a tap or click, Space should spin again.
  if (e.detail) button.blur();
});

/** Writes everything on screen again after the language has changed, without touching the game. */
export function retranslate(n: number, mode: Mode): void {
  translate();
  showMode(n, mode);
  writeHint();
  writeResult();
}

export function clearHistory(): void {
  history.length = 0;
  showCorrections(false);
  noteLeft = () => {};
  noteUse = () => {};
  writeResult();
}

export function showNote(text: string): void {
  $('note').textContent = text;
}

export function showUpdate(apply: () => void): void {
  $('reload').onclick = apply;
  $('update').hidden = false;
}

export function showFailure(): void {
  $('hint').textContent = t.failed;
  $('panel').dataset.view = 'failed';
}
