import { boardLayout, type Board } from './board';
import { catanEvent, type CatanEvent } from './faces';
import { lang, t } from './i18n';
import { CATAN_DICE, MAX_DICE, type DiceStyle, type Mode } from './limits';
import type { Sector } from './spinner';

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
type Result = () => { big: string; line: string; event: { kind: CatanEvent; text: string } | null; spoken: string; short: string };

/** A throw as it is printed on the felt; in Catan with what the event die showed. */
export interface Past { text: string; mark: CatanEvent | null }

const history: Result[] = [];
let hintMode: Mode = 'ivory';
let print: (past: Past[]) => void = () => {};

/** `draw` is called with the throws so far, oldest first, whenever they change. */
export function onHistory(draw: (past: Past[]) => void): void {
  print = draw;
  writeResult();
}

/** Draws the scoreboard to suit the screen and returns where it went. */
export function placeBoard(): Board {
  const style = getComputedStyle($('insets'));
  const px = (side: string) => parseFloat(style.getPropertyValue(`padding-${side}`)) || 0;
  const insets = { top: px('top'), right: px('right'), bottom: px('bottom'), left: px('left') };
  const board = boardLayout(ui.canvas.clientWidth, ui.canvas.clientHeight, insets, screen.orientation?.angle ?? 0);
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
  $('sound-label').textContent = t.sound;
  $('shake-label').textContent = t.shake;
  $('history').setAttribute('aria-label', t.history);
  $('language-label').textContent = t.language;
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
  ui.throwButton.textContent = mode === 'spinner' ? t.spin : t.throw;
}

function writeHint(): void {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const [touch, keys] = hintMode === 'spinner' ? [t.spinHint, t.spinHintKeys] : [t.hint, t.hintKeys];
  $('hint').textContent = coarse ? touch : keys;
}

export function showHint(mode: Mode): void {
  hintMode = mode;
  writeHint();
  $('panel').dataset.view = 'hint';
}

/** While the dice roll the last result fades, so it is never mistaken for the new one. */
export function showRolling(): void {
  $('panel').dataset.view = 'rolling';
}

export function showResult(dice: number[], style: DiceStyle): void {
  // In Catan the third die is not a number: only red and yellow add up.
  const values = style === 'catan' ? dice.slice(0, 2) : [...dice];
  const event = style === 'catan' ? catanEvent(dice[2]) : null;
  const sum = values.reduce((a, b) => a + b, 0);
  show(() => ({
    big: String(sum),
    line: values.length > 1 ? values.join(' + ') : '',
    event: event ? { kind: event, text: t.events[event] } : null,
    spoken: t.total(sum, values) + (event ? `. ${t.events[event]}` : ''),
    short: String(sum),
  }));
}

export function showSpin(sector: Sector): void {
  show(() => {
    const [big, line, short] = t.sectors[sector];
    return { big, line, event: null, spoken: `${big} ${line}`.trim(), short };
  });
}

function show(result: Result): void {
  history.push(result);
  writeResult();
  $('panel').dataset.view = 'result';
  $('announce').textContent = '';
  requestAnimationFrame(() => { $('announce').textContent = result().spoken; });
}

/** The last result, and the list of all of them. */
function writeResult(): void {
  const last = history.at(-1)?.();
  $('total').textContent = last?.big ?? '';
  $('parts').textContent = last?.line ?? '';
  $('event').textContent = last?.event?.text ?? '';
  $('event').dataset.event = last?.event?.kind ?? '';
  // The current throw too. More than any screen has room for; the print leaves out what does not fit.
  const past = history.slice(-40).map((result) => result());
  $('history').replaceChildren(...past.map(({ short, event }) => {
    const li = document.createElement('li');
    li.textContent = event ? `${short}, ${event.text}` : short;
    return li;
  }));
  print(past.map(({ short, event }) => ({ text: short, mark: event?.kind ?? null })));
}

/** Writes everything on screen again after the language has changed, without touching the game. */
export function retranslate(n: number, mode: Mode): void {
  translate();
  showMode(n, mode);
  writeHint();
  writeResult();
}

export function clearHistory(): void {
  history.length = 0;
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
  $('panel').dataset.view = 'hint';
}
