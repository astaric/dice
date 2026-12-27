import { catanEvent } from './faces';
import { lang, t } from './i18n';
import { CATAN_DICE, MAX_DICE, type DiceStyle, type Mode } from './limits';
import type { Sector } from './spinner';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export const ui = {
  canvas: $<HTMLCanvasElement>('scene'),
  tray: $('tray'),
  fewer: $<HTMLButtonElement>('fewer'),
  more: $<HTMLButtonElement>('more'),
  throwButton: $<HTMLButtonElement>('throw'),
  menu: $('menu'),
  modes: [...document.querySelectorAll<HTMLInputElement>('input[name="mode"]')],
  stepper: $('stepper'),
  sound: $<HTMLInputElement>('sound'),
  shake: $<HTMLInputElement>('shake'),
};

const history: string[] = [];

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

export function showHint(mode: Mode): void {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const [touch, keys] = mode === 'spinner' ? [t.spinHint, t.spinHintKeys] : [t.hint, t.hintKeys];
  $('hint').textContent = coarse ? touch : keys;
  $('panel').dataset.view = 'hint';
}

/** While the dice roll the last result fades, so it is never mistaken for the new one. */
export function showRolling(): void {
  $('panel').dataset.view = 'rolling';
}

export function showResult(dice: number[], style: DiceStyle): void {
  // In Catan the third die is not a number: only red and yellow add up.
  const values = style === 'catan' ? dice.slice(0, 2) : dice;
  const event = style === 'catan' ? catanEvent(dice[2]) : null;
  const sum = values.reduce((a, b) => a + b, 0);
  show(
    String(sum),
    values.length > 1 ? values.join(' + ') : '',
    event ? { kind: event, text: t.events[event] } : null,
    t.total(sum, values) + (event ? `. ${t.events[event]}` : ''),
    String(sum),
  );
}

export function showSpin(sector: Sector): void {
  const [big, line, short] = t.sectors[sector];
  show(big, line, null, `${big} ${line}`.trim(), short);
}

function show(big: string, line: string, event: { kind: string; text: string } | null, spoken: string, short: string): void {
  $('total').textContent = big;
  $('parts').textContent = line;
  $('event').textContent = event?.text ?? '';
  $('event').dataset.event = event?.kind ?? '';
  $('panel').dataset.view = 'result';
  $('announce').textContent = '';
  requestAnimationFrame(() => { $('announce').textContent = spoken; });
  $('history').replaceChildren(...history.slice(-5).map((v) => {
    const li = document.createElement('li');
    li.textContent = v;
    return li;
  }));
  history.push(short);
}

export function clearHistory(): void {
  history.length = 0;
  $('history').replaceChildren();
}

export function showNote(text: string): void {
  $('note').textContent = text;
}

export function showFailure(): void {
  $('hint').textContent = t.failed;
  $('panel').dataset.view = 'hint';
}
