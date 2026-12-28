import { LANGS, MAX_DICE, MODES, type Lang, type Mode } from './limits';

export interface Settings { count: number; mode: Mode; sound: boolean; shake: boolean; lang?: Lang }

const KEY = 'dice';

export function loadSettings(): Settings {
  const settings: Settings = { count: 1, mode: 'ivory', sound: true, shake: false };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (Number.isInteger(saved.dice) && saved.dice >= 1 && saved.dice <= MAX_DICE) settings.count = saved.dice;
    if (MODES.includes(saved.style)) settings.mode = saved.style;
    if (typeof saved.sound === 'boolean') settings.sound = saved.sound;
    if (typeof saved.shake === 'boolean') settings.shake = saved.shake;
    if (LANGS.includes(saved.lang)) settings.lang = saved.lang;
  } catch {
    /* private mode or a damaged value: use the defaults */
  }
  return settings;
}

export function saveSettings({ count, mode, sound, shake, lang }: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ dice: count, style: mode, sound, shake, lang }));
  } catch {
    /* not saved */
  }
}
