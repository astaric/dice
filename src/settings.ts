import { LANGS, MAX_DICE, MODES, PLAYER_COLOURS, type Lang, type Mode, type Player } from './limits';

export interface Settings { count: number; mode: Mode; players: Player[]; sound: boolean; shake: boolean; lang?: Lang }

const KEY = 'dice';

export function loadSettings(): Settings {
  const settings: Settings = { count: 1, mode: 'ivory', players: [], sound: true, shake: false };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (Number.isInteger(saved.dice) && saved.dice >= 1 && saved.dice <= MAX_DICE) settings.count = saved.dice;
    // Turns took the place of the colour dice.
    const style = saved.style === 'colours' ? 'turns' : saved.style;
    if (MODES.includes(style)) settings.mode = style;
    if (Array.isArray(saved.players)) {
      settings.players = PLAYER_COLOURS.filter((c) => saved.players.includes(c))
        .sort((a, b) => saved.players.indexOf(a) - saved.players.indexOf(b));
    }
    if (typeof saved.sound === 'boolean') settings.sound = saved.sound;
    if (typeof saved.shake === 'boolean') settings.shake = saved.shake;
    if (LANGS.includes(saved.lang)) settings.lang = saved.lang;
  } catch {
    /* private mode or a damaged value: use the defaults */
  }
  return settings;
}

export function saveSettings({ count, mode, players, sound, shake, lang }: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ dice: count, style: mode, players, sound, shake, lang }));
  } catch {
    /* not saved */
  }
}
