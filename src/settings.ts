import { DICE_STYLES, MAX_DICE, type DiceStyle } from './limits';

export interface Settings { count: number; style: DiceStyle; sound: boolean; shake: boolean }

const KEY = 'dice';

export function loadSettings(): Settings {
  const settings: Settings = { count: 1, style: 'ivory', sound: true, shake: false };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (Number.isInteger(saved.dice) && saved.dice >= 1 && saved.dice <= MAX_DICE) settings.count = saved.dice;
    if (DICE_STYLES.includes(saved.style)) settings.style = saved.style;
    if (typeof saved.sound === 'boolean') settings.sound = saved.sound;
    if (typeof saved.shake === 'boolean') settings.shake = saved.shake;
  } catch {
    /* private mode or a damaged value: use the defaults */
  }
  return settings;
}

export function saveSettings({ count, style, sound, shake }: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ dice: count, style, sound, shake }));
  } catch {
    /* not saved */
  }
}
