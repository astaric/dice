import { catanEvent } from './faces';
import { lang, t } from './i18n';
import { CATAN_DICE, MAX_DICE, type DiceStyle } from './limits';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export const ui = {
  canvas: $<HTMLCanvasElement>('scene'),
  tray: $('tray'),
  fewer: $<HTMLButtonElement>('fewer'),
  more: $<HTMLButtonElement>('more'),
  throwButton: $<HTMLButtonElement>('throw'),
  menu: $('menu'),
  styles: [...document.querySelectorAll<HTMLInputElement>('input[name="style"]')],
  sound: $<HTMLInputElement>('sound'),
  shake: $<HTMLInputElement>('shake'),
};

const history: number[] = [];

export function translate(): void {
  document.documentElement.lang = lang;
  document.title = t.title;
  $('gear').setAttribute('aria-label', t.settings);
  ui.fewer.setAttribute('aria-label', t.fewer);
  ui.more.setAttribute('aria-label', t.more);
  ui.throwButton.textContent = t.throw;
  $('count-label').textContent = t.count;
  $('style-label').textContent = t.style;
  for (const input of ui.styles) input.nextElementSibling!.textContent = t.styles[input.value as DiceStyle];
  $('sound-label').textContent = t.sound;
  $('shake-label').textContent = t.shake;
  $('history').setAttribute('aria-label', t.history);
}

/** Catan always takes its own three dice, so the number cannot be changed. */
export function showCount(n: number, style: DiceStyle): void {
  const catan = style === 'catan';
  $('count').textContent = String(catan ? CATAN_DICE : n);
  ui.fewer.disabled = catan || n === 1;
  ui.more.disabled = catan || n === MAX_DICE;
}

export function showHint(): void {
  $('hint').textContent = matchMedia('(pointer: coarse)').matches ? t.hint : t.hintKeys;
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
  $('total').textContent = String(sum);
  $('parts').textContent = values.length > 1 ? values.join(' + ') : '';
  $('event').textContent = event ? t.events[event] : '';
  $('event').dataset.event = event ?? '';
  $('panel').dataset.view = 'result';
  $('announce').textContent = '';
  requestAnimationFrame(() => { $('announce').textContent = t.total(sum, values) + (event ? `. ${t.events[event]}` : ''); });
  $('history').replaceChildren(...history.slice(-5).map((v) => {
    const li = document.createElement('li');
    li.textContent = String(v);
    return li;
  }));
  history.push(sum);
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
