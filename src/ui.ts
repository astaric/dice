import { lang, t } from './i18n';
import { MAX_DICE } from './limits';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export const ui = {
  canvas: $<HTMLCanvasElement>('scene'),
  tray: $('tray'),
  fewer: $<HTMLButtonElement>('fewer'),
  more: $<HTMLButtonElement>('more'),
  throwButton: $<HTMLButtonElement>('throw'),
  menu: $('menu'),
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
  $('sound-label').textContent = t.sound;
  $('shake-label').textContent = t.shake;
  $('history').setAttribute('aria-label', t.history);
}

export function showCount(n: number): void {
  $('count').textContent = String(n);
  ui.fewer.disabled = n === 1;
  ui.more.disabled = n === MAX_DICE;
}

export function showHint(): void {
  $('hint').textContent = matchMedia('(pointer: coarse)').matches ? t.hint : t.hintKeys;
  $('panel').dataset.view = 'hint';
}

/** While the dice roll the last result fades, so it is never mistaken for the new one. */
export function showRolling(): void {
  $('panel').dataset.view = 'rolling';
}

export function showResult(values: number[]): void {
  const sum = values.reduce((a, b) => a + b, 0);
  $('total').textContent = String(sum);
  $('parts').textContent = values.length > 1 ? values.join(' + ') : '';
  $('panel').dataset.view = 'result';
  $('announce').textContent = '';
  requestAnimationFrame(() => { $('announce').textContent = t.total(sum, values); });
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
