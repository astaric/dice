import { MAX_DICE } from './limits';

export interface Settings { count: number; sound: boolean; shake: boolean }

const KEY = 'dice';

export function loadSettings(): Settings {
  const settings: Settings = { count: 2, sound: true, shake: false };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (Number.isInteger(saved.count) && saved.count >= 1 && saved.count <= MAX_DICE) settings.count = saved.count;
    if (typeof saved.sound === 'boolean') settings.sound = saved.sound;
    if (typeof saved.shake === 'boolean') settings.shake = saved.shake;
  } catch {
    /* private mode or a damaged value: use the defaults */
  }
  return settings;
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* not saved */
  }
}
